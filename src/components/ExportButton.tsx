"use client";

import { Download } from "lucide-react";
import Papa from "papaparse";

interface ExportButtonProps {
  data: Record<string, any>[];
  filename?: string;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export default function ExportButton({
  data,
  filename = "export.csv",
  label = "Export CSV",
  disabled = false,
  className = "",
}: ExportButtonProps) {
  const handleExport = () => {
    if (!data || data.length === 0) {
      alert("No data available to export.");
      return;
    }

    try {
      // Flatten any nested objects for clean CSV rendering
      const flatData = data.map((item) => {
        const row: Record<string, any> = {};
        Object.entries(item).forEach(([key, val]) => {
          if (val === null || val === undefined) {
            row[key] = "";
          } else if (typeof val === "object" && !(val instanceof Date)) {
            row[key] = JSON.stringify(val);
          } else if (val instanceof Date) {
            row[key] = val.toISOString();
          } else {
            row[key] = val;
          }
        });
        return row;
      });

      const csv = Papa.unparse(flatData);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", filename.endsWith(".csv") ? filename : `${filename}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert("Failed to export data: " + err.message);
    }
  };

  return (
    <button
      onClick={handleExport}
      disabled={disabled || !data || data.length === 0}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-xs disabled:opacity-40 disabled:cursor-not-allowed ${className}`}
      title="Export records to CSV"
    >
      <Download className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
      <span>{label}</span>
    </button>
  );
}
