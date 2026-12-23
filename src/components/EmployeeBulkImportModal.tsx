"use client";

import React, { useState } from "react";
import Papa from "papaparse";
import {
  UploadCloud,
  Download,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  X,
  FileSpreadsheet,
  RefreshCw,
} from "lucide-react";
import {
  parseFileToRows,
  autoMapEmployeeHeaders,
  downloadSampleTemplate,
  EMPLOYEE_FIELD_SPECS,
} from "@/lib/bulkImportClient";
import { executeUniversalBulkImport, BulkImportResult } from "@/actions/bulkImport";

interface EmployeeBulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: () => void;
  actorName?: string;
}

export default function EmployeeBulkImportModal({
  isOpen,
  onClose,
  onImportComplete,
  actorName = "Admin",
}: EmployeeBulkImportModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [rawRows, setRawRows] = useState<Record<string, any>[]>([]);
  const [mappedRows, setMappedRows] = useState<Record<string, any>[]>([]);
  const [importMode, setImportMode] = useState<"STRICT" | "UPSERT">("STRICT");
  const [isImporting, setIsImporting] = useState(false);
  const [result, setResult] = useState<BulkImportResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setResult(null);
    setParseError(null);

    try {
      const { headers, rows } = await parseFileToRows(selected);
      const mapping = autoMapEmployeeHeaders(headers);
      const normalized = rows.map((r) => {
        const obj: Record<string, any> = {};
        Object.entries(mapping).forEach(([srcHeader, targetKey]) => {
          if (targetKey) obj[targetKey] = r[srcHeader];
        });
        // Preserve any unmapped keys like emergencyPhone / vehicleNumber if present
        if (r.emergencyPhone !== undefined && obj.emergencyPhone === undefined) obj.emergencyPhone = r.emergencyPhone;
        if (r["Emergency Phone"] !== undefined && obj.emergencyPhone === undefined) obj.emergencyPhone = r["Emergency Phone"];
        if (r.vehicleNumber !== undefined && obj.vehicleNumber === undefined) obj.vehicleNumber = r.vehicleNumber;
        if (r["Vehicle Number"] !== undefined && obj.vehicleNumber === undefined) obj.vehicleNumber = r["Vehicle Number"];
        return obj;
      });
      setRawRows(rows);
      setMappedRows(normalized);
    } catch (err: any) {
      setParseError(err.message || "Failed to parse file.");
    }
  };

  const handleExecuteImport = async () => {
    if (mappedRows.length === 0) return;
    setIsImporting(true);
    try {
      const res = await executeUniversalBulkImport(
        "EMPLOYEE",
        file?.name || "employees_import.csv",
        mappedRows,
        file?.name.endsWith(".xlsx") ? "EXCEL" : "CSV",
        actorName,
        importMode
      );
      setResult(res);
      if (res.successCount > 0) {
        onImportComplete();
      }
    } catch (err: any) {
      setParseError(err.message || "Import failed.");
    } finally {
      setIsImporting(false);
    }
  };

  const handleDownloadErrorFile = () => {
    if (!result || result.errorReport.length === 0) return;
    const failedRows = result.errorReport.map((errItem) => {
      const originalRow = rawRows[errItem.row - 1] || errItem.sample || {};
      return {
        ...originalRow,
        "Error Reason": errItem.error,
      };
    });
    const csv = Papa.unparse(failedRows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `employee_import_errors_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const resetState = () => {
    setFile(null);
    setRawRows([]);
    setMappedRows([]);
    setResult(null);
    setParseError(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white dark:bg-[#22252B] rounded-2xl border border-slate-300 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-[#1E2024]">
          <div className="flex items-center gap-2.5">
            <UploadCloud className="w-5 h-5 text-[#3B5E78] dark:text-[#76A2C4]" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Import Employees (Bulk Data Importer)
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Checks duplicates against DB & within file, validates formats, and generates an Error File for failed rows.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              resetState();
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-100 dark:bg-[#181A1E] border border-slate-300 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#3B5E78] dark:text-[#76A2C4]" />
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Need a template?
              </span>
            </div>
            <button
              type="button"
              onClick={() => downloadSampleTemplate("EMPLOYEE")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#22252B] border border-slate-300 dark:border-slate-600 font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              Download Sample CSV
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                1. Upload CSV / Excel File
              </label>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleFileSelect}
                className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#3B5E78] file:text-white hover:file:brightness-110 border border-slate-300 dark:border-slate-600 rounded-xl p-1.5 bg-white dark:bg-[#181A1E]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                2. Duplicate Handling Mode
              </label>
              <select
                value={importMode}
                onChange={(e) => setImportMode(e.target.value as "STRICT" | "UPSERT")}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#181A1E] text-slate-900 dark:text-slate-100"
              >
                <option value="STRICT">Strict: Reject Duplicates (Recommended)</option>
                <option value="UPSERT">Update / Overwrite Existing Records</option>
              </select>
            </div>
          </div>

          {parseError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 font-medium">
              {parseError}
            </div>
          )}

          {file && !result && (
            <div className="p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#181A1E] flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-900 dark:text-slate-100">{file.name}</span>
                <span className="ml-2 text-slate-600 dark:text-slate-400">
                  ({mappedRows.length} rows ready for validation & import)
                </span>
              </div>
              <button
                type="button"
                disabled={isImporting || mappedRows.length === 0}
                onClick={handleExecuteImport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3B5E78] dark:bg-[#76A2C4] text-white dark:text-slate-950 font-bold disabled:opacity-50"
              >
                {isImporting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                {isImporting ? "Importing..." : "Validate & Import"}
              </button>
            </div>
          )}

          {/* Validation & Import Summary */}
          {result && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#181A1E]">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Total Rows Uploaded</div>
                  <div className="text-xl font-black text-slate-900 dark:text-slate-100">{result.totalRecords}</div>
                </div>
                <div className="p-3 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/20">
                  <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Successfully Imported
                  </div>
                  <div className="text-xl font-black text-emerald-700 dark:text-emerald-300">{result.successCount}</div>
                </div>
                <div className="p-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/20">
                  <div className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-400 flex items-center gap-1">
                    <XCircle className="w-3 h-3" /> Failed / Rejected
                  </div>
                  <div className="text-xl font-black text-rose-700 dark:text-rose-300">{result.failureCount}</div>
                </div>
              </div>

              {result.failureCount > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" />
                      Rejected Rows ({result.failureCount}) — Fix and re-upload
                    </span>
                    <button
                      type="button"
                      onClick={handleDownloadErrorFile}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Error File
                    </button>
                  </div>

                  <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-300 dark:border-slate-700">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-100 dark:bg-[#181A1E] text-slate-700 dark:text-slate-300 font-bold">
                        <tr>
                          <th className="px-3 py-2">Row #</th>
                          <th className="px-3 py-2">Employee ID / Email</th>
                          <th className="px-3 py-2">Error Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                        {result.errorReport.map((err, i) => (
                          <tr key={i} className="bg-white dark:bg-[#22252B]">
                            <td className="px-3 py-1.5 font-mono font-bold">{err.row}</td>
                            <td className="px-3 py-1.5 font-mono">
                              {err.sample?.empCode || err.sample?.email || "—"}
                            </td>
                            <td className="px-3 py-1.5 text-rose-700 dark:text-rose-300 font-medium">
                              {err.error}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-2 bg-slate-50 dark:bg-[#1E2024]">
          <button
            type="button"
            onClick={() => {
              resetState();
              onClose();
            }}
            className="px-4 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
