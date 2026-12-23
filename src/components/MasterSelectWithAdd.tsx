"use client";

import React, { useState } from "react";
import { Plus, Check, X } from "lucide-react";

export interface MasterOptionItem {
  id: string;
  label: string;
  value: string;
}

interface MasterSelectWithAddProps {
  label: string;
  category: "DESIGNATION" | "DEPARTMENT" | "TERRITORY_ZONE" | "CLIENT_TYPE";
  value: string;
  onChange: (value: string, option?: MasterOptionItem) => void;
  options: MasterOptionItem[];
  onOptionAdded: (newOption: MasterOptionItem) => void;
  canAdd: boolean;
  required?: boolean;
  placeholder?: string;
  className?: string;
}

export default function MasterSelectWithAdd({
  label,
  category,
  value,
  onChange,
  options,
  onOptionAdded,
  canAdd,
  required = false,
  placeholder = "-- Select --",
  className = "",
}: MasterSelectWithAddProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === "__ADD_NEW__") {
      if (canAdd) {
        setErrMsg(null);
        setNewLabel("");
        setAddOpen(true);
      }
      return;
    }
    const matched = options.find((o) => o.value === val);
    onChange(val, matched);
  };

  const handleCreate = async () => {
    if (!newLabel.trim()) {
      setErrMsg("Name is required.");
      return;
    }
    setSaving(true);
    setErrMsg(null);
    try {
      const res = await fetch("/api/master-picklists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          label: newLabel.trim(),
          value: newLabel.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrMsg(data.error || "Failed to add item.");
        return;
      }
      if (data.option) {
        const created: MasterOptionItem = {
          id: data.option.id,
          label: data.option.label,
          value: data.option.value,
        };
        onOptionAdded(created);
        onChange(created.value, created);
        setAddOpen(false);
        setNewLabel("");
      }
    } catch (err: any) {
      setErrMsg(err.message || "Request failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative space-y-1">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-semibold text-[#2C3036] dark:text-[#D6D9DE]">
          {label} {required && <span className="text-[#4A6B82] dark:text-[#6E94B0]">*</span>}
        </label>
        {canAdd && (
          <button
            type="button"
            onClick={() => {
              setErrMsg(null);
              setNewLabel("");
              setAddOpen((prev) => !prev);
            }}
            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#4A6B82] dark:text-[#6E94B0] hover:underline"
          >
            <Plus className="w-3 h-3" />
            Add New
          </button>
        )}
      </div>

      <select
        required={required}
        value={value}
        onChange={handleSelectChange}
        className={`w-full text-xs rounded-lg border border-[#E9E7E1] dark:border-[#32363E] bg-[#F2F1ED] dark:bg-[#1E2024] text-[#2C3036] dark:text-[#D6D9DE] px-3 py-2 focus:outline-none focus:ring-1 focus:ring-[#4A6B82] ${className}`}
      >
        <option value="">{placeholder}</option>
        {options.map((opt) => (
          <option key={opt.id} value={opt.value}>
            {opt.label}
          </option>
        ))}
        {canAdd && <option value="__ADD_NEW__">+ Add New {label}...</option>}
      </select>

      {/* Compact Inline Add New Popover */}
      {addOpen && canAdd && (
        <div className="mt-1.5 p-2.5 rounded-xl border border-[#4A6B82]/40 dark:border-[#6E94B0]/40 bg-[#E9E7E1] dark:bg-[#26292E] space-y-2 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#2C3036] dark:text-[#D6D9DE]">
              New {label}
            </span>
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="text-[#6B7280] dark:text-[#868E9A] hover:text-[#2C3036]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {errMsg && (
            <div className="text-[10px] text-[#4A6B82] dark:text-[#6E94B0] font-semibold">
              {errMsg}
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder={`Enter ${label} name...`}
              className="flex-1 text-xs rounded-lg border border-[#D4D1C8] dark:border-[#3A3E47] bg-[#F2F1ED] dark:bg-[#1E2024] text-[#2C3036] dark:text-[#D6D9DE] px-2.5 py-1.5 focus:outline-none"
            />
            <button
              type="button"
              disabled={saving}
              onClick={handleCreate}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[#4A6B82] dark:bg-[#6E94B0] text-[#F2F1ED] dark:text-[#1E2024] disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              {saving ? "..." : "Save"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
