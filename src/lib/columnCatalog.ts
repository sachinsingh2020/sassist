export interface ColumnCatalogItem {
  key: string;
  label: string;
  category: "BUSINESS" | "SYSTEM";
  defaultVisible: boolean;
  description?: string;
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
    description: "User ID or name who created the record",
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
    label: "Modified By",
    category: "SYSTEM",
    defaultVisible: false,
    description: "User ID or name who last updated the record",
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

export const PANEL_COLUMN_CATALOG: PanelColumnConfig[] = [
  {
    panelKey: "EMPLOYEE_MASTER",
    label: "Employee Master & Hierarchy",
    description: "Directory list table columns & system audit fields",
    columns: [
      { key: "empCodeName", label: "Code & Name", category: "BUSINESS", defaultVisible: true },
      { key: "designationDept", label: "Designation & Dept", category: "BUSINESS", defaultVisible: true },
      { key: "manager", label: "Reporting Manager", category: "BUSINESS", defaultVisible: true },
      { key: "directReports", label: "Direct Reports", category: "BUSINESS", defaultVisible: true },
      { key: "territory", label: "Territory", category: "BUSINESS", defaultVisible: true },
      { key: "phone", label: "Phone Number", category: "BUSINESS", defaultVisible: false },
      { key: "status", label: "Status", category: "BUSINESS", defaultVisible: true },
      ...SYSTEM_AUDIT_COLUMNS,
    ],
  },
  {
    panelKey: "CLIENT_MASTER",
    label: "Client & Outlet Master",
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
    label: "Product Catalog Master",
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
    label: "Secondary Orders Report",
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

export function getDefaultVisibleColumns(panelKey: string): string[] {
  const panel = PANEL_COLUMN_CATALOG.find((p) => p.panelKey === panelKey);
  if (!panel) return [];
  return panel.columns.filter((c) => c.defaultVisible).map((c) => c.key);
}
