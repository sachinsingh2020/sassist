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
  seedIndianGeoAddresses,
} from "@/actions/address";
import ColumnsPopover from "@/components/ColumnsPopover";
import { ColumnConfigItem, getDefaultColumnConfigs } from "@/lib/columnCatalog";
import { resolveMasterDisplayId, MASTER_ID_PREFIX } from "@/lib/masterId";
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
  MasterPagination,
  PageSizeOption,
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
  const [seedingGeo, setSeedingGeo] = useState(false);
  const [columnConfigs, setColumnConfigs] = useState<ColumnConfigItem[]>(() => {
    const defaults = getDefaultColumnConfigs("ADDRESS_MASTER");
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("sassist_cols_ADDRESS_MASTER");
        if (raw) {
          const parsed = JSON.parse(raw) as ColumnConfigItem[];
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return defaults;
  });
  const orderedVisibleAddressCols = useMemo(
    () => [...columnConfigs].filter((c) => c.visible).sort((a, b) => a.order - b.order),
    [columnConfigs]
  );
  const saveAddressColumns = (next: ColumnConfigItem[]) => {
    setColumnConfigs(next);
    try {
      localStorage.setItem("sassist_cols_ADDRESS_MASTER", JSON.stringify(next));
    } catch {}
  };
  const resetAddressColumns = () => {
    const defaults = getDefaultColumnConfigs("ADDRESS_MASTER");
    setColumnConfigs(defaults);
    try {
      localStorage.removeItem("sassist_cols_ADDRESS_MASTER");
    } catch {}
  };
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
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>("10");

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

  const paginatedAddresses = useMemo(() => {
    if (pageSize === "All") return filteredAddresses;
    const size = Number(pageSize) || 10;
    const start = (currentPage - 1) * size;
    return filteredAddresses.slice(start, start + size);
  }, [filteredAddresses, currentPage, pageSize]);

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
      {/* Opaque Sticky Header Area (Excel Freeze Panes) */}
      <div className="sticky top-0 z-30 bg-[#F4F3EF] dark:bg-[#181A1E] pt-0.5 pb-1.5 space-y-1.5 border-b border-slate-300 dark:border-slate-700 shadow-xs">
        {/* Header Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 pb-1.5 border-b border-slate-300 dark:border-slate-700">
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
              type="button"
              disabled={seedingGeo}
              onClick={async () => {
                setSeedingGeo(true);
                try {
                  const res = await seedIndianGeoAddresses();
                  alert(`Seeded ${res.inserted} Indian Zone/State/City records into Address Master.`);
                  window.location.reload();
                } catch (e: any) {
                  alert("Geo seed error: " + (e?.message || e));
                } finally {
                  setSeedingGeo(false);
                }
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition shadow-xs disabled:opacity-50"
            >
              <Compass className="w-3.5 h-3.5" />
              {seedingGeo ? "Seeding..." : "Load India Zones/States"}
            </button>

            <button
              onClick={handleOpenCreate}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              Add Address
            </button>
          </div>
        </div>

        {/* Master Data Controls */}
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
          searchPlaceholder="Search zone, state, city, pincode, territory..."
          filterGroups={addressFilterGroups}
          activeFilters={activeFilters}
          onFilterChange={(k: string, v: any) => {
            setActiveFilters((prev) => ({ ...prev, [k]: v }));
            setCurrentPage(1);
          }}
          onClearAllFilters={() => {
            setActiveFilters({});
            setCurrentPage(1);
          }}
          onRemoveFilterChip={handleRemoveFilterChip}
          sortOptions={addressSortOptions}
          currentSort={currentSort}
          onSortChange={setCurrentSort}
          totalMatchingCount={filteredAddresses.length}
          totalRecordsCount={addresses.length}
          topPagination={{
            totalItems: filteredAddresses.length,
            currentPage,
            pageSize,
            onPageChange: setCurrentPage,
            onPageSizeChange: setPageSize,
          }}
          inlineFilterPanel={true}
          extraToolbarControls={
            <ColumnsPopover
              columns={columnConfigs}
              onSave={saveAddressColumns}
              onReset={resetAddressColumns}
            />
          }
        />
      </div>

      {/* Main Lean Address Table (Every field in its own standalone column; no full address/landmark/GPS) */}
      <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="overflow-auto max-h-[calc(100vh-225px)]">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-20 bg-[#E9E7E1] dark:bg-[#26292E]">
              <tr className="border-b border-slate-300 dark:border-slate-600 bg-[#E9E7E1] dark:bg-[#26292E] text-[11px] font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                {orderedVisibleAddressCols.map((col) => {
                  if (col.key === "addressid") {
                    return (
                      <th
                        key={col.key}
                        className="sticky left-0 z-30 px-3 py-2.5 whitespace-nowrap bg-[#E9E7E1] dark:bg-[#26292E] border-r border-slate-300 dark:border-slate-600 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)]"
                      >
                        {col.displayName}
                      </th>
                    );
                  }
                  const sortableKeys = ["country", "zone", "state", "city", "district", "status", "createdAt"];
                  if (sortableKeys.includes(col.key)) {
                    return (
                      <SortableTh key={col.key} field={col.key} currentSort={currentSort} onSort={setCurrentSort}>
                        {col.displayName}
                      </SortableTh>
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
              {paginatedAddresses.map((addr, rowIdx) => {
                const addrId = resolveMasterDisplayId(addr, MASTER_ID_PREFIX.ADDRESS, rowIdx + 1);
                const stateGeo = INDIA_GEO_DATA.find((s) => s.name.toLowerCase() === String(addr.state || "").toLowerCase());
                const cityGeo = stateGeo?.cities.find((c) => c.name.toLowerCase() === String(addr.city || "").toLowerCase());
                const renderVal = (key: string) => {
                  switch (key) {
                    case "addressid":
                      return (
                        <span className="font-mono text-[11px] font-bold text-[#3B5E78] dark:text-[#76A2C4] bg-[#3B5E78]/10 dark:bg-[#76A2C4]/15 px-1.5 py-0.5 rounded">
                          {addrId}
                        </span>
                      );
                    case "country": return addr.country || "India";
                    case "countryCode": return stateGeo?.countryCode || "IN";
                    case "zone": return addr.zone || stateGeo?.zone || "—";
                    case "state": return addr.state || "—";
                    case "stateCode": return addr.stateCode || stateGeo?.code || "—";
                    case "district": return addr.district || cityGeo?.district || "—";
                    case "city": return addr.city || "—";
                    case "cityCode": return addr.cityCode || cityGeo?.code || "—";
                    case "town": return addr.townLocality || cityGeo?.town || "—";
                    case "taluka": return addr.taluka || cityGeo?.taluka || "—";
                    case "status":
                      return (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            addr.status === "ACTIVE"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          {addr.status === "ACTIVE" ? (
                            <><CheckCircle2 className="w-3 h-3 text-emerald-500" /> Active</>
                          ) : (
                            <><XCircle className="w-3 h-3 text-slate-400" /> Inactive</>
                          )}
                        </span>
                      );
                    case "sys_id": return addr.id;
                    case "sys_createdAt": return addr.createdAt ? new Date(addr.createdAt).toLocaleString("en-IN") : "—";
                    case "sys_updatedAt": return addr.updatedAt ? new Date(addr.updatedAt).toLocaleString("en-IN") : "—";
                    default: return addr[key] ?? "—";
                  }
                };
                return (
                  <tr
                    key={addr.id}
                    className="group hover:bg-slate-100 dark:hover:bg-slate-800/60 transition"
                  >
                    {orderedVisibleAddressCols.map((col) => (
                      <td
                        key={col.key}
                        className={`px-3 py-2.5 whitespace-nowrap ${
                          col.key === "addressid"
                            ? "sticky left-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 border-r border-slate-300/80 dark:border-slate-700/80 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]"
                            : "text-slate-800 dark:text-slate-200"
                        }`}
                      >
                        {renderVal(col.key)}
                      </td>
                    ))}

                    {/* Dynamic Custom Fields */}
                    <DynamicTableRowCells
                      fields={fieldDefinitions}
                      customFields={addr.customFields}
                    />

                    {/* Actions */}
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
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
                          onClick={() => handleDeleteAddress(addr.id, addr.city || addr.state)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                          title="Deactivate Address"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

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
                  onClick={() => {/* Modal-only refresh: keeps form open without reloading full page */}}
                  title="Refresh popup options only"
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

              {/* Common Location Fields (Zone, State, City, Pincode — no full street address or lat/lng) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Zone
                  </label>
                  <input
                    type="text"
                    value={formState.zone}
                    placeholder="e.g. West, North, South"
                    onChange={(e) => setFormState({ ...formState, zone: e.target.value })}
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
                      checkDuplicateAsync(formState.city, e.target.value, formState.city);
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
