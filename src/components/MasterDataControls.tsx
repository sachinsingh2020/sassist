"use client";

import React, { useState, useMemo } from "react";
import {
  Filter,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  X,
  Check,
  Calendar,
  Layers,
  Trash2,
  Archive,
  CheckCircle2,
  XCircle,
  SlidersHorizontal,
  ChevronDown,
  Search,
} from "lucide-react";
import MultiSelectDropdown from "@/components/MultiSelectDropdown";
import DateFilterPicker from "@/components/DateFilterPicker";

export type MasterViewType = "ACTIVE" | "VACANT" | "DEACTIVATED" | "RECYCLE_BIN";

export interface SortConfig {
  field: string;
  direction: "asc" | "desc";
}

export interface FilterOption {
  label: string;
  value: string;
}

export interface FilterGroupConfig {
  key: string;
  label: string;
  type: "multi-select" | "select" | "date-range" | "text";
  options?: FilterOption[];
  placeholder?: string;
}

export interface MasterDataControlsProps {
  // Views
  activeView: MasterViewType;
  onViewChange: (view: MasterViewType) => void;
  viewCounts: {
    active: number;
    deactivated: number;
    recycleBin: number;
  };

  // Search (optional integrated search input)
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  searchPlaceholder?: string;

  // Sorting
  sortOptions: Array<{ field: string; label: string }>;
  currentSort: SortConfig;
  onSortChange: (sort: SortConfig) => void;
  onResetSort?: () => void;

  // Filtering
  filterGroups: FilterGroupConfig[];
  activeFilters: Record<string, any>;
  onApplyFilters?: (filters: Record<string, any>) => void;
  onFilterChange?: (key: string, value: any) => void;
  onClearFilters?: () => void;
  onClearAllFilters?: () => void;
  onRemoveFilterChip: (groupKey: string, valueToRemove?: string) => void;

  // Counts
  totalMatchingCount: number;
  totalRecordsCount: number;
  vacantCount?: number;
  /** @deprecated Removed from UI; kept optional for backwards compatibility */
  requiredCount?: number;

  // Optional top pagination controls (displayed inline beside Active Criteria)
  topPagination?: {
    totalItems: number;
    currentPage: number;
    pageSize: PageSizeOption;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: PageSizeOption) => void;
  };

  // Layout & Extra Controls
  inlineFilterPanel?: boolean;
  extraToolbarControls?: React.ReactNode;
}

/**
 * Compact Top Toolbar containing equal-sized Status Badges (Total, Vacant, Active, Deactivated),
 * Search beside Filter button, Sort dropdown, Active Criteria, and top record count / Rows per page.
 */
export default function MasterDataControls({
  activeView,
  onViewChange,
  viewCounts,
  searchQuery,
  onSearchChange,
  searchPlaceholder = "Search records...",
  sortOptions,
  currentSort,
  onSortChange,
  onResetSort,
  filterGroups,
  activeFilters,
  onApplyFilters,
  onFilterChange,
  onClearFilters,
  onClearAllFilters,
  onRemoveFilterChip,
  totalMatchingCount,
  totalRecordsCount,
  vacantCount = 0,
  topPagination,
  inlineFilterPanel = false,
  extraToolbarControls,
}: MasterDataControlsProps) {
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState<Record<string, any>>(activeFilters);

  const handleResetSort = () => {
    if (onResetSort) {
      onResetSort();
    } else {
      onSortChange({ field: sortOptions[0]?.field || "createdAt", direction: "asc" });
    }
  };

  const clearAllFiltersHandler = () => {
    if (onClearFilters) onClearFilters();
    if (onClearAllFilters) onClearAllFilters();
  };

  // Sync draft filters when drawer/inline panel opens
  const handleOpenDrawer = () => {
    if (inlineFilterPanel && filterDrawerOpen) {
      setFilterDrawerOpen(false);
      return;
    }
    setDraftFilters({ ...activeFilters });
    setFilterDrawerOpen(true);
  };

  // Count active filters
  const activeFilterCount = useMemo(() => {
    let count = 0;
    Object.entries(activeFilters).forEach(([k, val]) => {
      if (!val) return;
      if (Array.isArray(val) && val.length > 0) count++;
      else if (typeof val === "object" && (val.from || val.to)) count++;
      else if (typeof val === "string" && val.trim() !== "" && val !== "ALL") count++;
    });
    return count;
  }, [activeFilters]);

  // Draft filter handlers
  const handleToggleMultiSelect = (groupKey: string, val: string) => {
    const existing = draftFilters[groupKey] || [];
    if (existing.includes(val)) {
      setDraftFilters({
        ...draftFilters,
        [groupKey]: existing.filter((item: string) => item !== val),
      });
    } else {
      setDraftFilters({
        ...draftFilters,
        [groupKey]: [...existing, val],
      });
    }
  };

  const handleSelectAllInGroup = (groupKey: string, options: FilterOption[]) => {
    setDraftFilters({
      ...draftFilters,
      [groupKey]: options.map((o) => o.value),
    });
  };

  const handleClearGroup = (groupKey: string) => {
    const updated = { ...draftFilters };
    delete updated[groupKey];
    setDraftFilters(updated);
  };

  const handleApply = () => {
    if (onApplyFilters) {
      onApplyFilters(draftFilters);
    } else if (onFilterChange) {
      Object.entries(draftFilters).forEach(([k, v]) => {
        onFilterChange(k, v);
      });
    }
    setFilterDrawerOpen(false);
  };

  const handleDrawerClearAll = () => {
    setDraftFilters({});
    clearAllFiltersHandler();
    setFilterDrawerOpen(false);
  };

  const badgeBase =
    "h-7 px-2.5 inline-flex items-center justify-center gap-1 rounded-lg text-[11px] font-semibold leading-none border whitespace-nowrap transition";

  const paginationSummary = topPagination
    ? (() => {
        const numericSize =
          topPagination.pageSize === "All"
            ? Math.max(topPagination.totalItems, 1)
            : Number(topPagination.pageSize);
        const totalPages = Math.max(1, Math.ceil(topPagination.totalItems / numericSize));
        const safePage = Math.min(Math.max(1, topPagination.currentPage), totalPages);
        const startIdx = topPagination.totalItems === 0 ? 0 : (safePage - 1) * numericSize + 1;
        const endIdx = Math.min(topPagination.totalItems, safePage * numericSize);
        const pageNumbers: number[] = [];
        const maxButtons = 5;
        let start = Math.max(1, safePage - 2);
        const end = Math.min(totalPages, start + maxButtons - 1);
        start = Math.max(1, end - maxButtons + 1);
        for (let p = start; p <= end; p++) pageNumbers.push(p);
        return { startIdx, endIdx, totalItems: topPagination.totalItems, safePage, totalPages, pageNumbers };
      })()
    : null;

  return (
    <div className="space-y-1.5">
      {/* Compact Toolbar: Equal-sized Status Badges + Search beside Filter + Sort */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 bg-white dark:bg-slate-900 px-2 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 shadow-xs">
        {/* 1. Equal-sized Status Badges (Total, Vacant, Active, Deactivated) — Required removed */}
        <div className="flex flex-wrap items-center gap-1">
          <span
            className={`${badgeBase} bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200`}
          >
            <span>Total</span>
            <span className="font-mono font-bold text-slate-900 dark:text-white">
              {viewCounts.active + viewCounts.deactivated}
            </span>
          </span>

          <button
            type="button"
            onClick={() => onViewChange("VACANT")}
            className={`${badgeBase} ${
              activeView === "VACANT"
                ? "bg-amber-600 text-white border-amber-700 shadow-xs"
                : "bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50"
            }`}
          >
            <span>Vacant</span>
            <span className="font-mono font-bold">{vacantCount}</span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange("ACTIVE")}
            className={`${badgeBase} ${
              activeView === "ACTIVE"
                ? "bg-emerald-600 text-white border-emerald-700 shadow-xs"
                : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
            }`}
          >
            <CheckCircle2 className="w-3 h-3 shrink-0" />
            <span>Active</span>
            <span className="font-mono font-bold">{viewCounts.active}</span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange("DEACTIVATED")}
            className={`${badgeBase} ${
              activeView === "DEACTIVATED"
                ? "bg-slate-700 text-white border-slate-800 shadow-xs"
                : "bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            <XCircle className="w-3 h-3 shrink-0" />
            <span>Deactivated</span>
            <span className="font-mono font-bold">{viewCounts.deactivated}</span>
          </button>
        </div>

        {/* 2. Search directly beside Filter button + Extra Controls + Sort Dropdown */}
        <div className="flex items-center gap-1.5 flex-wrap flex-1 justify-end min-w-[260px]">
          {searchQuery !== undefined && onSearchChange !== undefined && (
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full h-7 pl-8 pr-2.5 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#3B5E78]"
              />
            </div>
          )}

          {/* Filter Trigger */}
          <button
            type="button"
            onClick={handleOpenDrawer}
            className={`h-7 inline-flex items-center gap-1 px-2.5 text-[11px] font-semibold rounded-lg border transition whitespace-nowrap ${
              activeFilterCount > 0 || (inlineFilterPanel && filterDrawerOpen)
                ? "bg-indigo-50 dark:bg-indigo-950/60 border-indigo-400 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300"
                : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50"
            }`}
          >
            <Filter className="w-3 h-3 text-indigo-500" />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="px-1 rounded-full text-[10px] font-bold bg-indigo-600 text-white leading-tight">
                {activeFilterCount}
              </span>
            )}
            {inlineFilterPanel && (
              <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${filterDrawerOpen ? "rotate-180" : ""}`} />
            )}
          </button>

          {extraToolbarControls}

          {/* Sort Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSortDropdownOpen(!sortDropdownOpen)}
              className="h-7 inline-flex items-center gap-1 px-2.5 text-[11px] font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition whitespace-nowrap"
            >
              <ArrowUpDown className="w-3 h-3 text-slate-500" />
              <span>Sort: {sortOptions.find((s) => s.field === currentSort.field)?.label || currentSort.field}</span>
              {currentSort.direction === "asc" ? (
                <ArrowUp className="w-3 h-3 text-indigo-500" />
              ) : (
                <ArrowDown className="w-3 h-3 text-indigo-500" />
              )}
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {sortDropdownOpen && (
              <div className="absolute right-0 mt-1.5 w-56 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl z-30 p-2 text-xs">
                <div className="px-2.5 py-1.5 font-bold text-slate-400 uppercase text-[10px] tracking-wider">
                  Sort Records By
                </div>
                <div className="space-y-1">
                  {sortOptions.map((opt) => {
                    const isSelected = currentSort.field === opt.field;
                    return (
                      <div
                        key={opt.field}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer ${
                          isSelected
                            ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-semibold"
                            : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                        }`}
                        onClick={() => {
                          if (isSelected) {
                            onSortChange({
                              field: opt.field,
                              direction: currentSort.direction === "asc" ? "desc" : "asc",
                            });
                          } else {
                            onSortChange({ field: opt.field, direction: "asc" });
                          }
                          setSortDropdownOpen(false);
                        }}
                      >
                        <span>{opt.label}</span>
                        {isSelected && (
                          <span className="text-[10px] font-mono uppercase bg-indigo-200 dark:bg-indigo-800 px-1.5 py-0.5 rounded">
                            {currentSort.direction}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      handleResetSort();
                      setSortDropdownOpen(false);
                    }}
                    className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-rose-600 px-2 py-1 rounded"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset Sorting
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSortChange({
                        ...currentSort,
                        direction: currentSort.direction === "asc" ? "desc" : "asc",
                      });
                      setSortDropdownOpen(false);
                    }}
                    className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold px-2 py-1 rounded"
                  >
                    Toggle {currentSort.direction === "asc" ? "Desc" : "Asc"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. Active Criteria + Top Record Count & Rows per page (always compact on 1 line) */}
      {(activeFilterCount > 0 || currentSort.field !== "createdAt" || topPagination) && (
        <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] bg-white dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <span className="font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Active Criteria:
            </span>

            {/* Filter chips */}
            {Object.entries(activeFilters).map(([k, val]) => {
              const group = filterGroups.find((g) => g.key === k);
              if (!val || !group) return null;

              if (Array.isArray(val) && val.length > 0) {
                return val.map((itemVal) => {
                  const optLabel = group.options?.find((o) => o.value === itemVal)?.label || itemVal;
                  return (
                    <span
                      key={`${k}-${itemVal}`}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200"
                    >
                      <span className="text-[10px] text-indigo-500 font-medium">{group.label}:</span>
                      <strong>{optLabel}</strong>
                      <button
                        type="button"
                        onClick={() => onRemoveFilterChip(k, itemVal)}
                        className="hover:text-rose-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                });
              }

              if (typeof val === "object" && (val.from || val.to)) {
                return (
                  <span
                    key={k}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200"
                  >
                    <span className="text-[10px] text-indigo-500 font-medium">{group.label}:</span>
                    <strong>
                      {val.from || "Start"} → {val.to || "End"}
                    </strong>
                    <button
                      type="button"
                      onClick={() => onRemoveFilterChip(k)}
                      className="hover:text-rose-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              }

              if (typeof val === "string" && val.trim() !== "" && val !== "ALL") {
                const optLabel = group.options?.find((o) => o.value === val)?.label || val;
                return (
                  <span
                    key={k}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200"
                  >
                    <span className="text-[10px] text-indigo-500 font-medium">{group.label}:</span>
                    <strong>{optLabel}</strong>
                    <button
                      type="button"
                      onClick={() => onRemoveFilterChip(k)}
                      className="hover:text-rose-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              }

              return null;
            })}

            {/* Sorting chip */}
            {currentSort.field !== "createdAt" && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                <span className="text-[10px] text-slate-500 font-medium">Sorted:</span>
                <strong>
                  {sortOptions.find((s) => s.field === currentSort.field)?.label || currentSort.field} (
                  {currentSort.direction})
                </strong>
                <button type="button" onClick={handleResetSort} className="hover:text-rose-600">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {activeFilterCount === 0 && currentSort.field === "createdAt" && (
              <span className="text-slate-400 italic">None</span>
            )}

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearAllFiltersHandler}
                className="text-[11px] text-rose-600 hover:text-rose-700 font-semibold hover:underline ml-1"
              >
                Clear All
              </button>
            )}
          </div>

          {/* Right side: Single Top Pagination (Showing X-Y of Z + Rows per page + Prev/Pages/Next) */}
          <div className="flex items-center gap-2 ml-auto shrink-0 flex-wrap text-slate-600 dark:text-slate-400">
            {paginationSummary ? (
              <>
                <span className="whitespace-nowrap">
                  Showing{" "}
                  <strong className="text-slate-900 dark:text-slate-100 font-mono">
                    {paginationSummary.startIdx}–{paginationSummary.endIdx}
                  </strong>{" "}
                  of{" "}
                  <strong className="text-slate-900 dark:text-slate-100 font-mono">
                    {paginationSummary.totalItems}
                  </strong>
                </span>
                <label className="inline-flex items-center gap-1 whitespace-nowrap">
                  <span className="font-medium">Rows:</span>
                  <select
                    value={topPagination!.pageSize}
                    onChange={(e) => {
                      topPagination!.onPageSizeChange(e.target.value as PageSizeOption);
                      topPagination!.onPageChange(1);
                    }}
                    className="h-6 px-1.5 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-semibold text-[11px] focus:outline-none"
                  >
                    {PAGE_SIZE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="inline-flex items-center gap-0.5 pl-1 border-l border-slate-300 dark:border-slate-700">
                  <button
                    type="button"
                    disabled={paginationSummary.safePage <= 1}
                    onClick={() => topPagination!.onPageChange(paginationSummary.safePage - 1)}
                    className="h-6 px-2 rounded border border-slate-300 dark:border-slate-600 text-[10px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    Prev
                  </button>
                  {paginationSummary.pageNumbers.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => topPagination!.onPageChange(p)}
                      className={`h-6 min-w-[22px] px-1.5 rounded text-[10px] font-semibold transition ${
                        p === paginationSummary.safePage
                          ? "bg-[#3B5E78] text-white"
                          : "border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={paginationSummary.safePage >= paginationSummary.totalPages}
                    onClick={() => topPagination!.onPageChange(paginationSummary.safePage + 1)}
                    className="h-6 px-2 rounded border border-slate-300 dark:border-slate-600 text-[10px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </>
            ) : (
              <span className="font-semibold whitespace-nowrap">
                Matching:{" "}
                <strong className="text-slate-900 dark:text-slate-100 font-mono">
                  {totalMatchingCount}
                </strong>{" "}
                of {totalRecordsCount}
              </span>
            )}
          </div>
        </div>
      )}

      {/* 4A. Inline Collapsible Filter Panel (ultra-compact) */}
      {inlineFilterPanel && filterDrawerOpen && (
        <div className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] p-2 shadow-sm space-y-1.5 animate-in fade-in duration-100">
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-1.5">
              <SlidersHorizontal className="w-3 h-3 text-[#3B5E78] dark:text-[#76A2C4]" />
              <h3 className="text-[10px] font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                Inline Master Filters
              </h3>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleDrawerClearAll}
                className="text-[10px] font-semibold text-rose-600 hover:text-rose-700 px-1.5 py-0.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                className="px-2 py-0.5 text-[10px] font-semibold rounded border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="px-2.5 py-0.5 text-[10px] font-bold bg-[#3B5E78] dark:bg-[#76A2C4] text-white dark:text-slate-950 rounded shadow-xs"
              >
                Apply Filters
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-1.5 items-start">
            {filterGroups.map((group) => {
              if ((group.type === "multi-select" || group.type === "select") && group.options) {
                const rawVal = draftFilters[group.key];
                const selectedVals = Array.isArray(rawVal)
                  ? rawVal
                  : typeof rawVal === "string" && rawVal !== "ALL" && rawVal.trim() !== ""
                  ? [rawVal]
                  : [];

                return (
                  <div
                    key={group.key}
                    className="bg-slate-50 dark:bg-[#1E2024] p-1.5 rounded-lg border border-slate-300 dark:border-slate-700"
                  >
                    <MultiSelectDropdown
                      label={group.label}
                      options={group.options}
                      selectedValues={selectedVals}
                      onChange={(vals) =>
                        setDraftFilters({
                          ...draftFilters,
                          [group.key]: vals.length > 0 ? vals : undefined,
                        })
                      }
                    />
                  </div>
                );
              }

              if (group.type === "date-range") {
                const currentRange = draftFilters[group.key] || {};
                return (
                  <div
                    key={group.key}
                    className="bg-slate-50 dark:bg-[#1E2024] p-1.5 rounded-lg border border-slate-300 dark:border-slate-700"
                  >
                    <DateFilterPicker
                      label={group.label}
                      value={currentRange}
                      onChange={(val) =>
                        setDraftFilters({
                          ...draftFilters,
                          [group.key]: val,
                        })
                      }
                    />
                  </div>
                );
              }

              if (group.type === "text") {
                return (
                  <div key={group.key} className="space-y-1 bg-slate-50 dark:bg-[#1E2024] p-1.5 rounded-lg border border-slate-300 dark:border-slate-700">
                    <label className="text-[10px] font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider block leading-tight">
                      {group.label}
                    </label>
                    <input
                      type="text"
                      value={draftFilters[group.key] || ""}
                      onChange={(e) =>
                        setDraftFilters({ ...draftFilters, [group.key]: e.target.value })
                      }
                      placeholder={group.placeholder || `Search ${group.label}...`}
                      className="w-full h-7 px-2 text-xs rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#181A1E] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#3B5E78]"
                    />
                  </div>
                );
              }

              return null;
            })}
          </div>
        </div>
      )}

      {/* 4B. Advanced Group-Wise Filter Drawer (when inlineFilterPanel = false) */}
      {!inlineFilterPanel && filterDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800 animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Filter Master Records
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Body (Dynamic Fields) */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {filterGroups.map((group) => {
                if (group.type === "multi-select" && group.options) {
                  const selectedVals = draftFilters[group.key] || [];
                  return (
                    <div key={group.key} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                          {group.label}
                        </label>
                        <div className="flex items-center gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() => handleSelectAllInGroup(group.key, group.options!)}
                            className="text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            Select All
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() => handleClearGroup(group.key)}
                            className="text-slate-500 hover:underline"
                          >
                            Clear
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
                        {group.options.map((opt) => {
                          const isChecked = selectedVals.includes(opt.value);
                          return (
                            <label
                              key={opt.value}
                              className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer transition select-none ${
                                isChecked
                                  ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 font-semibold"
                                  : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleToggleMultiSelect(group.key, opt.value)}
                                className="rounded text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5"
                              />
                              <span className="truncate">{opt.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                }

                if (group.type === "select" && group.options) {
                  return (
                    <div key={group.key} className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                        {group.label}
                      </label>
                      <select
                        value={draftFilters[group.key] || "ALL"}
                        onChange={(e) =>
                          setDraftFilters({
                            ...draftFilters,
                            [group.key]: e.target.value === "ALL" ? undefined : e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="ALL">All {group.label}s</option>
                        {group.options.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                }

                if (group.type === "date-range") {
                  const currentRange = draftFilters[group.key] || { from: "", to: "" };
                  return (
                    <div key={group.key} className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                        {group.label} (Date Range)
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-[10px] text-slate-500 block mb-0.5">From Date</span>
                          <input
                            type="date"
                            value={currentRange.from || ""}
                            onChange={(e) =>
                              setDraftFilters({
                                ...draftFilters,
                                [group.key]: { ...currentRange, from: e.target.value },
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 block mb-0.5">To Date</span>
                          <input
                            type="date"
                            value={currentRange.to || ""}
                            onChange={(e) =>
                              setDraftFilters({
                                ...draftFilters,
                                [group.key]: { ...currentRange, to: e.target.value },
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                          />
                        </div>
                      </div>
                    </div>
                  );
                }

                if (group.type === "text") {
                  return (
                    <div key={group.key} className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                        {group.label}
                      </label>
                      <input
                        type="text"
                        value={draftFilters[group.key] || ""}
                        onChange={(e) =>
                          setDraftFilters({ ...draftFilters, [group.key]: e.target.value })
                        }
                        placeholder={group.placeholder || `Search ${group.label}...`}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  );
                }

                return null;
              })}
            </div>

            {/* Drawer Footer */}
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/50">
              <button
                type="button"
                onClick={handleDrawerClearAll}
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 px-3 py-1.5 rounded-lg"
              >
                Clear All
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFilterDrawerOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApply}
                  className="px-4 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-md shadow-indigo-600/30"
                >
                  Apply Filters
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Clickable column header helper that indicates sorting state and toggles asc/desc/reset.
 */
export function SortableTh({
  columnKey,
  field,
  label,
  children,
  currentSort,
  onSort,
  className = "",
}: {
  columnKey?: string;
  field?: string;
  label?: string;
  children?: React.ReactNode;
  currentSort: SortConfig;
  onSort: (sort: SortConfig) => void;
  className?: string;
}) {
  const targetField = field || columnKey || "";
  const displayLabel = children ?? label ?? targetField;
  const isSorted = currentSort.field === targetField;

  const handleClick = () => {
    if (isSorted) {
      if (currentSort.direction === "asc") {
        onSort({ field: targetField, direction: "desc" });
      } else {
        onSort({ field: "createdAt", direction: "desc" });
      }
    } else {
      onSort({ field: targetField, direction: "asc" });
    }
  };

  return (
    <th
      onClick={handleClick}
      className={`cursor-pointer select-none group px-4 py-3 text-[11px] font-semibold tracking-wider transition ${className} ${
        isSorted
          ? "text-indigo-600 dark:text-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/20"
          : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
      }`}
    >
      <div className="inline-flex items-center gap-1.5">
        <span>{displayLabel}</span>
        {isSorted ? (
          currentSort.direction === "asc" ? (
            <ArrowUp className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          ) : (
            <ArrowDown className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          )
        ) : (
          <ArrowUpDown className="w-3 h-3 text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity" />
        )}
      </div>
    </th>
  );
}

/**
 * Robust filtering and sorting utility that executes the exact multi-group logic,
 * view separation, and stable sorting on the complete dataset.
 */
export function filterAndSortDataset<T extends Record<string, any>>({
  records,
  activeView,
  searchQuery = "",
  searchFields = ["name"],
  activeFilters = {},
  currentSort = { field: "createdAt", direction: "desc" },
}: {
  records: T[];
  activeView: MasterViewType;
  searchQuery?: string;
  searchFields?: string[];
  activeFilters?: Record<string, any>;
  currentSort?: SortConfig;
}): { filteredRecords: T[]; counts: { active: number; deactivated: number; recycleBin: number } } {
  // Compute view counts across ALL records
  let activeCount = 0;
  let deactivatedCount = 0;
  let recycleBinCount = 0;

  records.forEach((r) => {
    const isDeleted = r.isDeleted === true || r.status === "DELETED";
    const isDeactivated =
      r.status === "INACTIVE" ||
      r.status === "DEACTIVATED" ||
      r.status === "DISCONTINUED" ||
      r.isActive === false;

    if (isDeleted) recycleBinCount++;
    else if (isDeactivated) deactivatedCount++;
    else activeCount++;
  });

  // Check if an explicit status filter is requesting inactive/deactivated records
  const statusFilterVal = activeFilters?.status;
  const hasExplicitStatusFilter =
    (typeof statusFilterVal === "string" && statusFilterVal !== "ALL" && statusFilterVal.trim() !== "") ||
    (Array.isArray(statusFilterVal) && statusFilterVal.length > 0);

  // Step 1: Filter by current view (respecting explicit status filter override)
  let step1 = records.filter((r) => {
    const isDeleted = r.isDeleted === true || r.status === "DELETED";
    const isDeactivated =
      r.status === "INACTIVE" ||
      r.status === "DEACTIVATED" ||
      r.status === "DISCONTINUED" ||
      r.isActive === false;

    if (activeView === "RECYCLE_BIN") return isDeleted;
    if (activeView === "VACANT") return !isDeleted && String(r.status || "").toUpperCase() === "VACANT";
    if (hasExplicitStatusFilter && !isDeleted) return true;
    if (activeView === "DEACTIVATED") return !isDeleted && isDeactivated;
    return !isDeleted && !isDeactivated;
  });

  // Step 2: Search Query across specified searchFields (supports comma-separated OR terms)
  if (searchQuery.trim()) {
    const terms = searchQuery
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    if (terms.length > 0) {
      step1 = step1.filter((r) => {
        return terms.some((term) =>
          searchFields.some((f) => {
            const val = r[f];
            if (val === null || val === undefined) return false;
            return String(val).toLowerCase().includes(term);
          })
        );
      });
    }
  }

  // Step 3: Group-Wise Filters (OR within group, AND across groups)
  step1 = step1.filter((r) => {
    for (const [filterKey, filterVal] of Object.entries(activeFilters)) {
      if (!filterVal) continue;

      // Multi-select: Record matches if r[filterKey] is IN the selected array
      if (Array.isArray(filterVal) && filterVal.length > 0) {
        if (filterKey === "status") {
          const recStatus = String(r.status || "").toUpperCase();
          const matched = filterVal.some((fv: string) => {
            const target = String(fv).toUpperCase();
            if (target === "INACTIVE" || target === "DEACTIVATED") {
              return (
                recStatus === "INACTIVE" ||
                recStatus === "DEACTIVATED" ||
                recStatus === "DISCONTINUED" ||
                r.isActive === false
              );
            }
            return recStatus === target;
          });
          if (!matched) return false;
        } else {
          const recordVal = r[filterKey];
          if (!filterVal.includes(recordVal)) {
            return false;
          }
        }
      }

      // Single select or text (supports comma-separated OR terms)
      else if (typeof filterVal === "string" && filterVal !== "ALL" && filterVal.trim() !== "") {
        const recordVal = String(r[filterKey] || "").toLowerCase();
        const terms = filterVal
          .split(",")
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean);

        if (filterKey === "status") {
          const matched = terms.some((target) => {
            if (target === "inactive" || target === "deactivated") {
              return (
                recordVal === "inactive" ||
                recordVal === "deactivated" ||
                recordVal === "discontinued" ||
                r.isActive === false
              );
            }
            return recordVal === target;
          });
          if (!matched) return false;
        } else if (
          filterKey === "territoryName" ||
          filterKey === "pincode" ||
          filterKey === "townLocality" ||
          filterKey === "phone" ||
          filterKey === "mobile" ||
          filterKey === "ownerName" ||
          filterKey === "zone" ||
          filterKey === "state" ||
          filterKey === "city" ||
          filterKey === "clientType" ||
          filterKey === "source"
        ) {
          if (!terms.some((t) => recordVal.includes(t))) return false;
        } else if (!terms.some((t) => recordVal === t)) {
          return false;
        }
      }

      // Date Range: Record date falls within [from, to]
      else if (typeof filterVal === "object" && (filterVal.from || filterVal.to)) {
        const recordDateStr = r[filterKey] || r.createdAt;
        if (!recordDateStr) return false;
        const recordDate = new Date(recordDateStr).getTime();
        if (filterVal.from) {
          const fromTime = new Date(filterVal.from).getTime();
          if (recordDate < fromTime) return false;
        }
        if (filterVal.to) {
          const toTime = new Date(filterVal.to + "T23:59:59").getTime();
          if (recordDate > toTime) return false;
        }
      }
    }
    return true;
  });

  // Step 4: Sort complete matching dataset
  const sorted = [...step1].sort((a, b) => {
    let valA = a[currentSort.field];
    let valB = b[currentSort.field];

    if (valA === valB) return 0;
    if (valA === null || valA === undefined) return 1;
    if (valB === null || valB === undefined) return -1;

    // Date sorting
    if (currentSort.field.toLowerCase().includes("date") || currentSort.field.toLowerCase().includes("at")) {
      const timeA = new Date(valA).getTime() || 0;
      const timeB = new Date(valB).getTime() || 0;
      return currentSort.direction === "asc" ? timeA - timeB : timeB - timeA;
    }

    // Number sorting
    if (typeof valA === "number" && typeof valB === "number") {
      return currentSort.direction === "asc" ? valA - valB : valB - valA;
    }

    // String sorting
    const strA = String(valA).toLowerCase();
    const strB = String(valB).toLowerCase();
    const cmp = strA.localeCompare(strB);
    return currentSort.direction === "asc" ? cmp : -cmp;
  });

  return {
    filteredRecords: sorted,
    counts: {
      active: activeCount,
      deactivated: deactivatedCount,
      recycleBin: recycleBinCount,
    },
  };
}

export const PAGE_SIZE_OPTIONS = ["10", "20", "50", "100", "500", "1000", "All"] as const;
export type PageSizeOption = (typeof PAGE_SIZE_OPTIONS)[number];

export function MasterPagination({
  totalItems,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: {
  totalItems: number;
  currentPage: number;
  pageSize: PageSizeOption;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: PageSizeOption) => void;
}) {
  const numericSize = pageSize === "All" ? Math.max(totalItems, 1) : Number(pageSize);
  const totalPages = Math.max(1, Math.ceil(totalItems / numericSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = totalItems === 0 ? 0 : (safePage - 1) * numericSize + 1;
  const endIdx = Math.min(totalItems, safePage * numericSize);

  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const maxButtons = 5;
    let start = Math.max(1, safePage - 2);
    const end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    for (let p = start; p <= end; p++) pages.push(p);
    return pages;
  }, [safePage, totalPages]);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs">
      <div className="flex items-center gap-3 text-slate-600 dark:text-slate-400">
        <span>
          Showing <span className="font-bold text-slate-900 dark:text-slate-100">{startIdx}</span>–
          <span className="font-bold text-slate-900 dark:text-slate-100">{endIdx}</span> of{" "}
          <span className="font-bold text-slate-900 dark:text-slate-100">{totalItems}</span> records
        </span>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-medium">Rows per page:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(e.target.value as PageSizeOption);
              onPageChange(1);
            }}
            className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-semibold text-xs focus:outline-none"
          >
            {PAGE_SIZE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 font-semibold"
        >
          Previous
        </button>
        {pageNumbers.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`px-2.5 py-1 rounded-lg font-semibold transition ${
              p === safePage
                ? "bg-[#3B5E78] text-white"
                : "border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 font-semibold"
        >
          Next
        </button>
      </div>
    </div>
  );
}
