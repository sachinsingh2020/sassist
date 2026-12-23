export interface ColumnCatalogItem {
  key: string;
  label: string;
  category: "BUSINESS" | "SYSTEM" | "CUSTOM";
  defaultVisible: boolean;
  description?: string;
}

export interface ColumnConfigItem {
  key: string;
  visible: boolean;
  displayName: string;
  order: number;
}

export interface PanelColumnConfig {
  panelKey: string;
  viewType: "PANEL" | "REPORT";
  label: string;
  description: string;
  columns: ColumnCatalogItem[];
}

export const SYSTEM_AUDIT_COLUMNS: ColumnCatalogItem[] = [
  {
    key: "sys_id",
    label: "System Unique ID",
    category: "SYSTEM",
    defaultVisible: false,
    description: "Internal database primary key / UUID",
  },
  {
    key: "sys_createdBy",
    label: "Created By",
    category: "SYSTEM",
    defaultVisible: false,
    description: "Login ID / Name of user who created the record",
  },
  {
    key: "sys_createdAt",
    label: "Created Date & Time",
    category: "SYSTEM",
    defaultVisible: false,
    description: "Timestamp when the record was created",
  },
  {
    key: "sys_updatedBy",
    label: "Edited By (Login ID)",
    category: "SYSTEM",
    defaultVisible: false,
    description: "Login ID of user who last modified the record",
  },
  {
    key: "sys_modifiedName",
    label: "Modified Name",
    category: "SYSTEM",
    defaultVisible: false,
    description: "Display name of user who last modified the record",
  },
  {
    key: "sys_updatedAt",
    label: "Modified Date & Time",
    category: "SYSTEM",
    defaultVisible: false,
    description: "Timestamp of the most recent update",
  },
  {
    key: "sys_isActive",
    label: "Record Status / Is Active",
    category: "SYSTEM",
    defaultVisible: false,
    description: "Active/inactive boolean flag on account",
  },
  {
    key: "sys_lastLoginAt",
    label: "Last Login Date & Time",
    category: "SYSTEM",
    defaultVisible: false,
    description: "Most recent portal login timestamp",
  },
];

export const EMPLOYEE_BASE_COLUMNS: ColumnCatalogItem[] = [
  { key: "empCodeName", label: "Code & Name", category: "BUSINESS", defaultVisible: true },
  { key: "designationDept", label: "Designation & Dept", category: "BUSINESS", defaultVisible: true },
  { key: "manager", label: "Reporting Manager", category: "BUSINESS", defaultVisible: true },
  { key: "directReports", label: "Direct Reports", category: "BUSINESS", defaultVisible: true },
  { key: "territory", label: "Territory", category: "BUSINESS", defaultVisible: true },
  { key: "phone", label: "Phone Number", category: "BUSINESS", defaultVisible: false },
  { key: "email", label: "Email Address", category: "BUSINESS", defaultVisible: false },
  { key: "emergencyPhone", label: "Emergency Phone", category: "BUSINESS", defaultVisible: false },
  { key: "vehicleNumber", label: "Vehicle Number", category: "BUSINESS", defaultVisible: false },
  { key: "effectiveStartDate", label: "Joining / Start Date", category: "BUSINESS", defaultVisible: false },
  { key: "status", label: "Status", category: "BUSINESS", defaultVisible: true },
  ...SYSTEM_AUDIT_COLUMNS,
];

export const PANEL_COLUMN_CATALOG: PanelColumnConfig[] = [
  {
    panelKey: "EMPLOYEE_MASTER",
    viewType: "PANEL",
    label: "Employee Master (Panel)",
    description: "Directory list table columns, contact fields & system audit fields",
    columns: EMPLOYEE_BASE_COLUMNS,
  },
  {
    panelKey: "EMPLOYEE_REPORT",
    viewType: "REPORT",
    label: "Employee Master (Report & Export)",
    description: "Employee report & CSV/Excel export columns including Territory, Emergency Phone, Vehicle Number",
    columns: EMPLOYEE_BASE_COLUMNS,
  },
  {
    panelKey: "CLIENT_MASTER",
    viewType: "PANEL",
    label: "Client & Outlet Master (Panel)",
    description: "Client directory table columns & system audit fields",
    columns: [
      { key: "businessName", label: "Code & Business", category: "BUSINESS", defaultVisible: true },
      { key: "clientType", label: "Client Type", category: "BUSINESS", defaultVisible: true },
      { key: "contactName", label: "Contact & Phone", category: "BUSINESS", defaultVisible: true },
      { key: "address", label: "Associated Address", category: "BUSINESS", defaultVisible: true },
      { key: "owner", label: "Owner & Shared Team", category: "BUSINESS", defaultVisible: true },
      { key: "geotag", label: "Geotag (GPS)", category: "BUSINESS", defaultVisible: true },
      { key: "stage", label: "Stage", category: "BUSINESS", defaultVisible: true },
      ...SYSTEM_AUDIT_COLUMNS,
    ],
  },
  {
    panelKey: "PRODUCT_MASTER",
    viewType: "PANEL",
    label: "Product Catalog Master (Panel)",
    description: "SKU pricing and inventory table columns",
    columns: [
      { key: "sku", label: "SKU Code", category: "BUSINESS", defaultVisible: true },
      { key: "name", label: "Product Details", category: "BUSINESS", defaultVisible: true },
      { key: "brand", label: "Category / Brand", category: "BUSINESS", defaultVisible: true },
      { key: "uom", label: "UOM", category: "BUSINESS", defaultVisible: true },
      { key: "basePrice", label: "Base Wholesale", category: "BUSINESS", defaultVisible: true },
      { key: "mrp", label: "MRP", category: "BUSINESS", defaultVisible: true },
      { key: "retailerPrice", label: "Retailer Price", category: "BUSINESS", defaultVisible: true },
      { key: "status", label: "Status", category: "BUSINESS", defaultVisible: true },
      ...SYSTEM_AUDIT_COLUMNS.filter((c) => c.key !== "sys_lastLoginAt"),
    ],
  },
  {
    panelKey: "ORDER_REPORT",
    viewType: "REPORT",
    label: "Secondary Orders (Report)",
    description: "Order management report columns",
    columns: [
      { key: "orderNumber", label: "Order Number", category: "BUSINESS", defaultVisible: true },
      { key: "retailer", label: "Retailer", category: "BUSINESS", defaultVisible: true },
      { key: "distributor", label: "Distributor", category: "BUSINESS", defaultVisible: true },
      { key: "rep", label: "Sales Rep", category: "BUSINESS", defaultVisible: true },
      { key: "totalAmount", label: "Total Amount", category: "BUSINESS", defaultVisible: true },
      { key: "status", label: "Order Status", category: "BUSINESS", defaultVisible: true },
      { key: "paymentStatus", label: "Payment Status", category: "BUSINESS", defaultVisible: true },
      ...SYSTEM_AUDIT_COLUMNS.filter((c) => c.key !== "sys_lastLoginAt"),
    ],
  },
];

export function getDefaultColumnConfigs(
  panelKey: string,
  extraColumns: ColumnCatalogItem[] = []
): ColumnConfigItem[] {
  const panel = PANEL_COLUMN_CATALOG.find((p) => p.panelKey === panelKey);
  const base = panel ? panel.columns : [];
  const merged = [...base];
  extraColumns.forEach((ext) => {
    if (!merged.some((m) => m.key === ext.key)) {
      merged.push(ext);
    }
  });
  return merged.map((col, idx) => ({
    key: col.key,
    visible: col.defaultVisible,
    displayName: col.label,
    order: idx + 1,
  }));
}

export function getDefaultVisibleColumns(panelKey: string): string[] {
  const panel = PANEL_COLUMN_CATALOG.find((p) => p.panelKey === panelKey);
  if (!panel) return [];
  return panel.columns.filter((c) => c.defaultVisible).map((c) => c.key);
}

/**
 * Normalizes saved JSON (either legacy string[] or ColumnConfigItem[]) against the full catalog
 * so newly added schema/custom columns are never silently dropped.
 */
export function normalizeColumnConfigs(
  catalogColumns: ColumnCatalogItem[],
  rawSaved: any
): ColumnConfigItem[] {
  const savedMap = new Map<string, ColumnConfigItem>();

  if (Array.isArray(rawSaved)) {
    if (rawSaved.length > 0 && typeof rawSaved[0] === "string") {
      // Legacy string[] format
      (rawSaved as string[]).forEach((key, idx) => {
        const cat = catalogColumns.find((c) => c.key === key);
        savedMap.set(key, {
          key,
          visible: true,
          displayName: cat?.label || key,
          order: idx + 1,
        });
      });
      // Unselected columns go after
      let nextOrder = rawSaved.length + 1;
      catalogColumns.forEach((col) => {
        if (!savedMap.has(col.key)) {
          savedMap.set(col.key, {
            key: col.key,
            visible: false,
            displayName: col.label,
            order: nextOrder++,
          });
        }
      });
    } else {
      // Modern ColumnConfigItem[] format
      (rawSaved as ColumnConfigItem[]).forEach((item, idx) => {
        if (item && item.key) {
          const cat = catalogColumns.find((c) => c.key === item.key);
          savedMap.set(item.key, {
            key: item.key,
            visible: item.visible !== false,
            displayName: item.displayName?.trim() || cat?.label || item.key,
            order: typeof item.order === "number" ? item.order : idx + 1,
          });
        }
      });
      // Append any new catalog columns not yet in saved config
      let maxOrder = Array.from(savedMap.values()).reduce((m, c) => Math.max(m, c.order), 0);
      catalogColumns.forEach((col) => {
        if (!savedMap.has(col.key)) {
          savedMap.set(col.key, {
            key: col.key,
            visible: col.defaultVisible,
            displayName: col.label,
            order: ++maxOrder,
          });
        }
      });
    }
  } else {
    catalogColumns.forEach((col, idx) => {
      savedMap.set(col.key, {
        key: col.key,
        visible: col.defaultVisible,
        displayName: col.label,
        order: idx + 1,
      });
    });
  }

  return Array.from(savedMap.values())
    .sort((a, b) => a.order - b.order)
    .map((item, idx) => ({ ...item, order: idx + 1 }));
}
