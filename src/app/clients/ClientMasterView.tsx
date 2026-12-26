"use client";

import React, { useState, useMemo, useTransition } from "react";
import {
  Briefcase,
  Plus,
  Search,
  Filter,
  Users,
  MapPin,
  Building2,
  ExternalLink,
  Shield,
  History,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  UserCheck,
  TrendingUp,
  CreditCard,
  Share2,
  Compass,
  Save,
  X,
  Eye,
  Edit2,
  Phone,
  Mail,
  RefreshCw,
} from "lucide-react";
import {
  createClient,
  updateClient,
  shareClient,
  revokeClientShare,
  reassignClientOwner,
  getClientById,
  checkClientDuplicate,
} from "@/actions/client";
import { getAddresses } from "@/actions/address";
import { INDIA_ZONES, getStates } from "@/lib/geoData";
import DynamicFormRenderer, {
  FieldDefinitionDTO,
} from "@/components/custom-fields/DynamicFormRenderer";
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
import {
  DynamicTableHeaders,
  DynamicTableRowCells,
} from "@/components/custom-fields/DynamicTableColumns";
import ColumnsPopover from "@/components/ColumnsPopover";
import { ColumnConfigItem, getDefaultColumnConfigs } from "@/lib/columnCatalog";
import { resolveMasterDisplayId, MASTER_ID_PREFIX } from "@/lib/masterId";

interface ClientMasterViewProps {
  initialClients: any[];
  stats: {
    total: number;
    leads: number;
    prospects: number;
    customers: number;
    won: number;
  };
  addresses: any[];
  employees: any[];
  fieldDefinitions?: FieldDefinitionDTO[];
}

export default function ClientMasterView({
  initialClients,
  stats: initialStats,
  addresses,
  employees,
  fieldDefinitions = [],
}: ClientMasterViewProps) {
  const [clients, setClients] = useState(initialClients);
  const [addressesList, setAddressesList] = useState<any[]>(addresses);
  const [modalRefreshing, setModalRefreshing] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState("India");
  const [selectedZone, setSelectedZone] = useState("");
  const [selectedState, setSelectedState] = useState("");
  const [customGeoInput, setCustomGeoInput] = useState<{ field: "country" | "zone" | "state" | null; value: string }>({ field: null, value: "" });
  const [extraCountries, setExtraCountries] = useState<string[]>([]);
  const [extraZones, setExtraZones] = useState<string[]>([]);
  const [extraStates, setExtraStates] = useState<string[]>([]);

  const countryOptions = useMemo(() => {
    const s = new Set<string>(["India", ...extraCountries]);
    addressesList.forEach((a) => {
      if (a.country) s.add(String(a.country));
    });
    return Array.from(s).sort();
  }, [addressesList, extraCountries]);

  const zoneOptions = useMemo(() => {
    const s = new Set<string>([...INDIA_ZONES, ...extraZones]);
    addressesList.forEach((a) => {
      if (a.zone && (!selectedCountry || !a.country || a.country === selectedCountry)) {
        s.add(String(a.zone));
      }
    });
    return Array.from(s).sort();
  }, [addressesList, selectedCountry, extraZones]);

  const stateOptions = useMemo(() => {
    const s = new Set<string>([...getStates().map((st) => st.name), ...extraStates]);
    addressesList.forEach((a) => {
      if (a.state && (!selectedZone || !a.zone || a.zone === selectedZone)) {
        s.add(String(a.state));
      }
    });
    return Array.from(s).sort();
  }, [addressesList, selectedZone, extraStates]);

  const handleModalRefresh = async () => {
    setModalRefreshing(true);
    try {
      const freshAddrs = await getAddresses();
      if (Array.isArray(freshAddrs)) setAddressesList(freshAddrs);
    } catch {
      // ignore
    } finally {
      setModalRefreshing(false);
    }
  };

  const [stats, setStats] = useState(initialStats);
  const [searchTerm, setSearchTerm] = useState("");
  const [columnConfigs, setColumnConfigs] = useState<ColumnConfigItem[]>(() => {
    const defaults = getDefaultColumnConfigs("CLIENT_MASTER");
    const customCols: ColumnConfigItem[] = (fieldDefinitions || []).map((fd, i) => ({
      key: `cf_${fd.name}`,
      visible: fd.showInList !== false,
      displayName: fd.label,
      order: defaults.length + i + 1,
    }));
    const mergedDefaults = [...defaults, ...customCols];
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("sassist_cols_CLIENT_MASTER");
        if (raw) {
          const parsed = JSON.parse(raw) as ColumnConfigItem[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            const existingKeys = new Set(parsed.map((p) => p.key));
            return [
              ...parsed,
              ...customCols.filter((c) => !existingKeys.has(c.key)),
            ];
          }
        }
      } catch {}
    }
    return mergedDefaults;
  });
  const orderedVisibleClientCols = useMemo(
    () => [...columnConfigs].filter((c) => c.visible).sort((a, b) => a.order - b.order),
    [columnConfigs]
  );
  const saveClientColumns = (next: ColumnConfigItem[]) => {
    setColumnConfigs(next);
    try {
      localStorage.setItem("sassist_cols_CLIENT_MASTER", JSON.stringify(next));
    } catch {}
  };
  const resetClientColumns = () => {
    const defaults = getDefaultColumnConfigs("CLIENT_MASTER");
    setColumnConfigs(defaults);
    try {
      localStorage.removeItem("sassist_cols_CLIENT_MASTER");
    } catch {}
  };

  // Master Views (ACTIVE is ALWAYS default on page open)
  const [activeView, setActiveView] = useState<MasterViewType>("ACTIVE");
  const [currentSort, setCurrentSort] = useState<SortConfig>({ field: "businessName", direction: "asc" });
  const [activeFilters, setActiveFilters] = useState<Record<string, any>>({});

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<any | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Sharing Modal
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<any | null>(null);
  const [shareEmployeeId, setShareEmployeeId] = useState("");
  const [shareAccessLevel, setShareAccessLevel] = useState("READ_WRITE");

  // Form State
  const [formState, setFormState] = useState({
    clientCode: "",
    businessName: "",
    contactName: "",
    phone: "",
    altPhone: "",
    email: "",
    clientType: "LEAD",
    stage: "NEW",
    status: "ACTIVE",
    addressId: "",
    ownerId: "",
    lat: "",
    lng: "",
    creditLimit: "50000",
    expectedVal: "100000",
    notes: "",
    transitionReason: "",
  });
  const [customFields, setCustomFields] = useState<Record<string, any>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [isSaving, startSavingTransition] = useTransition();
  const [gpsLoading, setGpsLoading] = useState(false);

  // Dynamic Filter Configuration for Client Master
  const clientFilterGroups: FilterGroupConfig[] = useMemo(() => [
    {
      key: "clientType",
      label: "Client Type",
      type: "multi-select",
      options: [
        { label: "Lead", value: "LEAD" },
        { label: "Prospect", value: "PROSPECT" },
        { label: "Customer", value: "CUSTOMER" },
        { label: "Distributor", value: "DISTRIBUTOR" },
        { label: "Dealer", value: "DEALER" },
        { label: "Retailer", value: "RETAILER" },
      ],
    },
    {
      key: "ownerId",
      label: "Account Owner",
      type: "select",
      options: employees.map((emp) => ({ label: `${emp.name} (${emp.empCode})`, value: emp.id })),
    },
    {
      key: "stage",
      label: "Pipeline Stage",
      type: "select",
      options: [
        { label: "New", value: "NEW" },
        { label: "Contacted", value: "CONTACTED" },
        { label: "Qualified", value: "QUALIFIED" },
        { label: "Proposal", value: "PROPOSAL" },
        { label: "Won / Closed", value: "WON" },
        { label: "Lost", value: "LOST" },
      ],
    },
    {
      key: "status",
      label: "Account Status",
      type: "select",
      options: [
        { label: "Active", value: "ACTIVE" },
        { label: "Inactive", value: "INACTIVE" },
        { label: "Blocked", value: "BLOCKED" },
      ],
    },
    {
      key: "phone",
      label: "Mobile Number",
      type: "text",
      placeholder: "e.g. 98203",
    },
    {
      key: "geoSource",
      label: "Source",
      type: "multi-select",
      options: [
        { label: "Device GPS", value: "DEVICE_GPS" },
        { label: "Manual Pin", value: "MANUAL_PIN" },
        { label: "Import", value: "IMPORT" },
      ],
    },
    {
      key: "zone",
      label: "Zone",
      type: "text",
      placeholder: "e.g. West, North",
    },
    {
      key: "state",
      label: "State",
      type: "text",
      placeholder: "e.g. Maharashtra",
    },
    {
      key: "city",
      label: "City",
      type: "text",
      placeholder: "e.g. Mumbai",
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
    ...(fieldDefinitions || []).map((fd) => ({
      key: `cf_${fd.name}`,
      label: fd.label,
      type: (fd.dataType === "DATE" ? "date-range" : "text") as "date-range" | "text",
      placeholder: `Filter by ${fd.label}...`,
    })),
  ], [employees, fieldDefinitions]);

  // Master Sorting Configuration
  const clientSortOptions = [
    { field: "businessName", label: "Business Name" },
    { field: "clientCode", label: "Client ID / Code" },
    { field: "contactName", label: "Contact Person" },
    { field: "clientType", label: "Client Type" },
    { field: "stage", label: "Stage" },
    { field: "status", label: "Status" },
    { field: "createdAt", label: "Created Date" },
    { field: "updatedAt", label: "Modified Date" },
  ];

  // Filtering & Sorting across complete dataset (flatten address geo fields for filtering)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>("10");

  const normalizedClients = useMemo(() => {
    return clients.map((c) => ({
      ...c,
      zone: c.address?.zone || "",
      state: c.address?.state || "",
      city: c.address?.city || "",
    }));
  }, [clients]);

  const { filteredRecords: filteredClients, counts: viewCounts } = useMemo(() => {
    return filterAndSortDataset({
      records: normalizedClients,
      activeView,
      searchQuery: searchTerm,
      searchFields: ["businessName", "contactName", "clientCode", "phone", "email", "state", "city", "zone"],
      activeFilters,
      currentSort,
    });
  }, [normalizedClients, activeView, searchTerm, activeFilters, currentSort]);

  const paginatedClients = useMemo(() => {
    if (pageSize === "All") return filteredClients;
    const size = Number(pageSize) || 10;
    const start = (currentPage - 1) * size;
    return filteredClients.slice(start, start + size);
  }, [filteredClients, currentPage, pageSize]);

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

  // Open Create Modal
  const handleOpenCreate = () => {
    setEditingClient(null);
    setFormState({
      clientCode: `CL-${(clients.length + 101).toString()}`,
      businessName: "",
      contactName: "",
      phone: "",
      altPhone: "",
      email: "",
      clientType: "LEAD",
      stage: "NEW",
      status: "ACTIVE",
      addressId: addresses[0]?.id || "",
      ownerId: employees[0]?.id || "",
      lat: "",
      lng: "",
      creditLimit: "50000",
      expectedVal: "100000",
      notes: "",
      transitionReason: "Initial Registration",
    });
    setCustomFields({});
    setFormError(null);
    setDuplicateWarning(null);
    setFormModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (c: any) => {
    setEditingClient(c);
    setFormState({
      clientCode: c.clientCode,
      businessName: c.businessName,
      contactName: c.contactName,
      phone: c.phone,
      altPhone: c.altPhone || "",
      email: c.email || "",
      clientType: c.clientType,
      stage: c.stage,
      status: c.status,
      addressId: c.addressId || "",
      ownerId: c.ownerId || "",
      lat: c.lat !== null && c.lat !== undefined ? String(c.lat) : "",
      lng: c.lng !== null && c.lng !== undefined ? String(c.lng) : "",
      creditLimit: c.creditLimit !== null && c.creditLimit !== undefined ? String(c.creditLimit) : "0",
      expectedVal: c.expectedVal !== null && c.expectedVal !== undefined ? String(c.expectedVal) : "0",
      notes: c.notes || "",
      transitionReason: "",
    });
    setCustomFields(c.customFields || {});
    setFormError(null);
    setDuplicateWarning(null);
    setFormModalOpen(true);
  };

  // Real-time duplicate check
  const handleCheckDuplicate = async (name: string, phone: string, email: string) => {
    if (name.length > 3 || phone.length >= 8) {
      const dup = await checkClientDuplicate(name, phone, email, editingClient?.id);
      if (dup) {
        setDuplicateWarning(
          `Notice: An existing account with matching ${
            dup.phone === phone.trim() ? "Phone Number" : "Business Name"
          } already exists: '${dup.businessName}' (${dup.clientType}).`
        );
      } else {
        setDuplicateWarning(null);
      }
    } else {
      setDuplicateWarning(null);
    }
  };

  // Geotagging GPS Auto-Capture
  const handleCaptureGPS = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        setFormState((prev) => ({
          ...prev,
          lat: pos.coords.latitude.toFixed(6),
          lng: pos.coords.longitude.toFixed(6),
        }));
      },
      (err) => {
        setGpsLoading(false);
        alert(`Failed to capture GPS: ${err.message}`);
      },
      { enableHighAccuracy: true }
    );
  };

  // Form Submission
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    startSavingTransition(async () => {
      try {
        const payload = {
          ...formState,
          lat: formState.lat ? parseFloat(formState.lat) : null,
          lng: formState.lng ? parseFloat(formState.lng) : null,
          creditLimit: parseFloat(formState.creditLimit) || 0.0,
          expectedVal: parseFloat(formState.expectedVal) || 0.0,
          customFields,
        };

        if (editingClient) {
          const res = await updateClient(editingClient.id, payload);
          if (res.success && res.client) {
            setClients((prev) =>
              prev.map((c) => (c.id === editingClient.id ? { ...c, ...res.client } : c))
            );
            setFormModalOpen(false);
          }
        } else {
          const res = await createClient(payload);
          if (res.success && res.client) {
            setClients((prev) => [res.client, ...prev]);
            setStats((prev) => ({
              ...prev,
              total: prev.total + 1,
              leads: payload.clientType === "LEAD" ? prev.leads + 1 : prev.leads,
              prospects: payload.clientType === "PROSPECT" ? prev.prospects + 1 : prev.prospects,
              customers: payload.clientType === "CUSTOMER" ? prev.customers + 1 : prev.customers,
            }));
            setFormModalOpen(false);
          }
        }
      } catch (err: any) {
        setFormError(err.message || "Failed to save client.");
      }
    });
  };

  // Open Detail View with Lifecycle History
  const handleOpenDetail = async (id: string) => {
    setDetailLoading(true);
    setDetailModalOpen(true);
    try {
      const res = await getClientById(id);
      setSelectedDetail(res);
    } catch (e) {
      console.error(e);
    } finally {
      setDetailLoading(false);
    }
  };

  // Submit Sharing
  const handleShareSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareTarget || !shareEmployeeId) return;
    try {
      await shareClient(shareTarget.id, shareEmployeeId, shareAccessLevel, "Admin");
      alert("Account successfully shared with employee!");
      setShareModalOpen(false);
    } catch (e: any) {
      alert("Error sharing client: " + e.message);
    }
  };

  return (
    <div className="w-full space-y-2">
      {/* Opaque Sticky Header Area (Excel Freeze Panes) */}
      <div className="sticky top-0 z-30 bg-[#F4F3EF] dark:bg-[#181A1E] pt-0.5 pb-1.5 space-y-1.5 border-b border-slate-300 dark:border-slate-700 shadow-xs">
        {/* Header Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-1.5 border-b border-slate-300 dark:border-slate-700">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-gradient-to-tr from-rose-500 to-indigo-600 text-white shadow-md shadow-rose-500/20">
                <UserCheck className="w-5 h-5" />
              </span>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Retail / Distributor Network
              </h1>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Unified Retail &amp; Distributor Network accounts, Address Master links, multi-employee ownership sharing, and duplicate detection.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <RefreshButton label="Refresh" />
            <ExportButton data={filteredClients} filename="retail_distributor_network.csv" label="Export Network" />

            <button
              onClick={handleOpenCreate}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              Add Retail / Distributor
            </button>
          </div>
        </div>

        {/* Master Data Controls: Search beside Filter + Top Pagination */}
        <MasterDataControls
          activeView={activeView}
          onViewChange={(v) => {
            setActiveView(v);
            setCurrentPage(1);
          }}
          viewCounts={viewCounts}
          searchQuery={searchTerm}
          onSearchChange={(q) => {
            setSearchTerm(q);
            setCurrentPage(1);
          }}
          searchPlaceholder="Search business, contact, code, mobile, city..."
          sortOptions={clientSortOptions}
          currentSort={currentSort}
          onSortChange={setCurrentSort}
          onResetSort={() => setCurrentSort({ field: "businessName", direction: "asc" })}
          filterGroups={clientFilterGroups}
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
          totalMatchingCount={filteredClients.length}
          totalRecordsCount={clients.length}
          topPagination={{
            totalItems: filteredClients.length,
            currentPage,
            pageSize,
            onPageChange: setCurrentPage,
            onPageSizeChange: setPageSize,
          }}
          inlineFilterPanel={true}
          extraToolbarControls={
            <ColumnsPopover
              columns={columnConfigs}
              onSave={saveClientColumns}
              onReset={resetClientColumns}
            />
          }
        />
      </div>

      {/* Main Clients Table (Every field in its own standalone column) */}
      <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="overflow-auto max-h-[calc(100vh-225px)]">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-20 bg-[#E9E7E1] dark:bg-[#26292E]">
              <tr className="border-b border-slate-300 dark:border-slate-600 bg-[#E9E7E1] dark:bg-[#26292E] text-[11px] font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                {orderedVisibleClientCols.map((col) => {
                  if (col.key === "clientid") {
                    return (
                      <th
                        key={col.key}
                        className="sticky left-0 z-30 px-3 py-2.5 whitespace-nowrap bg-[#E9E7E1] dark:bg-[#26292E] border-r border-slate-300 dark:border-slate-600 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)]"
                      >
                        {col.displayName}
                      </th>
                    );
                  }
                  const sortable = ["businessName", "clientType", "contactName", "stage", "status"].includes(col.key);
                  if (sortable) {
                    return (
                      <SortableTh key={col.key} columnKey={col.key} label={col.displayName} currentSort={currentSort} onSort={setCurrentSort} />
                    );
                  }
                  return (
                    <th key={col.key} className="px-3 py-2.5 whitespace-nowrap bg-[#E9E7E1] dark:bg-[#26292E]">
                      {col.displayName}
                    </th>
                  );
                })}
                <DynamicTableHeaders fields={fieldDefinitions} />
                <th className="px-3 py-2.5 text-right bg-[#E9E7E1] dark:bg-[#26292E]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {paginatedClients.map((client, rowIdx) => {
                const cid = resolveMasterDisplayId(client, MASTER_ID_PREFIX.CLIENT, rowIdx + 1);
                const renderCell = (key: string) => {
                  switch (key) {
                    case "clientid":
                      return (
                        <span className="font-mono text-[11px] font-bold text-[#3B5E78] dark:text-[#76A2C4] bg-[#3B5E78]/10 dark:bg-[#76A2C4]/15 px-1.5 py-0.5 rounded">
                          {cid}
                        </span>
                      );
                    case "clientCode":
                      return <span className="font-mono text-[11px] font-semibold text-rose-600">{client.clientCode}</span>;
                    case "businessName":
                      return (
                        <div onClick={() => handleOpenDetail(client.id)} className="font-semibold text-slate-900 dark:text-slate-100 hover:text-rose-600 cursor-pointer">
                          {client.businessName}
                        </div>
                      );
                    case "clientType":
                      return (
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          client.clientType === "CUSTOMER" ? "bg-emerald-100 text-emerald-800" :
                          client.clientType === "PROSPECT" ? "bg-amber-100 text-amber-800" :
                          "bg-blue-100 text-blue-800"
                        }`}>
                          {client.clientType}
                        </span>
                      );
                    case "contactName": return client.contactName || "—";
                    case "phone": return <span className="font-mono">{client.phone || "—"}</span>;
                    case "email": return client.email || "—";
                    case "fullAddress": return client.address?.addressLine1 || "—";
                    case "landmark": return client.address?.addressLine2 || "—";
                    case "zone": return client.address?.zone || "—";
                    case "state": return client.address?.state || "—";
                    case "city": return client.address?.city || "—";
                    case "owner": return client.owner?.name || "Unassigned";
                    case "sharedTeam":
                      return client.sharedWith && client.sharedWith.length > 0 ? `+${client.sharedWith.length} Shared` : "—";
                    case "geotag":
                      return client.lat && client.lng ? (
                        <a href={`https://maps.google.com/?q=${client.lat},${client.lng}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-mono text-rose-600 hover:underline">
                          <MapPin className="w-3 h-3" /> {Number(client.lat).toFixed(4)}, {Number(client.lng).toFixed(4)}
                        </a>
                      ) : "—";
                    case "stage": return <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800">{client.stage}</span>;
                    case "status": return client.status || "ACTIVE";
                    case "sys_id": return client.id;
                    case "sys_createdAt": return client.createdAt ? new Date(client.createdAt).toLocaleString("en-IN") : "—";
                    case "sys_updatedAt": return client.updatedAt ? new Date(client.updatedAt).toLocaleString("en-IN") : "—";
                    default: return client[key] ?? "—";
                  }
                };
                return (
                <tr
                  key={client.id}
                  className="group hover:bg-slate-100 dark:hover:bg-slate-800/60 transition"
                >
                  {orderedVisibleClientCols.map((col) => (
                    <td
                      key={col.key}
                      className={`px-3 py-2.5 whitespace-nowrap ${
                        col.key === "clientid"
                          ? "sticky left-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 border-r border-slate-300/80 dark:border-slate-700/80 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]"
                          : "text-slate-800 dark:text-slate-200"
                      }`}
                    >
                      {renderCell(col.key)}
                    </td>
                  ))}

                  {/* Dynamic Custom Columns */}
                  <DynamicTableRowCells
                    fields={fieldDefinitions}
                    customFields={client.customFields}
                  />

                  {/* Actions */}
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => handleOpenDetail(client.id)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                        title="View Full Profile & Lifecycle History"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleOpenEdit(client)}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50"
                        title="Edit Account"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => {
                          setShareTarget(client);
                          setShareEmployeeId(employees[0]?.id || "");
                          setShareModalOpen(true);
                        }}
                        className="p-1.5 text-slate-400 hover:text-purple-600 rounded-lg hover:bg-purple-50"
                        title="Share with Colleague (Out of Hierarchy)"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}

              {filteredClients.length === 0 && (
                <tr>
                  <td
                    colSpan={8 + fieldDefinitions.length}
                    className="py-12 text-center text-slate-400 space-y-2"
                  >
                    <UserCheck className="w-8 h-8 mx-auto opacity-30" />
                    <p className="text-sm font-semibold">No clients or leads match criteria</p>
                    <p className="text-xs text-slate-500">
                      Adjust your filters or register a new business lead.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE / EDIT CLIENT MODAL */}
      {formModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-950/40">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-rose-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {editingClient ? `Edit Account: ${editingClient.businessName}` : "Register Client / Lead Account"}
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleModalRefresh}
                  disabled={modalRefreshing}
                  title="Refresh dropdown options inside this popup only (no full page reload)"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${modalRefreshing ? "animate-spin" : ""}`} />
                  {modalRefreshing ? "Refreshing..." : "Refresh"}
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
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs text-rose-600">
                  {formError}
                </div>
              )}

              {duplicateWarning && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-xs text-amber-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
                  <span>{duplicateWarning}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Client Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.clientCode}
                    onChange={(e) => setFormState({ ...formState, clientCode: e.target.value })}
                    className="w-full text-xs font-mono rounded border p-2 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Client Lifecycle Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formState.clientType}
                    onChange={(e) => setFormState({ ...formState, clientType: e.target.value })}
                    className="w-full text-xs rounded border p-2 bg-white dark:bg-slate-950 font-semibold text-rose-600"
                  >
                    <option value="LEAD">Lead (Initial Inbound / Field Visit)</option>
                    <option value="PROSPECT">Prospect (Qualified Interest)</option>
                    <option value="CUSTOMER">Customer (Confirmed Commercial Account)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">
                    Business / Enterprise Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.businessName}
                    placeholder="e.g. Reliance Smart Point / Metro Cash & Carry"
                    onChange={(e) => {
                      setFormState({ ...formState, businessName: e.target.value });
                      handleCheckDuplicate(e.target.value, formState.phone, formState.email);
                    }}
                    className="w-full text-xs rounded border p-2 bg-white dark:bg-slate-950 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Contact Person Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.contactName}
                    placeholder="e.g. Suresh Patel"
                    onChange={(e) => setFormState({ ...formState, contactName: e.target.value })}
                    className="w-full text-xs rounded border p-2 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Primary Phone Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={formState.phone}
                    placeholder="+91 98200 44556"
                    onChange={(e) => {
                      setFormState({ ...formState, phone: e.target.value });
                      handleCheckDuplicate(formState.businessName, e.target.value, formState.email);
                    }}
                    className="w-full text-xs rounded border p-2 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Email Address</label>
                  <input
                    type="email"
                    value={formState.email}
                    placeholder="contact@enterprise.com"
                    onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                    className="w-full text-xs rounded border p-2 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Alternate Phone</label>
                  <input
                    type="tel"
                    value={formState.altPhone}
                    placeholder="+91 98200 99999"
                    onChange={(e) => setFormState({ ...formState, altPhone: e.target.value })}
                    className="w-full text-xs rounded border p-2 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>

                {/* Country, Zone, State from Address Master + Manual Add */}
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/30">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold">Country</label>
                      <button
                        type="button"
                        onClick={() => setCustomGeoInput({ field: "country", value: "" })}
                        className="text-[10px] font-bold text-[#3B5E78] hover:underline"
                      >
                        + Add
                      </button>
                    </div>
                    <select
                      value={selectedCountry}
                      onChange={(e) => setSelectedCountry(e.target.value)}
                      className="w-full text-xs rounded border p-1.5 bg-white dark:bg-slate-950"
                    >
                      {countryOptions.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold">Zone</label>
                      <button
                        type="button"
                        onClick={() => setCustomGeoInput({ field: "zone", value: "" })}
                        className="text-[10px] font-bold text-[#3B5E78] hover:underline"
                      >
                        + Add
                      </button>
                    </div>
                    <select
                      value={selectedZone}
                      onChange={(e) => setSelectedZone(e.target.value)}
                      className="w-full text-xs rounded border p-1.5 bg-white dark:bg-slate-950"
                    >
                      <option value="">-- Select Zone --</option>
                      {zoneOptions.map((z) => (
                        <option key={z} value={z}>{z}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold">State</label>
                      <button
                        type="button"
                        onClick={() => setCustomGeoInput({ field: "state", value: "" })}
                        className="text-[10px] font-bold text-[#3B5E78] hover:underline"
                      >
                        + Add
                      </button>
                    </div>
                    <select
                      value={selectedState}
                      onChange={(e) => setSelectedState(e.target.value)}
                      className="w-full text-xs rounded border p-1.5 bg-white dark:bg-slate-950"
                    >
                      <option value="">-- Select State --</option>
                      {stateOptions.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                  {customGeoInput.field && (
                    <div className="sm:col-span-3 flex items-center gap-1.5 pt-1">
                      <input
                        type="text"
                        value={customGeoInput.value}
                        onChange={(e) => setCustomGeoInput({ ...customGeoInput, value: e.target.value })}
                        placeholder={`Enter new ${customGeoInput.field}...`}
                        className="flex-1 text-xs rounded border p-1.5 bg-white dark:bg-slate-950"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const v = customGeoInput.value.trim();
                          if (v) {
                            if (customGeoInput.field === "country") {
                              setExtraCountries((p) => Array.from(new Set([...p, v])));
                              setSelectedCountry(v);
                            } else if (customGeoInput.field === "zone") {
                              setExtraZones((p) => Array.from(new Set([...p, v])));
                              setSelectedZone(v);
                            } else if (customGeoInput.field === "state") {
                              setExtraStates((p) => Array.from(new Set([...p, v])));
                              setSelectedState(v);
                            }
                          }
                          setCustomGeoInput({ field: null, value: "" });
                        }}
                        className="px-2.5 py-1.5 rounded bg-[#3B5E78] text-white text-xs font-semibold"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomGeoInput({ field: null, value: "" })}
                        className="px-2 py-1.5 rounded border text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>

                {/* Relational Link to Address Master */}
                <div className="sm:col-span-2 p-3 rounded-xl border border-indigo-100 dark:border-indigo-900/40 bg-indigo-50/30 dark:bg-indigo-950/20">
                  <label className="block text-xs font-semibold text-indigo-950 dark:text-indigo-200 mb-1">
                    Connect to Address Master (Physical Location)
                  </label>
                  <select
                    value={formState.addressId}
                    onChange={(e) => setFormState({ ...formState, addressId: e.target.value })}
                    className="w-full text-xs rounded border border-indigo-200 dark:border-indigo-800 p-2 bg-white dark:bg-slate-950"
                  >
                    <option value="">-- No Address Linked --</option>
                    {addressesList.map((addr) => (
                      <option key={addr.id} value={addr.id}>
                        {addr.city}, {addr.state} ({addr.zone || "Zone"}) — {addr.country || "India"}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-indigo-600 mt-1">
                    Links to Address Master for delivery routes, territory beats, and supply chain tracking.
                  </p>
                </div>

                {/* Primary Owner from Employee Master */}
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Account Owner (Sales Rep / ASM)
                  </label>
                  <select
                    value={formState.ownerId}
                    onChange={(e) => setFormState({ ...formState, ownerId: e.target.value })}
                    className="w-full text-xs rounded border p-2 bg-white dark:bg-slate-950"
                  >
                    <option value="">-- Unassigned --</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.empCode}) — {emp.designation}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Sales Stage</label>
                  <select
                    value={formState.stage}
                    onChange={(e) => setFormState({ ...formState, stage: e.target.value })}
                    className="w-full text-xs rounded border p-2 bg-white dark:bg-slate-950"
                  >
                    <option value="NEW">New</option>
                    <option value="CONTACTED">Contacted</option>
                    <option value="QUALIFIED">Qualified</option>
                    <option value="PROPOSAL">Proposal</option>
                    <option value="WON">Won / Customer</option>
                    <option value="LOST">Lost</option>
                  </select>
                </div>

                {/* Geotagging & GPS Auto-capture */}
                <div className="sm:col-span-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-rose-500" />
                      Client Geotagging (Coordinates)
                    </span>
                    <button
                      type="button"
                      onClick={handleCaptureGPS}
                      disabled={gpsLoading}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-rose-500 hover:bg-rose-600 text-white shadow-xs disabled:opacity-50"
                    >
                      <Compass className={`w-3.5 h-3.5 ${gpsLoading ? "animate-spin" : ""}`} />
                      {gpsLoading ? "Capturing..." : "Auto-Capture GPS"}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      step="any"
                      placeholder="Latitude (e.g. 19.0760)"
                      value={formState.lat}
                      onChange={(e) => setFormState({ ...formState, lat: e.target.value })}
                      className="w-full text-xs font-mono rounded border p-1.5 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="number"
                      step="any"
                      placeholder="Longitude (e.g. 72.8777)"
                      value={formState.lng}
                      onChange={(e) => setFormState({ ...formState, lng: e.target.value })}
                      className="w-full text-xs font-mono rounded border p-1.5 bg-white dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Approved Credit Limit (₹)</label>
                  <input
                    type="number"
                    value={formState.creditLimit}
                    onChange={(e) => setFormState({ ...formState, creditLimit: e.target.value })}
                    className="w-full text-xs font-mono rounded border p-2 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Expected Pipeline Value (₹)</label>
                  <input
                    type="number"
                    value={formState.expectedVal}
                    onChange={(e) => setFormState({ ...formState, expectedVal: e.target.value })}
                    className="w-full text-xs font-mono rounded border p-2 bg-white dark:bg-slate-950"
                  />
                </div>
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
                  className="px-4 py-2 text-xs font-semibold rounded-lg border"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex items-center gap-1.5 px-5 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-md disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {isSaving ? "Saving..." : editingClient ? "Update Account" : "Register Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TEAM SHARING MODAL (OUT-OF-HIERARCHY) */}
      {shareModalOpen && shareTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-purple-600">
              <Share2 className="w-6 h-6" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Share Account: {shareTarget.businessName}
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Grant out-of-hierarchy visibility and update permissions to an authorized colleague.
            </p>

            <form onSubmit={handleShareSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Select Colleague</label>
                <select
                  required
                  value={shareEmployeeId}
                  onChange={(e) => setShareEmployeeId(e.target.value)}
                  className="w-full text-xs rounded border p-2 bg-white dark:bg-slate-950"
                >
                  <option value="">-- Choose Employee --</option>
                  {employees
                    .filter((emp) => emp.id !== shareTarget.ownerId)
                    .map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.empCode}) — {emp.designation}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Permission Level</label>
                <select
                  value={shareAccessLevel}
                  onChange={(e) => setShareAccessLevel(e.target.value)}
                  className="w-full text-xs rounded border p-2 bg-white dark:bg-slate-950 font-semibold"
                >
                  <option value="READ_ONLY">Read Only (View Account & Orders)</option>
                  <option value="READ_WRITE">Read & Write (Create Orders, Log Visits)</option>
                  <option value="FULL">Full Access (Edit Account & Reassign)</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShareModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-purple-600 hover:bg-purple-700 text-white"
                >
                  Confirm Share
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAIL MODAL WITH LIFECYCLE & AUDIT HISTORY */}
      {detailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-950/40">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-indigo-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Client Lifecycle & Audit Trail
                </h3>
              </div>
              <button
                onClick={() => setDetailModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {detailLoading ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  <RefreshCw className="w-5 h-5 mx-auto animate-spin mb-2 text-rose-500" />
                  Loading client lifecycle records...
                </div>
              ) : selectedDetail ? (
                <>
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-rose-600">
                        {selectedDetail.clientCode}
                      </span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800">
                        {selectedDetail.clientType} ({selectedDetail.stage})
                      </span>
                    </div>
                    <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {selectedDetail.businessName}
                    </div>
                    <div className="text-xs text-slate-500">
                      Contact: {selectedDetail.contactName} • Phone: {selectedDetail.phone}
                    </div>
                    {selectedDetail.address && (
                      <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1 pt-1">
                        <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                        {selectedDetail.address.addressLine1}, {selectedDetail.address.city} (
                        {selectedDetail.address.pincode})
                      </div>
                    )}
                  </div>

                  {/* Lifecycle History (Lead -> Prospect -> Customer) */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                      <TrendingUp className="w-4 h-4 text-emerald-500" />
                      Client-Type Lifecycle Transitions ({selectedDetail.typeHistory?.length || 0})
                    </div>
                    <div className="space-y-2">
                      {selectedDetail.typeHistory && selectedDetail.typeHistory.length > 0 ? (
                        selectedDetail.typeHistory.map((th: any) => (
                          <div
                            key={th.id}
                            className="p-3 rounded-xl border border-emerald-100 dark:border-emerald-900/40 bg-emerald-50/30 dark:bg-emerald-950/20 text-xs flex items-center justify-between"
                          >
                            <div>
                              <div className="font-semibold text-emerald-800 dark:text-emerald-300">
                                {th.fromType} → {th.toType}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Reason: {th.triggerReason}
                              </div>
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {new Date(th.timestamp).toLocaleString("en-IN")}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-xs text-slate-400 p-2">
                          No lifecycle transition records found.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Audit History Timeline */}
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                      <History className="w-4 h-4 text-rose-500" />
                      Audit & Field Change Timeline ({selectedDetail.auditHistory?.length || 0})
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
                        <div className="text-xs text-slate-400 p-2">No audit logs available.</div>
                      )}
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
