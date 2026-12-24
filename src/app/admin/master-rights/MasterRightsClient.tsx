"use client";

import React, { useState, useMemo, useTransition } from "react";
import { KeyRound, Save, Trash2, CheckCircle2, AlertCircle } from "lucide-react";
import { upsertMasterRights, deleteMasterRights } from "@/actions/masterRights";
import RefreshButton from "@/components/RefreshButton";

interface MasterRightsClientProps {
  initialRights: any[];
  employees: any[];
  designationOptions: Array<{ id: string; label: string; value: string }>;
}

const PORTAL_ROLES = [
  { label: "Super Admin", value: "SUPER_ADMIN" },
  { label: "Area Sales Manager", value: "AREA_SALES_MANAGER" },
  { label: "Sales Representative", value: "SALES_REP" },
  { label: "Distributor", value: "DISTRIBUTOR" },
  { label: "Retailer", value: "RETAILER" },
  { label: "Promoter", value: "PROMOTER" },
];

export default function MasterRightsClient({
  initialRights,
  employees,
  designationOptions,
}: MasterRightsClientProps) {
  const [rightsList, setRightsList] = useState(initialRights);
  const [scope, setScope] = useState<"ROLE" | "DESIGNATION" | "USER">("ROLE");
  const [targetKey, setTargetKey] = useState("AREA_SALES_MANAGER");
  const [targetSearch, setTargetSearch] = useState("");
  const [canAddDepartment, setCanAddDepartment] = useState(false);
  const [canAddDesignation, setCanAddDesignation] = useState(false);
  const [canAddTerritory, setCanAddTerritory] = useState(false);
  const [canAddClientType, setCanAddClientType] = useState(false);
  const [canAddAddress, setCanAddAddress] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const designations = useMemo(() => {
    if (designationOptions.length > 0) return designationOptions.map((d) => d.value);
    return Array.from(new Set(employees.map((e) => e.designation).filter(Boolean))).sort();
  }, [designationOptions, employees]);

  const userTargets = useMemo(() => {
    return employees.filter((e) => e.userId);
  }, [employees]);

  const loadIntoForm = (sc: "ROLE" | "DESIGNATION" | "USER", tKey: string) => {
    const existing = rightsList.find((r) => r.scope === sc && r.targetKey === tKey);
    if (existing) {
      setCanAddDepartment(existing.canAddDepartment);
      setCanAddDesignation(existing.canAddDesignation);
      setCanAddTerritory(existing.canAddTerritory);
      setCanAddClientType(existing.canAddClientType);
      setCanAddAddress(Boolean(existing.canAddAddress));
    } else {
      const isAdmin = sc === "ROLE" && tKey === "SUPER_ADMIN";
      setCanAddDepartment(isAdmin);
      setCanAddDesignation(isAdmin);
      setCanAddTerritory(isAdmin);
      setCanAddClientType(isAdmin);
      setCanAddAddress(isAdmin);
    }
  };

  const handleScopeChange = (newScope: "ROLE" | "DESIGNATION" | "USER") => {
    setScope(newScope);
    setTargetSearch("");
    const nextKey =
      newScope === "ROLE"
        ? "AREA_SALES_MANAGER"
        : newScope === "DESIGNATION"
        ? designations[0] || ""
        : userTargets[0]?.userId || "";
    setTargetKey(nextKey);
    loadIntoForm(newScope, nextKey);
  };

  const handleTargetChange = (newTarget: string) => {
    setTargetKey(newTarget);
    loadIntoForm(scope, newTarget);
  };

  const handleSave = () => {
    if (!targetKey) {
      setStatusMsg({ type: "error", text: "Please select a target Role, Designation, or User." });
      return;
    }

    let targetLabel = targetKey;
    if (scope === "ROLE") {
      targetLabel = PORTAL_ROLES.find((r) => r.value === targetKey)?.label || targetKey;
    } else if (scope === "USER") {
      const emp = userTargets.find((e) => e.userId === targetKey);
      targetLabel = emp ? `${emp.name} (${emp.empCode})` : targetKey;
    }

    startTransition(async () => {
      try {
        const res = await upsertMasterRights({
          scope,
          targetKey,
          targetLabel,
          canAddDepartment,
          canAddDesignation,
          canAddTerritory,
          canAddClientType,
          canAddAddress,
        });
        if (res.success && res.rule) {
          setRightsList((prev) => {
            const filtered = prev.filter((r) => r.id !== res.rule.id);
            return [res.rule, ...filtered];
          });
          setStatusMsg({
            type: "success",
            text: `Saved Master Add Rights for ${scope}: ${targetLabel}.`,
          });
        }
      } catch (err: any) {
        setStatusMsg({ type: "error", text: err.message || "Failed to save rights." });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      await deleteMasterRights(id);
      setRightsList((prev) => prev.filter((r) => r.id !== id));
      setStatusMsg({ type: "success", text: "Master rights rule deleted." });
    });
  };

  const filteredTargets = useMemo(() => {
    const q = targetSearch.toLowerCase().trim();
    if (scope === "ROLE") {
      return PORTAL_ROLES.filter((r) => r.label.toLowerCase().includes(q));
    }
    if (scope === "DESIGNATION") {
      return designations
        .filter((d) => d.toLowerCase().includes(q))
        .map((d) => ({ label: d, value: d }));
    }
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
  }, [scope, targetSearch, designations, userTargets]);

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E9E7E1] dark:border-[#32363E]">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-[#4A6B82] dark:bg-[#6E94B0] text-[#F2F1ED] dark:text-[#1E2024]">
            <KeyRound className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#2C3036] dark:text-[#D6D9DE]">
              Access & Master Rights Management
            </h1>
            <p className="text-xs text-[#6B7280] dark:text-[#868E9A]">
              Control who can use the inline + Add New option on master dropdowns (Department, Designation, Territory, Client Type).
            </p>
          </div>
        </div>
        <RefreshButton label="Refresh" />
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 p-3 rounded-xl text-xs font-medium border border-[#4A6B82]/30 bg-[#E9E7E1] dark:bg-[#26292E] text-[#2C3036] dark:text-[#D6D9DE]">
          {statusMsg.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-[#4A6B82] dark:text-[#6E94B0]" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#4A6B82] dark:text-[#6E94B0]" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Dropdown Configurator */}
        <div className="lg:col-span-6 rounded-2xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F7F6F2] dark:bg-[#26292E] p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#868E9A] mb-1">
                1. Assign By Scope
              </label>
              <select
                value={scope}
                onChange={(e) => handleScopeChange(e.target.value as any)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F2F1ED] dark:bg-[#1E2024] text-[#2C3036] dark:text-[#D6D9DE]"
              >
                <option value="ROLE">Role-wise</option>
                <option value="DESIGNATION">Designation-wise</option>
                <option value="USER">Individual User</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#868E9A] mb-1">
                2. Filter Target
              </label>
              <input
                type="text"
                value={targetSearch}
                onChange={(e) => setTargetSearch(e.target.value)}
                placeholder="Search target..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F2F1ED] dark:bg-[#1E2024] text-[#2C3036] dark:text-[#D6D9DE]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#868E9A] mb-1">
              3. Select {scope === "ROLE" ? "Role" : scope === "DESIGNATION" ? "Designation" : "Employee / User"}
            </label>
            <select
              value={targetKey}
              onChange={(e) => handleTargetChange(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F2F1ED] dark:bg-[#1E2024] text-[#2C3036] dark:text-[#D6D9DE]"
            >
              {filteredTargets.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#E9E7E1] dark:border-[#32363E]">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#868E9A]">
              4. Master + Add New Permissions
            </label>

            {[
              {
                key: "dept",
                label: "Add New Department",
                code: "can_add_department",
                checked: canAddDepartment,
                setter: setCanAddDepartment,
              },
              {
                key: "desig",
                label: "Add New Designation",
                code: "can_add_designation",
                checked: canAddDesignation,
                setter: setCanAddDesignation,
              },
              {
                key: "terr",
                label: "Add New Branch / Territory",
                code: "can_add_territory",
                checked: canAddTerritory,
                setter: setCanAddTerritory,
              },
              {
                key: "client",
                label: "Add New Client Type",
                code: "can_add_client_type",
                checked: canAddClientType,
                setter: setCanAddClientType,
              },
              {
                key: "address",
                label: "Add New Address Entry",
                code: "can_add_address",
                checked: canAddAddress,
                setter: setCanAddAddress,
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between p-3 rounded-xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F2F1ED] dark:bg-[#1E2024] cursor-pointer"
              >
                <div>
                  <div className="text-xs font-semibold text-[#2C3036] dark:text-[#D6D9DE]">
                    {item.label}
                  </div>
                  <div className="text-[10px] font-mono text-[#6B7280] dark:text-[#868E9A]">
                    {item.code}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.setter(e.target.checked)}
                  className="h-4 w-4 accent-[#4A6B82] rounded"
                />
              </label>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={isPending}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-[#4A6B82] dark:bg-[#6E94B0] text-[#F2F1ED] dark:text-[#1E2024] disabled:opacity-50 transition"
            >
              <Save className="w-4 h-4" />
              {isPending ? "Saving..." : "Save Master Rights"}
            </button>
          </div>
        </div>

        {/* Right: Configured Rules */}
        <div className="lg:col-span-6 rounded-2xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F7F6F2] dark:bg-[#26292E] p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#868E9A] pb-2 border-b border-[#E9E7E1] dark:border-[#32363E]">
            Saved Master Access Rules ({rightsList.length})
          </h3>

          {rightsList.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#6B7280] dark:text-[#868E9A] border border-dashed border-[#E9E7E1] dark:border-[#32363E] rounded-xl">
              No custom master-add rules configured yet. Only Super Admin has + Add New rights by default.
            </div>
          ) : (
            <div className="space-y-2.5">
              {rightsList.map((rule) => (
                <div
                  key={rule.id}
                  className="p-3 rounded-xl border border-[#E9E7E1] dark:border-[#32363E] bg-[#F2F1ED] dark:bg-[#1E2024] space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#4A6B82]/15 text-[#4A6B82] dark:bg-[#6E94B0]/20 dark:text-[#6E94B0] uppercase">
                        {rule.scope}
                      </span>
                      <span className="text-xs font-bold text-[#2C3036] dark:text-[#D6D9DE]">
                        {rule.targetLabel || rule.targetKey}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(rule.id)}
                      className="p-1 text-[#6B7280] hover:text-[#2C3036] dark:text-[#868E9A] dark:hover:text-[#D6D9DE]"
                      title="Delete Rule"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    <span className={`px-2 py-0.5 rounded ${rule.canAddDepartment ? "bg-[#4A6B82]/15 text-[#4A6B82] dark:text-[#6E94B0] font-semibold" : "bg-[#E9E7E1] dark:bg-[#26292E] text-[#6B7280] line-through"}`}>
                      Department
                    </span>
                    <span className={`px-2 py-0.5 rounded ${rule.canAddDesignation ? "bg-[#4A6B82]/15 text-[#4A6B82] dark:text-[#6E94B0] font-semibold" : "bg-[#E9E7E1] dark:bg-[#26292E] text-[#6B7280] line-through"}`}>
                      Designation
                    </span>
                    <span className={`px-2 py-0.5 rounded ${rule.canAddTerritory ? "bg-[#4A6B82]/15 text-[#4A6B82] dark:text-[#6E94B0] font-semibold" : "bg-[#E9E7E1] dark:bg-[#26292E] text-[#6B7280] line-through"}`}>
                      Territory
                    </span>
                    <span className={`px-2 py-0.5 rounded ${rule.canAddClientType ? "bg-[#4A6B82]/15 text-[#4A6B82] dark:text-[#6E94B0] font-semibold" : "bg-[#E9E7E1] dark:bg-[#26292E] text-[#6B7280] line-through"}`}>
                      Client Type
                    </span>
                    <span className={`px-2 py-0.5 rounded ${rule.canAddAddress ? "bg-[#4A6B82]/15 text-[#4A6B82] dark:text-[#6E94B0] font-semibold" : "bg-[#E9E7E1] dark:bg-[#26292E] text-[#6B7280] line-through"}`}>
                      Address
                    </span>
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
