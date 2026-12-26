"use client";

import React, { useState, useMemo, useTransition, useEffect } from "react";
import {
  Columns3,
  Save,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  GripVertical,
  Search,
  Link2,
  Plus,
} from "lucide-react";
import {
  createCrossPanelLink,
} from "@/actions/crossPanelColumns";
import {
  PANEL_COLUMN_CATALOG,
  ColumnCatalogItem,
  ColumnConfigItem,
  normalizeColumnConfigs,
} from "@/lib/columnCatalog";
import {
  upsertColumnSettingRule,
  deleteColumnSettingRule,
} from "@/actions/columnSettings";
import RefreshButton from "@/components/RefreshButton";

interface ColumnSettingsClientProps {
  initialRules: any[];
  employees: any[];
  designationOptions: Array<{ id: string; label: string; value: string }>;
  dynamicCatalogs: Record<string, ColumnCatalogItem[]>;
}

export default function ColumnSettingsClient({
  initialRules,
  employees,
  designationOptions,
  dynamicCatalogs,
}: ColumnSettingsClientProps) {
  const [rules, setRules] = useState(initialRules);
  const [selectedPanelKey, setSelectedPanelKey] = useState("EMPLOYEE_MASTER");
  const [settingMode, setSettingMode] = useState<"VIEW" | "CREATION">("VIEW");
  const [scope, setScope] = useState<"GLOBAL" | "DESIGNATION" | "USER">("GLOBAL");
  const [targetKey, setTargetKey] = useState("GLOBAL");
  const [targetSearch, setTargetSearch] = useState("");
  const [columnSearch, setColumnSearch] = useState("");
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [linkSourcePanel, setLinkSourcePanel] = useState("ADDRESS_MASTER");
  const [linkSourceCol, setLinkSourceCol] = useState("stateCode");
  const [linkDisplayLabel, setLinkDisplayLabel] = useState("");

  const getCatalogForPanel = (pKey: string): ColumnCatalogItem[] => {
    return (
      dynamicCatalogs[pKey] ||
      PANEL_COLUMN_CATALOG.find((p) => p.panelKey === pKey)?.columns ||
      []
    );
  };

  const [columnConfigs, setColumnConfigs] = useState<ColumnConfigItem[]>(() =>
    normalizeColumnConfigs(
      getCatalogForPanel("EMPLOYEE_MASTER"),
      initialRules.find(
        (r) => r.panelKey === "EMPLOYEE_MASTER" && r.scope === "GLOBAL" && r.targetKey === "GLOBAL"
      )?.visibleColumns
    )
  );

  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Auto-dismiss toast popup after 3 seconds
  useEffect(() => {
    if (!statusMsg) return;
    const t = setTimeout(() => setStatusMsg(null), 3000);
    return () => clearTimeout(t);
  }, [statusMsg]);

  const availablePanels = PANEL_COLUMN_CATALOG;

  const currentPanel = useMemo(
    () => PANEL_COLUMN_CATALOG.find((p) => p.panelKey === selectedPanelKey) || PANEL_COLUMN_CATALOG[0],
    [selectedPanelKey]
  );

  const currentCatalog = useMemo(
    () => getCatalogForPanel(selectedPanelKey),
    [selectedPanelKey, dynamicCatalogs]
  );

  const designations = useMemo(() => {
    if (designationOptions.length > 0) return designationOptions.map((d) => d.value);
    return Array.from(new Set(employees.map((e) => e.designation).filter(Boolean))).sort();
  }, [designationOptions, employees]);

  const userTargets = useMemo(() => employees.filter((e) => e.userId), [employees]);

  const filteredTargetOptions = useMemo(() => {
    const q = targetSearch.toLowerCase().trim();
    if (scope === "DESIGNATION") {
      return designations
        .filter((d) => d.toLowerCase().includes(q))
        .map((d) => ({ label: d, value: d }));
    }
    if (scope === "USER") {
      return userTargets
        .filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.empCode.toLowerCase().includes(q) ||
            e.designation.toLowerCase().includes(q)
        )
        .map((e) => ({
          label: `${e.name} (${e.empCode}) — ${e.designation}`,
          value: e.userId,
        }));
    }
    return [{ label: "All Employees (Global)", value: "GLOBAL" }];
  }, [scope, targetSearch, designations, userTargets]);

  const activeDbPanelKey =
    settingMode === "CREATION" ? `${selectedPanelKey}_CREATE_IMPORT` : selectedPanelKey;

  const loadRuleIntoEditor = (
    pKey: string,
    sc: "GLOBAL" | "DESIGNATION" | "USER",
    tKey: string,
    modeOverride?: "VIEW" | "CREATION"
  ) => {
    const mode = modeOverride ?? settingMode;
    const dbKey = mode === "CREATION" ? `${pKey}_CREATE_IMPORT` : pKey;
    const existing = rules.find(
      (r) => r.panelKey === dbKey && r.scope === sc && r.targetKey === tKey
    );
    setColumnConfigs(normalizeColumnConfigs(getCatalogForPanel(pKey), existing?.visibleColumns));
  };

  const handlePanelChange = (pKey: string) => {
    setSelectedPanelKey(pKey);
    loadRuleIntoEditor(pKey, scope, targetKey);
  };

  const handleScopeChange = (newScope: "GLOBAL" | "DESIGNATION" | "USER") => {
    setScope(newScope);
    setTargetSearch("");
    const tKey =
      newScope === "GLOBAL"
        ? "GLOBAL"
        : newScope === "DESIGNATION"
        ? designations[0] || ""
        : userTargets[0]?.userId || "";
    setTargetKey(tKey);
    loadRuleIntoEditor(selectedPanelKey, newScope, tKey);
  };

  const handleTargetChange = (newTarget: string) => {
    setTargetKey(newTarget);
    loadRuleIntoEditor(selectedPanelKey, scope, newTarget);
  };

  const handleToggleVisible = (colKey: string) => {
    setColumnConfigs((prev) =>
      prev.map((c) => (c.key === colKey ? { ...c, visible: !c.visible } : c))
    );
  };

  const handleDisplayNameChange = (colKey: string, displayName: string) => {
    setColumnConfigs((prev) =>
      prev.map((c) => (c.key === colKey ? { ...c, displayName } : c))
    );
  };

  const handleOrderChange = (colKey: string, newOrderRaw: string) => {
    const newOrder = Math.max(1, Math.min(columnConfigs.length, Number(newOrderRaw) || 1));
    setColumnConfigs((prev) => {
      const idx = prev.findIndex((c) => c.key === colKey);
      if (idx === -1) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(newOrder - 1, 0, moved);
      return copy.map((item, i) => ({ ...item, order: i + 1 }));
    });
  };

  // Drag & Drop Handlers
  const handleDragStart = (idx: number) => {
    setDraggedIdx(idx);
  };

  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === idx) return;
    setColumnConfigs((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(draggedIdx, 1);
      copy.splice(idx, 0, moved);
      return copy.map((item, i) => ({ ...item, order: i + 1 }));
    });
    setDraggedIdx(idx);
  };

  const handleDragEnd = () => {
    setDraggedIdx(null);
  };

  const handleSaveRule = () => {
    if (scope !== "GLOBAL" && !targetKey) {
      setStatusMsg({ type: "error", text: "Please select a target Designation or User." });
      return;
    }

    const empMatch = userTargets.find((e) => e.userId === targetKey);
    const targetLabel =
      scope === "GLOBAL"
        ? "All Employees (Global)"
        : scope === "DESIGNATION"
        ? targetKey
        : empMatch
        ? `${empMatch.name} (${empMatch.empCode})`
        : targetKey;

    startTransition(async () => {
      try {
        const res = await upsertColumnSettingRule({
          panelKey: activeDbPanelKey,
          scope,
          targetKey,
          targetLabel,
          columns: columnConfigs,
        });
        if (res.success && res.rule) {
          setRules((prev) => {
            const filtered = prev.filter((r) => r.id !== res.rule.id);
            return [res.rule, ...filtered];
          });
          setStatusMsg({
            type: "success",
            text: `Saved ${scope} config for ${currentPanel.label} and overwrote active columns for ${res.affectedUsersCount} user(s).`,
          });
        }
      } catch (err: any) {
        setStatusMsg({ type: "error", text: err.message || "Failed to save rule." });
      }
    });
  };

  const handleDeleteRule = (ruleId: string) => {
    startTransition(async () => {
      try {
        await deleteColumnSettingRule(ruleId);
        setRules((prev) => prev.filter((r) => r.id !== ruleId));
        setStatusMsg({ type: "success", text: "Saved template removed." });
      } catch (err: any) {
        setStatusMsg({ type: "error", text: err.message || "Failed to delete rule." });
      }
    });
  };

  const panelRules = useMemo(
    () => rules.filter((r) => r.panelKey === selectedPanelKey),
    [rules, selectedPanelKey]
  );

  const visibleCount = columnConfigs.filter((c) => c.visible).length;

  // Filtered columns by search bar (supports comma-separated OR terms)
  const filteredColumnConfigs = useMemo(() => {
    const raw = columnSearch.trim();
    if (!raw) return columnConfigs;
    const terms = raw
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (terms.length === 0) return columnConfigs;
    return columnConfigs.filter((col) => {
      const cat = currentCatalog.find((c) => c.key === col.key);
      return terms.some(
        (t) =>
          col.key.toLowerCase().includes(t) ||
          col.displayName.toLowerCase().includes(t) ||
          (cat?.label && cat.label.toLowerCase().includes(t))
      );
    });
  }, [columnConfigs, columnSearch, currentCatalog]);

  const handleLinkCrossPanelColumn = () => {
    const srcPanel = PANEL_COLUMN_CATALOG.find((p) => p.panelKey === linkSourcePanel);
    const srcCol = srcPanel?.columns.find((c) => c.key === linkSourceCol);
    const label = linkDisplayLabel.trim() || srcCol?.label || linkSourceCol;

    startTransition(async () => {
      try {
        const res = await createCrossPanelLink({
          targetPanelKey: selectedPanelKey,
          sourcePanelKey: linkSourcePanel,
          sourceColumnKey: linkSourceCol,
          displayLabel: label,
        });
        if (res.success) {
          const linkedKey = `linked_${linkSourcePanel}_${linkSourceCol}`;
          setColumnConfigs((prev) => {
            if (prev.some((c) => c.key === linkedKey)) return prev;
            return [
              ...prev,
              {
                key: linkedKey,
                visible: true,
                displayName: label,
                order: prev.length + 1,
              },
            ];
          });
          setLinkDisplayLabel("");
          setStatusMsg({
            type: "success",
            text: `Linked column '${label}' from ${srcPanel?.label || linkSourcePanel} into ${currentPanel.label}. Click Save to apply to users.`,
          });
        }
      } catch (err: any) {
        setStatusMsg({ type: "error", text: err.message || "Failed to link column." });
      }
    });
  };

  return (
    <div className="w-full space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#E9E7E1] dark:border-[#32363E]">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-[#4A6B82] dark:bg-[#6E94B0] text-[#F2F1ED] dark:text-[#1E2024]">
            <Columns3 className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#2C3036] dark:text-[#D6D9DE]">
              Report & Panel Column Settings
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Two-part Mode Toggle: Creation (Manual / Import) vs View (Table / Report) */}
          <div className="flex rounded-lg border border-slate-300 dark:border-slate-600 p-0.5 bg-slate-100 dark:bg-[#181A1E]">
            <button
              type="button"
              onClick={() => {
                setSettingMode("VIEW");
                loadRuleIntoEditor(selectedPanelKey, scope, targetKey, "VIEW");
              }}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition ${
                settingMode === "VIEW"
                  ? "bg-white dark:bg-[#26292E] text-[#3B5E78] dark:text-[#76A2C4] shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              View & Download
            </button>
            <button
              type="button"
              onClick={() => {
                setSettingMode("CREATION");
                loadRuleIntoEditor(selectedPanelKey, scope, targetKey, "CREATION");
              }}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition ${
                settingMode === "CREATION"
                  ? "bg-white dark:bg-[#26292E] text-[#3B5E78] dark:text-[#76A2C4] shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Panel & Import (Required)
            </button>
          </div>
          <RefreshButton label="Refresh" />
        </div>
      </div>

      {/* Auto-dismiss Toast Popup (3s) */}
      {statusMsg && (
        <div
          className={`fixed bottom-5 right-5 z-[9999] flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-2xl border animate-in fade-in slide-in-from-bottom-2 duration-150 ${
            statusMsg.type === "success"
              ? "bg-emerald-700 text-white border-emerald-800"
              : "bg-rose-700 text-white border-rose-800"
          }`}
        >
          {statusMsg.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Dropdown Selectors + Column Order / Display Name Editor */}
        <div className="lg:col-span-8 rounded-2xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F7F6F2] dark:bg-[#26292E] p-4 space-y-4">
          {/* Single-Choice Dropdowns (Unified View == Download) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                1. Select Module (Unified Table & Export)
              </label>
              <select
                value={selectedPanelKey}
                onChange={(e) => handlePanelChange(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#181A1E] text-slate-900 dark:text-slate-100"
              >
                {availablePanels.map((p) => (
                  <option key={p.panelKey} value={p.panelKey}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                2. Select Scope
              </label>
              <select
                value={scope}
                onChange={(e) => handleScopeChange(e.target.value as "GLOBAL" | "DESIGNATION" | "USER")}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#181A1E] text-slate-900 dark:text-slate-100"
              >
                <option value="GLOBAL">Global (All Employees)</option>
                <option value="DESIGNATION">Designation-wise</option>
                <option value="USER">User-wise (Individual)</option>
              </select>
            </div>
          </div>

          {scope !== "GLOBAL" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#868E9A] mb-1">
                  Search {scope === "DESIGNATION" ? "Designation" : "User"}
                </label>
                <input
                  type="text"
                  value={targetSearch}
                  onChange={(e) => setTargetSearch(e.target.value)}
                  placeholder="Type to filter dropdown..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F2F1ED] dark:bg-[#1E2024] text-[#2C3036] dark:text-[#D6D9DE]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#868E9A] mb-1">
                  4. Select {scope === "DESIGNATION" ? "Designation" : "Employee / User"}
                </label>
                <select
                  value={targetKey}
                  onChange={(e) => handleTargetChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F2F1ED] dark:bg-[#1E2024] text-[#2C3036] dark:text-[#D6D9DE]"
                >
                  {filteredTargetOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Column List with Search, Drag-and-Drop, Order #, and Custom Display Name */}
          <div className="space-y-2.5 pt-2 border-t border-[#E9E7E1] dark:border-[#32363E]">
            {/* Search Columns */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                value={columnSearch}
                onChange={(e) => setColumnSearch(e.target.value)}
                placeholder="Search columns by name or key (comma-separated for OR, e.g. state, phone)..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#181A1E] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#3B5E78]"
              />
            </div>

            {/* Cross-Panel Column Reuse (with Relation Lookup support, e.g. Reporting Head Name) */}
            <div className="p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#181A1E] space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-[#3B5E78] dark:text-[#76A2C4]" />
                  Use Column & Live Data from Another Panel
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  Supports live relation lookups (e.g. Owner Name & Reporting Head Name)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select
                  value={linkSourcePanel}
                  onChange={(e) => {
                    const nextP = e.target.value;
                    setLinkSourcePanel(nextP);
                    const firstCol = PANEL_COLUMN_CATALOG.find((p) => p.panelKey === nextP)?.columns[0]?.key || "";
                    setLinkSourceCol(firstCol);
                  }}
                  className="h-8 px-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] text-slate-900 dark:text-slate-100"
                >
                  {PANEL_COLUMN_CATALOG.filter((p) => p.panelKey !== selectedPanelKey).map((p) => (
                    <option key={p.panelKey} value={p.panelKey}>
                      From: {p.label}
                    </option>
                  ))}
                </select>
                <select
                  value={linkSourceCol}
                  onChange={(e) => setLinkSourceCol(e.target.value)}
                  className="h-8 px-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] text-slate-900 dark:text-slate-100"
                >
                  {(PANEL_COLUMN_CATALOG.find((p) => p.panelKey === linkSourcePanel)?.columns || []).map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label} ({c.key})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={linkDisplayLabel}
                  onChange={(e) => setLinkDisplayLabel(e.target.value)}
                  placeholder="Display name (optional)"
                  className="h-8 px-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleLinkCrossPanelColumn}
                  className="h-8 inline-flex items-center justify-center gap-1 px-3 text-xs font-bold rounded-lg bg-[#3B5E78] dark:bg-[#76A2C4] text-white dark:text-slate-950"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Link Column
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#868E9A]">
                Columns ({visibleCount} of {columnConfigs.length} enabled) — Changes apply only on Save
              </span>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setColumnConfigs((prev) => prev.map((c) => ({ ...c, visible: true })))
                  }
                  className="font-semibold text-[#4A6B82] dark:text-[#6E94B0] hover:underline"
                >
                  Enable All
                </button>
                <span className="text-[#6B7280]">|</span>
                <button
                  type="button"
                  onClick={() =>
                    setColumnConfigs(normalizeColumnConfigs(currentCatalog, null))
                  }
                  className="text-[#6B7280] dark:text-[#868E9A] hover:underline"
                >
                  Reset Defaults
                </button>
              </div>
            </div>

            <div className="max-h-[460px] overflow-y-auto space-y-1.5 pr-1">
              {filteredColumnConfigs.map((col) => {
                const idx = columnConfigs.findIndex((c) => c.key === col.key);
                const cat = currentCatalog.find((c) => c.key === col.key);
                return (
                  <div
                    key={col.key}
                    draggable
                    onDragStart={() => handleDragStart(idx)}
                    onDragOver={(e) => handleDragOver(e, idx)}
                    onDragEnd={handleDragEnd}
                    className={`flex items-center gap-2.5 p-2 rounded-xl border transition ${
                      draggedIdx === idx
                        ? "border-[#4A6B82] bg-[#E9E7E1] dark:bg-[#1E2024]"
                        : "border-[#E9E7E1] dark:border-[#32363E] bg-[#F2F1ED] dark:bg-[#1E2024]"
                    }`}
                  >
                    <span
                      className="cursor-grab text-[#6B7280] dark:text-[#868E9A] hover:text-[#2C3036]"
                      title="Drag to reorder"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>

                    <input
                      type="checkbox"
                      checked={col.visible}
                      onChange={() => handleToggleVisible(col.key)}
                      className="h-4 w-4 accent-[#4A6B82] rounded shrink-0"
                    />

                    <input
                      type="number"
                      min={1}
                      max={columnConfigs.length}
                      value={col.order}
                      onChange={(e) => handleOrderChange(col.key, e.target.value)}
                      title="Column Order / Position Number"
                      className="w-12 px-1.5 py-1 text-center font-mono text-xs rounded-lg border border-[#E9E7E1] dark:border-[#32363E] bg-[#F7F6F2] dark:bg-[#26292E] text-[#2C3036] dark:text-[#D6D9DE]"
                    />

                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#2C3036] dark:text-[#D6D9DE] truncate">
                          {cat?.label || col.key}
                        </div>
                        <div className="text-[10px] font-mono text-[#6B7280] dark:text-[#868E9A] truncate">
                          {col.key} • {cat?.category || "CUSTOM"}
                        </div>
                      </div>

                      <input
                        type="text"
                        value={col.displayName}
                        onChange={(e) => handleDisplayNameChange(col.key, e.target.value)}
                        placeholder="Custom Display Name..."
                        className="w-full px-2.5 py-1 text-xs rounded-lg border border-[#E9E7E1] dark:border-[#32363E] bg-[#F7F6F2] dark:bg-[#26292E] text-[#2C3036] dark:text-[#D6D9DE]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E9E7E1] dark:border-[#32363E] flex justify-end">
            <button
              type="button"
              disabled={isPending}
              onClick={handleSaveRule}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-[#4A6B82] dark:bg-[#6E94B0] text-[#F2F1ED] dark:text-[#1E2024] disabled:opacity-50 transition"
            >
              <Save className="w-4 h-4" />
              {isPending ? "Saving & Applying..." : `Save ${scope} & Overwrite Active Columns`}
            </button>
          </div>
        </div>

        {/* Right: Independent Saved Templates */}
        <div className="lg:col-span-4 rounded-2xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F7F6F2] dark:bg-[#26292E] p-4 space-y-3">
          <div className="pb-2 border-b border-[#E9E7E1] dark:border-[#32363E]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#868E9A]">
              Saved Templates for {currentPanel.label} ({panelRules.length})
            </h3>
            <p className="text-[10px] text-[#6B7280] dark:text-[#868E9A] mt-0.5">
              Click Load to inspect or re-apply any scope anytime.
            </p>
          </div>

          {panelRules.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#6B7280] dark:text-[#868E9A] border border-dashed border-[#E9E7E1] dark:border-[#32363E] rounded-xl">
              No templates saved yet for this panel/report.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {panelRules.map((rule) => {
                const items = normalizeColumnConfigs(currentCatalog, rule.visibleColumns);
                const enabled = items.filter((i) => i.visible);
                return (
                  <div
                    key={rule.id}
                    className="p-3 rounded-xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F2F1ED] dark:bg-[#1E2024] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#4A6B82]/15 text-[#4A6B82] dark:bg-[#6E94B0]/20 dark:text-[#6E94B0] uppercase">
                          {rule.scope}
                        </span>
                        <span className="text-xs font-bold text-[#2C3036] dark:text-[#D6D9DE] truncate">
                          {rule.targetLabel || rule.targetKey}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setScope(rule.scope);
                            setTargetKey(rule.targetKey);
                            setColumnConfigs(items);
                          }}
                          className="px-2 py-0.5 text-[10px] font-semibold rounded bg-[#4A6B82]/15 text-[#4A6B82] dark:text-[#6E94B0]"
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(rule.id)}
                          className="p-1 text-[#6B7280] hover:text-[#2C3036] dark:text-[#868E9A]"
                          title="Delete Template"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="text-[10px] text-[#6B7280] dark:text-[#868E9A]">
                      {enabled.length} enabled:{" "}
                      {enabled
                        .slice(0, 6)
                        .map((e) => `${e.order}. ${e.displayName}`)
                        .join(", ")}
                      {enabled.length > 6 ? ` +${enabled.length - 6} more` : ""}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
