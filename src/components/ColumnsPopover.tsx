"use client";

import React, { useState } from "react";
import { Columns3, ChevronDown, GripVertical, RotateCcw, Save, Search, X } from "lucide-react";
import type { ColumnConfigItem } from "@/lib/columnCatalog";

interface ColumnsPopoverProps {
  columns: ColumnConfigItem[];
  onSave: (next: ColumnConfigItem[]) => void | Promise<void>;
  onReset: () => void | Promise<void>;
  saving?: boolean;
}

export default function ColumnsPopover({
  columns,
  onSave,
  onReset,
  saving = false,
}: ColumnsPopoverProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<ColumnConfigItem[]>(columns);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const visibleCount = columns.filter((c) => c.visible).length;

  const handleOpen = () => {
    setDraft(columns.map((c) => ({ ...c })));
    setSearch("");
    setOpen((p) => !p);
  };

  const handleToggle = (key: string) => {
    setDraft((prev) =>
      prev.map((c) => (c.key === key ? { ...c, visible: !c.visible } : c))
    );
  };

  const handleOrder = (key: string, val: string) => {
    const num = parseInt(val, 10);
    if (isNaN(num)) return;
    setDraft((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, order: Math.max(1, num) } : c))
        .sort((a, b) => a.order - b.order)
        .map((c, idx) => ({ ...c, order: idx + 1 }))
    );
  };

  const handleDisplayName = (key: string, name: string) => {
    setDraft((prev) =>
      prev.map((c) => (c.key === key ? { ...c, displayName: name } : c))
    );
  };

  const handleDragOver = (e: React.DragEvent, targetIdx: number) => {
    e.preventDefault();
    if (dragIdx === null || dragIdx === targetIdx) return;
    setDraft((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIdx, 1);
      next.splice(targetIdx, 0, moved);
      return next.map((c, idx) => ({ ...c, order: idx + 1 }));
    });
    setDragIdx(targetIdx);
  };

  const filteredDraft = draft.filter((col) => {
    const raw = search.trim().toLowerCase();
    if (!raw) return true;
    const terms = raw.split(",").map((t) => t.trim()).filter(Boolean);
    return terms.some(
      (t) =>
        col.displayName.toLowerCase().includes(t) ||
        col.key.toLowerCase().includes(t)
    );
  });

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleOpen}
        className="h-7 inline-flex items-center gap-1 px-2.5 text-[11px] font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition whitespace-nowrap"
        title="Show / Hide, Reorder & Rename Columns"
      >
        <Columns3 className="w-3 h-3 text-indigo-500" />
        <span>Columns</span>
        <span className="px-1 rounded-full text-[10px] font-mono bg-slate-100 dark:bg-slate-700">
          {visibleCount}
        </span>
        <ChevronDown className="w-3 h-3 text-slate-400" />
      </button>

      {open && (
        <div className="absolute right-0 mt-1.5 w-[390px] max-w-[92vw] rounded-2xl bg-white dark:bg-[#22252B] border border-slate-300 dark:border-slate-600 shadow-2xl z-50 p-3 text-xs space-y-2">
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-200 dark:border-slate-700">
            <div>
              <div className="font-bold text-slate-900 dark:text-slate-100">
                Customize Columns
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                Show/hide, drag to reorder, rename • Saved on Update
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search columns (comma for OR)..."
              className="w-full h-7 pl-8 pr-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#181A1E] text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
            {filteredDraft.map((col) => {
              const idx = draft.findIndex((c) => c.key === col.key);
              return (
                <div
                  key={col.key}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  onDragEnd={() => setDragIdx(null)}
                  className="flex items-center gap-1.5 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181A1E]"
                >
                  <span className="cursor-grab text-slate-400 hover:text-slate-700" title="Drag to reorder">
                    <GripVertical className="w-3.5 h-3.5" />
                  </span>
                  <input
                    type="checkbox"
                    checked={col.visible}
                    onChange={() => handleToggle(col.key)}
                    className="rounded accent-[#3B5E78] h-3.5 w-3.5 shrink-0"
                  />
                  <input
                    type="number"
                    min={1}
                    max={draft.length}
                    value={col.order}
                    onChange={(e) => handleOrder(col.key, e.target.value)}
                    className="w-10 px-1 py-0.5 text-center font-mono text-[11px] rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={col.displayName}
                    onChange={(e) => handleDisplayName(col.key, e.target.value)}
                    className="flex-1 min-w-0 px-2 py-0.5 text-xs rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] text-slate-900 dark:text-slate-100"
                  />
                </div>
              );
            })}
          </div>

          <div className="pt-1.5 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <button
              type="button"
              onClick={async () => {
                await onReset();
                setOpen(false);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-rose-600 dark:text-slate-400"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                await onSave(draft);
                setOpen(false);
              }}
              className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-bold bg-[#3B5E78] dark:bg-[#76A2C4] text-white dark:text-slate-950 rounded-lg disabled:opacity-50"
            >
              <Save className="w-3 h-3" />
              {saving ? "Saving..." : "Save / Update"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
