export interface ModulePermissionConfig {
  visible: boolean;
  access: "FULL" | "READ_ONLY";
}

export interface UserPermissionsPayload {
  isSuperAdmin?: boolean;
  modules: Record<string, ModulePermissionConfig>;
  hiddenFields?: string[];
}

export interface SystemModuleDefinition {
  key: string;
  label: string;
  path: string;
  group: string;
}

export const SYSTEM_MODULES: SystemModuleDefinition[] = [
  { key: "employees", label: "Employees Master & Org Tree", path: "/employees", group: "Workforce" },
  { key: "clients", label: "Clients & Retailers Master", path: "/clients", group: "Commercial" },
  { key: "products", label: "Product Catalog & Pricing", path: "/products", group: "Commercial" },
  { key: "orders", label: "Secondary Sales Orders", path: "/orders", group: "Commercial" },
  { key: "schemes", label: "Schemes & Trade Promotions", path: "/schemes", group: "Commercial" },
  { key: "targets", label: "Sales Targets & Quotas", path: "/targets", group: "Commercial" },
  { key: "sla", label: "SLA Master & Escalation Engine", path: "/sla", group: "Automation" },
  { key: "automation", label: "Automation Rules Engine", path: "/automation", group: "Automation" },
  { key: "schedule", label: "Scheduling & Background Jobs", path: "/schedule", group: "Automation" },
  { key: "beats", label: "Market Beats & Route Planning", path: "/beats", group: "Field Operations" },
  { key: "distributors", label: "Distributors & Stockists Network", path: "/distributors", group: "Field Operations" },
  { key: "retailers", label: "Retail Outlets Master", path: "/retailers", group: "Field Operations" },
  { key: "visits", label: "Field Attendance & GPS Audit", path: "/visits", group: "Field Operations" },
  { key: "leads", label: "Channel CRM & Lead Pipeline", path: "/leads", group: "Commercial" },
  { key: "analytics", label: "Executive BI Analytics & Visual Reporting", path: "/analytics", group: "Reports & Folders" },
  { key: "approvals", label: "Approval Workflows & Hierarchy Settings", path: "/approvals", group: "Administration" },
  { key: "picklists", label: "Picklist Dropdown Masters", path: "/admin/picklists", group: "Administration" },
  { key: "custom_fields", label: "Custom Fields Designer", path: "/admin/custom-fields", group: "Administration" },
  { key: "column_settings", label: "Column & Report Settings", path: "/admin/column-settings", group: "Administration" },
  { key: "master_rights", label: "Access & Master Rights", path: "/admin/master-rights", group: "Administration" },
  { key: "users", label: "User Credentials & Access Control", path: "/admin/users", group: "Administration" },
];
