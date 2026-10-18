"use client";

import { useState, useEffect } from "react";
import {
  User,
  Phone,
  Mail,
  Building,
  MapPin,
  Shield,
  Clock,
  CheckCircle2,
  AlertCircle,
  X,
  Edit3,
  Send,
  Eye,
  GitBranch,
  RefreshCw,
} from "lucide-react";
import { getCurrentUserProfile } from "@/actions/employee";
import { submitProfileChangeRequest } from "@/actions/approvals";
import { getPicklistOptions } from "@/actions/picklists";

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ProfileModal({ isOpen, onClose }: ProfileModalProps) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [employee, setEmployee] = useState<any | null>(null);
  const [pendingRequest, setPendingRequest] = useState<any | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);

  // Picklists
  const [designationOptions, setDesignationOptions] = useState<any[]>([]);
  const [departmentOptions, setDepartmentOptions] = useState<any[]>([]);

  // Form Fields
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    designation: "",
    department: "",
    territoryName: "",
  });
  const [submittedReason, setSubmittedReason] = useState("");
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadProfileData();
    }
  }, [isOpen]);

  const loadProfileData = async () => {
    setLoading(true);
    setStatusMessage(null);
    try {
      const [profileRes, desigRes, deptRes] = await Promise.all([
        getCurrentUserProfile(),
        getPicklistOptions("DESIGNATION"),
        getPicklistOptions("DEPARTMENT"),
      ]);

      if (profileRes.employee) {
        setEmployee(profileRes.employee);
        setPendingRequest(profileRes.pendingRequest);
        setFormData({
          name: profileRes.employee.name || "",
          phone: profileRes.employee.phone || "",
          designation: profileRes.employee.designation || "",
          department: profileRes.employee.department || "",
          territoryName: profileRes.employee.territoryName || "",
        });
      }
      setDesignationOptions(desigRes);
      setDepartmentOptions(deptRes);
    } catch (e: any) {
      console.error("Error loading profile:", e);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  // Calculate changed fields
  const changedFields: { fieldKey: string; fieldLabel: string; oldValue: string; newValue: string }[] = [];
  if (employee) {
    if (formData.phone.trim() !== (employee.phone || "").trim()) {
      changedFields.push({
        fieldKey: "phone",
        fieldLabel: "Phone Number",
        oldValue: employee.phone || "Not set",
        newValue: formData.phone.trim(),
      });
    }
    if (formData.designation.trim() !== (employee.designation || "").trim()) {
      changedFields.push({
        fieldKey: "designation",
        fieldLabel: "Designation",
        oldValue: employee.designation || "Not set",
        newValue: formData.designation.trim(),
      });
    }
    if (formData.department.trim() !== (employee.department || "").trim()) {
      changedFields.push({
        fieldKey: "department",
        fieldLabel: "Department",
        oldValue: employee.department || "Not set",
        newValue: formData.department.trim(),
      });
    }
    if (formData.territoryName.trim() !== (employee.territoryName || "").trim()) {
      changedFields.push({
        fieldKey: "territoryName",
        fieldLabel: "Assigned Territory",
        oldValue: employee.territoryName || "Not set",
        newValue: formData.territoryName.trim(),
      });
    }
  }

  const handleSubmitChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (changedFields.length === 0) {
      alert("No changes detected.");
      return;
    }

    setSubmitting(true);
    setStatusMessage(null);
    try {
      const res = await submitProfileChangeRequest(
        employee.id,
        changedFields,
        submittedReason || "Employee requested detail updates"
      );

      if (res.success) {
        setStatusMessage({
          type: "success",
          text: `Your ${changedFields.length} change(s) have been submitted to the designated approver. Each field will be reviewed separately.`,
        });
        setIsEditMode(false);
        setSubmittedReason("");
        // Reload state
        await loadProfileData();
      }
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.message || "Failed to submit change request",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-gradient-to-tr from-indigo-600 to-rose-500 text-white font-bold text-base flex items-center justify-center shadow-md shadow-indigo-500/20">
              {employee?.name ? employee.name.slice(0, 2).toUpperCase() : "RS"}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                {employee?.name || "User Profile"}
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold uppercase tracking-wider">
                  {employee?.status || "ACTIVE"}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {employee?.empCode} • {employee?.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isEditMode ? (
              <button
                onClick={() => setIsEditMode(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition border border-indigo-200 dark:border-indigo-800"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Details
              </button>
            ) : (
              <button
                onClick={() => setIsEditMode(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition"
              >
                Cancel Edit
              </button>
            )}

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Status Notification Banner */}
        {statusMessage && (
          <div
            className={`px-6 py-3 text-xs flex items-center gap-2 border-b ${
              statusMessage.type === "success"
                ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                : "bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800"
            }`}
          >
            {statusMessage.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Pending Request Banner */}
        {pendingRequest && (
          <div className="mx-6 mt-4 p-3.5 rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs space-y-2">
            <div className="flex items-center justify-between font-semibold">
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                Approval Request in Progress ({pendingRequest.items?.length || 0} fields)
              </span>
              <span className="text-[10px] font-mono bg-amber-200 dark:bg-amber-900 px-2 py-0.5 rounded text-amber-800 dark:text-amber-100">
                Routed to: {pendingRequest.approverName || pendingRequest.approverRole}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-amber-200/60 dark:border-amber-900/40">
              {pendingRequest.items?.map((item: any) => (
                <div
                  key={item.id}
                  className="p-2 rounded-lg bg-white/60 dark:bg-slate-900/60 border border-amber-200/50 dark:border-amber-900/30 flex items-center justify-between"
                >
                  <div>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 text-[11px]">
                      {item.fieldLabel}:
                    </span>
                    <div className="text-[10px] text-slate-500 line-through">{item.oldValue || "None"}</div>
                    <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      {item.newValue}
                    </div>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                      item.status === "APPROVED"
                        ? "bg-emerald-100 text-emerald-700"
                        : item.status === "REJECTED"
                        ? "bg-rose-100 text-rose-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Body Content */}
        <div className="p-6 overflow-y-auto space-y-5 text-slate-800 dark:text-slate-200 text-xs">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-400">
              <RefreshCw className="h-6 w-6 animate-spin mb-2" />
              <span>Loading employee profile...</span>
            </div>
          ) : !isEditMode ? (
            /* VIEW MODE */
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 space-y-1">
                  <span className="text-slate-400 text-[11px] font-medium flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-indigo-500" /> Full Name
                  </span>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                    {employee?.name}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 space-y-1">
                  <span className="text-slate-400 text-[11px] font-medium flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-indigo-500" /> Official Email
                  </span>
                  <p className="font-mono text-slate-800 dark:text-slate-200">
                    {employee?.email}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 space-y-1">
                  <span className="text-slate-400 text-[11px] font-medium flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-indigo-500" /> Primary Phone
                  </span>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                    {employee?.phone || "Not configured"}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 space-y-1">
                  <span className="text-slate-400 text-[11px] font-medium flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 text-indigo-500" /> Designation
                  </span>
                  <p className="font-semibold text-indigo-600 dark:text-indigo-400 text-sm">
                    {employee?.designation}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 space-y-1">
                  <span className="text-slate-400 text-[11px] font-medium flex items-center gap-1.5">
                    <Building className="h-3.5 w-3.5 text-indigo-500" /> Department
                  </span>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                    {employee?.department || "Field Sales"}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 space-y-1">
                  <span className="text-slate-400 text-[11px] font-medium flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-indigo-500" /> Territory Coverage
                  </span>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                    {employee?.territoryName || "All Territories"}
                  </p>
                </div>
              </div>

              {/* Hierarchy info */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 space-y-2">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <GitBranch className="h-4 w-4 text-indigo-500" />
                  Reporting Hierarchy
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-400">
                  <div>
                    <span className="text-[11px] text-slate-400">Direct Manager:</span>
                    <p className="font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                      {employee?.manager ? `${employee.manager.name} (${employee.manager.designation})` : "Head of Hierarchy / Super Admin"}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400">Direct Reports:</span>
                    <p className="font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                      {employee?.directReports?.length || 0} team member(s)
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* EDIT & SUBMIT APPROVAL MODE */
            <form onSubmit={handleSubmitChanges} className="space-y-4">
              <div className="p-3 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 rounded-xl text-indigo-900 dark:text-indigo-200 text-xs">
                Modifications to your profile are submitted to your designated Approver.
                <strong> Each field is reviewed independently</strong> (e.g. phone may be approved while territory is declined).
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500 text-xs"
                    placeholder="+91 98200 11223"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Designation *
                  </label>
                  <select
                    value={formData.designation}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500 text-xs"
                  >
                    {designationOptions.map((opt) => (
                      <option key={opt.id} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Department *
                  </label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500 text-xs"
                  >
                    {departmentOptions.map((opt) => (
                      <option key={opt.id} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Assigned Territory
                  </label>
                  <input
                    type="text"
                    value={formData.territoryName}
                    onChange={(e) => setFormData({ ...formData, territoryName: e.target.value })}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500 text-xs"
                    placeholder="e.g. West Mumbai, North Zone"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Reason for Change Request (Optional note to Approver)
                </label>
                <textarea
                  rows={2}
                  value={submittedReason}
                  onChange={(e) => setSubmittedReason(e.target.value)}
                  placeholder="e.g. Updating mobile number and transferring to Mumbai West territory as per regional reorganization."
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500 text-xs resize-none"
                />
              </div>

              {/* Real-time Field Diff Preview */}
              {changedFields.length > 0 && (
                <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="font-bold text-slate-700 dark:text-slate-300 text-xs flex items-center gap-1.5">
                    <Eye className="h-4 w-4 text-indigo-500" />
                    Field Changes to Submit ({changedFields.length}):
                  </div>
                  <div className="space-y-1.5">
                    {changedFields.map((cf) => (
                      <div
                        key={cf.fieldKey}
                        className="flex items-center justify-between text-xs py-1 border-b border-slate-200/60 dark:border-slate-800/60 last:border-0"
                      >
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {cf.fieldLabel}:
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="line-through text-slate-400">{cf.oldValue}</span>
                          <span className="text-slate-400">→</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            {cf.newValue}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditMode(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || changedFields.length === 0}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-md shadow-indigo-600/30 disabled:opacity-50"
                >
                  {submitting ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Submit {changedFields.length} Change(s) for Approval
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
