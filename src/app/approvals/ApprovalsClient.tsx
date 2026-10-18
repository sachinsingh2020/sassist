"use client";

import { useState } from "react";
import {
  CheckCheck,
  Clock,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  User,
  Sliders,
  Send,
  Eye,
  Filter,
  Plus,
  RefreshCw,
  Mail,
  ArrowRight,
  GitBranch,
} from "lucide-react";
import {
  batchReviewApprovalItems,
  updateApprovalHierarchyRule,
  createApprovalHierarchyRule,
} from "@/actions/approvals";
import ExportButton from "@/components/ExportButton";
import RefreshButton from "@/components/RefreshButton";

interface ApprovalsClientProps {
  initialRequests: any[];
  initialRules: any[];
  initialNotifications: any[];
  employeesList: any[];
}

export default function ApprovalsClient({
  initialRequests,
  initialRules,
  initialNotifications,
  employeesList,
}: ApprovalsClientProps) {
  const [activeTab, setActiveTab] = useState<"REQUESTS" | "HIERARCHY" | "NOTIFICATIONS">("REQUESTS");
  const [requests, setRequests] = useState<any[]>(initialRequests);
  const [rules, setRules] = useState<any[]>(initialRules);
  const [notifications, setNotifications] = useState<any[]>(initialNotifications);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [typeFilter, setTypeFilter] = useState("ALL");

  // Granular Field-by-Field decisions state: { [requestId]: { [itemId]: { decision: 'APPROVED' | 'REJECTED', reason: '' } } }
  const [itemDecisions, setItemDecisions] = useState<
    Record<string, Record<string, { decision: "APPROVED" | "REJECTED"; reason: string }>>
  >({});
  const [submittingRequestId, setSubmittingRequestId] = useState<string | null>(null);

  // Edit / Add Rule Modal
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<any | null>(null);
  const [ruleForm, setRuleForm] = useState({
    approvalType: "EMPLOYEE_PROFILE_CHANGE",
    name: "",
    description: "",
    approverType: "ROLE_BASED",
    approverRole: "SUPER_ADMIN",
    specificApproverId: "",
    autoApproveAfterHours: 48,
  });

  const filteredRequests = requests.filter((r) => {
    if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
    if (typeFilter !== "ALL" && r.approvalType !== typeFilter) return false;
    return true;
  });

  const setItemDecision = (
    requestId: string,
    itemId: string,
    decision: "APPROVED" | "REJECTED",
    reason: string = ""
  ) => {
    setItemDecisions((prev) => ({
      ...prev,
      [requestId]: {
        ...(prev[requestId] || {}),
        [itemId]: { decision, reason },
      },
    }));
  };

  const handleApplyDecisions = async (requestId: string) => {
    const reqDecisions = itemDecisions[requestId];
    if (!reqDecisions || Object.keys(reqDecisions).length === 0) {
      alert("Please mark at least one field item as Approved or Rejected before submitting.");
      return;
    }

    const payload = Object.entries(reqDecisions).map(([itemId, val]) => ({
      itemId,
      decision: val.decision,
      rejectionReason: val.reason,
    }));

    setSubmittingRequestId(requestId);
    try {
      const res = await batchReviewApprovalItems(requestId, payload, "Super Admin (Rajesh Sharma)");
      if (res.success && res.request) {
        setRequests((prev) =>
          prev.map((r) => (r.id === requestId ? res.request : r))
        );
        alert(res.message);
      }
    } catch (e: any) {
      alert("Error applying decisions: " + e.message);
    } finally {
      setSubmittingRequestId(null);
    }
  };

  const handleOpenEditRule = (rule: any) => {
    setEditingRule(rule);
    setRuleForm({
      approvalType: rule.approvalType,
      name: rule.name,
      description: rule.description || "",
      approverType: rule.approverType,
      approverRole: rule.approverRole || "SUPER_ADMIN",
      specificApproverId: rule.specificApproverId || "",
      autoApproveAfterHours: rule.autoApproveAfterHours || 48,
    });
    setRuleModalOpen(true);
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let specificApproverName = "";
      if (ruleForm.approverType === "SPECIFIC_USER" && ruleForm.specificApproverId) {
        const emp = employeesList.find((em) => em.id === ruleForm.specificApproverId);
        specificApproverName = emp ? emp.name : "";
      }

      if (editingRule) {
        const res = await updateApprovalHierarchyRule(editingRule.id, {
          name: ruleForm.name,
          description: ruleForm.description,
          approverType: ruleForm.approverType,
          approverRole: ruleForm.approverRole,
          specificApproverId: ruleForm.specificApproverId || null,
          specificApproverName: specificApproverName || null,
          autoApproveAfterHours: Number(ruleForm.autoApproveAfterHours),
        });
        if (res.success) {
          setRules((prev) =>
            prev.map((r) => (r.id === editingRule.id ? res.rule : r))
          );
        }
      } else {
        const res = await createApprovalHierarchyRule({
          ...ruleForm,
          specificApproverName,
        });
        if (res.success) {
          setRules((prev) => [...prev, res.rule]);
        }
      }
      setRuleModalOpen(false);
    } catch (err: any) {
      alert("Error saving rule: " + err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
            <CheckCheck className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            Approval Workflows & Hierarchy Settings
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mt-1">
            Review field-level change requests separately, configure approval routing matrices, and monitor automated user notifications.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <RefreshButton label="Refresh" />
          <ExportButton data={requests} filename="approval_requests.csv" label="Export Approvals" />

          {/* Tab Selector */}
          <div className="flex rounded-xl p-1 bg-slate-200/80 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold">
            <button
              onClick={() => setActiveTab("REQUESTS")}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeTab === "REQUESTS"
                  ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Approval Queue ({requests.filter((r) => r.status === "PENDING").length})
            </button>
            <button
              onClick={() => setActiveTab("HIERARCHY")}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeTab === "HIERARCHY"
                  ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Hierarchy Rules ({rules.length})
            </button>
            <button
              onClick={() => setActiveTab("NOTIFICATIONS")}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeTab === "NOTIFICATIONS"
                  ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Mail & Notifications ({notifications.length})
            </button>
          </div>
        </div>
      </div>

      {activeTab === "REQUESTS" ? (
        /* TAB 1: PENDING & HISTORICAL APPROVAL REQUESTS WITH FIELD-BY-FIELD GRANULAR DECISION */
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
            <div className="flex items-center gap-1.5 flex-wrap w-full sm:w-auto">
              {["ALL", "PENDING", "APPROVED", "PARTIALLY_APPROVED", "REJECTED"].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                    statusFilter === st
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200"
                  }`}
                >
                  {st.replace("_", " ")}
                </button>
              ))}
            </div>

            <div className="w-full sm:w-auto">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="w-full sm:w-auto bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs rounded-lg px-3 py-1.5 outline-none focus:border-indigo-500"
              >
                <option value="ALL">All Approval Types</option>
                <option value="EMPLOYEE_PROFILE_CHANGE">Employee Profile Changes</option>
                <option value="CLIENT_CHANGE">Client / Lead KYC Changes</option>
                <option value="EXPENSE_APPROVAL">Expense Claims</option>
                <option value="LEAVE_ATTENDANCE_APPROVAL">Leave & Attendance</option>
                <option value="ORDER_DISCOUNT_APPROVAL">Order Discounts</option>
              </select>
            </div>
          </div>

          {/* Requests List */}
          {filteredRequests.length === 0 ? (
            <div className="py-16 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400 space-y-2">
              <CheckCircle2 className="h-10 w-10 mx-auto text-emerald-500 opacity-80" />
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                No approval requests matching status '{statusFilter}'.
              </p>
              <p className="text-xs">
                When employees submit profile or master changes, they will appear here for granular field review.
              </p>
            </div>
          ) : (
            filteredRequests.map((req) => {
              const isPending = req.status === "PENDING";
              const currentDecisions = itemDecisions[req.id] || {};

              return (
                <div
                  key={req.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden transition"
                >
                  {/* Card Header */}
                  <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold text-sm">
                        {req.requestedByName?.slice(0, 2).toUpperCase() || "RQ"}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                            {req.requestedByName}
                          </h3>
                          <span className="font-mono text-[10px] text-slate-500">
                            ({req.requestedByEmail})
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                            {req.approvalType.replace(/_/g, " ")}
                          </span>
                          <span>•</span>
                          <span>Submitted: {new Date(req.createdAt).toLocaleString("en-IN")}</span>
                          <span>•</span>
                          <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                            Approver: {req.approverName || req.approverRole || "SUPER_ADMIN"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide uppercase ${
                          req.status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : req.status === "PARTIALLY_APPROVED"
                            ? "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                            : req.status === "REJECTED"
                            ? "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 animate-pulse"
                        }`}
                      >
                        {req.status.replace("_", " ")}
                      </span>
                    </div>
                  </div>

                  {/* Submission Reason */}
                  {req.submittedReason && (
                    <div className="px-5 py-2.5 bg-slate-50/30 dark:bg-slate-950/20 border-b border-slate-100 dark:border-slate-800/60 text-xs text-slate-600 dark:text-slate-400 italic">
                      " {req.submittedReason} "
                    </div>
                  )}

                  {/* Field-by-Field Granular Review Table */}
                  <div className="p-4 sm:p-5 space-y-3">
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center justify-between">
                      <span>Requested Field Modifications ({req.items?.length || 0})</span>
                      <span className="text-[11px] font-normal text-slate-500">
                        Approver can accept or decline each field independently.
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800 text-[11px]">
                            <th className="py-2.5 px-3">Field</th>
                            <th className="py-2.5 px-3">Current / Old Value</th>
                            <th className="py-2.5 px-3">Requested New Value</th>
                            <th className="py-2.5 px-3">Decision</th>
                            <th className="py-2.5 px-3">Reason / Rejection Note</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                          {req.items?.map((item: any) => {
                            const itemDec = currentDecisions[item.id];
                            const isItemPending = item.status === "PENDING";

                            return (
                              <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition">
                                <td className="py-3 px-3 font-semibold text-slate-900 dark:text-slate-100">
                                  {item.fieldLabel}
                                  <div className="font-mono text-[10px] text-slate-400 font-normal">
                                    {item.fieldKey}
                                  </div>
                                </td>

                                <td className="py-3 px-3 text-slate-500 line-through">
                                  {item.oldValue || "<empty>"}
                                </td>

                                <td className="py-3 px-3 font-bold text-emerald-600 dark:text-emerald-400">
                                  {item.newValue || "<empty>"}
                                </td>

                                <td className="py-3 px-3">
                                  {isItemPending && isPending ? (
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setItemDecision(
                                            req.id,
                                            item.id,
                                            "APPROVED",
                                            itemDec?.reason || ""
                                          )
                                        }
                                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                                          itemDec?.decision === "APPROVED"
                                            ? "bg-emerald-600 text-white shadow-xs"
                                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-emerald-50 hover:text-emerald-700"
                                        }`}
                                      >
                                        ✓ Approve
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setItemDecision(
                                            req.id,
                                            item.id,
                                            "REJECTED",
                                            itemDec?.reason || ""
                                          )
                                        }
                                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                                          itemDec?.decision === "REJECTED"
                                            ? "bg-rose-600 text-white shadow-xs"
                                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                                        }`}
                                      >
                                        ✕ Reject
                                      </button>
                                    </div>
                                  ) : (
                                    <span
                                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                        item.status === "APPROVED"
                                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                                          : item.status === "REJECTED"
                                          ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400"
                                          : "bg-amber-100 text-amber-800"
                                      }`}
                                    >
                                      {item.status}
                                    </span>
                                  )}
                                </td>

                                <td className="py-3 px-3">
                                  {isItemPending && isPending ? (
                                    <input
                                      type="text"
                                      placeholder={
                                        itemDec?.decision === "REJECTED"
                                          ? "Reason for rejection (mandatory)..."
                                          : "Optional review note..."
                                      }
                                      value={itemDec?.reason || ""}
                                      onChange={(e) =>
                                        setItemDecision(
                                          req.id,
                                          item.id,
                                          itemDec?.decision || "REJECTED",
                                          e.target.value
                                        )
                                      }
                                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded p-1.5 text-xs outline-none focus:border-indigo-500"
                                    />
                                  ) : (
                                    <span className="text-[11px] text-slate-500 italic">
                                      {item.rejectionReason || item.reviewedBy ? `By ${item.reviewedBy}: ${item.rejectionReason || "Approved"}` : "-"}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Submit Decision Button */}
                    {isPending && (
                      <div className="flex items-center justify-between pt-2">
                        <span className="text-xs text-slate-500">
                          Decisions marked for {Object.keys(currentDecisions).length} of {req.items?.length || 0} fields.
                        </span>
                        <button
                          onClick={() => handleApplyDecisions(req.id)}
                          disabled={
                            submittingRequestId === req.id ||
                            Object.keys(currentDecisions).length === 0
                          }
                          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-md shadow-indigo-600/30 disabled:opacity-40"
                        >
                          {submittingRequestId === req.id ? (
                            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          Apply Decisions & Send Mail Notification
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : activeTab === "HIERARCHY" ? (
        /* TAB 2: APPROVAL HIERARCHY CONFIGURATION PANEL */
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              Approval Routing Hierarchy Matrices
            </h2>
            <button
              onClick={() => {
                setEditingRule(null);
                setRuleForm({
                  approvalType: "EXPENSE_APPROVAL",
                  name: "Custom Expense Approval Rule",
                  description: "Route expenses above threshold",
                  approverType: "ROLE_BASED",
                  approverRole: "AREA_SALES_MANAGER",
                  specificApproverId: "",
                  autoApproveAfterHours: 48,
                });
                setRuleModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Add Hierarchy Rule
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rules.map((rule) => (
              <div
                key={rule.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                      {rule.name}
                    </h3>
                    <span className="font-mono text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
                      {rule.approvalType}
                    </span>
                  </div>
                  <button
                    onClick={() => handleOpenEditRule(rule)}
                    className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
                  >
                    Configure
                  </button>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {rule.description || "Enforces mandatory authorization before modifications take effect."}
                </p>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-[11px] text-slate-400">Approver Matrix:</span>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      {rule.approverType === "REPORTING_MANAGER"
                        ? "Direct Reporting Manager"
                        : rule.approverType === "ROLE_BASED"
                        ? `Role: ${rule.approverRole}`
                        : `User: ${rule.specificApproverName || "Selected Member"}`}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400">Turnaround SLA:</span>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      {rule.autoApproveAfterHours} Hours
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* TAB 3: MAIL & NOTIFICATION LOGS */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Mail className="h-4 w-4 text-indigo-500" />
              Automated User Notifications & Email Dispatch Audit
            </h2>
            <ExportButton data={notifications} filename="notifications_audit.csv" label="Export Logs" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Recipient</th>
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-4">Message Content</th>
                  <th className="py-3 px-4">Mail Delivery</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                {notifications.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No notifications recorded yet.
                    </td>
                  </tr>
                ) : (
                  notifications.map((n) => (
                    <tr key={n.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono text-slate-500">
                        {new Date(n.createdAt).toLocaleString("en-IN", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {n.recipientName || "User"}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">{n.recipientEmail}</div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-indigo-600 dark:text-indigo-400">
                        {n.title}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-md">
                        {n.message}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3 text-emerald-500" /> Dispatched
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Configure Approval Hierarchy Rule */}
      {ruleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sliders className="h-4 w-4 text-indigo-600" />
                Configure Approval Rule
              </h3>
              <button
                onClick={() => setRuleModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveRule} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Rule Name *
                </label>
                <input
                  type="text"
                  required
                  value={ruleForm.name}
                  onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Approval Type *
                </label>
                <select
                  value={ruleForm.approvalType}
                  onChange={(e) => setRuleForm({ ...ruleForm, approvalType: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                >
                  <option value="EMPLOYEE_PROFILE_CHANGE">Employee Profile Change</option>
                  <option value="CLIENT_CHANGE">Client / Lead KYC Change</option>
                  <option value="EXPENSE_APPROVAL">Expense Claim Approval</option>
                  <option value="LEAVE_ATTENDANCE_APPROVAL">Leave & Attendance Regularization</option>
                  <option value="ORDER_DISCOUNT_APPROVAL">Special Order Discount</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Who Approves? (Hierarchy Routing) *
                </label>
                <select
                  value={ruleForm.approverType}
                  onChange={(e) => setRuleForm({ ...ruleForm, approverType: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                >
                  <option value="REPORTING_MANAGER">Direct Reporting Manager (Hierarchy)</option>
                  <option value="ROLE_BASED">Designated Enterprise Role</option>
                  <option value="SPECIFIC_USER">Specific Employee</option>
                </select>
              </div>

              {ruleForm.approverType === "ROLE_BASED" && (
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Designated Approver Role
                  </label>
                  <select
                    value={ruleForm.approverRole}
                    onChange={(e) => setRuleForm({ ...ruleForm, approverRole: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                  >
                    <option value="SUPER_ADMIN">SUPER_ADMIN (Executive)</option>
                    <option value="AREA_SALES_MANAGER">AREA_SALES_MANAGER</option>
                    <option value="REGIONAL_DIRECTOR">REGIONAL_DIRECTOR</option>
                    <option value="ZONAL_HEAD">ZONAL_HEAD</option>
                  </select>
                </div>
              )}

              {ruleForm.approverType === "SPECIFIC_USER" && (
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Select Specific Approver
                  </label>
                  <select
                    value={ruleForm.specificApproverId}
                    onChange={(e) => setRuleForm({ ...ruleForm, specificApproverId: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                  >
                    <option value="">-- Choose Employee --</option>
                    {employeesList.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.designation})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Auto-Approve / SLA Threshold (Hours)
                </label>
                <input
                  type="number"
                  value={ruleForm.autoApproveAfterHours}
                  onChange={(e) =>
                    setRuleForm({ ...ruleForm, autoApproveAfterHours: Number(e.target.value) })
                  }
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setRuleModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs"
                >
                  Save Hierarchy Rule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
