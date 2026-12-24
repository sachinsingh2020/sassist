import { Metadata } from "next";
import { getEmployees, getEmployeeStats } from "@/actions/employee";
import { getActiveFieldDefinitions } from "@/actions/masters";
import { getPicklistOptions } from "@/actions/picklists";
import { getEffectiveColumnsForCurrentUser } from "@/actions/columnSettings";
import { getEffectiveMasterRightsForCurrentUser } from "@/actions/masterRights";
import { getEmployeeFieldConfigs } from "@/actions/fieldConfig";
import { getAddressGeoOptions } from "@/actions/address";
import { enrichRecordsWithCrossPanelData } from "@/actions/crossPanelColumns";
import EmployeeClient from "./EmployeeClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Employee Master | SAssist CRM",
};

export default async function EmployeesPage() {
  const [
    rawEmployees,
    stats,
    fieldDefinitions,
    designationOptions,
    departmentOptions,
    geoOptions,
    panelColumnConfig,
    masterRights,
    employeeFieldConfigs,
  ] = await Promise.all([
    getEmployees(),
    getEmployeeStats(),
    getActiveFieldDefinitions("EMPLOYEE"),
    getPicklistOptions("DESIGNATION"),
    getPicklistOptions("DEPARTMENT"),
    getAddressGeoOptions(),
    getEffectiveColumnsForCurrentUser("EMPLOYEE_MASTER"),
    getEffectiveMasterRightsForCurrentUser(),
    getEmployeeFieldConfigs(),
  ]);

  const { records: enrichedEmployees } = await enrichRecordsWithCrossPanelData(
    "EMPLOYEE_MASTER",
    JSON.parse(JSON.stringify(rawEmployees))
  );

  return (
    <EmployeeClient
      initialEmployees={enrichedEmployees}
      stats={stats}
      fieldDefinitions={JSON.parse(JSON.stringify(fieldDefinitions))}
      designationOptions={JSON.parse(JSON.stringify(designationOptions))}
      departmentOptions={JSON.parse(JSON.stringify(departmentOptions))}
      geoOptions={geoOptions}
      initialColumnConfigs={panelColumnConfig.columnConfigs}
      catalogColumns={panelColumnConfig.catalogColumns}
      masterRights={masterRights}
      employeeFieldConfigs={employeeFieldConfigs}
    />
  );
}
