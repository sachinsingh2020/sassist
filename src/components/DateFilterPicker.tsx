"use client";

import React, { useState, useMemo } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";

export type DatePreset = "ALL" | "TODAY" | "YESTERDAY" | "THIS_MONTH" | "LAST_MONTH" | "CUSTOM";

interface DateFilterValue {
  from?: string;
  to?: string;
  preset?: DatePreset;
}

interface DateFilterPickerProps {
  label: string;
  value: DateFilterValue;
  onChange: (val: DateFilterValue | undefined) => void;
}

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function DateFilterPicker({
  label,
  value,
  onChange,
}: DateFilterPickerProps) {
  const [preset, setPreset] = useState<DatePreset>(value?.preset || (value?.from || value?.to ? "CUSTOM" : "ALL"));
  const [showCalendar, setShowCalendar] = useState(false);
  const [calDate, setCalDate] = useState(() => new Date());
  const [clickStage, setClickStage] = useState<"START" | "END">("START");

  const handlePresetChange = (nextPreset: DatePreset) => {
    setPreset(nextPreset);
    const now = new Date();

    if (nextPreset === "ALL") {
      setShowCalendar(false);
      onChange(undefined);
      return;
    }

    if (nextPreset === "TODAY") {
      const todayStr = toISODate(now);
      setShowCalendar(false);
      onChange({ from: todayStr, to: todayStr, preset: "TODAY" });
      return;
    }

    if (nextPreset === "YESTERDAY") {
      const yest = new Date(now);
      yest.setDate(yest.getDate() - 1);
      const yestStr = toISODate(yest);
      setShowCalendar(false);
      onChange({ from: yestStr, to: yestStr, preset: "YESTERDAY" });
      return;
    }

    if (nextPreset === "THIS_MONTH") {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      setShowCalendar(false);
      onChange({ from: toISODate(first), to: toISODate(last), preset: "THIS_MONTH" });
      return;
    }

    if (nextPreset === "LAST_MONTH") {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      setShowCalendar(false);
      onChange({ from: toISODate(first), to: toISODate(last), preset: "LAST_MONTH" });
      return;
    }

    if (nextPreset === "CUSTOM") {
      setShowCalendar(true);
      onChange({ from: value?.from || "", to: value?.to || "", preset: "CUSTOM" });
    }
  };

  // Calendar grid generation
  const calendarDays = useMemo(() => {
    const year = calDate.getFullYear();
    const month = calDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const days: (string | null)[] = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let d = 1; d <= totalDays; d++) {
      days.push(toISODate(new Date(year, month, d)));
    }
    return days;
  }, [calDate]);

  const handleDayClick = (dateStr: string) => {
    if (clickStage === "START") {
      onChange({ from: dateStr, to: value?.to && value.to >= dateStr ? value.to : dateStr, preset: "CUSTOM" });
      setClickStage("END");
    } else {
      const start = value?.from || dateStr;
      if (dateStr < start) {
        onChange({ from: dateStr, to: start, preset: "CUSTOM" });
      } else {
        onChange({ from: start, to: dateStr, preset: "CUSTOM" });
      }
      setClickStage("START");
    }
  };

  // Double-tap / double-click selects single day (both from and to = same day)
  const handleDayDoubleClick = (dateStr: string) => {
    onChange({ from: dateStr, to: dateStr, preset: "CUSTOM" });
    setClickStage("START");
  };

  return (
    <div className="relative space-y-1">
      <label className="text-[11px] font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
        <Calendar className="w-3 h-3 text-[#3B5E78] dark:text-[#76A2C4]" />
        {label}
      </label>

      <div className="flex items-center gap-1.5">
        <select
          value={preset}
          onChange={(e) => handlePresetChange(e.target.value as DatePreset)}
          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#181A1E] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#3B5E78]"
        >
          <option value="ALL">All Dates</option>
          <option value="TODAY">Today</option>
          <option value="YESTERDAY">Yesterday</option>
          <option value="THIS_MONTH">This Month</option>
          <option value="LAST_MONTH">Last Month</option>
          <option value="CUSTOM">Custom Range</option>
        </select>
        {preset === "CUSTOM" && (
          <button
            type="button"
            onClick={() => setShowCalendar((p) => !p)}
            title="Click to pick or re-select Custom Range"
            className="shrink-0 px-2 py-1.5 text-[11px] font-semibold rounded-lg border border-[#3B5E78]/40 bg-[#3B5E78]/10 text-[#3B5E78] dark:text-[#76A2C4] hover:bg-[#3B5E78]/20 whitespace-nowrap"
          >
            {value?.from ? `${value.from}${value.to && value.to !== value.from ? ` → ${value.to}` : ""}` : "Custom Range"}
          </button>
        )}
      </div>

      {/* Floating Popover opening upwards & leftwards so it never overflows or stretches neighbors */}
      {preset === "CUSTOM" && showCalendar && (
        <div className="absolute right-0 bottom-full mb-1.5 w-72 z-50 p-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] shadow-2xl space-y-2.5">
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-200 dark:border-slate-700">
            <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
              Custom Date / Range
            </span>
            <button
              type="button"
              onClick={() => setShowCalendar(false)}
              className="text-[11px] font-semibold text-[#3B5E78] dark:text-[#76A2C4] hover:underline"
            >
              Done
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 block mb-0.5">
                From
              </span>
              <input
                type="date"
                value={value?.from || ""}
                onChange={(e) =>
                  onChange({ from: e.target.value, to: value?.to || "", preset: "CUSTOM" })
                }
                className="w-full px-2 py-1 text-[11px] rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#181A1E] text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 block mb-0.5">
                To
              </span>
              <input
                type="date"
                value={value?.to || ""}
                onChange={(e) =>
                  onChange({ from: value?.from || "", to: e.target.value, preset: "CUSTOM" })
                }
                className="w-full px-2 py-1 text-[11px] rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#181A1E] text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-1.5 pt-1 border-t border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() - 1, 1))}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {calDate.toLocaleString("en-US", { month: "short", year: "numeric" })}
              </span>
              <button
                type="button"
                onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() + 1, 1))}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-bold text-slate-500">
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-0.5 text-center text-[11px]">
              {calendarDays.map((dateStr, i) => {
                if (!dateStr) return <div key={`empty-${i}`} />;
                const isStart = value?.from === dateStr;
                const isEnd = value?.to === dateStr;
                const inRange =
                  value?.from && value?.to && dateStr >= value.from && dateStr <= value.to;

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => handleDayClick(dateStr)}
                    onDoubleClick={() => handleDayDoubleClick(dateStr)}
                    title="Click for range, Double-click for single day"
                    className={`py-1 rounded text-[11px] font-medium transition ${
                      isStart || isEnd
                        ? "bg-[#3B5E78] dark:bg-[#76A2C4] text-white dark:text-slate-950 font-bold"
                        : inRange
                        ? "bg-[#3B5E78]/20 dark:bg-[#76A2C4]/25 text-slate-900 dark:text-white"
                        : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200"
                    }`}
                  >
                    {Number(dateStr.split("-")[2])}
                  </button>
                );
              })}
            </div>

            <div className="text-[10px] text-slate-500 dark:text-slate-400 text-center">
              Double-click a date for single day, or click two dates for range.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
