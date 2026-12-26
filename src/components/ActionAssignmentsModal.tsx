"use client";

import React, { useEffect, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  X,
  MapPin,
  Store,
  UserCheck,
  Share2,
  ArrowRightLeft,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  History,
} from "lucide-react";
import {
  getAssignmentPopupData,
  shareOrTransferAssignment,
  getEntityAuditLogs,
  type AssignmentPopupData,
} from "@/actions/entityAssignments";

interface ActionAssignmentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  sourceType: "EMPLOYEE" | "CLIENT" | "LEAD" | "ADDRESS" | "PRODUCT" | "SCHEME";
  sourceId: string;
  sourceLabel: string;
  sourceMasterId: string;
}

type TabKey = "BEATS" | "CLIENTS" | "LEADS";

export default function ActionAssignmentsModal({
  isOpen,
  onClose,
  sourceType,
  sourceId,
  sourceLabel,
  sourceMasterId,
}: ActionAssignmentsModalProps) {
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<AssignmentPopupData | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("BEATS");
  const [targetSearch, setTargetSearch] = useState("");
  const [selectedTargetId, setSelectedTargetId] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [logTarget, setLogTarget] = useState<{ type: "BEAT" | "CLIENT" | "LEAD"; id: string; label: string } | null>(null);
  const [logEntries, setLogEntries] = useState<any[]>([]);
  const [logLoading, setLogLoading] = useState(false);

  const openEntityLog = async (type: "BEAT" | "CLIENT" | "LEAD", id: string, label: string) => {
    setLogTarget({ type, id, label });
    setLogLoading(true);
    try {
      const rows = await getEntityAuditLogs(type, id);
      setLogEntries(rows || []);
    } catch {
      setLogEntries([]);
    } finally {
      setLogLoading(false);
    }
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  const loadData = async (preserveFeedback = false) => {
    setLoading(true);
    if (!preserveFeedback) setFeedback(null);
    try {
      const res = await getAssignmentPopupData({
        sourceType,
        sourceId,
        sourceLabel,
        sourceMasterId,
      });
      setData(res);
      if (!selectedTargetId && res.activeTargets.length > 0) {
        setSelectedTargetId(res.activeTargets[0].id);
      }
    } catch (e: any) {
      setFeedback({ type: "err", text: e?.message || "Failed to load linked records." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && sourceId) {
      loadData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, sourceId, sourceType]);

  const filteredTargets = useMemo(() => {
    if (!data) return [];
    const q = targetSearch.trim().toLowerCase();
    if (!q) return data.activeTargets;
    return data.activeTargets.filter(
      (t) =>
        t.masterId.toLowerCase().includes(q) ||
        t.empCode.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.designation.toLowerCase().includes(q)
    );
  }, [data, targetSearch]);

  const handleAction = async (
    itemType: "BEAT" | "CLIENT" | "LEAD",
    action: "SHARE" | "TRANSFER",
    itemId: string
  ) => {
    if (!selectedTargetId) {
      setFeedback({ type: "err", text: "Please select a target active ID first." });
      return;
    }
    const key = `${itemType}-${action}-${itemId}`;
    setBusyKey(key);
    setFeedback(null);
    try {
      const res = await shareOrTransferAssignment({
        itemType,
        action,
        itemId,
        fromEmployeeId: sourceType === "EMPLOYEE" ? sourceId : undefined,
        toEmployeeId: selectedTargetId,
      });
      if (res.success) {
        setFeedback({ type: "ok", text: res.message });
        await loadData(true);
      } else {
        setFeedback({ type: "err", text: res.message });
      }
    } catch (e: any) {
      setFeedback({ type: "err", text: e?.message || "Action failed." });
    } finally {
      setBusyKey(null);
    }
  };

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 backdrop-blur-[1px] p-3"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-white dark:bg-[#22252B] border border-slate-300 dark:border-slate-600 rounded-2xl shadow-2xl overflow-hidden text-xs"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#1E2024] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-[#3B5E78] text-white shrink-0">
              {sourceMasterId}
            </span>
            <div className="truncate">
              <div className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                {sourceLabel}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                Linked Beat, Client & Lead List — Share / Transfer within Company #{data?.cmpid ?? 1}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => loadData(false)}
              disabled={loading}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Refresh Counts"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Target Active ID Selector Bar (searchable) */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-[#22252B] flex flex-col sm:flex-row sm:items-center gap-2">
          <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
            Target Active ID:
          </span>
          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={targetSearch}
              onChange={(e) => setTargetSearch(e.target.value)}
              placeholder="Search ID, name or designation..."
              className="w-full h-7 pl-8 pr-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#181A1E] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#3B5E78]"
            />
          </div>
          <select
            value={selectedTargetId}
            onChange={(e) => setSelectedTargetId(e.target.value)}
            className="flex-1 h-7 px-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#181A1E] text-slate-900 dark:text-slate-100 font-medium focus:outline-none"
          >
            {filteredTargets.length === 0 ? (
              <option value="">No active target IDs found</option>
            ) : (
              filteredTargets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.masterId} — {t.name} ({t.designation})
                </option>
              ))
            )}
          </select>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`mx-4 mt-2 px-3 py-1.5 rounded-lg border text-[11px] flex items-center gap-1.5 ${
              feedback.type === "ok"
                ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300"
                : "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300"
            }`}
          >
            {feedback.type === "ok" ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Tabs with Live Counts */}
        <div className="px-4 pt-2.5 flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setActiveTab("BEATS")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-t-lg border-b-2 transition ${
              activeTab === "BEATS"
                ? "border-[#3B5E78] text-[#3B5E78] dark:text-[#76A2C4] bg-slate-100/70 dark:bg-slate-800/50"
                : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Beat List</span>
            <span className="px-1.5 py-0.2 rounded-full bg-slate-200 dark:bg-slate-700 font-mono text-[10px]">
              {data?.beats.length ?? 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("CLIENTS")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-t-lg border-b-2 transition ${
              activeTab === "CLIENTS"
                ? "border-[#3B5E78] text-[#3B5E78] dark:text-[#76A2C4] bg-slate-100/70 dark:bg-slate-800/50"
                : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>Client List</span>
            <span className="px-1.5 py-0.2 rounded-full bg-slate-200 dark:bg-slate-700 font-mono text-[10px]">
              {data?.clients.length ?? 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("LEADS")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-t-lg border-b-2 transition ${
              activeTab === "LEADS"
                ? "border-[#3B5E78] text-[#3B5E78] dark:text-[#76A2C4] bg-slate-100/70 dark:bg-slate-800/50"
                : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Lead List</span>
            <span className="px-1.5 py-0.2 rounded-full bg-slate-200 dark:bg-slate-700 font-mono text-[10px]">
              {data?.leads.length ?? 0}
            </span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5 bg-[#F4F3EF] dark:bg-[#181A1E]">
          {loading && !data ? (
            <div className="py-10 text-center text-slate-500">Loading linked records...</div>
          ) : activeTab === "BEATS" ? (
            data && data.beats.length > 0 ? (
              data.beats.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-[#22252B] border border-slate-200 dark:border-slate-700"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {b.code}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {b.name}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Day: {b.dayOfWeek || "Any"} • Assigned: {b.assignedToName}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEntityLog("BEAT", b.id, b.name)}
                      className="h-7 px-2 inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold"
                      title="View Change / Share / Transfer Log"
                    >
                      <History className="w-3 h-3" /> Log
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null || !selectedTargetId}
                      onClick={() => handleAction("BEAT", "SHARE", b.id)}
                      className="h-7 px-2 inline-flex items-center gap-1 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold disabled:opacity-50"
                    >
                      <Share2 className="w-3 h-3" /> Share
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null || !selectedTargetId}
                      onClick={() => handleAction("BEAT", "TRANSFER", b.id)}
                      className="h-7 px-2 inline-flex items-center gap-1 rounded-lg bg-[#3B5E78] text-white text-[11px] font-semibold disabled:opacity-50"
                    >
                      <ArrowRightLeft className="w-3 h-3" /> Transfer
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-10 text-center text-slate-500">No linked beats found.</div>
            )
          ) : activeTab === "CLIENTS" ? (
            data && data.clients.length > 0 ? (
              data.clients.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-[#22252B] border border-slate-200 dark:border-slate-700"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {c.clientCode}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {c.businessName}
                      </span>
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                        {c.relation}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {c.clientType} • {c.phone} • Owner: {c.ownerName}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEntityLog("CLIENT", c.id, c.businessName)}
                      className="h-7 px-2 inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold"
                      title="View Change / Share / Transfer Log"
                    >
                      <History className="w-3 h-3" /> Log
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null || !selectedTargetId}
                      onClick={() => handleAction("CLIENT", "SHARE", c.id)}
                      className="h-7 px-2 inline-flex items-center gap-1 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold disabled:opacity-50"
                    >
                      <Share2 className="w-3 h-3" /> Share
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null || !selectedTargetId}
                      onClick={() => handleAction("CLIENT", "TRANSFER", c.id)}
                      className="h-7 px-2 inline-flex items-center gap-1 rounded-lg bg-[#3B5E78] text-white text-[11px] font-semibold disabled:opacity-50"
                    >
                      <ArrowRightLeft className="w-3 h-3" /> Transfer
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-10 text-center text-slate-500">No linked clients found.</div>
            )
          ) : data && data.leads.length > 0 ? (
            data.leads.map((l) => (
              <div
                key={l.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-[#22252B] border border-slate-200 dark:border-slate-700"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {l.businessName}
                    </span>
                    <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300">
                      {l.stage}
                    </span>
                    <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {l.relation}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {l.contactName} • {l.phone} • {l.leadType} • Owner: {l.ownerName}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEntityLog("LEAD", l.id, l.businessName)}
                    className="h-7 px-2 inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold"
                    title="View Change / Share / Transfer Log"
                  >
                    <History className="w-3 h-3" /> Log
                  </button>
                  <button
                    type="button"
                    disabled={busyKey !== null || !selectedTargetId}
                    onClick={() => handleAction("LEAD", "SHARE", l.id)}
                    className="h-7 px-2 inline-flex items-center gap-1 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold disabled:opacity-50"
                  >
                    <Share2 className="w-3 h-3" /> Share
                  </button>
                  <button
                    type="button"
                    disabled={busyKey !== null || !selectedTargetId}
                    onClick={() => handleAction("LEAD", "TRANSFER", l.id)}
                    className="h-7 px-2 inline-flex items-center gap-1 rounded-lg bg-[#3B5E78] text-white text-[11px] font-semibold disabled:opacity-50"
                  >
                    <ArrowRightLeft className="w-3 h-3" /> Transfer
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="py-10 text-center text-slate-500">No linked leads found.</div>
          )}
        </div>
        {/* Entity Audit Log Sub-Modal */}
        {logTarget && (
          <div className="border-t border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E2024] p-3 max-h-56 overflow-y-auto space-y-2">
            <div className="flex items-center justify-between">
              <div className="font-bold text-xs flex items-center gap-1.5 text-slate-900 dark:text-slate-100">
                <History className="w-3.5 h-3.5 text-[#3B5E78]" />
                Audit Log: {logTarget.type} — {logTarget.label}
              </div>
              <button
                type="button"
                onClick={() => setLogTarget(null)}
                className="text-[11px] font-semibold text-slate-500 hover:text-rose-600"
              >
                Close Log
              </button>
            </div>
            {logLoading ? (
              <div className="text-[11px] text-slate-500 py-3">Loading history...</div>
            ) : logEntries.length === 0 ? (
              <div className="text-[11px] text-slate-500 py-3">No change / share / transfer logs recorded yet.</div>
            ) : (
              <div className="space-y-1.5">
                {logEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#22252B] text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-indigo-700 dark:text-indigo-300">
                        {entry.action}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {new Date(entry.timestamp).toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="text-slate-700 dark:text-slate-300 mt-0.5">
                      By: <strong>{entry.actorName}</strong> ({entry.actorEmail})
                    </div>
                    {entry.reason && (
                      <div className="text-slate-600 dark:text-slate-400 mt-0.5">{entry.reason}</div>
                    )}
                    {entry.newValues && (
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5 break-all">
                        {JSON.stringify(entry.newValues)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
