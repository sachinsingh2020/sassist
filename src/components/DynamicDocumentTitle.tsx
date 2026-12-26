"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const ROUTE_TITLES: Record<string, string> = {
  "/": "Executive Dashboard",
  "/field": "Field Rep Mode (GPS)",
  "/employees": "Employee Master",
  "/clients": "Retail / Distributor Network",
  "/leads": "Lead Master & Pipeline",
  "/addresses": "Address Master",
  "/products": "Product Catalog Master",
  "/orders": "Secondary Orders",
  "/orders/new": "New Secondary Order",
  "/distributor-portal": "Distributor Portal (DMS)",
  "/distributors": "Distributors Master",
  "/retailers": "Retailers Master",
  "/pos": "Mobile POS Terminal",
  "/beats": "Beats & Route Planning",
  "/schemes": "Trade Schemes & Discounts",
  "/targets": "Target Master & Goals",
  "/analytics": "Executive BI Analytics",
  "/visits": "GPS Visit Audit Log",
  "/approvals": "Approval Workflows",
  "/sla": "SLA Escalation Engine",
  "/automation": "Automation Rules Master",
  "/schedule": "Job Scheduler",
  "/imports": "Universal Data Importer",
  "/admin/picklists": "Picklist Dropdowns",
  "/admin/custom-fields": "Dynamic Field Builder",
  "/admin/column-settings": "Column & Report Settings",
  "/admin/master-rights": "Access & Master Rights",
  "/admin/users": "User Credentials & RBAC",
  "/login": "Sign In",
};

export default function DynamicDocumentTitle() {
  const pathname = usePathname();

  useEffect(() => {
    const label =
      ROUTE_TITLES[pathname] ||
      Object.entries(ROUTE_TITLES).find(
        ([route]) => route !== "/" && pathname.startsWith(route)
      )?.[1] ||
      "Enterprise CRM";

    document.title = `${label} | SAssist CRM`;
  }, [pathname]);

  return null;
}
