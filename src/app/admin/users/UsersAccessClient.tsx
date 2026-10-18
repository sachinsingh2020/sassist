"use client";

import { useState, useTransition } from "react";
import {
  Shield,
  Key,
  Users,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  CheckCircle2,
  AlertCircle,
  Search,
  Filter,
  Save,
  X,
  RefreshCw,
  Sliders,
  UserCheck,
  UserX,
  ArrowRight,
  ShieldAlert,
  Sparkles,
  ChevronRight,
  ExternalLink,
  Plus,
} from "lucide-react";
import {
  adminCreateUser,
  adminUpdateUserCredentials,
  adminUpdateUserPermissions,
  switchActiveUser,
} from "@/actions/auth";
import { SYSTEM_MODULES, ModulePermissionConfig } from "@/lib/permissions";

import ExportButton from "@/components/ExportButton";
import RefreshButton from "@/components/RefreshButton";
import { Role } from "@prisma/client";

interface UserItem {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
  employee: any | null;
  permissions: {
    isSuperAdmin?: boolean;
    modules: Record<string, ModulePermissionConfig>;
    hiddenFields?: string[];
  };
  updatedAt: Date | string;
}

interface UsersAccessClientProps {
  initialUsers: UserItem[];
  currentUser: any;
}

export default function UsersAccessClient({ initialUsers, currentUser }: UsersAccessClientProps) {
  const [users, setUsers] = useState<UserItem[]>(initialUsers);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isPending, startTransition] = useTransition();

  // Modals
  const [credModalUser, setCredModalUser] = useState<UserItem | null>(null);
  const [permModalUser, setPermModalUser] = useState<UserItem | null>(null);

  // Credential Form State
  const [credForm, setCredForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    role: "SALES_REP" as Role,
    isActive: true,
  });
  const [showPassword, setShowPassword] = useState(false);

  // Create User Form State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "password123",
    role: "SALES_REP" as Role,
    empCode: "",
    designation: "",
    department: "Field Sales",
  });
  const [showCreatePassword, setShowCreatePassword] = useState(false);

  // Permission Form State
  const [permModules, setPermModules] = useState<Record<string, ModulePermissionConfig>>({});
  const [hiddenFields, setHiddenFields] = useState<string[]>([]);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const filteredUsers = users.filter((u) => {
    const q = searchTerm.toLowerCase();
    const matchSearch =
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.employee?.empCode && u.employee.empCode.toLowerCase().includes(q)) ||
      (u.employee?.designation && u.employee.designation.toLowerCase().includes(q));
    const matchRole = roleFilter === "ALL" || u.role === roleFilter;
    const matchStatus =
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" && u.isActive) ||
      (statusFilter === "INACTIVE" && !u.isActive);

    return matchSearch && matchRole && matchStatus;
  });

  const handleOpenCredentials = (u: UserItem) => {
    setCredModalUser(u);
    setCredForm({
      name: u.name,
      email: u.email,
      phone: u.phone || "",
      password: "",
      role: u.role,
      isActive: u.isActive,
    });
    setShowPassword(false);
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credModalUser) return;
    setMessage(null);

    startTransition(async () => {
      const res = await adminUpdateUserCredentials(credModalUser.id, {
        name: credForm.name,
        email: credForm.email,
        phone: credForm.phone,
        password: credForm.password || undefined,
        role: credForm.role,
        isActive: credForm.isActive,
      });

      if (res.success && res.user) {
        setUsers((prev) =>
          prev.map((item) =>
            item.id === credModalUser.id
              ? {
                  ...item,
                  name: res.user.name,
                  email: res.user.email,
                  role: res.user.role,
                  isActive: res.user.isActive,
                  phone: res.user.phone,
                }
              : item
          )
        );
        setMessage({
          type: "success",
          text: `Credentials for ${res.user.name} (${res.user.email}) successfully updated!`,
        });
        setCredModalUser(null);
      } else {
        setMessage({ type: "error", text: res.error || "Failed to update login credentials." });
      }
    });
  };

  const handleOpenPermissions = (u: UserItem) => {
    setPermModalUser(u);
    // Initialize module permissions from user config
    const currentMods = u.permissions?.modules || {};
    const initialized: Record<string, ModulePermissionConfig> = {};

    SYSTEM_MODULES.forEach((m) => {
      initialized[m.key] = currentMods[m.key] || {
        visible: true,
        access: u.role === "SUPER_ADMIN" ? "FULL" : "READ_ONLY",
      };
    });

    setPermModules(initialized);
    setHiddenFields(u.permissions?.hiddenFields || []);
  };

  const handleToggleModuleVisibility = (modKey: string) => {
    setPermModules((prev) => ({
      ...prev,
      [modKey]: {
        ...prev[modKey],
        visible: !prev[modKey]?.visible,
      },
    }));
  };

  const handleToggleModuleAccess = (modKey: string) => {
    setPermModules((prev) => ({
      ...prev,
      [modKey]: {
        ...prev[modKey],
        access: prev[modKey]?.access === "FULL" ? "READ_ONLY" : "FULL",
      },
    }));
  };

  const handleSetAllVisibility = (visible: boolean) => {
    setPermModules((prev) => {
      const updated: Record<string, ModulePermissionConfig> = {};
      Object.keys(prev).forEach((k) => {
        updated[k] = { ...prev[k], visible };
      });
      return updated;
    });
  };

  const handleSetAllAccess = (access: "FULL" | "READ_ONLY") => {
    setPermModules((prev) => {
      const updated: Record<string, ModulePermissionConfig> = {};
      Object.keys(prev).forEach((k) => {
        updated[k] = { ...prev[k], access };
      });
      return updated;
    });
  };

  const handleSavePermissions = async () => {
    if (!permModalUser) return;
    setMessage(null);

    startTransition(async () => {
      const res = await adminUpdateUserPermissions(permModalUser.id, {
        modules: permModules,
        hiddenFields,
      });

      if (res.success && res.permissions) {
        setUsers((prev) =>
          prev.map((item) =>
            item.id === permModalUser.id ? { ...item, permissions: res.permissions as any } : item
          )
        );
        setMessage({
          type: "success",
          text: `Permissions for ${permModalUser.name} saved! Modules and access rights updated.`,
        });
        setPermModalUser(null);
      } else {
        setMessage({ type: "error", text: res.error || "Failed to update permissions." });
      }
    });
  };

  const handleSwitchUser = async (u: UserItem) => {
    startTransition(async () => {
      const res = await switchActiveUser(u.id);
      if (res.success) {
        window.location.reload();
      } else {
        alert(res.error || "Could not switch user.");
      }
    });
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    startTransition(async () => {
      const res = await adminCreateUser({
        name: createForm.name,
        email: createForm.email,
        phone: createForm.phone,
        role: createForm.role,
        passwordPlain: createForm.password,
        empCode: createForm.empCode || undefined,
        designation: createForm.designation || undefined,
        department: createForm.department || undefined,
      });

      if (res.success && res.user) {
        setUsers((prev) => [
          {
            id: res.user.id,
            name: res.user.name,
            email: res.user.email,
            phone: res.user.phone,
            role: res.user.role,
            isActive: res.user.isActive,
            employee: {
              id: "new-emp-" + Date.now(),
              empCode: createForm.empCode || "EMP-NEW",
              name: res.user.name,
              designation: createForm.designation || res.user.role,
              department: createForm.department || "Field Sales",
            },
            permissions: { modules: {} },
            updatedAt: new Date(),
          },
          ...prev,
        ]);
        setMessage({
          type: "success",
          text: `User account '${createForm.name}' created successfully with role ${createForm.role}!`,
        });
        setCreateModalOpen(false);
        setCreateForm({
          name: "",
          email: "",
          phone: "",
          password: "password123",
          role: "SALES_REP" as Role,
          empCode: "",
          designation: "",
          department: "Field Sales",
        });
      } else {
        setMessage({ type: "error", text: res.error || "Failed to create user account." });
      }
    });
  };

  // Group modules by category
  const moduleGroups = ["Workforce", "Commercial", "Field Operations", "Reports & Folders", "Automation", "Administration"];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
            <Shield className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            User Login Credentials & Access Control (RBAC)
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mt-1">
            Manage individual login credentials, reset passwords, grant or restrict edit rights, and hide panels or reports.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <RefreshButton label="Refresh" />
          <ExportButton
            data={users.map((u) => ({
              Name: u.name,
              Email: u.email,
              EmpCode: u.employee?.empCode || "N/A",
              Designation: u.employee?.designation || "N/A",
              Role: u.role,
              Status: u.isActive ? "Active" : "Inactive",
            }))}
            filename="user_credentials_directory.csv"
            label="Export Users"
          />
          <button
            onClick={() => setCreateModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/20 transition"
          >
            <Plus className="w-4 h-4" />
            Create New User
          </button>
        </div>
      </div>

      {/* Message alert */}
      {message && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center justify-between border ${
            message.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300"
              : "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {message.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
          <button onClick={() => setMessage(null)} className="text-slate-400 hover:text-slate-600">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Quick Switcher Bar */}
      <div className="p-3.5 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-indigo-950 dark:text-indigo-200">
          <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <span>Active User Session:</span>
          <span className="px-2.5 py-0.5 rounded-full bg-indigo-600 text-white font-bold text-[11px]">
            {currentUser?.name || "Rajesh Sharma"} ({currentUser?.role || "SUPER_ADMIN"})
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] text-slate-500 font-medium">Quick switch:</span>
          {users.slice(0, 4).map((u) => (
            <button
              key={u.id}
              onClick={() => handleSwitchUser(u)}
              disabled={isPending || u.id === currentUser?.id}
              className={`text-[11px] px-2.5 py-1 rounded-lg font-medium transition border ${
                u.id === currentUser?.id
                  ? "bg-indigo-600 text-white border-indigo-600 cursor-default"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              {u.name.split(" ")[0]} ({u.role.replace(/_/g, " ").toLowerCase()})
            </button>
          ))}
        </div>
      </div>

      {/* Filters & Search */}
      <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, email, employee code, or designation..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="text-xs py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 focus:outline-none"
          >
            <option value="ALL">All Roles ({users.length})</option>
            <option value="SUPER_ADMIN">Super Admin</option>
            <option value="AREA_SALES_MANAGER">Area Sales Manager</option>
            <option value="SALES_REP">Sales Representative</option>
            <option value="DISTRIBUTOR">Distributor / Stockist</option>
            <option value="RETAILER">Retailer</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Logins</option>
            <option value="INACTIVE">Deactivated</option>
          </select>
        </div>
      </div>

      {/* Users Directory Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4">User Account & ID</th>
                <th className="py-3 px-4">Login Email / Username</th>
                <th className="py-3 px-4">Assigned Role</th>
                <th className="py-3 px-4">Access Rights</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Admin Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredUsers.map((u) => {
                const hiddenCount = Object.values(u.permissions?.modules || {}).filter(
                  (m) => m.visible === false
                ).length;
                const readOnlyCount = Object.values(u.permissions?.modules || {}).filter(
                  (m) => m.visible !== false && m.access === "READ_ONLY"
                ).length;

                return (
                  <tr key={u.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50 transition">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-xs shrink-0 border border-indigo-200 dark:border-indigo-800">
                          {u.name
                            .split(" ")
                            .map((p) => p[0])
                            .slice(0, 2)
                            .join("")}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 dark:text-slate-100">{u.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {u.employee ? (
                              <span>
                                {u.employee.empCode} • {u.employee.designation}
                              </span>
                            ) : (
                              <span>System Account</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-mono text-xs text-indigo-600 dark:text-indigo-400 font-semibold">
                        {u.email}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{u.phone || "No phone added"}</div>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                          u.role === "SUPER_ADMIN"
                            ? "bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                            : u.role === "AREA_SALES_MANAGER"
                            ? "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                            : u.role === "DISTRIBUTOR"
                            ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                            : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                        }`}
                      >
                        {u.role.replace(/_/g, " ")}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <div className="space-y-1">
                        {u.role === "SUPER_ADMIN" ? (
                          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                            <Shield className="h-3 w-3" /> Full System Power
                          </span>
                        ) : (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {hiddenCount > 0 ? (
                              <span className="text-[10px] px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900 font-bold">
                                {hiddenCount} Hidden Panels
                              </span>
                            ) : (
                              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-medium">
                                All Panels Visible
                              </span>
                            )}
                            {readOnlyCount > 0 && (
                              <span className="text-[10px] px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900 font-bold">
                                {readOnlyCount} Read-Only
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      {u.isActive ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                          <CheckCircle2 className="h-3 w-3" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 px-2 py-0.5 rounded-full border border-rose-200 dark:border-rose-800">
                          <UserX className="h-3 w-3" /> Inactive
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          onClick={() => handleOpenCredentials(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition"
                        >
                          <Key className="h-3.5 w-3.5 text-indigo-500" />
                          Login Details
                        </button>

                        <button
                          onClick={() => handleOpenPermissions(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 transition"
                        >
                          <Sliders className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                          Rights & Visibility
                        </button>

                        <button
                          onClick={() => handleSwitchUser(u)}
                          disabled={isPending}
                          title="Switch active session to this user"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-slate-800 transition"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: EDIT LOGIN CREDENTIALS */}
      {credModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/50">
              <div className="flex items-center gap-2">
                <Key className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Change Login Credentials
                </h3>
              </div>
              <button
                onClick={() => setCredModalUser(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCredentials} className="p-6 space-y-4">
              <div className="p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 text-xs text-indigo-950 dark:text-indigo-200">
                Editing login authentication details for <strong>{credModalUser.name}</strong>. User can sign in using this Email/Username and password.
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={credForm.name}
                  onChange={(e) => setCredForm({ ...credForm, name: e.target.value })}
                  className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Login Email / Username <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={credForm.email}
                  onChange={(e) => setCredForm({ ...credForm, email: e.target.value })}
                  className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Set New Password
                  </label>
                  <span className="text-[10px] text-slate-400">Leave blank to keep current</span>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter new password (min. 4 chars)..."
                    value={credForm.password}
                    onChange={(e) => setCredForm({ ...credForm, password: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-3 pr-9 py-2 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    System Role
                  </label>
                  <select
                    value={credForm.role}
                    onChange={(e) => setCredForm({ ...credForm, role: e.target.value as Role })}
                    className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2 text-slate-900 dark:text-slate-100 focus:outline-none"
                  >
                    <option value="SUPER_ADMIN">Super Admin</option>
                    <option value="AREA_SALES_MANAGER">Area Sales Manager</option>
                    <option value="SALES_REP">Sales Representative</option>
                    <option value="DISTRIBUTOR">Distributor / Stockist</option>
                    <option value="RETAILER">Retailer</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Login Status
                  </label>
                  <select
                    value={credForm.isActive ? "ACTIVE" : "INACTIVE"}
                    onChange={(e) => setCredForm({ ...credForm, isActive: e.target.value === "ACTIVE" })}
                    className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2 text-slate-900 dark:text-slate-100 focus:outline-none"
                  >
                    <option value="ACTIVE">Active (Can Login)</option>
                    <option value="INACTIVE">Deactivated (Blocked)</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCredModalUser(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-600/30 transition disabled:opacity-50"
                >
                  {isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Credentials
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: GRANULAR RIGHTS & HIDE PANELS / REPORTS */}
      {permModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/50">
              <div className="flex items-center gap-2">
                <Sliders className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Granular Access Rights & Panel Visibility: {permModalUser.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Role: {permModalUser.role} • Choose which panels to hide, or set Read-Only to remove edit rights.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setPermModalUser(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Quick Bulk Actions */}
            <div className="px-6 py-3 bg-slate-100/70 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs flex-wrap">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Quick bulk configuration:</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSetAllVisibility(true)}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-semibold hover:bg-slate-50"
                >
                  Show All Panels
                </button>
                <button
                  type="button"
                  onClick={() => handleSetAllAccess("READ_ONLY")}
                  className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-300 text-[11px] font-semibold hover:bg-amber-100"
                >
                  Set All Read-Only (Remove Edit)
                </button>
                <button
                  type="button"
                  onClick={() => handleSetAllAccess("FULL")}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold hover:bg-emerald-100"
                >
                  Grant Full Edit
                </button>
              </div>
            </div>

            {/* Module list */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {moduleGroups.map((group) => {
                const groupMods = SYSTEM_MODULES.filter((m) => m.group === group);
                if (groupMods.length === 0) return null;

                return (
                  <div key={group} className="space-y-3">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 pb-1 border-b border-slate-200 dark:border-slate-800">
                      {group}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {groupMods.map((mod) => {
                        const cfg = permModules[mod.key] || { visible: true, access: "FULL" };
                        const isVisible = cfg.visible !== false;
                        const isReadOnly = cfg.access === "READ_ONLY";

                        return (
                          <div
                            key={mod.key}
                            className={`p-3.5 rounded-xl border transition flex items-center justify-between gap-3 ${
                              !isVisible
                                ? "bg-slate-50/50 dark:bg-slate-950/20 border-slate-200 dark:border-slate-800 opacity-60"
                                : isReadOnly
                                ? "bg-amber-50/30 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50"
                                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-xs"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-xs text-slate-900 dark:text-slate-100 truncate">
                                  {mod.label}
                                </span>
                              </div>
                              <span className="font-mono text-[10px] text-slate-400 block mt-0.5">
                                {mod.path}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {/* Visibility Toggle */}
                              <button
                                type="button"
                                onClick={() => handleToggleModuleVisibility(mod.key)}
                                title={isVisible ? "Click to HIDE panel" : "Click to SHOW panel"}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition border ${
                                  isVisible
                                    ? "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200"
                                    : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-900"
                                }`}
                              >
                                {isVisible ? (
                                  <>
                                    <Eye className="h-3 w-3 text-emerald-500" /> Visible
                                  </>
                                ) : (
                                  <>
                                    <EyeOff className="h-3 w-3 text-rose-500" /> Hidden
                                  </>
                                )}
                              </button>

                              {/* Access Level Toggle */}
                              {isVisible && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleModuleAccess(mod.key)}
                                  title={
                                    isReadOnly
                                      ? "Read-Only: User CANNOT edit, add, or delete"
                                      : "Full Access: User can view and edit"
                                  }
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition border ${
                                    isReadOnly
                                      ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900"
                                      : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900"
                                  }`}
                                >
                                  {isReadOnly ? (
                                    <>
                                      <Lock className="h-3 w-3 text-amber-500" /> Read Only
                                    </>
                                  ) : (
                                    <>
                                      <Unlock className="h-3 w-3 text-emerald-500" /> Full Edit
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/50">
              <span className="text-xs text-slate-500">
                Hidden panels will disappear from user navigation; Read-only will block edits.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPermModalUser(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSavePermissions}
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-600/30 transition disabled:opacity-50"
                >
                  {isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Apply Rights & Visibility
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create New User Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
                  <Plus className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Create New User Account
                  </h3>
                  <p className="text-xs text-slate-500">
                    Provision login credentials and assign role permissions
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.name}
                    onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                    placeholder="e.g. Ramesh Patel"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Email Address (Login ID) *
                  </label>
                  <input
                    type="email"
                    required
                    value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                    placeholder="e.g. ramesh@sassist.com"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Assigned Role *
                  </label>
                  <select
                    value={createForm.role}
                    onChange={(e) => setCreateForm({ ...createForm, role: e.target.value as Role })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="SUPER_ADMIN">SUPER_ADMIN (Full Control)</option>
                    <option value="AREA_SALES_MANAGER">AREA_SALES_MANAGER</option>
                    <option value="SALES_REP">SALES_REP (Field Officer)</option>
                    <option value="DISTRIBUTOR">DISTRIBUTOR (Stockist)</option>
                    <option value="RETAILER">RETAILER (Store Partner)</option>
                    <option value="PROMOTER">PROMOTER (In-Store)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Employee Code
                  </label>
                  <input
                    type="text"
                    value={createForm.empCode}
                    onChange={(e) => setCreateForm({ ...createForm, empCode: e.target.value })}
                    placeholder="e.g. EMP-501 (Auto if blank)"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    value={createForm.designation}
                    onChange={(e) => setCreateForm({ ...createForm, designation: e.target.value })}
                    placeholder="e.g. Senior Area Executive"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={createForm.department}
                    onChange={(e) => setCreateForm({ ...createForm, department: e.target.value })}
                    placeholder="e.g. Field Sales"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Login Password *
                </label>
                <div className="relative">
                  <input
                    type={showCreatePassword ? "text" : "password"}
                    required
                    value={createForm.password}
                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                    placeholder="Set temporary or permanent password..."
                    className="w-full px-3 py-2 pr-9 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCreatePassword(!showCreatePassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showCreatePassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Default password is <code className="text-indigo-600">password123</code>.
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-600/30 transition disabled:opacity-50"
                >
                  {isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
