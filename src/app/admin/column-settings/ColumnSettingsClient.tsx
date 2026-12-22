"use client";

import React, { useState, useMemo, useTransition } from "react";
import {
  Columns3,
  Globe,
  Briefcase,
  User,
  Save,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Database,
  Layers,
  ArrowRight,
} from "lucide-react";
import {
  PANEL_COLUMN_CATALOG,
  getDefaultVisibleColumns,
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
}

export default function ColumnSettingsClient({
  initialRules,
  employees,
  designationOptions,
}: ColumnSettingsClientProps) {
  const [rules, setRules] = useState(initialRules);
  const [selectedPanelKey, setSelectedPanelKey] = useState(PANEL_COLUMN_CATALOG[0].panelKey);
  const [scope, setScope] = useState<"GLOBAL" | "DESIGNATION" | "USER">("GLOBAL");
  const [targetKey, setTargetKey] = useState("GLOBAL");
  const [selectedColumns, setSelectedColumns] = useState<string[]>(
    getDefaultVisibleColumns(PANEL_COLUMN_CATALOG[0].panelKey)
  );
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const currentPanel = useMemo(
    () => PANEL_COLUMN_CATALOG.find((p) => p.panelKey === selectedPanelKey) || PANEL_COLUMN_CATALOG[0],
    [selectedPanelKey]
  );

  const designations = useMemo(() => {
    if (designationOptions.length > 0) {
      return designationOptions.map((d) => d.value);
    }
    return Array.from(new Set(employees.map((e) => e.designation).filter(Boolean))).sort();
  }, [designationOptions, employees]);

  const userTargets = useMemo(() => {
    return employees.filter((e) => e.userId);
  }, [employees]);

  // Load existing rule columns when panel/scope/target changes
  const loadRuleIntoEditor = (
    pKey: string,
    sc: "GLOBAL" | "DESIGNATION" | "USER",
    tKey: string
  ) => {
    const existing = rules.find(
      (r) => r.panelKey === pKey && r.scope === sc && r.targetKey === tKey
    );
    if (existing && Array.isArray(existing.visibleColumns)) {
      setSelectedColumns(existing.visibleColumns);
    } else {
      setSelectedColumns(getDefaultVisibleColumns(pKey));
    }
  };

  const handlePanelChange = (pKey: string) => {
    setSelectedPanelKey(pKey);
    const tKey =
      scope === "GLOBAL"
        ? "GLOBAL"
        : scope === "DESIGNATION"
        ? designations[0] || ""
        : userTargets[0]?.userId || "";
    setTargetKey(tKey);
    loadRuleIntoEditor(pKey, scope, tKey);
  };

  const handleScopeChange = (newScope: "GLOBAL" | "DESIGNATION" | "USER") => {
    setScope(newScope);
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

  const toggleColumn = (colKey: string) => {
    setSelectedColumns((prev) =>
      prev.includes(colKey) ? prev.filter((k) => k !== colKey) : [...prev, colKey]
    );
  };

  const handleSaveRule = () => {
    if (scope !== "GLOBAL" && !targetKey) {
      setStatusMsg({ type: "error", text: "Please select a target Designation or User." });
      return;
    }

    const empMatch = userTargets.find((e) => e.userId === targetKey);
    const targetLabel =
      scope === "GLOBAL"
        ? "Global Default (All Employees)"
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
          visibleColumns: selectedColumns,
        });
        if (res.success && res.rule) {
          setRules((prev) => {
            const filtered = prev.filter((r) => r.id !== res.rule.id);
            return [res.rule, ...filtered];
          });
          setStatusMsg({
            type: "success",
            text: `Saved ${scope} column rule for ${currentPanel.label} (${selectedColumns.length} columns enabled).`,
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
        setStatusMsg({ type: "success", text: "Column rule removed." });
      } catch (err: any) {
        setStatusMsg({ type: "error", text: err.message || "Failed to delete rule." });
      }
    });
  };

  const panelRules = useMemo(
    () => rules.filter((r) => r.panelKey === selectedPanelKey),
    [rules, selectedPanelKey]
  );

  return (
    <div className="w-full space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-gradient-to-tr from-indigo-600 to-rose-500 text-white shadow-md">
            <Columns3 className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
              Report & Panel Column Settings
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure default & allowed columns across panels and reports with User-wise, Designation-wise, and Global priority.
            </p>
          </div>
        </div>
        <RefreshButton label="Refresh" />
      </div>

      {/* Priority Order Banner */}
      <div className="p-3 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/20 flex flex-wrap items-center gap-2 text-xs text-indigo-900 dark:text-indigo-200">
        <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
        <span className="font-bold">Resolution Priority Order:</span>
        <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 font-semibold">
          1. User-wise Override
        </span>
        <ArrowRight className="w-3.5 h-3.5 text-indigo-400" />
        <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 font-semibold">
          2. Designation-wise Default
        </span>
        <ArrowRight className="w-3.5 h-3.5 text-indigo-400" />
        <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 font-semibold">
          3. Global Default (All Employees)
        </span>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center gap-2 p-3 rounded-xl text-xs font-medium border ${
            statusMsg.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
              : "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"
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
        {/* Left: Panel Selector + Scope Editor */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-4 shadow-xs">
          {/* Panel Selector */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-500" />
              1. Select Panel or Report
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PANEL_COLUMN_CATALOG.map((panel) => (
                <button
                  key={panel.panelKey}
                  type="button"
                  onClick={() => handlePanelChange(panel.panelKey)}
                  className={`text-left p-2.5 rounded-xl border transition ${
                    selectedPanelKey === panel.panelKey
                      ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-400 dark:border-indigo-700 text-indigo-900 dark:text-indigo-100"
                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="text-xs font-bold">{panel.label}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{panel.description}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Scope Selector */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              2. Select Rule Scope
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleScopeChange("GLOBAL")}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition ${
                  scope === "GLOBAL"
                    ? "bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-600"
                    : "bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                Global
              </button>
              <button
                type="button"
                onClick={() => handleScopeChange("DESIGNATION")}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition ${
                  scope === "DESIGNATION"
                    ? "bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-600"
                    : "bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                Designation-wise
              </button>
              <button
                type="button"
                onClick={() => handleScopeChange("USER")}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition ${
                  scope === "USER"
                    ? "bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-600"
                    : "bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                }`}
              >
                <User className="w-3.5 h-3.5" />
                User-wise
              </button>
            </div>

            {scope === "DESIGNATION" && (
              <select
                value={targetKey}
                onChange={(e) => handleTargetChange(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {designations.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}

            {scope === "USER" && (
              <select
                value={targetKey}
                onChange={(e) => handleTargetChange(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {userTargets.map((emp) => (
                  <option key={emp.userId} value={emp.userId}>
                    {emp.name} ({emp.empCode}) — {emp.designation}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Column Checkboxes */}
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                3. Visible Columns ({selectedColumns.length} selected)
              </label>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setSelectedColumns(currentPanel.columns.map((c) => c.key))}
                  className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
                >
                  Select All
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedColumns(getDefaultVisibleColumns(selectedPanelKey))}
                  className="text-slate-500 hover:underline"
                >
                  Reset Defaults
                </button>
              </div>
            </div>

            {/* Business Columns */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Business Columns
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {currentPanel.columns
                  .filter((c) => c.category === "BUSINESS")
                  .map((col) => {
                    const checked = selectedColumns.includes(col.key);
                    return (
                      <label
                        key={col.key}
                        className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer transition select-none ${
                          checked
                            ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-800 text-indigo-900 dark:text-indigo-100 font-semibold"
                            : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleColumn(col.key)}
                          className="rounded text-indigo-600 h-3.5 w-3.5"
                        />
                        <span>{col.label}</span>
                      </label>
                    );
                  })}
              </div>
            </div>

            {/* System & Audit Columns */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                <Database className="w-3 h-3" />
                System & Audit Columns
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {currentPanel.columns
                  .filter((c) => c.category === "SYSTEM")
                  .map((col) => {
                    const checked = selectedColumns.includes(col.key);
                    return (
                      <label
                        key={col.key}
                        className={`flex items-start gap-2 p-2 rounded-xl border text-xs cursor-pointer transition select-none ${
                          checked
                            ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-800 text-indigo-900 dark:text-indigo-100 font-semibold"
                            : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleColumn(col.key)}
                          className="rounded text-indigo-600 h-3.5 w-3.5 mt-0.5"
                        />
                        <div>
                          <div>{col.label}</div>
                          {col.description && (
                            <div className="text-[10px] font-normal text-slate-400">
                              {col.description}
                            </div>
                          )}
                        </div>
                      </label>
                    );
                  })}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
            <button
              type="button"
              disabled={isPending}
              onClick={handleSaveRule}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20 disabled:opacity-50 transition"
            >
              <Save className="w-4 h-4" />
              {isPending ? "Saving..." : "Save Column Rule"}
            </button>
          </div>
        </div>

        {/* Right: Configured Rules List */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Active Rules for {currentPanel.label} ({panelRules.length})
            </h3>
          </div>

          {panelRules.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              No custom rules saved for this panel yet. Built-in defaults are active.
            </div>
          ) : (
            <div className="space-y-2.5">
              {panelRules.map((rule) => (
                <div
                  key={rule.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                          rule.scope === "USER"
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                            : rule.scope === "DESIGNATION"
                            ? "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                            : "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                        }`}
                      >
                        {rule.scope}
                      </span>
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {rule.targetLabel || rule.targetKey}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteRule(rule.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                      title="Delete Rule"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {Array.isArray(rule.visibleColumns) &&
                      rule.visibleColumns.map((colKey: string) => {
                        const colDef = currentPanel.columns.find((c) => c.key === colKey);
                        return (
                          <span
                            key={colKey}
                            className={`text-[10px] px-1.5 py-0.5 rounded border ${
                              colDef?.category === "SYSTEM"
                                ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-mono"
                                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                            }`}
                          >
                            {colDef?.label || colKey}
                          </span>
                        );
                      })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
