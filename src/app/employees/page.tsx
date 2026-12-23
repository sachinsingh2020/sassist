import { getEmployees, getEmployeeStats } from "@/actions/employee";
import { getActiveFieldDefinitions } from "@/actions/masters";
import { getPicklistOptions } from "@/actions/picklists";
import { getEffectiveColumnsForCurrentUser } from "@/actions/columnSettings";
import { getEffectiveMasterRightsForCurrentUser } from "@/actions/masterRights";
import EmployeeClient from "./EmployeeClient";

export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const [
    employees,
    stats,
    fieldDefinitions,
    designationOptions,
    departmentOptions,
    territoryOptions,
    panelColumnConfig,
    reportColumnConfig,
    masterRights,
  ] = await Promise.all([
    getEmployees(),
    getEmployeeStats(),
    getActiveFieldDefinitions("EMPLOYEE"),
    getPicklistOptions("DESIGNATION"),
    getPicklistOptions("DEPARTMENT"),
    getPicklistOptions("TERRITORY_ZONE"),
    getEffectiveColumnsForCurrentUser("EMPLOYEE_MASTER"),
    getEffectiveColumnsForCurrentUser("EMPLOYEE_REPORT"),
    getEffectiveMasterRightsForCurrentUser(),
  ]);

  return (
    <EmployeeClient
      initialEmployees={JSON.parse(JSON.stringify(employees))}
      stats={stats}
      fieldDefinitions={JSON.parse(JSON.stringify(fieldDefinitions))}
      designationOptions={JSON.parse(JSON.stringify(designationOptions))}
      departmentOptions={JSON.parse(JSON.stringify(departmentOptions))}
      territoryOptions={JSON.parse(JSON.stringify(territoryOptions))}
      initialColumnConfigs={panelColumnConfig.columnConfigs}
      initialReportColumnConfigs={reportColumnConfig.columnConfigs}
      catalogColumns={panelColumnConfig.catalogColumns}
      masterRights={masterRights}
    />
  );
}
