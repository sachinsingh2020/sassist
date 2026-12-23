"use client";

import React, { useState, useMemo, useTransition } from "react";
import {
  Columns3,
  Save,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  GripVertical,
} from "lucide-react";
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
  const [viewTypeFilter, setViewTypeFilter] = useState<"PANEL" | "REPORT">("PANEL");
  const [selectedPanelKey, setSelectedPanelKey] = useState("EMPLOYEE_MASTER");
  const [scope, setScope] = useState<"GLOBAL" | "DESIGNATION" | "USER">("GLOBAL");
  const [targetKey, setTargetKey] = useState("GLOBAL");
  const [targetSearch, setTargetSearch] = useState("");
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);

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

  const availablePanels = useMemo(
    () => PANEL_COLUMN_CATALOG.filter((p) => p.viewType === viewTypeFilter),
    [viewTypeFilter]
  );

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

  const loadRuleIntoEditor = (
    pKey: string,
    sc: "GLOBAL" | "DESIGNATION" | "USER",
    tKey: string
  ) => {
    const existing = rules.find(
      (r) => r.panelKey === pKey && r.scope === sc && r.targetKey === tKey
    );
    setColumnConfigs(normalizeColumnConfigs(getCatalogForPanel(pKey), existing?.visibleColumns));
  };

  const handleViewTypeChange = (vt: "PANEL" | "REPORT") => {
    setViewTypeFilter(vt);
    const firstPanel = PANEL_COLUMN_CATALOG.find((p) => p.viewType === vt);
    if (firstPanel) {
      setSelectedPanelKey(firstPanel.panelKey);
      loadRuleIntoEditor(firstPanel.panelKey, scope, targetKey);
    }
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
          panelKey: selectedPanelKey,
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

  return (
    <div className="w-full space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E9E7E1] dark:border-[#32363E]">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-[#4A6B82] dark:bg-[#6E94B0] text-[#F2F1ED] dark:text-[#1E2024]">
            <Columns3 className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#2C3036] dark:text-[#D6D9DE]">
              Report & Panel Column Settings
            </h1>
            <p className="text-xs text-[#6B7280] dark:text-[#868E9A]">
              Configure visible columns, custom display names, and drag-and-drop sequence independently for Global, Designation, or User.
            </p>
          </div>
        </div>
        <RefreshButton label="Refresh" />
      </div>

      {/* No Priority Order / Overwrite Behavior Notice */}
      <div className="p-3 rounded-xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#E9E7E1]/70 dark:bg-[#26292E] flex items-center gap-2 text-xs text-[#2C3036] dark:text-[#D6D9DE]">
        <ShieldCheck className="w-4 h-4 text-[#4A6B82] dark:text-[#6E94B0] shrink-0" />
        <span>
          <strong>Overwrite Model (No Priority Hierarchy):</strong> Saving <strong>Global</strong> overwrites all employees; saving <strong>Designation-wise</strong> overwrites that designation; saving <strong>User-wise</strong> overwrites that user. All saved templates stay stored independently and can be re-applied anytime.
        </span>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 p-3 rounded-xl text-xs font-medium border border-[#4A6B82]/30 bg-[#E9E7E1] dark:bg-[#26292E] text-[#2C3036] dark:text-[#D6D9DE]">
          {statusMsg.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-[#4A6B82] dark:text-[#6E94B0] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#4A6B82] dark:text-[#6E94B0] shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Dropdown Selectors + Column Order / Display Name Editor */}
        <div className="lg:col-span-8 rounded-2xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F7F6F2] dark:bg-[#26292E] p-4 space-y-4">
          {/* Single-Choice Dropdowns */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#868E9A] mb-1">
                1. Target View Type
              </label>
              <select
                value={viewTypeFilter}
                onChange={(e) => handleViewTypeChange(e.target.value as "PANEL" | "REPORT")}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F2F1ED] dark:bg-[#1E2024] text-[#2C3036] dark:text-[#D6D9DE]"
              >
                <option value="PANEL">Panel (UI Table)</option>
                <option value="REPORT">Report (Export & Analytics)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#868E9A] mb-1">
                2. Select {viewTypeFilter === "PANEL" ? "Panel" : "Report"}
              </label>
              <select
                value={selectedPanelKey}
                onChange={(e) => handlePanelChange(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F2F1ED] dark:bg-[#1E2024] text-[#2C3036] dark:text-[#D6D9DE]"
              >
                {availablePanels.map((p) => (
                  <option key={p.panelKey} value={p.panelKey}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#868E9A] mb-1">
                3. Select Scope
              </label>
              <select
                value={scope}
                onChange={(e) => handleScopeChange(e.target.value as "GLOBAL" | "DESIGNATION" | "USER")}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F2F1ED] dark:bg-[#1E2024] text-[#2C3036] dark:text-[#D6D9DE]"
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

          {/* Column List with Drag-and-Drop, Order #, and Custom Display Name */}
          <div className="space-y-2 pt-2 border-t border-[#E9E7E1] dark:border-[#32363E]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#868E9A]">
                Columns ({visibleCount} of {columnConfigs.length} enabled) — Drag rows or edit Pos #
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
              {columnConfigs.map((col, idx) => {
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
