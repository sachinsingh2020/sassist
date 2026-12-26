"use client";

import React, { useState, useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  Plus,
  Search,
  Filter,
  UserCheck,
  UserX,
  Shield,
  Clock,
  History,
  GitBranch,
  ChevronRight,
  ArrowRight,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Briefcase,
  MapPin,
  Save,
  X,
  Phone,
  Mail,
  UserPlus,
  RefreshCw,
  Eye,
  Edit2,
  Lock,
  Columns3,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  RotateCcw,
  UploadCloud,
  GripVertical,
} from "lucide-react";
import EmployeeBulkImportModal from "@/components/EmployeeBulkImportModal";
import type { EmployeeFieldConfigDTO } from "@/lib/employeeFieldRegistry";
import { validateFieldValue } from "@/lib/employeeFieldRegistry";
import { useAuth } from "@/components/AuthProvider";
import {
  createEmployee,
  updateEmployee,
  markPositionVacant,
  occupyVacantPosition,
  occupyVacantWithExistingEmployee,
  createDelegatedAccess,
  revokeDelegatedAccess,
  getEmployeeById,
  toggleEmployeeStatus,
  getFreshEmployeeModalOptions,
} from "@/actions/employee";
import {
  saveUserColumnPreference,
  resetUserColumnPreference,
} from "@/actions/columnSettings";
import {
  ColumnCatalogItem,
  ColumnConfigItem,
  getDefaultColumnConfigs,
} from "@/lib/columnCatalog";
import MasterSelectWithAdd, { MasterOptionItem } from "@/components/MasterSelectWithAdd";
import SearchableSelect from "@/components/SearchableSelect";
import type { MasterRightsDTO } from "@/actions/masterRights";
import ExportButton from "@/components/ExportButton";
import RefreshButton from "@/components/RefreshButton";
import MasterDataControls, {
  SortableTh,
  filterAndSortDataset,
  MasterViewType,
  SortConfig,
  FilterGroupConfig,
  MasterPagination,
  PageSizeOption,
} from "@/components/MasterDataControls";
import { createQuickAddressFromDropdown } from "@/actions/address";
import ActionAssignmentsModal from "@/components/ActionAssignmentsModal";
import { resolveMasterDisplayId, MASTER_ID_PREFIX } from "@/lib/masterId";
import DynamicFormRenderer, {
  FieldDefinitionDTO,
} from "@/components/custom-fields/DynamicFormRenderer";
import {
  DynamicTableHeaders,
  DynamicTableRowCells,
} from "@/components/custom-fields/DynamicTableColumns";

interface EmployeeClientProps {
  initialEmployees: any[];
  stats: {
    total: number;
    active: number;
    onLeave: number;
    vacant: number;
    deactivated: number;
    departments: number;
    attendance?: {
      mgmt: number;
      present: number;
      absent: number;
      leave: number;
      nly: number;
    };
    presentUserIds?: string[];
    approvedLeaveEmpIds?: string[];
  };
  fieldDefinitions?: FieldDefinitionDTO[];
  designationOptions?: Array<{ id: string; label: string; value: string }>;
  departmentOptions?: Array<{ id: string; label: string; value: string }>;
  geoOptions?: {
    rows: any[];
    zones?: string[];
    states: string[];
    cities: string[];
    towns: string[];
    territories: string[];
  };
  initialColumnConfigs?: ColumnConfigItem[];
  catalogColumns?: ColumnCatalogItem[];
  masterRights?: MasterRightsDTO;
  employeeFieldConfigs?: EmployeeFieldConfigDTO[];
}

export default function EmployeeClient({
  initialEmployees,
  stats: initialStats,
  fieldDefinitions = [],
  designationOptions = [],
  departmentOptions = [],
  geoOptions: initialGeoOptions = { rows: [], states: [], cities: [], towns: [], territories: [] },
  initialColumnConfigs,
  catalogColumns = [],
  masterRights = {
    canAddDepartment: false,
    canAddDesignation: false,
    canAddTerritory: false,
    canAddClientType: false,
    canAddAddress: false,
  },
  employeeFieldConfigs = [],
}: EmployeeClientProps) {
  const router = useRouter();
  const { user: authUser, canWrite } = useAuth();
  const writable = canWrite("employees");

  const [designationList, setDesignationList] = useState<MasterOptionItem[]>(designationOptions);
  const [departmentList, setDepartmentList] = useState<MasterOptionItem[]>(departmentOptions);
  const [geoOptions, setGeoOptions] = useState(initialGeoOptions);
  const [modalRefreshing, setModalRefreshing] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const [columnConfigs, setColumnConfigs] = useState<ColumnConfigItem[]>(
    initialColumnConfigs && initialColumnConfigs.length > 0
      ? initialColumnConfigs
      : getDefaultColumnConfigs("EMPLOYEE_MASTER")
  );
  const [draftColumnConfigs, setDraftColumnConfigs] = useState<ColumnConfigItem[]>(columnConfigs);
  const [columnSearch, setColumnSearch] = useState("");
  const [dragColIdx, setDragColIdx] = useState<number | null>(null);

  const orderedVisibleColumns = useMemo(
    () => [...columnConfigs].filter((c) => c.visible).sort((a, b) => a.order - b.order),
    [columnConfigs]
  );

  const visibleColumns = useMemo(
    () => orderedVisibleColumns.map((c) => c.key),
    [orderedVisibleColumns]
  );

  const [columnsPopoverOpen, setColumnsPopoverOpen] = useState(false);
  const [savingColumns, setSavingColumns] = useState(false);
  const [collapsedNodeIds, setCollapsedNodeIds] = useState<Set<string>>(new Set());

  const handleOpenColumnsPopover = () => {
    if (!columnsPopoverOpen) {
      setDraftColumnConfigs([...columnConfigs]);
      setColumnSearch("");
    }
    setColumnsPopoverOpen((prev) => !prev);
  };

  // Draft-only mutations (applied & saved ONLY on clicking Save/Update)
  const handleToggleColumn = (colKey: string) => {
    setDraftColumnConfigs((prev) =>
      prev.map((c) => (c.key === colKey ? { ...c, visible: !c.visible } : c))
    );
  };

  const handleColumnDisplayNameChange = (colKey: string, displayName: string) => {
    setDraftColumnConfigs((prev) =>
      prev.map((c) => (c.key === colKey ? { ...c, displayName } : c))
    );
  };

  const handleColumnOrderChange = (colKey: string, newOrderRaw: string) => {
    const newOrder = Math.max(1, Math.min(draftColumnConfigs.length, Number(newOrderRaw) || 1));
    setDraftColumnConfigs((prev) => {
      const idx = prev.findIndex((c) => c.key === colKey);
      if (idx === -1) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(newOrder - 1, 0, moved);
      return copy.map((item, i) => ({ ...item, order: i + 1 }));
    });
  };

  const handleColDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragColIdx === null || dragColIdx === idx) return;
    setDraftColumnConfigs((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(dragColIdx, 1);
      copy.splice(idx, 0, moved);
      return copy.map((item, i) => ({ ...item, order: i + 1 }));
    });
    setDragColIdx(idx);
  };

  const handleColDragEnd = () => {
    setDragColIdx(null);
  };

  const handleSaveColumns = async () => {
    setSavingColumns(true);
    try {
      await saveUserColumnPreference("EMPLOYEE_MASTER", draftColumnConfigs);
      setColumnConfigs(draftColumnConfigs);
      setColumnsPopoverOpen(false);
    } catch (err) {
      console.error("Failed to save column preference:", err);
    } finally {
      setSavingColumns(false);
    }
  };

  const handleResetColumns = async () => {
    setSavingColumns(true);
    try {
      const res = await resetUserColumnPreference("EMPLOYEE_MASTER");
      if (res.success && "columnConfigs" in res && res.columnConfigs) {
        setColumnConfigs(res.columnConfigs);
        setDraftColumnConfigs(res.columnConfigs);
      }
    } catch (err) {
      console.error("Failed to reset column preference:", err);
    } finally {
      setSavingColumns(false);
    }
  };

  const handleModalRefresh = async () => {
    setModalRefreshing(true);
    try {
      const fresh = await getFreshEmployeeModalOptions();
      setDesignationList(fresh.designations);
      setDepartmentList(fresh.departments);
      setGeoOptions(fresh.geoOptions);
    } catch (err) {
      console.error("Failed to refresh modal options:", err);
    } finally {
      setModalRefreshing(false);
    }
  };

  const [employees, setEmployees] = useState(initialEmployees);
  const [stats, setStats] = useState(initialStats);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState<"TABLE" | "HIERARCHY">("TABLE");

  // Master Views (ACTIVE is ALWAYS default on page open)
  const [activeView, setActiveView] = useState<MasterViewType>("ACTIVE");
  const [currentSort, setCurrentSort] = useState<SortConfig>({ field: "name", direction: "asc" });
  const [activeFilters, setActiveFilters] = useState<Record<string, any>>({});

  // Dynamic Filter Configuration for Employee Master
  const employeeFilterGroups: FilterGroupConfig[] = useMemo(() => [
    {
      key: "designation",
      label: "Designation",
      type: "multi-select",
      options: designationOptions.length > 0
        ? designationOptions.map((d) => ({ label: d.label, value: d.value }))
        : Array.from(new Set(employees.map((e) => e.designation))).filter(Boolean).map((d) => ({
            label: d,
            value: d,
          })),
    },
    {
      key: "department",
      label: "Department",
      type: "multi-select",
      options: departmentOptions.length > 0
        ? departmentOptions.map((d) => ({ label: d.label, value: d.value }))
        : Array.from(new Set(employees.map((e) => e.department))).filter(Boolean).map((d) => ({
            label: d,
            value: d,
          })),
    },
    {
      key: "managerId",
      label: "Reporting Manager",
      type: "select",
      options: employees.map((e) => ({ label: `${e.name} (${e.empCode})`, value: e.id })),
    },
    {
      key: "status",
      label: "Employee Status",
      type: "select",
      options: [
        { label: "Active", value: "ACTIVE" },
        { label: "Vacant Position", value: "VACANT" },
        { label: "On Leave", value: "ON_LEAVE" },
        { label: "Inactive", value: "INACTIVE" },
      ],
    },
    {
      key: "state",
      label: "State",
      type: "text",
      placeholder: "e.g. Maharashtra, Delhi",
    },
    {
      key: "city",
      label: "City",
      type: "text",
      placeholder: "e.g. Mumbai, Pune",
    },
    {
      key: "phone",
      label: "Mobile Number",
      type: "text",
      placeholder: "e.g. 98203",
    },
    {
      key: "territoryName",
      label: "Zone / Territory",
      type: "text",
      placeholder: "e.g. West, North, Mumbai",
    },
    {
      key: "effectiveStartDate",
      label: "Joining Date",
      type: "date-range",
    },
    {
      key: "createdAt",
      label: "Created Date",
      type: "date-range",
    },
    {
      key: "updatedAt",
      label: "Modified Date",
      type: "date-range",
    },
  ], [employees, designationOptions, departmentOptions]);

  // Master Sorting Configuration
  const employeeSortOptions = [
    { field: "name", label: "Employee Name" },
    { field: "empCode", label: "Employee ID" },
    { field: "designation", label: "Designation" },
    { field: "department", label: "Department" },
    { field: "status", label: "Status" },
    { field: "createdAt", label: "Created Date" },
    { field: "updatedAt", label: "Modified Date" },
  ];

  // Robust Filtering and Sorting across complete dataset
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>("10");
  const [quickAddAddressOpen, setQuickAddAddressOpen] = useState(false);
  const [quickAddr, setQuickAddr] = useState({ zone: "", state: "", city: "", pincode: "" });

  const { filteredRecords: filteredEmployees, counts: viewCounts } = useMemo(() => {
    return filterAndSortDataset({
      records: employees,
      activeView,
      searchQuery: searchTerm,
      searchFields: ["name", "empCode", "empid", "email", "phone", "state", "city", "designation", "department", "territoryName"],
      activeFilters,
      currentSort,
    });
  }, [employees, activeView, searchTerm, activeFilters, currentSort]);

  const paginatedEmployees = useMemo(() => {
    if (pageSize === "All") return filteredEmployees;
    const size = Number(pageSize) || 10;
    const start = (currentPage - 1) * size;
    return filteredEmployees.slice(start, start + size);
  }, [filteredEmployees, currentPage, pageSize]);

  const handleRemoveFilterChip = (groupKey: string, valToRemove?: string) => {
    setActiveFilters((prev) => {
      const next = { ...prev };
      if (valToRemove && Array.isArray(next[groupKey])) {
        next[groupKey] = next[groupKey].filter((v: string) => v !== valToRemove);
        if (next[groupKey].length === 0) delete next[groupKey];
      } else {
        delete next[groupKey];
      }
      return next;
    });
  };

  // Modal States
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [actionPopupTarget, setActionPopupTarget] = useState<{
    id: string;
    label: string;
    masterId: string;
  } | null>(null);
  const [editingEmployee, setEditingEmployee] = useState<any | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Vacancy / Replacement Modal
  const [vacantModalOpen, setVacantModalOpen] = useState(false);
  const [vacantTarget, setVacantTarget] = useState<any | null>(null);
  const [occupyModalOpen, setOccupyModalOpen] = useState(false);
  const [occupyTarget, setOccupyTarget] = useState<any | null>(null);
  const [occupySelectedEmpId, setOccupySelectedEmpId] = useState("");
  const [occupyMode, setOccupyMode] = useState<"TEAM_ONLY" | "CHANGE_RH">("TEAM_ONLY");
  const [occupySubmitting, setOccupySubmitting] = useState(false);
  const [replacementForm, setReplacementForm] = useState({
    empCode: "",
    name: "",
    email: "",
    phone: "",
    reassignDirectReports: true,
  });

  // Delegated Access Modal
  const [delegateModalOpen, setDelegateModalOpen] = useState(false);
  const [delegateTarget, setDelegateTarget] = useState<any | null>(null);
  const [delegateForm, setDelegateForm] = useState({
    toEmployeeId: "",
    effectiveEnd: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
    scope: "ALL",
    reason: "Vacation / Field Transfer Coverage",
  });

  // Employee Form State
  const [formState, setFormState] = useState({
    empCode: "",
    name: "",
    email: "",
    phone: "",
    designationId: "",
    designation: "Area Sales Manager",
    department: "Field Sales",
    emergencyPhone: "",
    vehicleNumber: "",
    status: "ACTIVE",
    territoryName: "",
    state: "",
    city: "",
    town: "",
    addressId: "",
    managerId: "",
  });
  const [customFields, setCustomFields] = useState<Record<string, any>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, startSavingTransition] = useTransition();

  // Open Create Modal
  const handleOpenCreate = () => {
    setEditingEmployee(null);
    const defaultDesig = designationList[0];
    setFormState({
      empCode: `EMP-${(employees.length + 101).toString()}`,
      name: "",
      email: "",
      phone: "",
      designationId: defaultDesig?.id || "",
      designation: defaultDesig?.value || "Sales Representative",
      department: departmentList[0]?.value || "Field Sales",
      emergencyPhone: "",
      vehicleNumber: "",
      status: "ACTIVE",
      territoryName: geoOptions.territories[0] || "",
      state: geoOptions.states[0] || "",
      city: geoOptions.cities[0] || "",
      town: geoOptions.towns[0] || "",
      addressId: "",
      managerId: employees[0]?.id || "",
    });
    setCustomFields({});
    setFormError(null);
    setFormModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (emp: any) => {
    setEditingEmployee(emp);
    const matchedDesig = designationList.find((d) => d.value === emp.designation);
    setFormState({
      empCode: emp.empCode,
      name: emp.name,
      email: emp.email,
      phone: emp.phone,
      designationId: emp.designationId || matchedDesig?.id || "",
      designation: emp.designation,
      department: emp.department,
      emergencyPhone: emp.emergencyPhone || emp.customFields?.emergency_contact || "",
      vehicleNumber: emp.vehicleNumber || emp.customFields?.territory_vehicle_no || "",
      status: emp.status,
      territoryName: emp.territoryName || "",
      state: emp.state || "",
      city: emp.city || "",
      town: emp.town || "",
      addressId: emp.addressId || "",
      managerId: emp.managerId || "",
    });
    setCustomFields(emp.customFields || {});
    setFormError(null);
    setFormModalOpen(true);
  };

  // Open Detail View with Audit Log
  const handleOpenDetail = async (id: string) => {
    setDetailLoading(true);
    setDetailModalOpen(true);
    try {
      const res = await getEmployeeById(id);
      setSelectedDetail(res);
    } catch (e) {
      console.error(e);
    } finally {
      setDetailLoading(false);
    }
  };

  // Save Form Handler (enforces Validation Type, Max Length & Required on Create)
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (employeeFieldConfigs.length > 0) {
      for (const cfg of employeeFieldConfigs) {
        if (cfg.category === "AUDIT") continue;
        if (!editingEmployee && !cfg.showInCreateForm) continue;
        const val = cfg.fieldKey.startsWith("cf_")
          ? customFields[cfg.fieldKey.slice(3)]
          : (formState as any)[cfg.fieldKey];
        const err = validateFieldValue(
          val,
          cfg.validationType,
          cfg.maxLength,
          cfg.label,
          !editingEmployee ? cfg.requiredOnCreate : false
        );
        if (err) {
          setFormError(err);
          return;
        }
      }
    }

    startSavingTransition(async () => {
      try {
        const payload = {
          ...formState,
          managerId: formState.managerId || null,
          customFields,
        };

        if (editingEmployee) {
          const res = await updateEmployee(editingEmployee.id, payload);
          if (res.success && res.employee) {
            setEmployees((prev) =>
              prev.map((e) => (e.id === editingEmployee.id ? { ...e, ...res.employee } : e))
            );
            setFormModalOpen(false);
          }
        } else {
          const res = await createEmployee(payload);
          if (res.success && res.employee) {
            setEmployees((prev) => [res.employee, ...prev]);
            setStats((prev) => ({ ...prev, total: prev.total + 1, active: prev.active + 1 }));
            setFormModalOpen(false);
          }
        }
      } catch (err: any) {
        setFormError(err.message || "Failed to save employee.");
      }
    });
  };

  // Mark Position Vacant Handler
  const handleConfirmVacant = async (reason: string) => {
    if (!vacantTarget) return;
    try {
      const res = await markPositionVacant(vacantTarget.id, reason);
      if (res.success) {
        setEmployees((prev) =>
          prev.map((e) => (e.id === vacantTarget.id ? { ...e, status: "VACANT" } : e))
        );
        setStats((prev) => ({
          ...prev,
          active: Math.max(0, prev.active - 1),
          vacant: prev.vacant + 1,
        }));
        setVacantModalOpen(false);
      }
    } catch (e: any) {
      alert("Error marking vacant: " + e.message);
    }
  };

  // Occupy Vacant Position Handler
  const handleConfirmOccupy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!occupyTarget) return;
    try {
      const res = await occupyVacantPosition(occupyTarget.id, replacementForm);
      if (res.success && res.employee) {
        setEmployees((prev) => [
          res.employee,
          ...prev.map((e) => (e.id === occupyTarget.id ? { ...e, status: "INACTIVE" } : e)),
        ]);
        setStats((prev) => ({
          ...prev,
          vacant: Math.max(0, prev.vacant - 1),
          active: prev.active + 1,
        }));
        setOccupyModalOpen(false);
      }
    } catch (e: any) {
      alert("Error occupying position: " + e.message);
    }
  };

  // Delegated Access Submit
  const handleDelegateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!delegateTarget || !delegateForm.toEmployeeId) return;
    try {
      await createDelegatedAccess({
        fromEmployeeId: delegateTarget.id,
        toEmployeeId: delegateForm.toEmployeeId,
        effectiveEnd: delegateForm.effectiveEnd,
        scope: delegateForm.scope,
        reason: delegateForm.reason,
      });
      alert("Delegated access granted successfully!");
      setDelegateModalOpen(false);
    } catch (e: any) {
      alert("Error granting delegation: " + e.message);
    }
  };

  // Direct 1-Click Status Switcher (Active <-> Inactive, Vacant <-> Active)
  const handleQuickStatusToggle = async (
    employeeId: string,
    newStatus: "ACTIVE" | "INACTIVE" | "VACANT" | "ON_LEAVE"
  ) => {
    try {
      const res = await toggleEmployeeStatus(employeeId, newStatus);
      if (res.success) {
        router.refresh();
        window.location.reload();
      }
    } catch (err: any) {
      alert("Error updating status: " + err.message);
    }
  };

  // Hierarchy Tree Builder Helper + Subtree Total Count
  const { hierarchyTree, allParentIds } = useMemo(() => {
    const map = new Map<string, any>();
    employees.forEach((emp) => {
      map.set(emp.id, { ...emp, children: [] });
    });

    const roots: any[] = [];
    map.forEach((emp) => {
      if (emp.managerId && map.has(emp.managerId)) {
        map.get(emp.managerId).children.push(emp);
      } else {
        roots.push(emp);
      }
    });

    const parentIds: string[] = [];
    const computeTotals = (node: any): number => {
      if (node.children && node.children.length > 0) {
        parentIds.push(node.id);
      }
      let total = 0;
      (node.children || []).forEach((child: any) => {
        total += 1 + computeTotals(child);
      });
      node.totalDescendants = total;
      return total;
    };

    roots.forEach((r) => computeTotals(r));

    return { hierarchyTree: roots, allParentIds: parentIds };
  }, [employees]);

  const handleToggleNode = (nodeId: string) => {
    setCollapsedNodeIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  };

  const handleExpandAll = () => setCollapsedNodeIds(new Set());
  const handleCollapseAll = () => setCollapsedNodeIds(new Set(allParentIds));

  // Helper to resolve any column's display value for an employee (used in both Table & Export)
  const getEmployeeColumnValue = (emp: any, key: string): string => {
    switch (key) {
      case "empid":
        return resolveMasterDisplayId(emp, MASTER_ID_PREFIX.EMPLOYEE, 1);
      case "empCode":
        return emp.empCode || "—";
      case "name":
        return emp.name || "—";
      case "designation":
        return emp.designation || "—";
      case "department":
        return emp.department || "—";
      case "manager":
        return emp.manager ? `${emp.manager.name} (${emp.manager.empCode})` : "Executive Level (Top)";
      case "directReports":
        return `${emp.directReports?.length || 0}`;
      case "territory":
        return emp.territoryName || "—";
      case "phone":
        return emp.phone || "—";
      case "email":
        return emp.email || "—";
      case "username":
        return emp.customFields?.username || emp.user?.email || emp.empCode || "—";
      case "password":
        return "••••••••";
      case "emergencyPhone":
        return emp.emergencyPhone || emp.customFields?.emergency_contact || "—";
      case "vehicleNumber":
        return emp.vehicleNumber || emp.customFields?.territory_vehicle_no || "—";
      case "effectiveStartDate":
        return emp.effectiveStartDate ? new Date(emp.effectiveStartDate).toLocaleDateString("en-IN") : "—";
      case "status":
        return emp.status || "—";
      case "sys_id":
        return emp.id;
      case "sys_createdBy":
        return emp.createdByName || emp.createdBy || "—";
      case "sys_createdAt":
        return emp.createdAt ? new Date(emp.createdAt).toLocaleString("en-IN") : "—";
      case "sys_updatedBy":
        return emp.modifiedBy || "—";
      case "sys_modifiedName":
        return emp.modifiedName || "—";
      case "sys_updatedAt":
        return emp.updatedAt ? new Date(emp.updatedAt).toLocaleString("en-IN") : "—";
      case "sys_isActive":
        return emp.status === "ACTIVE" && emp.user?.isActive !== false ? "TRUE" : "FALSE";
      case "sys_lastLoginAt":
        return emp.user?.lastLoginAt ? new Date(emp.user.lastLoginAt).toLocaleString("en-IN") : "Never";
      default:
        if (key.startsWith("cf_")) {
          const fieldName = key.slice(3);
          const val = emp.customFields?.[fieldName];
          return val !== undefined && val !== null && val !== "" ? String(val) : "—";
        }
        return emp[key] !== undefined && emp[key] !== null ? String(emp[key]) : "—";
    }
  };

  // Dynamic KPIs & Attendance Strip recalculated immediately from filteredEmployees
  // Total Headcount ALWAYS equals Active + Deactivated
  const { filteredKpis, filteredAttendance } = useMemo(() => {
    const activeList = filteredEmployees.filter((e) => e.status === "ACTIVE");
    const active = activeList.length;
    const vacant = filteredEmployees.filter((e) => e.status === "VACANT").length;
    const deactivated = filteredEmployees.filter(
      (e) => e.status === "INACTIVE" || e.status === "DEACTIVATED"
    ).length;
    const total = active + deactivated;
    const onLeaveStatusCount = filteredEmployees.filter((e) => e.status === "ON_LEAVE").length;

    const presentSet = new Set(stats.presentUserIds || []);
    const leaveSet = new Set(stats.approvedLeaveEmpIds || []);
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    let mgmt = 0;
    let present = 0;
    let absent = 0;
    let nly = 0;
    let approvedLeave = 0;

    activeList.forEach((emp) => {
      const isMgmt =
        emp.user?.role === "SUPER_ADMIN" ||
        /director|admin|head|manager|exec/i.test(emp.designation || "") ||
        /management|executive/i.test(emp.department || "");
      const hasMarked = emp.userId ? presentSet.has(emp.userId) : false;
      const isOnLeave = leaveSet.has(emp.id);
      const loggedInToday = emp.user?.lastLoginAt
        ? new Date(emp.user.lastLoginAt) >= startOfToday
        : false;

      if (isOnLeave) approvedLeave++;
      if (hasMarked) present++;
      else if (isMgmt && !isOnLeave) mgmt++;
      else if (!isOnLeave) absent++;

      if (!loggedInToday) nly++;
    });

    return {
      filteredKpis: { total, active, vacant, deactivated },
      filteredAttendance: {
        mgmt,
        present,
        absent,
        leave: onLeaveStatusCount + approvedLeave,
        nly,
      },
    };
  }, [filteredEmployees, stats]);

  // Unified WYSIWYG Export (View == Download): exact same visible columns, order, displayName headers, and filtered rows
  const exportData = useMemo(() => {
    return filteredEmployees.map((emp) => {
      const row: Record<string, any> = {};
      orderedVisibleColumns.forEach((col) => {
        row[col.displayName || col.key] = getEmployeeColumnValue(emp, col.key);
      });
      return row;
    });
  }, [filteredEmployees, orderedVisibleColumns]);

  return (
    <div className="w-full space-y-2">
      {/* Opaque Sticky Header Area (Excel Freeze Panes): Title Row + Compact Toolbar + Top Pagination */}
      <div className="sticky top-0 z-30 bg-[#F4F3EF] dark:bg-[#181A1E] pt-0.5 pb-1.5 space-y-1.5 border-b border-slate-300 dark:border-slate-700 shadow-xs">
        {/* Header Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 pb-1.5 border-b border-slate-300 dark:border-slate-700">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-[#3B5E78] dark:bg-[#76A2C4] text-white dark:text-slate-950 shadow-sm">
              <Users className="w-5 h-5" />
            </span>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Employee Master
            </h1>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <RefreshButton label="Refresh" mode="page" />
            <ExportButton data={exportData} filename="employee_master.csv" label="Export Staff" />
            {writable && (
              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition shadow-xs"
              >
                <UploadCloud className="w-3.5 h-3.5 text-[#3B5E78] dark:text-[#76A2C4]" />
                Import Employees
              </button>
            )}

          {/* View Toggle */}
          <div className="flex rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-100 dark:bg-slate-950">
            <button
              onClick={() => setViewMode("TABLE")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition ${
                viewMode === "TABLE"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Directory List
            </button>
            <button
              onClick={() => setViewMode("HIERARCHY")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition flex items-center gap-1.5 ${
                viewMode === "HIERARCHY"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <GitBranch className="w-3.5 h-3.5 text-indigo-500" />
              Hierarchy Tree
            </button>
          </div>

          {writable ? (
            <button
              onClick={handleOpenCreate}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              Register Employee
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300">
              <Lock className="w-3.5 h-3.5 text-amber-500" />
              Read-Only Mode
            </span>
          )}
        </div>
      </div>

      {!writable && (
        <div className="flex items-center gap-2 p-3 text-xs bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 rounded-xl">
          <Lock className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            <strong>Read-Only Access:</strong> You have viewing rights for Employee Directory. Creating or modifying employee records has been restricted by your administrator.
          </span>
        </div>
      )}

      {/* Compact Master Data Controls (Search beside Filter + Top Pagination) */}
      <MasterDataControls
        activeView={activeView}
        onViewChange={(v) => {
          setActiveView(v);
          setCurrentPage(1);
        }}
        viewCounts={viewCounts}
        vacantCount={filteredKpis.vacant}
        searchQuery={searchTerm}
        onSearchChange={(q) => {
          setSearchTerm(q);
          setCurrentPage(1);
        }}
        searchPlaceholder="Search employees (comma for OR)..."
        sortOptions={employeeSortOptions}
        currentSort={currentSort}
        onSortChange={setCurrentSort}
        onResetSort={() => setCurrentSort({ field: "name", direction: "asc" })}
        filterGroups={employeeFilterGroups}
        activeFilters={activeFilters}
        onApplyFilters={(f) => {
          setActiveFilters(f);
          setCurrentPage(1);
        }}
        onClearFilters={() => {
          setActiveFilters({});
          setCurrentPage(1);
        }}
        onRemoveFilterChip={handleRemoveFilterChip}
        totalMatchingCount={filteredEmployees.length}
        totalRecordsCount={employees.length}
        topPagination={{
          totalItems: filteredEmployees.length,
          currentPage,
          pageSize,
          onPageChange: setCurrentPage,
          onPageSizeChange: setPageSize,
        }}
        inlineFilterPanel={true}
          extraToolbarControls={
            <div className="relative">
              <button
                type="button"
                onClick={handleOpenColumnsPopover}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition"
                title="Show / Hide Columns (Saved on Update)"
              >
                <Columns3 className="w-3.5 h-3.5 text-indigo-500" />
                <span>Columns</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-slate-100 dark:bg-slate-700">
                  {visibleColumns.length}
                </span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {columnsPopoverOpen && (
                <div className="absolute right-0 mt-1.5 w-[420px] max-w-[92vw] rounded-2xl bg-white dark:bg-[#22252B] border border-slate-300 dark:border-slate-600 shadow-2xl z-40 p-3 text-xs space-y-2.5">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-slate-100">
                        Customize Columns (Order & Display Name)
                      </div>
                      <div className="text-[10px] text-slate-600 dark:text-slate-400">
                        Changes apply only when you click Save / Update
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setColumnsPopoverOpen(false)}
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
                    <input
                      type="text"
                      value={columnSearch}
                      onChange={(e) => setColumnSearch(e.target.value)}
                      placeholder="Search columns (comma for OR)..."
                      className="w-full pl-8 pr-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#181A1E] text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                    {draftColumnConfigs
                      .filter((col) => {
                        const raw = columnSearch.trim();
                        if (!raw) return true;
                        const terms = raw.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
                        return terms.length === 0 || terms.some((t) => col.displayName.toLowerCase().includes(t) || col.key.toLowerCase().includes(t));
                      })
                      .map((col) => {
                        const idx = draftColumnConfigs.findIndex((c) => c.key === col.key);
                        return (
                          <div
                            key={col.key}
                            draggable
                            onDragStart={() => setDragColIdx(idx)}
                            onDragOver={(e) => handleColDragOver(e, idx)}
                            onDragEnd={handleColDragEnd}
                            className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181A1E]"
                          >
                            <span className="cursor-grab text-slate-400 hover:text-slate-700" title="Drag to reorder">
                              <GripVertical className="w-3.5 h-3.5" />
                            </span>
                            <input
                              type="checkbox"
                              checked={col.visible}
                              onChange={() => handleToggleColumn(col.key)}
                              className="rounded accent-[#3B5E78] h-3.5 w-3.5 shrink-0"
                            />
                            <input
                              type="number"
                              min={1}
                              max={draftColumnConfigs.length}
                              value={col.order}
                              onChange={(e) => handleColumnOrderChange(col.key, e.target.value)}
                              title="Column Position"
                              className="w-11 px-1 py-0.5 text-center font-mono text-[11px] rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] text-slate-900 dark:text-slate-100"
                            />
                            <input
                              type="text"
                              value={col.displayName}
                              onChange={(e) => handleColumnDisplayNameChange(col.key, e.target.value)}
                              title="Custom Display Name"
                              className="flex-1 min-w-0 px-2 py-0.5 text-xs rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] text-slate-900 dark:text-slate-100"
                            />
                          </div>
                        );
                      })}
                  </div>

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={handleResetColumns}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-rose-600 dark:text-slate-400"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset to Default
                    </button>
                    <button
                      type="button"
                      disabled={savingColumns}
                      onClick={handleSaveColumns}
                      className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-bold bg-[#3B5E78] dark:bg-[#76A2C4] text-white dark:text-slate-950 rounded-lg disabled:opacity-50"
                    >
                      <Save className="w-3 h-3" />
                      {savingColumns ? "Saving..." : "Save / Update"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          }
        />
      </div>

      {/* VIEW 1: DIRECTORY TABLE */}
      {viewMode === "TABLE" ? (
        <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E2024] shadow-xs overflow-hidden">
          <div className="overflow-auto max-h-[calc(100vh-225px)]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-20 bg-[#E9E7E1] dark:bg-[#26292E]">
                <tr className="border-b border-slate-300 dark:border-slate-600 bg-[#E9E7E1] dark:bg-[#26292E] text-[11px] font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                  <th
                    className="sticky left-0 z-30 w-[44px] min-w-[44px] px-2 py-2.5 text-center bg-[#E9E7E1] dark:bg-[#26292E] border-r border-slate-300 dark:border-slate-600"
                    title="Beat / Client / Lead Actions"
                  >
                    Act
                  </th>
                  {orderedVisibleColumns.map((col) => {
                    if (col.key === "empid") {
                      return (
                        <th
                          key={col.key}
                          className="sticky left-[44px] z-30 px-3 py-2.5 whitespace-nowrap bg-[#E9E7E1] dark:bg-[#26292E] border-r border-slate-300 dark:border-slate-600 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)]"
                          title="Immutable Multi-Tenant Employee ID (configurable in Dynamic Field Builder & Columns)"
                        >
                          {col.displayName}
                        </th>
                      );
                    }
                    const sortKeyMap: Record<string, string> = {
                      empCode: "empCode",
                      name: "name",
                      designation: "designation",
                      department: "department",
                      manager: "managerId",
                      territory: "territoryName",
                      phone: "phone",
                      email: "email",
                      status: "status",
                      sys_createdAt: "createdAt",
                      sys_updatedAt: "updatedAt",
                    };
                    const sortField = sortKeyMap[col.key];
                    if (sortField) {
                      return (
                        <SortableTh
                          key={col.key}
                          columnKey={sortField}
                          label={col.displayName}
                          currentSort={currentSort}
                          onSort={setCurrentSort}
                        />
                      );
                    }
                    return (
                      <th key={col.key} className="px-4 py-2.5 whitespace-nowrap bg-[#E9E7E1] dark:bg-[#26292E]">
                        {col.displayName}
                      </th>
                    );
                  })}
                  <th className="px-4 py-2.5 text-right bg-[#E9E7E1] dark:bg-[#26292E]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E7E1] dark:divide-[#32363E] text-xs bg-[#F7F6F2] dark:bg-[#1E2024]">
                {paginatedEmployees.map((emp, rowIdx) => {
                  const displayMasterId = resolveMasterDisplayId(
                    emp,
                    MASTER_ID_PREFIX.EMPLOYEE,
                    rowIdx + 1
                  );
                  return (
                  <tr
                    key={emp.id}
                    className="group hover:bg-[#E9E7E1] dark:hover:bg-[#26292E] transition"
                  >
                    {/* Leading Action Box before frozen empid column */}
                    <td className="sticky left-0 z-10 w-[44px] min-w-[44px] px-1.5 py-2 text-center bg-[#F7F6F2] dark:bg-[#1E2024] group-hover:bg-[#E9E7E1] dark:group-hover:bg-[#26292E] border-r border-slate-300/80 dark:border-slate-700/80">
                      <button
                        type="button"
                        onClick={() =>
                          setActionPopupTarget({
                            id: emp.id,
                            label: emp.name,
                            masterId: displayMasterId,
                          })
                        }
                        title={`View Beat, Client & Lead List for ${displayMasterId}`}
                        className="h-6 w-6 inline-flex items-center justify-center rounded border border-[#3B5E78]/40 bg-[#3B5E78]/10 hover:bg-[#3B5E78] text-[#3B5E78] hover:text-white dark:border-[#76A2C4]/40 dark:text-[#76A2C4] dark:hover:bg-[#76A2C4] dark:hover:text-slate-950 transition font-bold text-[10px]"
                      >
                        <Briefcase className="w-3 h-3" />
                      </button>
                    </td>
                    {orderedVisibleColumns.map((col) => {
                      if (col.key === "empid") {
                        return (
                          <td
                            key={col.key}
                            className="sticky left-[44px] z-10 px-3 py-2 whitespace-nowrap bg-[#F7F6F2] dark:bg-[#1E2024] group-hover:bg-[#E9E7E1] dark:group-hover:bg-[#26292E] border-r border-slate-300/80 dark:border-slate-700/80 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]"
                          >
                            <span className="font-mono text-[11px] font-bold text-[#3B5E78] dark:text-[#76A2C4] bg-[#3B5E78]/10 dark:bg-[#76A2C4]/15 px-1.5 py-0.5 rounded">
                              {displayMasterId}
                            </span>
                          </td>
                        );
                      }
                      if (col.key === "empCode") {
                        return (
                          <td key={col.key} className="px-4 py-3 whitespace-nowrap">
                            <span className="font-mono text-[11px] font-bold text-[#3B5E78] dark:text-[#76A2C4] bg-[#3B5E78]/10 dark:bg-[#76A2C4]/15 px-2 py-0.5 rounded">
                              {emp.empCode}
                            </span>
                          </td>
                        );
                      }
                      if (col.key === "name") {
                        return (
                          <td key={col.key} className="px-4 py-3 whitespace-nowrap">
                            <div
                              onClick={() => handleOpenDetail(emp.id)}
                              className="font-semibold text-slate-900 dark:text-slate-100 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                            >
                              {emp.name}
                            </div>
                          </td>
                        );
                      }
                      if (col.key === "designation") {
                        return (
                          <td key={col.key} className="px-4 py-3 whitespace-nowrap font-medium text-slate-800 dark:text-slate-200">
                            {emp.designation}
                          </td>
                        );
                      }
                      if (col.key === "department") {
                        return (
                          <td key={col.key} className="px-4 py-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                            {emp.department}
                          </td>
                        );
                      }
                      if (col.key === "manager") {
                        return (
                          <td key={col.key} className="px-4 py-3 whitespace-nowrap">
                            {emp.manager ? (
                              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#4A6B82]/10 dark:bg-[#6E94B0]/15 text-[#4A6B82] dark:text-[#6E94B0] border border-[#4A6B82]/20">
                                <span className="font-semibold">{emp.manager.name}</span>
                                <span className="text-[10px] opacity-75 font-mono">
                                  ({emp.manager.empCode})
                                </span>
                              </div>
                            ) : (
                              <span className="text-[#6B7280] dark:text-[#868E9A] text-[11px] italic">
                                Executive Level (Top)
                              </span>
                            )}
                          </td>
                        );
                      }
                      if (col.key === "directReports") {
                        return (
                          <td key={col.key} className="px-4 py-3 whitespace-nowrap">
                            {emp.directReports && emp.directReports.length > 0 ? (
                              <span className="inline-flex items-center gap-1 font-mono font-semibold text-[11px] text-[#2C3036] dark:text-[#D6D9DE] bg-[#E9E7E1] dark:bg-[#26292E] px-2 py-0.5 rounded-full">
                                <Users className="w-3 h-3 text-[#4A6B82] dark:text-[#6E94B0]" />
                                {emp.directReports.length} Reports
                              </span>
                            ) : (
                              <span className="text-[#6B7280] dark:text-[#868E9A] text-[11px]">Individual Contributor</span>
                            )}
                          </td>
                        );
                      }
                      if (col.key === "status") {
                        return (
                          <td key={col.key} className="px-4 py-3 whitespace-nowrap">
                            {emp.status === "ACTIVE" && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Active
                              </span>
                            )}
                            {emp.status === "VACANT" && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                                <AlertTriangle className="w-3 h-3 text-amber-600" /> Vacant
                              </span>
                            )}
                            {emp.status === "ON_LEAVE" && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300">
                                <Clock className="w-3 h-3 text-blue-600" /> On Leave
                              </span>
                            )}
                            {(emp.status === "INACTIVE" || emp.status === "DEACTIVATED") && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                <XCircle className="w-3 h-3 text-slate-500" /> Inactive
                              </span>
                            )}
                          </td>
                        );
                      }
                      return (
                        <td
                          key={col.key}
                          className="px-4 py-3 whitespace-nowrap text-[#2C3036] dark:text-[#D6D9DE] text-[11px]"
                        >
                          {getEmployeeColumnValue(emp, col.key)}
                        </td>
                      );
                    })}

                    {/* Actions */}
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenDetail(emp.id)}
                          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          title="View Profile & Audit Trail"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        {writable && (
                          <>
                            <button
                              onClick={() => handleOpenEdit(emp)}
                              className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition"
                              title="Edit Employee"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {/* Direct 1-Click Status Toggles */}
                            {emp.status === "ACTIVE" && (
                              <>
                                <button
                                  onClick={() => handleQuickStatusToggle(emp.id, "INACTIVE")}
                                  className="px-2 py-1 text-[10px] font-bold rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition"
                                  title="Set Inactive"
                                >
                                  Deactivate
                                </button>
                                <button
                                  onClick={() => handleQuickStatusToggle(emp.id, "VACANT")}
                                  className="px-2 py-1 text-[10px] font-bold rounded-md bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 transition"
                                  title="Mark Position Vacant"
                                >
                                  Vacate
                                </button>
                              </>
                            )}

                            {emp.status === "INACTIVE" && (
                              <button
                                onClick={() => handleQuickStatusToggle(emp.id, "ACTIVE")}
                                className="px-2 py-1 text-[10px] font-bold rounded-md bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition"
                                title="Re-activate Employee"
                              >
                                Set Active
                              </button>
                            )}

                            {emp.status === "VACANT" && (
                              <>
                                <button
                                  onClick={() => handleQuickStatusToggle(emp.id, "ACTIVE")}
                                  className="px-2 py-1 text-[10px] font-bold rounded-md bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition"
                                  title="Unvacate / Restore Active"
                                >
                                  Unvacate
                                </button>
                                <button
                                  onClick={() => {
                                    setOccupyTarget(emp);
                                    setReplacementForm({
                                      empCode: `EMP-${(employees.length + 101).toString()}`,
                                      name: "",
                                      email: "",
                                      phone: "",
                                      reassignDirectReports: true,
                                    });
                                    setOccupyModalOpen(true);
                                  }}
                                  className="px-2 py-1 text-[10px] font-bold rounded-md bg-amber-500 hover:bg-amber-600 text-white shadow-xs"
                                  title="Occupy with New Replacement"
                                >
                                  Occupy
                                </button>
                              </>
                            )}

                            {emp.status === "ON_LEAVE" && (
                              <button
                                onClick={() => handleQuickStatusToggle(emp.id, "ACTIVE")}
                                className="px-2 py-1 text-[10px] font-bold rounded-md bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition"
                                title="End Leave & Set Active"
                              >
                                End Leave
                              </button>
                            )}

                            {/* Delegate Access */}
                            <button
                              onClick={() => {
                                setDelegateTarget(emp);
                                setDelegateModalOpen(true);
                              }}
                              className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition"
                              title="Grant Temporary Delegated Access"
                            >
                              <Shield className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* VIEW 2: VISUAL REPORTING HIERARCHY TREE */
        <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <GitBranch className="w-5 h-5 text-indigo-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Reporting Hierarchy Tree (Top-Down Organization)
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExpandAll}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
              >
                <ChevronsUpDown className="w-3.5 h-3.5 text-indigo-500" />
                Expand All
              </button>
              <button
                type="button"
                onClick={handleCollapseAll}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
              >
                <ChevronsDownUp className="w-3.5 h-3.5 text-rose-500" />
                Collapse All
              </button>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            {hierarchyTree.map((rootNode) => (
              <HierarchyNodeItem
                key={rootNode.id}
                node={rootNode}
                onSelect={handleOpenDetail}
                collapsedNodeIds={collapsedNodeIds}
                onToggleNode={handleToggleNode}
              />
            ))}
          </div>
        </div>
      )}

      {/* CREATE / EDIT EMPLOYEE MODAL */}
      {formModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-950/40">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-rose-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {editingEmployee ? `Edit Employee: ${editingEmployee.name}` : "Register New Employee"}
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleModalRefresh}
                  disabled={modalRefreshing}
                  title="Refresh dropdown options from database"
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] text-slate-700 dark:text-slate-200 hover:bg-slate-100"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${modalRefreshing ? "animate-spin" : ""}`} />
                  Refresh
                </button>
                <button
                  onClick={() => setFormModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-600 dark:text-rose-400">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(employeeFieldConfigs.length > 0
                  ? [...employeeFieldConfigs]
                      .filter((cfg) => cfg.category !== "AUDIT" && !cfg.fieldKey.startsWith("cf_") && (editingEmployee || cfg.showInCreateForm))
                      .sort((a, b) => a.formFieldOrder - b.formFieldOrder)
                  : [
                      { fieldKey: "empCode", label: "Employee Code", requiredOnCreate: true, maxLength: 30, validationType: "DEFAULT" },
                      { fieldKey: "name", label: "Full Name", requiredOnCreate: true, maxLength: 100, validationType: "DEFAULT" },
                      { fieldKey: "email", label: "Email Address", requiredOnCreate: true, maxLength: 120, validationType: "EMAIL" },
                      { fieldKey: "phone", label: "Phone Number", requiredOnCreate: true, maxLength: 20, validationType: "PHONE" },
                      { fieldKey: "designation", label: "Designation", requiredOnCreate: true, maxLength: 80, validationType: "DEFAULT" },
                      { fieldKey: "department", label: "Department", requiredOnCreate: true, maxLength: 80, validationType: "DEFAULT" },
                      { fieldKey: "managerId", label: "Reporting Manager", requiredOnCreate: false, maxLength: null, validationType: "DEFAULT" },
                      { fieldKey: "territoryName", label: "Assigned Territory", requiredOnCreate: false, maxLength: 100, validationType: "DEFAULT" },
                      { fieldKey: "emergencyPhone", label: "Emergency Phone", requiredOnCreate: false, maxLength: 20, validationType: "PHONE" },
                      { fieldKey: "vehicleNumber", label: "Vehicle Number", requiredOnCreate: false, maxLength: 30, validationType: "DEFAULT" },
                      { fieldKey: "status", label: "Status", requiredOnCreate: true, maxLength: 20, validationType: "DEFAULT" },
                    ]
                ).map((cfg) => {
                  const isReq = !editingEmployee ? cfg.requiredOnCreate : cfg.fieldKey === "empCode" || cfg.fieldKey === "name";
                  const maxLen = cfg.maxLength ?? undefined;

                  if (cfg.fieldKey === "empCode") {
                    return (
                      <div key={cfg.fieldKey} className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                            Company ID (cmpid) <span className="text-[10px] text-slate-400">(Immutable)</span>
                          </label>
                          <input
                            type="text"
                            readOnly
                            disabled
                            value={editingEmployee?.cmpid ?? 1}
                            className="w-full text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 px-3 py-2 cursor-not-allowed"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                            Unique Emp ID (empid) <span className="text-[10px] text-slate-400">(Auto)</span>
                          </label>
                          <input
                            type="text"
                            readOnly
                            disabled
                            value={editingEmployee?.empid || "Auto-generated on save"}
                            className="w-full text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 px-3 py-2 cursor-not-allowed"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                            {cfg.label} {isReq && <span className="text-rose-600">*</span>}
                          </label>
                          <input
                            type="text"
                            required={isReq}
                            maxLength={maxLen}
                            value={formState.empCode}
                            onChange={(e) => setFormState({ ...formState, empCode: e.target.value })}
                            className="w-full text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#181A1E] px-3 py-2"
                          />
                        </div>
                      </div>
                    );
                  }
                  if (cfg.fieldKey === "name") {
                    return (
                      <div key={cfg.fieldKey}>
                        <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                          {cfg.label} {isReq && <span className="text-rose-600">*</span>}
                        </label>
                        <input
                          type="text"
                          required={isReq}
                          maxLength={maxLen}
                          value={formState.name}
                          placeholder="e.g. Ramesh Kulkarni"
                          onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                          className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#181A1E] px-3 py-2"
                        />
                      </div>
                    );
                  }
                  if (cfg.fieldKey === "email") {
                    return (
                      <div key={cfg.fieldKey}>
                        <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                          {cfg.label} {isReq && <span className="text-rose-600">*</span>}
                          {cfg.validationType === "GMAIL" && (
                            <span className="ml-1 text-[10px] text-[#3B5E78] dark:text-[#76A2C4]">(@gmail.com)</span>
                          )}
                        </label>
                        <input
                          type="email"
                          required={isReq}
                          maxLength={maxLen}
                          value={formState.email}
                          placeholder={cfg.validationType === "GMAIL" ? "employee@gmail.com" : "employee@domain.com"}
                          onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                          className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#181A1E] px-3 py-2"
                        />
                      </div>
                    );
                  }
                  if (cfg.fieldKey === "phone") {
                    return (
                      <div key={cfg.fieldKey}>
                        <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                          {cfg.label} {isReq && <span className="text-rose-600">*</span>}
                        </label>
                        <input
                          type="tel"
                          required={isReq}
                          maxLength={maxLen}
                          value={formState.phone}
                          placeholder="+91 98765 43210"
                          onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                          className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#181A1E] px-3 py-2"
                        />
                      </div>
                    );
                  }
                  if (cfg.fieldKey === "designation") {
                    return (
                      <MasterSelectWithAdd
                        key={cfg.fieldKey}
                        label={cfg.label}
                        category="DESIGNATION"
                        required={isReq}
                        value={formState.designation}
                        options={designationList}
                        canAdd={masterRights.canAddDesignation}
                        onChange={(val, opt) =>
                          setFormState({
                            ...formState,
                            designation: val,
                            designationId: opt?.id || "",
                          })
                        }
                        onOptionAdded={(newOpt) =>
                          setDesignationList((prev) => [...prev, newOpt])
                        }
                      />
                    );
                  }
                  if (cfg.fieldKey === "department") {
                    return (
                      <MasterSelectWithAdd
                        key={cfg.fieldKey}
                        label={cfg.label}
                        category="DEPARTMENT"
                        required={isReq}
                        value={formState.department}
                        options={departmentList}
                        canAdd={masterRights.canAddDepartment}
                        onChange={(val) => setFormState({ ...formState, department: val })}
                        onOptionAdded={(newOpt) =>
                          setDepartmentList((prev) => [...prev, newOpt])
                        }
                      />
                    );
                  }
                  if (cfg.fieldKey === "managerId") {
                    return (
                      <div key={cfg.fieldKey} className="sm:col-span-2 p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#181A1E]">
                        <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                          {cfg.label} <span className="text-rose-600">*</span>
                        </label>
                        <SearchableSelect
                          required
                          value={formState.managerId}
                          onChange={(val) => setFormState({ ...formState, managerId: val })}
                          placeholder="Select Reporting Manager..."
                          searchPlaceholder="Search manager by name, ID, designation..."
                          options={employees
                            .filter((e) => e.id !== editingEmployee?.id && e.status !== "VACANT")
                            .map((e) => ({
                              value: e.id,
                              label: `${e.name} (${e.empid || e.empCode})`,
                              sublabel: e.designation,
                            }))}
                        />
                      </div>
                    );
                  }
                  if (cfg.fieldKey === "territoryName") {
                    return (
                      <div key={cfg.fieldKey} className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#181A1E]">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                              State <span className="text-rose-600">*</span>
                            </label>
                            {masterRights?.canAddAddress && (
                              <button
                                type="button"
                                onClick={() => setQuickAddAddressOpen((p) => !p)}
                                className="text-[10px] font-bold text-[#3B5E78] dark:text-[#76A2C4] hover:underline"
                              >
                                + Add New
                              </button>
                            )}
                          </div>
                          {quickAddAddressOpen && masterRights?.canAddAddress && (
                            <div className="mb-2 p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#181A1E] space-y-1.5">
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  placeholder="Zone (optional)"
                                  value={quickAddr.zone}
                                  onChange={(e) => setQuickAddr({ ...quickAddr, zone: e.target.value })}
                                  className="px-2 py-1 text-[11px] rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                                />
                                <input
                                  type="text"
                                  placeholder="State *"
                                  value={quickAddr.state}
                                  onChange={(e) => setQuickAddr({ ...quickAddr, state: e.target.value })}
                                  className="px-2 py-1 text-[11px] rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                                />
                                <input
                                  type="text"
                                  placeholder="City *"
                                  value={quickAddr.city}
                                  onChange={(e) => setQuickAddr({ ...quickAddr, city: e.target.value })}
                                  className="px-2 py-1 text-[11px] rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                                />
                                <input
                                  type="text"
                                  placeholder="Pincode (6 digits) *"
                                  value={quickAddr.pincode}
                                  onChange={(e) => setQuickAddr({ ...quickAddr, pincode: e.target.value })}
                                  className="px-2 py-1 text-[11px] rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await createQuickAddressFromDropdown(quickAddr);
                                    await handleModalRefresh();
                                    setFormState((prev) => ({ ...prev, state: quickAddr.state, city: quickAddr.city }));
                                    setQuickAddAddressOpen(false);
                                    setQuickAddr({ zone: "", state: "", city: "", pincode: "" });
                                  } catch (err: any) {
                                    setFormError(err.message || "Failed to add address");
                                  }
                                }}
                                className="px-2.5 py-1 rounded bg-[#3B5E78] text-white text-[10px] font-semibold"
                              >
                                Save to Address Master
                              </button>
                            </div>
                          )}
                          <select
                            required
                            value={formState.state}
                            onChange={(e) =>
                              setFormState({ ...formState, state: e.target.value, city: "", town: "" })
                            }
                            className="w-full h-8 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] px-2"
                          >
                            <option value="">-- Select State --</option>
                            {geoOptions.states.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200 mb-1">
                            City <span className="text-rose-600">*</span>
                          </label>
                          <select
                            required
                            value={formState.city}
                            onChange={(e) =>
                              setFormState({
                                ...formState,
                                city: e.target.value,
                                territoryName: formState.territoryName || e.target.value,
                              })
                            }
                            className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] p-2"
                          >
                            <option value="">-- Select City --</option>
                            {Array.from(
                              new Set(
                                geoOptions.rows
                                  .filter((r) => !formState.state || r.state === formState.state)
                                  .map((r) => r.city)
                                  .filter(Boolean)
                              )
                            ).map((ct: any) => (
                              <option key={ct} value={ct}>
                                {ct}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200 mb-1">
                            Town / Taluka
                          </label>
                          <select
                            value={formState.town}
                            onChange={(e) => setFormState({ ...formState, town: e.target.value })}
                            className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] p-2"
                          >
                            <option value="">-- Select Town --</option>
                            {Array.from(
                              new Set(
                                geoOptions.rows
                                  .filter(
                                    (r) =>
                                      (!formState.state || r.state === formState.state) &&
                                      (!formState.city || r.city === formState.city)
                                  )
                                  .map((r) => r.townLocality || r.taluka)
                                  .filter(Boolean)
                              )
                            ).map((tw: any) => (
                              <option key={tw} value={tw}>
                                {tw}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  }
                  if (cfg.fieldKey === "emergencyPhone") {
                    return (
                      <div key={cfg.fieldKey}>
                        <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                          {cfg.label} {isReq && <span className="text-rose-600">*</span>}
                        </label>
                        <input
                          type="tel"
                          required={isReq}
                          maxLength={maxLen}
                          value={formState.emergencyPhone}
                          placeholder="+91 98203 99999"
                          onChange={(e) => setFormState({ ...formState, emergencyPhone: e.target.value })}
                          className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#181A1E] px-3 py-2"
                        />
                      </div>
                    );
                  }
                  if (cfg.fieldKey === "vehicleNumber") {
                    return (
                      <div key={cfg.fieldKey}>
                        <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                          {cfg.label} {isReq && <span className="text-rose-600">*</span>}
                        </label>
                        <input
                          type="text"
                          required={isReq}
                          maxLength={maxLen}
                          value={formState.vehicleNumber}
                          placeholder="MH-01-AX-9988"
                          onChange={(e) => setFormState({ ...formState, vehicleNumber: e.target.value })}
                          className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#181A1E] px-3 py-2"
                        />
                      </div>
                    );
                  }
                  if (cfg.fieldKey === "status") {
                    return (
                      <div key={cfg.fieldKey}>
                        <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                          {cfg.label} {isReq && <span className="text-rose-600">*</span>}
                        </label>
                        <select
                          required={isReq}
                          value={formState.status}
                          onChange={(e) => setFormState({ ...formState, status: e.target.value })}
                          className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#181A1E] p-2"
                        >
                          <option value="ACTIVE">Active</option>
                          <option value="ON_LEAVE">On Leave</option>
                          <option value="VACANT">Vacant Position</option>
                          <option value="INACTIVE">Inactive</option>
                        </select>
                      </div>
                    );
                  }
                  return null;
                })}
              </div>

              {/* Dynamic Custom Fields */}
              {fieldDefinitions.length > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                  <DynamicFormRenderer
                    fields={fieldDefinitions}
                    values={customFields}
                    onChange={(k, v) => setCustomFields((prev) => ({ ...prev, [k]: v }))}
                  />
                </div>
              )}

              {/* Footer */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setFormModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex items-center gap-1.5 px-5 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {isSaving ? "Saving..." : editingEmployee ? "Update Employee" : "Register Employee"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MARK POSITION VACANT MODAL */}
      {vacantModalOpen && vacantTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Mark Position as Vacant
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              You are marking the position for{" "}
              <strong className="text-slate-900 dark:text-slate-100">{vacantTarget.name}</strong> (
              {vacantTarget.designation}) as <strong>VACANT</strong>.
            </p>
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-xl text-xs text-amber-800 dark:text-amber-200 space-y-1">
              <div>✓ Historical transactions and audit records are preserved.</div>
              <div>
                ✓ Direct reports ({vacantTarget.directReports?.length || 0}) remain attached until a
                replacement is assigned.
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setVacantModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={() => handleConfirmVacant("Employee departed / transferred position")}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
              >
                Confirm Vacancy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OCCUPY VACANT POSITION MODAL (Select Existing Employee or Restore Original) */}
      {occupyModalOpen && occupyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-emerald-600">
              <UserPlus className="w-5 h-5" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Occupy Vacant Position: {occupyTarget.empid || occupyTarget.empCode}
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Select an existing employee to occupy <strong>{occupyTarget.name}</strong> (or restore the original deactivated employee).
            </p>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!occupySelectedEmpId) {
                  alert("Please select an employee.");
                  return;
                }
                setOccupySubmitting(true);
                try {
                  await occupyVacantWithExistingEmployee(
                    occupyTarget.id,
                    occupySelectedEmpId,
                    occupyMode === "CHANGE_RH"
                  );
                  setOccupyModalOpen(false);
                  setOccupySelectedEmpId("");
                  setOccupyMode("TEAM_ONLY");
                  router.refresh();
                  window.location.reload();
                } catch (err: any) {
                  alert(err?.message || "Failed to occupy vacant position.");
                } finally {
                  setOccupySubmitting(false);
                }
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Select Employee (Searchable) <span className="text-rose-600">*</span>
                </label>
                <SearchableSelect
                  required
                  value={occupySelectedEmpId}
                  onChange={setOccupySelectedEmpId}
                  placeholder="Choose employee to occupy this seat..."
                  searchPlaceholder="Search by name, empid, designation..."
                  options={employees
                    .filter((emp) => emp.id !== occupyTarget.id && emp.status !== "VACANT")
                    .map((emp) => ({
                      value: emp.id,
                      label: `${emp.name} (${emp.empid || emp.empCode})`,
                      sublabel: `${emp.designation} • ${emp.status}`,
                    }))}
                />
              </div>

              {/* Reporting Head Conflict Warning & Choice */}
              {(() => {
                const selectedEmp = employees.find((x) => x.id === occupySelectedEmpId);
                const vacantRh = employees.find((x) => x.id === occupyTarget.managerId);
                const rhIsVacant = vacantRh?.status === "VACANT";
                const rhMismatch =
                  selectedEmp &&
                  occupyTarget.managerId &&
                  selectedEmp.managerId !== occupyTarget.managerId;

                if (!rhMismatch) return null;
                return (
                  <div className="p-3 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 space-y-2 text-xs">
                    <div className="flex items-start gap-2 text-amber-800 dark:text-amber-200 font-semibold">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                      <span>
                        Reporting Head differs! ({selectedEmp.name} reports to{" "}
                        {selectedEmp.manager?.name || "None"}, vacant seat reports to{" "}
                        {vacantRh?.name || "None"})
                      </span>
                    </div>
                    <div className="space-y-1.5 pl-6">
                      <label className="flex items-center gap-2 cursor-pointer text-slate-800 dark:text-slate-200">
                        <input
                          type="radio"
                          name="occupyMode"
                          checked={occupyMode === "TEAM_ONLY" || rhIsVacant}
                          onChange={() => setOccupyMode("TEAM_ONLY")}
                        />
                        <span>Assign team &amp; data only (keep current Reporting Head)</span>
                      </label>
                      {!rhIsVacant && (
                        <label className="flex items-center gap-2 cursor-pointer text-slate-800 dark:text-slate-200">
                          <input
                            type="radio"
                            name="occupyMode"
                            checked={occupyMode === "CHANGE_RH"}
                            onChange={() => setOccupyMode("CHANGE_RH")}
                          />
                          <span>Change current Reporting Head to {vacantRh?.name || "Vacant seat RH"}</span>
                        </label>
                      )}
                    </div>
                  </div>
                );
              })()}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOccupyModalOpen(false)}
                  className="px-4 py-1.5 text-xs font-semibold rounded-lg border"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={occupySubmitting}
                  className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                >
                  {occupySubmitting ? "Assigning..." : "Occupy / Replace"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELEGATE TEMPORARY ACCESS MODAL */}
      {delegateModalOpen && delegateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-indigo-600">
              <Shield className="w-6 h-6" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Grant Temporary Delegated Access
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Grant another employee temporary access to act on behalf of{" "}
              <strong>{delegateTarget.name}</strong> with automatic expiration.
            </p>

            <form onSubmit={handleDelegateSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Delegatee Employee</label>
                <select
                  required
                  value={delegateForm.toEmployeeId}
                  onChange={(e) =>
                    setDelegateForm({ ...delegateForm, toEmployeeId: e.target.value })
                  }
                  className="w-full text-xs rounded border p-2 bg-white dark:bg-slate-950"
                >
                  <option value="">-- Choose Delegatee --</option>
                  {employees
                    .filter((e) => e.id !== delegateTarget.id && e.status === "ACTIVE")
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name} ({e.empCode}) — {e.designation}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Automatic Expiry Date</label>
                <input
                  type="date"
                  required
                  value={delegateForm.effectiveEnd}
                  onChange={(e) =>
                    setDelegateForm({ ...delegateForm, effectiveEnd: e.target.value })
                  }
                  className="w-full text-xs rounded border p-2 bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Reason / Scope</label>
                <input
                  type="text"
                  value={delegateForm.reason}
                  onChange={(e) =>
                    setDelegateForm({ ...delegateForm, reason: e.target.value })
                  }
                  className="w-full text-xs rounded border p-2 bg-white dark:bg-slate-950"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setDelegateModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  Grant Delegation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAIL MODAL WITH AUDIT TIMELINE */}
      {detailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-950/40">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Employee Record Details & Audit Trail
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {writable && selectedDetail && !detailLoading && (
                  <button
                    type="button"
                    onClick={() => {
                      const empToEdit = selectedDetail;
                      setDetailModalOpen(false);
                      handleOpenEdit(empToEdit);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                )}
                <button
                  onClick={() => setDetailModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {detailLoading ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  <RefreshCw className="w-5 h-5 mx-auto animate-spin mb-2 text-rose-500" />
                  Loading profile and change logs...
                </div>
              ) : selectedDetail ? (
                <>
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-rose-600">
                        {selectedDetail.empCode}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800">
                        {selectedDetail.status}
                      </span>
                    </div>
                    <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {selectedDetail.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {selectedDetail.designation} • {selectedDetail.department}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      Email: {selectedDetail.email} | Phone: {selectedDetail.phone}
                    </div>
                    {selectedDetail.manager && (
                      <div className="pt-2 text-xs text-indigo-600">
                        Reporting to: {selectedDetail.manager.name} ({selectedDetail.manager.designation})
                      </div>
                    )}
                  </div>

                  {/* Audit History Timeline */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                      <History className="w-4 h-4 text-rose-500" />
                      Audit & Ownership Change History ({selectedDetail.auditHistory?.length || 0})
                    </div>
                    <div className="space-y-2">
                      {selectedDetail.auditHistory && selectedDetail.auditHistory.length > 0 ? (
                        selectedDetail.auditHistory.map((item: any) => (
                          <div
                            key={item.id}
                            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-rose-600 uppercase text-[10px]">
                                {item.action}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {new Date(item.timestamp).toLocaleString("en-IN")}
                              </span>
                            </div>
                            <div className="text-slate-700 dark:text-slate-300 text-[11px]">
                              {item.reason || `Action by ${item.actorName}`}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-xs text-slate-400 p-3 bg-slate-50 dark:bg-slate-950/40 rounded-lg">
                          No prior change history logged.
                        </div>
                      )}
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
      {/* Direct In-Page Bulk Import Modal */}
      <EmployeeBulkImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        actorName={authUser?.name || "Admin"}
        onImportComplete={() => {
          router.refresh();
          window.location.reload();
        }}
      />

      {/* Leading Action Box Popup: Beat, Client & Lead List + Share/Transfer */}
      <ActionAssignmentsModal
        isOpen={Boolean(actionPopupTarget)}
        onClose={() => setActionPopupTarget(null)}
        sourceType="EMPLOYEE"
        sourceId={actionPopupTarget?.id || ""}
        sourceLabel={actionPopupTarget?.label || ""}
        sourceMasterId={actionPopupTarget?.masterId || ""}
      />
    </div>
  );
}

// Recursive Hierarchy Node Renderer
function HierarchyNodeItem({
  node,
  onSelect,
  collapsedNodeIds,
  onToggleNode,
}: {
  node: any;
  onSelect: (id: string) => void;
  collapsedNodeIds: Set<string>;
  onToggleNode: (id: string) => void;
}) {
  const hasChildren = node.children && node.children.length > 0;
  const isCollapsed = collapsedNodeIds.has(node.id);
  const teamCount = node.children ? node.children.length : 0;
  const totalCount = node.totalDescendants ?? teamCount;

  return (
    <div className="pl-4 border-l-2 border-indigo-200 dark:border-indigo-900/60 space-y-2">
      <div className="p-2.5 sm:p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {hasChildren ? (
            <button
              type="button"
              onClick={() => onToggleNode(node.id)}
              className="p-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600 transition"
              title={isCollapsed ? "Expand Branch" : "Collapse Branch"}
            >
              {isCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          ) : (
            <span className="w-6 inline-block" />
          )}

          <span className="font-mono text-[10px] font-bold bg-rose-50 dark:bg-rose-950 text-rose-600 px-1.5 py-0.5 rounded">
            {node.empCode}
          </span>
          <div>
            <div
              onClick={() => onSelect(node.id)}
              className="text-xs font-bold text-slate-900 dark:text-slate-100 hover:text-rose-600 cursor-pointer"
            >
              {node.name}
            </div>
            <div className="text-[10px] text-slate-500">
              {node.designation} • {node.territoryName || "HQ"}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {node.status === "VACANT" && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
              VACANT
            </span>
          )}
          <span
            className="text-[10px] font-mono font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200/70 dark:border-indigo-800/60 px-2 py-0.5 rounded-full"
            title="Direct reports under this node"
          >
            Team Count: {teamCount}
          </span>
          <span
            className="text-[10px] font-mono font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/60 px-2 py-0.5 rounded-full"
            title="Direct + indirect reports across entire branch"
          >
            Total Count: {totalCount}
          </span>
        </div>
      </div>

      {/* Children Nodes */}
      {hasChildren && !isCollapsed && (
        <div className="space-y-2 pl-3">
          {node.children.map((child: any) => (
            <HierarchyNodeItem
              key={child.id}
              node={child}
              onSelect={onSelect}
              collapsedNodeIds={collapsedNodeIds}
              onToggleNode={onToggleNode}
            />
          ))}
        </div>
      )}
    </div>
  );
}
