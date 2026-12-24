"use client";

import React, { useState, useMemo, useTransition } from "react";
import {
  MapPin,
  Plus,
  Search,
  Filter,
  Download,
  Upload,
  Eye,
  Edit2,
  Trash2,
  ExternalLink,
  Building2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  History,
  Compass,
  FileSpreadsheet,
  X,
  Check,
  Save,
  RefreshCw,
} from "lucide-react";
import {
  INDIA_GEO_DATA,
  getStates,
  getCities,
  getTerritories,
  getDistrict,
} from "@/lib/geoData";
import {
  createAddress,
  updateAddress,
  deleteAddress,
  getAddressById,
  checkAddressDuplicate,
  bulkInsertAddresses,
} from "@/actions/address";
import DynamicFormRenderer, {
  FieldDefinitionDTO,
} from "@/components/custom-fields/DynamicFormRenderer";
import {
  DynamicTableHeaders,
  DynamicTableRowCells,
} from "@/components/custom-fields/DynamicTableColumns";
import RefreshButton from "@/components/RefreshButton";
import {
  parseFileToRows,
  autoMapHeaders,
  runDryRunValidation,
  ADDRESS_FIELD_SPECS,
  DryRunValidationResult,
} from "@/lib/bulkImportClient";
import MasterDataControls, {
  SortableTh,
  filterAndSortDataset,
  MasterViewType,
  SortConfig,
  FilterGroupConfig,
} from "@/components/MasterDataControls";

interface AddressClientProps {
  initialAddresses: any[];
  stats: {
    total: number;
    active: number;
    uniqueCities: number;
    uniquePincodes: number;
  };
  fieldDefinitions?: FieldDefinitionDTO[];
}

export default function AddressClient({
  initialAddresses,
  stats: initialStats,
  fieldDefinitions = [],
}: AddressClientProps) {
  const [addresses, setAddresses] = useState(initialAddresses);
  const [stats, setStats] = useState(initialStats);
  const [searchTerm, setSearchTerm] = useState("");
  // Master Views (ACTIVE is ALWAYS default on page open)
  const [activeView, setActiveView] = useState<MasterViewType>("ACTIVE");
  const [currentSort, setCurrentSort] = useState<SortConfig>({ field: "addressLine1", direction: "asc" });
  const [activeFilters, setActiveFilters] = useState<Record<string, any>>({});

  // Modal States
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<any | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Bulk Import Modal States
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importStep, setImportStep] = useState<1 | 2 | 3>(1);
  const [uploadedHeaders, setUploadedHeaders] = useState<string[]>([]);
  const [uploadedRows, setUploadedRows] = useState<Record<string, any>[]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [dryRunResult, setDryRunResult] = useState<DryRunValidationResult | null>(null);
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState<any | null>(null);

  // Form input states
  const [formState, setFormState] = useState({
    addressLine1: "",
    addressLine2: "",
    country: "India",
    state: "Maharashtra",
    stateCode: "MH",
    city: "Mumbai",
    cityCode: "MUM",
    district: "Mumbai Suburban",
    zone: "",
    territory: "Andheri West",
    taluka: "",
    townLocality: "",
    pincode: "400053",
    route: "",
    beat: "",
    deliveryArea: "",
    lat: "",
    lng: "",
    status: "ACTIVE",
  });
  const [customFields, setCustomFields] = useState<Record<string, any>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [isSaving, startSavingTransition] = useTransition();
  const [gpsLoading, setGpsLoading] = useState(false);

  // Available geographical dependent options
  const statesList = useMemo(() => getStates(), []);
  const availableCities = useMemo(() => getCities(formState.state), [formState.state]);
  const availableTerritories = useMemo(
    () => getTerritories(formState.state, formState.city),
    [formState.state, formState.city]
  );

  // Dynamic Filter Groups for Address Master
  const addressFilterGroups: FilterGroupConfig[] = useMemo(() => {
    const states = Array.from(new Set(addresses.map((a) => a.state).filter(Boolean))).sort();
    const cities = Array.from(new Set(addresses.map((a) => a.city).filter(Boolean))).sort();
    const territories = Array.from(new Set(addresses.map((a) => a.territory).filter(Boolean))).sort();

    return [
      {
        key: "state",
        label: "State",
        type: "multi-select",
        options: states.map((s) => ({ label: s as string, value: s as string })),
      },
      {
        key: "city",
        label: "City",
        type: "multi-select",
        options: cities.map((c) => ({ label: c as string, value: c as string })),
      },
      {
        key: "territory",
        label: "Territory / Zone",
        type: "multi-select",
        options: territories.map((t) => ({ label: t as string, value: t as string })),
      },
      {
        key: "townLocality",
        label: "Town / Locality",
        type: "text",
      },
      {
        key: "pincode",
        label: "Pincode",
        type: "text",
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { label: "Active", value: "ACTIVE" },
          { label: "Inactive", value: "INACTIVE" },
        ],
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
    ];
  }, [addresses]);

  // Master Sorting Options for Address Master
  const addressSortOptions = [
    { field: "addressLine1", label: "Address Line" },
    { field: "city", label: "City" },
    { field: "state", label: "State" },
    { field: "territory", label: "Territory" },
    { field: "pincode", label: "Pincode" },
    { field: "status", label: "Status" },
    { field: "createdAt", label: "Created Date" },
    { field: "updatedAt", label: "Modified Date" },
  ];

  // Filtering & Sorting across complete dataset
  const { filteredRecords: filteredAddresses, counts: viewCounts } = useMemo(() => {
    return filterAndSortDataset({
      records: addresses,
      activeView,
      searchQuery: searchTerm,
      searchFields: [
        "addressLine1",
        "addressLine2",
        "city",
        "state",
        "pincode",
        "territory",
        "route",
        "townLocality",
      ],
      activeFilters,
      currentSort,
    });
  }, [addresses, activeView, searchTerm, activeFilters, currentSort]);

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
    setEditingAddress(null);
    setFormState({
      addressLine1: "",
      addressLine2: "",
      country: "India",
      state: "Maharashtra",
      stateCode: "MH",
      city: "Mumbai",
      cityCode: "MUM",
      district: "Mumbai Suburban",
      zone: "",
      territory: "Andheri West",
      taluka: "",
      townLocality: "",
      pincode: "400053",
      route: "",
      beat: "",
      deliveryArea: "",
      lat: "",
      lng: "",
      status: "ACTIVE",
    });
    setCustomFields({});
    setFormError(null);
    setDuplicateWarning(null);
    setFormModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (addr: any) => {
    setEditingAddress(addr);
    setFormState({
      addressLine1: addr.addressLine1,
      addressLine2: addr.addressLine2 || "",
      country: addr.country || "India",
      state: addr.state,
      stateCode: addr.stateCode || "",
      city: addr.city,
      cityCode: addr.cityCode || "",
      district: addr.district || "",
      zone: addr.zone || "",
      territory: addr.territory || "",
      taluka: addr.taluka || "",
      townLocality: addr.townLocality || "",
      pincode: addr.pincode,
      route: addr.route || "",
      beat: addr.beat || "",
      deliveryArea: addr.deliveryArea || "",
      lat: addr.lat !== null && addr.lat !== undefined ? String(addr.lat) : "",
      lng: addr.lng !== null && addr.lng !== undefined ? String(addr.lng) : "",
      status: addr.status || "ACTIVE",
    });
    setCustomFields(addr.customFields || {});
    setFormError(null);
    setDuplicateWarning(null);
    setFormModalOpen(true);
  };

  // Open Detail View with Audit Log History
  const handleOpenDetail = async (id: string) => {
    setDetailLoading(true);
    setDetailModalOpen(true);
    try {
      const detailed = await getAddressById(id);
      setSelectedDetail(detailed);
    } catch (e) {
      console.error("Failed to load address detail:", e);
    } finally {
      setDetailLoading(false);
    }
  };

  // Real-time Duplicate Check
  const checkDuplicateAsync = async (line1: string, pin: string, city: string) => {
    if (line1.length > 5 && pin.length === 6) {
      const dup = await checkAddressDuplicate(line1, pin, city, editingAddress?.id);
      if (dup) {
        setDuplicateWarning(
          `Notice: An address with matching Line 1 and PIN code already exists in ${dup.city} (ID: ${dup.id.slice(0, 8)}).`
        );
      } else {
        setDuplicateWarning(null);
      }
    } else {
      setDuplicateWarning(null);
    }
  };

  // GPS auto-capture for form
  const handleDetectGPS = () => {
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
        alert(`Failed to detect location: ${err.message}`);
      },
      { enableHighAccuracy: true }
    );
  };

  // Form Save
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    startSavingTransition(async () => {
      try {
        const payload = {
          ...formState,
          lat: formState.lat ? parseFloat(formState.lat) : null,
          lng: formState.lng ? parseFloat(formState.lng) : null,
          customFields,
        };

        if (editingAddress) {
          const res = await updateAddress(editingAddress.id, payload);
          if (res.success && res.address) {
            setAddresses((prev) =>
              prev.map((a) => (a.id === editingAddress.id ? res.address : a))
            );
            setFormModalOpen(false);
          }
        } else {
          const res = await createAddress(payload);
          if (res.success && res.address) {
            setAddresses((prev) => [res.address, ...prev]);
            setStats((prev) => ({
              ...prev,
              total: prev.total + 1,
              active: prev.active + 1,
            }));
            setFormModalOpen(false);
          }
        }
      } catch (err: any) {
        setFormError(err.message || "Failed to save address.");
      }
    });
  };

  // Deactivate or Delete Address
  const handleDeleteAddress = async (id: string, name: string) => {
    if (
      !confirm(
        `Are you sure you want to deactivate address '${name}'? Existing relationships will be preserved.`
      )
    ) {
      return;
    }

    try {
      await deleteAddress(id, false);
      setAddresses((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: "INACTIVE" } : a))
      );
      setStats((prev) => ({ ...prev, active: Math.max(0, prev.active - 1) }));
    } catch (e: any) {
      alert("Error: " + e.message);
    }
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (filteredAddresses.length === 0) return;
    const headers = [
      "ID",
      "Address Line 1",
      "Address Line 2",
      "Town/Locality",
      "City",
      "District",
      "State",
      "Pincode",
      "Country",
      "Territory",
      "Zone",
      "Route",
      "Beat",
      "Latitude",
      "Longitude",
      "Status",
    ];

    const rows = filteredAddresses.map((a) => [
      a.id,
      `"${(a.addressLine1 || "").replace(/"/g, '""')}"`,
      `"${(a.addressLine2 || "").replace(/"/g, '""')}"`,
      `"${(a.townLocality || "").replace(/"/g, '""')}"`,
      a.city,
      a.district || "",
      a.state,
      a.pincode,
      a.country || "India",
      a.territory || "",
      a.zone || "",
      a.route || "",
      a.beat || "",
      a.lat || "",
      a.lng || "",
      a.status,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `address_master_export_${new Date().toISOString().split("T")[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Bulk Import: Handle File Selection
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const { headers, rows } = await parseFileToRows(file);
      setUploadedHeaders(headers);
      setUploadedRows(rows);

      // Auto-map headers
      const autoMapping = autoMapHeaders(headers);
      setColumnMapping(autoMapping);

      // Run initial dry run validation
      const dryRun = runDryRunValidation(rows, autoMapping);
      setDryRunResult(dryRun);
      setImportStep(2);
    } catch (err: any) {
      alert("Failed to parse file: " + err.message);
    }
  };

  // Bulk Import: Execute Import
  const handleExecuteBulkImport = async () => {
    if (!dryRunResult || dryRunResult.sanitizedRecords.length === 0) return;
    setImporting(true);
    setImportReport(null);

    try {
      const res = await bulkInsertAddresses(dryRunResult.sanitizedRecords as any);
      setImportReport(res);
      setImportStep(3);

      // Refresh list
      if (res.totalInserted > 0) {
        window.location.reload();
      }
    } catch (err: any) {
      alert("Bulk import failed: " + err.message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="w-full space-y-3">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-300 dark:border-slate-700">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-[#3B5E78] dark:bg-[#76A2C4] text-white dark:text-slate-950 shadow-sm">
            <Compass className="w-5 h-5" />
          </span>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Address Master
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <RefreshButton label="Refresh" />

          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition shadow-xs"
          >
            <Download className="w-4 h-4 text-slate-500" />
            Export CSV
          </button>

          <button
            onClick={() => {
              setImportStep(1);
              setImportReport(null);
              setImportModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 transition shadow-xs"
          >
            <Upload className="w-4 h-4 text-indigo-500" />
            Bulk Import (Excel/CSV)
          </button>

          <button
            onClick={handleOpenCreate}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20 transition"
          >
            <Plus className="w-4 h-4" />
            Add Address
          </button>
        </div>
      </div>

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">Total Registered Addresses</div>
          <div className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">
            {stats.total.toLocaleString()}
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
            Master Records
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">Active Operational</div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {stats.active.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Verified Locations</div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">Cities / Towns Covered</div>
          <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
            {stats.uniqueCities.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Municipal Hubs</div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">Unique Pincodes (Postal)</div>
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
            {stats.uniquePincodes.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Postal Delivery Zones</div>
        </div>
      </div>

      {/* Master Data Controls: 3 Views, Dynamic Filter Panel, Sorting Controls, Filter Chips */}
      <MasterDataControls
        activeView={activeView}
        onViewChange={setActiveView}
        viewCounts={viewCounts}
        searchQuery={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search address line, city, pincode, territory, or route..."
        filterGroups={addressFilterGroups}
        activeFilters={activeFilters}
        onFilterChange={(k: string, v: any) => setActiveFilters((prev) => ({ ...prev, [k]: v }))}
        onClearAllFilters={() => setActiveFilters({})}
        onRemoveFilterChip={handleRemoveFilterChip}
        sortOptions={addressSortOptions}
        currentSort={currentSort}
        onSortChange={setCurrentSort}
        totalMatchingCount={filteredAddresses.length}
        totalRecordsCount={addresses.length}
        inlineFilterPanel={true}
      />

      {/* Main Address Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <SortableTh field="addressLine1" currentSort={currentSort} onSort={setCurrentSort}>
                  Address & Locality
                </SortableTh>
                <SortableTh field="city" currentSort={currentSort} onSort={setCurrentSort}>
                  City / District
                </SortableTh>
                <SortableTh field="state" currentSort={currentSort} onSort={setCurrentSort}>
                  State & PIN
                </SortableTh>
                <SortableTh field="territory" currentSort={currentSort} onSort={setCurrentSort}>
                  Territory & Zone
                </SortableTh>
                <SortableTh field="route" currentSort={currentSort} onSort={setCurrentSort}>
                  Route / Beat
                </SortableTh>
                <th className="px-4 py-3">GPS Coordinates</th>
                <DynamicTableHeaders fields={fieldDefinitions} />
                <SortableTh field="status" currentSort={currentSort} onSort={setCurrentSort}>
                  Status
                </SortableTh>
                <SortableTh field="createdAt" currentSort={currentSort} onSort={setCurrentSort}>
                  Created At
                </SortableTh>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {filteredAddresses.map((addr) => (
                <tr
                  key={addr.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                >
                  {/* Address Line & Locality */}
                  <td className="px-4 py-3 max-w-[220px]">
                    <div
                      onClick={() => handleOpenDetail(addr.id)}
                      className="font-semibold text-slate-900 dark:text-slate-100 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer truncate"
                      title={addr.addressLine1}
                    >
                      {addr.addressLine1}
                    </div>
                    {addr.addressLine2 && (
                      <div className="text-[11px] text-slate-500 truncate" title={addr.addressLine2}>
                        {addr.addressLine2}
                      </div>
                    )}
                    {addr.townLocality && (
                      <span className="inline-block mt-0.5 text-[10px] text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 px-1.5 py-0.5 rounded">
                        {addr.townLocality}
                      </span>
                    )}
                  </td>

                  {/* City & District */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-medium text-slate-800 dark:text-slate-200">{addr.city}</div>
                    <div className="text-[11px] text-slate-400">{addr.district || "—"}</div>
                  </td>

                  {/* State & Pincode */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="text-slate-800 dark:text-slate-200">{addr.state}</div>
                    <span className="inline-block font-mono font-bold text-[11px] text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                      {addr.pincode}
                    </span>
                  </td>

                  {/* Territory & Zone */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="text-slate-700 dark:text-slate-300 font-medium">
                      {addr.territory || "—"}
                    </div>
                    {addr.zone && (
                      <span className="text-[10px] text-slate-400">{addr.zone} Zone</span>
                    )}
                  </td>

                  {/* Route / Beat */}
                  <td className="px-4 py-3 whitespace-nowrap text-[11px]">
                    {addr.route ? (
                      <div className="font-mono text-slate-700 dark:text-slate-300">
                        Route: {addr.route}
                      </div>
                    ) : (
                      <div className="text-slate-400">—</div>
                    )}
                    {addr.beat && (
                      <div className="text-slate-500 text-[10px]">Beat: {addr.beat}</div>
                    )}
                  </td>

                  {/* GPS Coordinates */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    {addr.lat && addr.lng ? (
                      <a
                        href={`https://maps.google.com/?q=${addr.lat},${addr.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 hover:bg-rose-100 transition"
                        title="Open in Google Maps"
                      >
                        <MapPin className="w-3 h-3 text-rose-500" />
                        {Number(addr.lat).toFixed(4)}, {Number(addr.lng).toFixed(4)}
                        <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                      </a>
                    ) : (
                      <span className="text-slate-400 text-[11px] font-mono">—</span>
                    )}
                  </td>

                  {/* Dynamic Custom Fields */}
                  <DynamicTableRowCells
                    fields={fieldDefinitions}
                    customFields={addr.customFields}
                  />

                  {/* Status */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        addr.status === "ACTIVE"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {addr.status === "ACTIVE" ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-500" /> Active
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3 h-3 text-slate-400" /> Inactive
                        </>
                      )}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => handleOpenDetail(addr.id)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        title="View Record Details & History"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleOpenEdit(addr)}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition"
                        title="Edit Address"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteAddress(addr.id, addr.addressLine1)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                        title="Deactivate Address"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredAddresses.length === 0 && (
                <tr>
                  <td
                    colSpan={8 + fieldDefinitions.length}
                    className="py-12 text-center text-slate-400 space-y-2"
                  >
                    <Building2 className="w-8 h-8 mx-auto opacity-30" />
                    <p className="text-sm font-semibold">No addresses found</p>
                    <p className="text-xs text-slate-500">
                      Try adjusting your search criteria or register a new location.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE / EDIT ADDRESS MODAL */}
      {formModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-950/40">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-rose-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {editingAddress ? "Edit Address Record" : "Add New Address"}
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  title="Refresh master data"
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] text-slate-700 dark:text-slate-200 hover:bg-slate-100"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh
                </button>
                <button
                  onClick={() => setFormModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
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

              {duplicateWarning && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
                  <span>{duplicateWarning}</span>
                </div>
              )}

              {/* Direct Unified Address Directory Fields (Country, State, State Code, City, City Code, Territory, Taluka) */}
              <div className="p-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#181A1E] space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                  <Compass className="w-3.5 h-3.5 text-[#3B5E78] dark:text-[#76A2C4]" />
                  Direct Address Directory Fields
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Country <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formState.country}
                      onChange={(e) => setFormState({ ...formState, country: e.target.value })}
                      className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      State <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formState.state}
                      onChange={(e) => setFormState({ ...formState, state: e.target.value })}
                      className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      State Code
                    </label>
                    <input
                      type="text"
                      value={formState.stateCode}
                      placeholder="e.g. MH, DL, UP"
                      onChange={(e) => setFormState({ ...formState, stateCode: e.target.value })}
                      className="w-full text-xs font-mono uppercase rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      City <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formState.city}
                      onChange={(e) => setFormState({ ...formState, city: e.target.value })}
                      className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      City Code
                    </label>
                    <input
                      type="text"
                      value={formState.cityCode}
                      placeholder="e.g. MUM, DEL, AGR"
                      onChange={(e) => setFormState({ ...formState, cityCode: e.target.value })}
                      className="w-full text-xs font-mono uppercase rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Territory
                    </label>
                    <input
                      type="text"
                      value={formState.territory}
                      placeholder="e.g. Andheri West"
                      onChange={(e) => setFormState({ ...formState, territory: e.target.value })}
                      className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Taluka
                    </label>
                    <input
                      type="text"
                      value={formState.taluka}
                      placeholder="e.g. Haveli"
                      onChange={(e) => setFormState({ ...formState, taluka: e.target.value })}
                      className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] px-3 py-2"
                    />
                  </div>
                </div>
              </div>

              {/* Address Lines & Pincode */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Address Line 1 <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.addressLine1}
                    placeholder="Shop/Building No, Premise Name, Street"
                    onChange={(e) => {
                      setFormState({ ...formState, addressLine1: e.target.value });
                      checkDuplicateAsync(e.target.value, formState.pincode, formState.city);
                    }}
                    className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Address Line 2 (Optional)
                  </label>
                  <input
                    type="text"
                    value={formState.addressLine2}
                    placeholder="Floor, Wing, Industrial Estate"
                    onChange={(e) => setFormState({ ...formState, addressLine2: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Town / Locality / Suburb
                  </label>
                  <input
                    type="text"
                    value={formState.townLocality}
                    placeholder="e.g. Lokhandwala Complex"
                    onChange={(e) => setFormState({ ...formState, townLocality: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Pincode (6 Digits) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={formState.pincode}
                    placeholder="e.g. 400053"
                    onChange={(e) => {
                      setFormState({ ...formState, pincode: e.target.value });
                      checkDuplicateAsync(formState.addressLine1, e.target.value, formState.city);
                    }}
                    className="w-full text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Route Code / Beat
                  </label>
                  <input
                    type="text"
                    value={formState.route}
                    placeholder="e.g. RT-ANDHERI-02"
                    onChange={(e) => setFormState({ ...formState, route: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                </div>
              </div>

              {/* Geotagging & GPS Auto-capture */}
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-rose-500" />
                    Geotagging & Coordinates
                  </div>
                  <button
                    type="button"
                    onClick={handleDetectGPS}
                    disabled={gpsLoading}
                    className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-rose-500 hover:bg-rose-600 text-white shadow-xs transition disabled:opacity-50"
                  >
                    <Compass className={`w-3.5 h-3.5 ${gpsLoading ? "animate-spin" : ""}`} />
                    {gpsLoading ? "Capturing..." : "Auto-Capture GPS"}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">Latitude</label>
                    <input
                      type="number"
                      step="any"
                      value={formState.lat}
                      placeholder="e.g. 19.1363"
                      onChange={(e) => setFormState({ ...formState, lat: e.target.value })}
                      className="w-full text-xs font-mono rounded border p-1.5 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">Longitude</label>
                    <input
                      type="number"
                      step="any"
                      value={formState.lng}
                      placeholder="e.g. 72.8276"
                      onChange={(e) => setFormState({ ...formState, lng: e.target.value })}
                      className="w-full text-xs font-mono rounded border p-1.5 bg-white dark:bg-slate-950"
                    />
                  </div>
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

              {/* Footer Buttons */}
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
                  {isSaving ? "Saving..." : editingAddress ? "Update Address" : "Save Address"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECORD DETAIL & AUDIT HISTORY MODAL */}
      {detailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-950/40">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-indigo-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Address Record Details
                </h3>
              </div>
              <button
                onClick={() => setDetailModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {detailLoading ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  <RefreshCw className="w-5 h-5 mx-auto animate-spin mb-2 text-rose-500" />
                  Loading record & history...
                </div>
              ) : selectedDetail ? (
                <>
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 space-y-2">
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {selectedDetail.addressLine1}
                    </div>
                    {selectedDetail.addressLine2 && (
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        {selectedDetail.addressLine2}
                      </div>
                    )}
                    <div className="text-xs text-slate-500">
                      {selectedDetail.townLocality && `${selectedDetail.townLocality}, `}
                      {selectedDetail.city}, {selectedDetail.state} — {selectedDetail.pincode}
                    </div>
                    {selectedDetail.lat && selectedDetail.lng && (
                      <div className="pt-2 flex items-center gap-2">
                        <a
                          href={`https://maps.google.com/?q=${selectedDetail.lat},${selectedDetail.lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono rounded-lg bg-rose-50 text-rose-600 border border-rose-200"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          {selectedDetail.lat}, {selectedDetail.lng}
                          <ExternalLink className="w-3 h-3 ml-1 opacity-60" />
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Audit History Timeline */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                      <History className="w-4 h-4 text-rose-500" />
                      Audit & Change History ({selectedDetail.auditHistory?.length || 0})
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
                              {item.reason || `Action performed by ${item.actorName}`}
                            </div>
                            <div className="text-[10px] text-slate-500">By: {item.actorEmail}</div>
                          </div>
                        ))
                      ) : (
                        <div className="text-xs text-slate-400 p-3 bg-slate-50 dark:bg-slate-950/40 rounded-lg">
                          No prior change history logged for this record.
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

      {/* BULK IMPORT MODAL (EXCEL / CSV) */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-950/40">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-indigo-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Bulk Import Addresses (Excel / CSV)
                </h3>
              </div>
              <button
                onClick={() => setImportModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {/* Step Indicators */}
              <div className="flex items-center justify-center gap-3 text-xs font-semibold">
                <span
                  className={`px-3 py-1 rounded-full ${
                    importStep === 1
                      ? "bg-rose-600 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600"
                  }`}
                >
                  1. Upload File
                </span>
                <span className="text-slate-300">→</span>
                <span
                  className={`px-3 py-1 rounded-full ${
                    importStep === 2
                      ? "bg-rose-600 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600"
                  }`}
                >
                  2. Map & Dry Run
                </span>
                <span className="text-slate-300">→</span>
                <span
                  className={`px-3 py-1 rounded-full ${
                    importStep === 3
                      ? "bg-rose-600 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600"
                  }`}
                >
                  3. Execution Report
                </span>
              </div>

              {/* STEP 1: Upload File */}
              {importStep === 1 && (
                <div className="space-y-4">
                  <div className="p-8 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl text-center space-y-3 hover:border-indigo-500 transition">
                    <FileSpreadsheet className="w-10 h-10 mx-auto text-indigo-500" />
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Choose a CSV or Excel file (.csv, .xlsx, .xls)
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Supports bulk rows with automated column matching and dry-run error prevention.
                      </p>
                    </div>
                    <label className="inline-block cursor-pointer px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition shadow-sm">
                      Select File
                      <input
                        type="file"
                        accept=".csv, .xlsx, .xls"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* STEP 2: Field Mapping & Dry Run Validation */}
              {importStep === 2 && dryRunResult && (
                <div className="space-y-4">
                  {/* Summary Cards */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-center">
                      <div className="text-[11px] text-slate-500">Total Rows Detected</div>
                      <div className="text-lg font-bold text-slate-900 dark:text-slate-100">
                        {dryRunResult.totalRows}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/50 dark:bg-emerald-950/20 text-center">
                      <div className="text-[11px] text-emerald-600">Valid & Ready</div>
                      <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                        {dryRunResult.validCount}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900/40 bg-rose-50/50 dark:bg-rose-950/20 text-center">
                      <div className="text-[11px] text-rose-600">Errors Flagged</div>
                      <div className="text-lg font-bold text-rose-600 dark:text-rose-400">
                        {dryRunResult.errorCount}
                      </div>
                    </div>
                  </div>

                  {/* Row-by-Row Error Breakdown */}
                  {dryRunResult.rowErrors.length > 0 && (
                    <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 max-h-40 overflow-y-auto space-y-1">
                      <div className="text-xs font-bold text-rose-700 dark:text-rose-400 mb-1">
                        Validation Errors (These rows will be skipped):
                      </div>
                      {dryRunResult.rowErrors.map((err, idx) => (
                        <div key={idx} className="text-[11px] text-rose-600 flex items-center gap-2">
                          <span className="font-mono font-bold">Row #{err.row}:</span>
                          <span>{err.message}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Column Auto-Mapping Table */}
                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    <div className="p-2.5 bg-slate-50 dark:bg-slate-950 text-xs font-bold uppercase tracking-wider text-slate-600 border-b">
                      Confirmed Column Mapping
                    </div>
                    <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 p-2 text-xs">
                      {ADDRESS_FIELD_SPECS.map((spec) => (
                        <div key={spec.field} className="flex items-center justify-between py-1.5 px-2">
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {spec.label} {spec.required && <span className="text-rose-500">*</span>}
                          </span>
                          <select
                            value={columnMapping[spec.field] || ""}
                            onChange={(e) => {
                              const newMap = { ...columnMapping, [spec.field]: e.target.value };
                              setColumnMapping(newMap);
                              setDryRunResult(runDryRunValidation(uploadedRows, newMap));
                            }}
                            className="text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 max-w-[180px]"
                          >
                            <option value="">-- Ignore --</option>
                            {uploadedHeaders.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      onClick={() => setImportStep(1)}
                      className="px-3 py-1.5 text-xs font-semibold rounded border"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleExecuteBulkImport}
                      disabled={importing || dryRunResult.validCount === 0}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs disabled:opacity-50"
                    >
                      {importing
                        ? "Importing Records..."
                        : `Import ${dryRunResult.validCount} Valid Addresses`}
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: Execution Report */}
              {importStep === 3 && importReport && (
                <div className="p-6 text-center space-y-4">
                  <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                    <Check className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Import Batch Processed Successfully
                  </h4>
                  <p className="text-xs text-slate-500">
                    Successfully imported {importReport.totalInserted} addresses out of{" "}
                    {importReport.totalAttempted} attempted.
                  </p>
                  <button
                    onClick={() => {
                      setImportModalOpen(false);
                      window.location.reload();
                    }}
                    className="px-5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 text-white"
                  >
                    Done & Refresh Master
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
