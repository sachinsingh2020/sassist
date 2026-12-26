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
  required?: boolean;
}

export interface PanelColumnConfig {
  panelKey: string;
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

// Every field is an independent standalone column (no merged/combined cells)
export const EMPLOYEE_BASE_COLUMNS: ColumnCatalogItem[] = [
  {
    key: "empid",
    label: "empid",
    category: "SYSTEM",
    defaultVisible: true,
    description: "Immutable readable multi-tenant employee ID (e.g. E11, E12)",
  },
  { key: "empCode", label: "Employee Code", category: "BUSINESS", defaultVisible: true },
  { key: "name", label: "Employee Name", category: "BUSINESS", defaultVisible: true },
  { key: "designation", label: "Designation", category: "BUSINESS", defaultVisible: true },
  { key: "department", label: "Department", category: "BUSINESS", defaultVisible: true },
  { key: "manager", label: "Reporting Manager", category: "BUSINESS", defaultVisible: true },
  {
    key: "manager.name",
    label: "Reporting Head Name",
    category: "BUSINESS",
    defaultVisible: false,
    description: "Relation lookup: reporting manager's full name (works automatically in cross-panel links)",
  },
  {
    key: "manager.empid",
    label: "Reporting Head ID",
    category: "SYSTEM",
    defaultVisible: false,
    description: "Relation lookup: reporting manager's immutable empid",
  },
  {
    key: "manager.designation",
    label: "Reporting Head Designation",
    category: "BUSINESS",
    defaultVisible: false,
    description: "Relation lookup: reporting manager's designation",
  },
  { key: "directReports", label: "Direct Reports", category: "BUSINESS", defaultVisible: true },
  { key: "phone", label: "Phone Number", category: "BUSINESS", defaultVisible: false },
  { key: "email", label: "Email Address", category: "BUSINESS", defaultVisible: false },
  {
    key: "username",
    label: "Username (Login)",
    category: "BUSINESS",
    defaultVisible: true,
    description: "Unique future login username (defaults to empCode/email/phone if blank)",
  },
  {
    key: "password",
    label: "Password (Login)",
    category: "SYSTEM",
    defaultVisible: false,
    description: "Mandatory future login password (masked in table & export)",
  },
  { key: "emergencyPhone", label: "Emergency Phone", category: "BUSINESS", defaultVisible: false },
  { key: "vehicleNumber", label: "Vehicle Number", category: "BUSINESS", defaultVisible: false },
  { key: "effectiveStartDate", label: "Joining / Start Date", category: "BUSINESS", defaultVisible: false },
  { key: "status", label: "Status", category: "BUSINESS", defaultVisible: true },
  ...SYSTEM_AUDIT_COLUMNS,
];

const BASE_PANEL_COLUMN_CATALOG: PanelColumnConfig[] = [
  {
    panelKey: "EMPLOYEE_MASTER",
    label: "Employee Master (Unified View & Export)",
    description: "Unified table & export columns including empid, Territory, Emergency Phone, Vehicle Number & Audit fields",
    columns: EMPLOYEE_BASE_COLUMNS,
  },
  {
    panelKey: "ADDRESS_MASTER",
    label: "Address Master",
    description: "Lean master hierarchy only: addressid, country, countryCode, zone, state, stateCode, district, city, cityCode, town, taluka",
    columns: [
      { key: "addressid", label: "addressid", category: "SYSTEM", defaultVisible: true, description: "Immutable readable multi-tenant address ID (e.g. A11, A12)" },
      { key: "country", label: "Country", category: "BUSINESS", defaultVisible: true },
      { key: "countryCode", label: "Country Code", category: "BUSINESS", defaultVisible: true },
      { key: "zone", label: "Zone", category: "BUSINESS", defaultVisible: true },
      { key: "state", label: "State", category: "BUSINESS", defaultVisible: true },
      { key: "stateCode", label: "State Code", category: "BUSINESS", defaultVisible: true },
      { key: "district", label: "District", category: "BUSINESS", defaultVisible: true },
      { key: "city", label: "City", category: "BUSINESS", defaultVisible: true },
      { key: "cityCode", label: "City Code", category: "BUSINESS", defaultVisible: true },
      { key: "town", label: "Town", category: "BUSINESS", defaultVisible: true },
      { key: "taluka", label: "Taluka", category: "BUSINESS", defaultVisible: true },
      { key: "status", label: "Status", category: "BUSINESS", defaultVisible: true },
      ...SYSTEM_AUDIT_COLUMNS.filter((c) => c.key !== "sys_lastLoginAt"),
    ],
  },
  {
    panelKey: "CLIENT_MASTER",
    label: "Client & Outlet Master",
    description: "Independent standalone columns for Client Master (no merged/combined cells)",
    columns: [
      { key: "clientid", label: "clientid", category: "SYSTEM", defaultVisible: true, description: "Immutable readable multi-tenant client ID (e.g. C11, C12)" },
      { key: "clientCode", label: "Client Code", category: "BUSINESS", defaultVisible: true },
      { key: "businessName", label: "Business Name", category: "BUSINESS", defaultVisible: true },
      { key: "clientType", label: "Client Type", category: "BUSINESS", defaultVisible: true },
      { key: "contactName", label: "Contact Name", category: "BUSINESS", defaultVisible: true },
      { key: "phone", label: "Phone Number", category: "BUSINESS", defaultVisible: true },
      { key: "email", label: "Email Address", category: "BUSINESS", defaultVisible: false },
      { key: "fullAddress", label: "Full Address", category: "BUSINESS", defaultVisible: true },
      { key: "landmark", label: "Landmark", category: "BUSINESS", defaultVisible: false },
      { key: "zone", label: "Zone", category: "BUSINESS", defaultVisible: true },
      { key: "state", label: "State", category: "BUSINESS", defaultVisible: true },
      { key: "city", label: "City", category: "BUSINESS", defaultVisible: true },
      { key: "owner", label: "Owner", category: "BUSINESS", defaultVisible: true },
      { key: "sharedTeam", label: "Shared Team", category: "BUSINESS", defaultVisible: true },
      { key: "geotag", label: "Geotag (GPS)", category: "BUSINESS", defaultVisible: true },
      { key: "stage", label: "Stage", category: "BUSINESS", defaultVisible: true },
      { key: "status", label: "Status", category: "BUSINESS", defaultVisible: true },
      ...SYSTEM_AUDIT_COLUMNS,
    ],
  },
  {
    panelKey: "LEAD_MASTER",
    label: "Lead Master",
    description: "Independent standalone columns for Lead Pipeline",
    columns: [
      { key: "leadid", label: "leadid", category: "SYSTEM", defaultVisible: true, description: "Immutable readable multi-tenant lead ID (e.g. L11, L12)" },
      { key: "businessName", label: "Business Name", category: "BUSINESS", defaultVisible: true },
      { key: "contactName", label: "Contact Name", category: "BUSINESS", defaultVisible: true },
      { key: "phone", label: "Phone Number", category: "BUSINESS", defaultVisible: true },
      { key: "email", label: "Email Address", category: "BUSINESS", defaultVisible: false },
      { key: "fullAddress", label: "Full Address", category: "BUSINESS", defaultVisible: true },
      { key: "leadType", label: "Lead Type", category: "BUSINESS", defaultVisible: true },
      { key: "stage", label: "Stage", category: "BUSINESS", defaultVisible: true },
      { key: "expectedVal", label: "Expected Value", category: "BUSINESS", defaultVisible: true },
      { key: "nextFollowUp", label: "Next Follow-Up", category: "BUSINESS", defaultVisible: true },
      { key: "notes", label: "Notes", category: "BUSINESS", defaultVisible: false },
      ...SYSTEM_AUDIT_COLUMNS.filter((c) => c.key !== "sys_lastLoginAt"),
    ],
  },
  {
    panelKey: "PRODUCT_MASTER",
    label: "Product Catalog Master",
    description: "SKU pricing and inventory columns (each field standalone)",
    columns: [
      { key: "productid", label: "productid", category: "SYSTEM", defaultVisible: true, description: "Immutable readable multi-tenant product ID (e.g. P11, P12)" },
      { key: "sku", label: "SKU Code", category: "BUSINESS", defaultVisible: true },
      { key: "barcode", label: "Barcode", category: "BUSINESS", defaultVisible: false },
      { key: "hsnCode", label: "HSN Code", category: "BUSINESS", defaultVisible: false },
      { key: "name", label: "Product Name", category: "BUSINESS", defaultVisible: true },
      { key: "category", label: "Category", category: "BUSINESS", defaultVisible: true },
      { key: "subcategory", label: "Subcategory", category: "BUSINESS", defaultVisible: false },
      { key: "brand", label: "Brand", category: "BUSINESS", defaultVisible: true },
      { key: "productType", label: "Product Type", category: "BUSINESS", defaultVisible: false },
      { key: "uom", label: "UOM", category: "BUSINESS", defaultVisible: true },
      { key: "basePrice", label: "Base Wholesale", category: "BUSINESS", defaultVisible: true },
      { key: "mrp", label: "MRP", category: "BUSINESS", defaultVisible: true },
      { key: "retailerPrice", label: "Retailer Price", category: "BUSINESS", defaultVisible: true },
      { key: "status", label: "Status", category: "BUSINESS", defaultVisible: true },
      ...SYSTEM_AUDIT_COLUMNS.filter((c) => c.key !== "sys_lastLoginAt"),
    ],
  },
  {
    panelKey: "SCHEME_MASTER",
    label: "Scheme & Trade Promotions Master",
    description: "Independent columns for trade schemes and discounts",
    columns: [
      { key: "schemeid", label: "schemeid", category: "SYSTEM", defaultVisible: true, description: "Immutable readable multi-tenant scheme ID (e.g. S11, S12)" },
      { key: "code", label: "Scheme Code", category: "BUSINESS", defaultVisible: true },
      { key: "title", label: "Title", category: "BUSINESS", defaultVisible: true },
      { key: "type", label: "Scheme Type", category: "BUSINESS", defaultVisible: true },
      { key: "minOrderQty", label: "Min Order Qty", category: "BUSINESS", defaultVisible: true },
      { key: "minOrderValue", label: "Min Order Value", category: "BUSINESS", defaultVisible: true },
      { key: "discountPercent", label: "Discount %", category: "BUSINESS", defaultVisible: true },
      { key: "flatDiscount", label: "Flat Discount", category: "BUSINESS", defaultVisible: true },
      { key: "startDate", label: "Start Date", category: "BUSINESS", defaultVisible: true },
      { key: "endDate", label: "End Date", category: "BUSINESS", defaultVisible: true },
      { key: "status", label: "Status", category: "BUSINESS", defaultVisible: true },
      ...SYSTEM_AUDIT_COLUMNS.filter((c) => c.key !== "sys_lastLoginAt"),
    ],
  },
  {
    panelKey: "TARGET_MASTER",
    label: "Target Master & Quotas",
    description: "Independent columns for sales targets and achievements",
    columns: [
      { key: "targetCode", label: "Target Code", category: "BUSINESS", defaultVisible: true },
      { key: "title", label: "Title", category: "BUSINESS", defaultVisible: true },
      { key: "periodType", label: "Period Type", category: "BUSINESS", defaultVisible: true },
      { key: "targetValue", label: "Target Value", category: "BUSINESS", defaultVisible: true },
      { key: "achievedValue", label: "Achieved Value", category: "BUSINESS", defaultVisible: true },
      { key: "status", label: "Status", category: "BUSINESS", defaultVisible: true },
      ...SYSTEM_AUDIT_COLUMNS.filter((c) => c.key !== "sys_lastLoginAt"),
    ],
  },
  {
    panelKey: "SLA_MASTER",
    label: "SLA Escalation Master",
    description: "Independent columns for SLA policies and escalation timers",
    columns: [
      { key: "code", label: "Policy Code", category: "BUSINESS", defaultVisible: true },
      { key: "name", label: "Policy Name", category: "BUSINESS", defaultVisible: true },
      { key: "module", label: "Target Module", category: "BUSINESS", defaultVisible: true },
      { key: "thresholdMinutes", label: "Threshold (Mins)", category: "BUSINESS", defaultVisible: true },
      { key: "status", label: "Status", category: "BUSINESS", defaultVisible: true },
      ...SYSTEM_AUDIT_COLUMNS.filter((c) => c.key !== "sys_lastLoginAt"),
    ],
  },
  {
    panelKey: "ORDER_REPORT",
    label: "Secondary Orders",
    description: "Order management columns",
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

export const PANEL_COLUMN_CATALOG: PanelColumnConfig[] = [
  ...BASE_PANEL_COLUMN_CATALOG,
  ...BASE_PANEL_COLUMN_CATALOG.filter((p) =>
    [
      "EMPLOYEE_MASTER",
      "ADDRESS_MASTER",
      "CLIENT_MASTER",
      "LEAD_MASTER",
      "PRODUCT_MASTER",
      "SCHEME_MASTER",
    ].includes(p.panelKey)
  ).flatMap((p) => {
    const idKeys = ["empid", "clientid", "leadid", "addressid", "productid", "schemeid"];
    const editableCols = p.columns.filter(
      (c) => !c.key.startsWith("sys_") && !idKeys.includes(c.key)
    );
    const idCol = p.columns.find((c) => idKeys.includes(c.key));
    const updateCols: ColumnCatalogItem[] = [
      ...(idCol ? [{ ...idCol, defaultVisible: true }] : []),
      ...editableCols,
      {
        key: "action",
        label: "Action (0=Active, 1=Deactivate, 2=Vacant)",
        category: "SYSTEM",
        defaultVisible: true,
        description: "CRUD action code for Import Update",
      },
    ];
    return [
      {
        panelKey: `${p.panelKey}_CREATE`,
        label: `${p.label} — Creation Form`,
        description: `Create form fields & Required flags for ${p.label}`,
        columns: editableCols,
      },
      {
        panelKey: `${p.panelKey}_IMPORT_ADD`,
        label: `${p.label} — Import Add`,
        description: `Sample CSV & validation columns for Import Add (${p.label})`,
        columns: editableCols,
      },
      {
        panelKey: `${p.panelKey}_IMPORT_UPDATE`,
        label: `${p.label} — Import Update`,
        description: `Sample CSV & CRUD action column for Import Update (${p.label})`,
        columns: updateCols,
      },
    ];
  }),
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
 * Normalizes saved JSON (either legacy string[] or ColumnConfigItem[]) against the full catalog.
 */
export function normalizeColumnConfigs(
  catalogColumns: ColumnCatalogItem[],
  rawSaved: any
): ColumnConfigItem[] {
  const savedMap = new Map<string, ColumnConfigItem>();

  if (Array.isArray(rawSaved)) {
    if (rawSaved.length > 0 && typeof rawSaved[0] === "string") {
      (rawSaved as string[]).forEach((key, idx) => {
        const cat = catalogColumns.find((c) => c.key === key);
        if (cat) {
          savedMap.set(key, {
            key,
            visible: true,
            displayName: cat.label,
            order: idx + 1,
          });
        }
      });
    } else {
      (rawSaved as ColumnConfigItem[]).forEach((item, idx) => {
        if (item && item.key && catalogColumns.some((c) => c.key === item.key)) {
          const cat = catalogColumns.find((c) => c.key === item.key);
          savedMap.set(item.key, {
            key: item.key,
            visible: item.visible !== false,
            displayName: item.displayName?.trim() || cat?.label || item.key,
            order: typeof item.order === "number" ? item.order : idx + 1,
            required: Boolean(item.required),
          });
        }
      });
    }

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
