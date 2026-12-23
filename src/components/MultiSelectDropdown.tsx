"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { ChevronDown, Search, X, Check } from "lucide-react";

export interface MultiSelectOption {
  label: string;
  value: string;
}

interface MultiSelectDropdownProps {
  label: string;
  options: MultiSelectOption[];
  selectedValues: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
}

export default function MultiSelectDropdown({
  label,
  options,
  selectedValues,
  onChange,
  placeholder = "All",
}: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Comma-separated OR search inside dropdown
  const filteredOptions = useMemo(() => {
    const raw = search.trim();
    if (!raw) return options;
    const terms = raw
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (terms.length === 0) return options;

    return options.filter((opt) => {
      const lbl = opt.label.toLowerCase();
      const val = opt.value.toLowerCase();
      return terms.some((t) => lbl.includes(t) || val.includes(t));
    });
  }, [options, search]);

  const toggleValue = (val: string) => {
    if (selectedValues.includes(val)) {
      onChange(selectedValues.filter((v) => v !== val));
    } else {
      onChange([...selectedValues, val]);
    }
  };

  const handleSelectAllFiltered = () => {
    const merged = new Set([...selectedValues, ...filteredOptions.map((o) => o.value)]);
    onChange(Array.from(merged));
  };

  const handleClear = () => {
    onChange([]);
  };

  return (
    <div ref={containerRef} className="relative space-y-1">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
          {label}
        </label>
        {selectedValues.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:underline"
          >
            Clear ({selectedValues.length})
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#181A1E] text-slate-900 dark:text-slate-100 hover:border-slate-400 transition"
      >
        <span className="truncate text-left">
          {selectedValues.length === 0
            ? `${placeholder} ${label}s`
            : selectedValues.length === 1
            ? options.find((o) => o.value === selectedValues[0])?.label || selectedValues[0]
            : `${selectedValues.length} selected`}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {/* Selected tags preview */}
      {selectedValues.length > 0 && (
        <div className="flex flex-wrap gap-1 pt-0.5">
          {selectedValues.slice(0, 3).map((val) => {
            const lbl = options.find((o) => o.value === val)?.label || val;
            return (
              <span
                key={val}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#3B5E78]/15 dark:bg-[#76A2C4]/20 text-[#3B5E78] dark:text-[#76A2C4] text-[10px] font-semibold"
              >
                <span className="truncate max-w-[110px]">{lbl}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleValue(val);
                  }}
                  className="hover:text-rose-600"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            );
          })}
          {selectedValues.length > 3 && (
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 px-1">
              +{selectedValues.length - 3} more
            </span>
          )}
        </div>
      )}

      {open && (
        <div className="absolute left-0 right-0 mt-1 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] shadow-xl z-50 p-2 space-y-2">
          {/* Live Search Bar supporting comma-separated OR search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search (e.g. delhi, agra)..."
              className="w-full pl-8 pr-2 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#181A1E] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#3B5E78]"
            />
          </div>

          <div className="flex items-center justify-between text-[10px] px-1">
            <button
              type="button"
              onClick={handleSelectAllFiltered}
              className="font-semibold text-[#3B5E78] dark:text-[#76A2C4] hover:underline"
            >
              Select All ({filteredOptions.length})
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="text-slate-600 dark:text-slate-400 hover:underline"
            >
              Clear All
            </button>
          </div>

          <div className="max-h-44 overflow-y-auto space-y-0.5 pr-0.5">
            {filteredOptions.length === 0 ? (
              <div className="py-3 text-center text-[11px] text-slate-500">No matching options</div>
            ) : (
              filteredOptions.map((opt) => {
                const isChecked = selectedValues.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    onClick={() => toggleValue(opt.value)}
                    className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer select-none transition ${
                      isChecked
                        ? "bg-[#3B5E78]/15 dark:bg-[#76A2C4]/20 text-slate-900 dark:text-white font-semibold"
                        : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        className="rounded accent-[#3B5E78] h-3.5 w-3.5 shrink-0"
                      />
                      <span className="truncate">{opt.label}</span>
                    </div>
                    {isChecked && <Check className="w-3.5 h-3.5 text-[#3B5E78] dark:text-[#76A2C4] shrink-0" />}
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
