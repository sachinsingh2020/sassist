import { getEmployees, getEmployeeStats } from "@/actions/employee";
import { getActiveFieldDefinitions } from "@/actions/masters";
import { getPicklistOptions } from "@/actions/picklists";
import { getEffectiveColumnsForCurrentUser } from "@/actions/columnSettings";
import EmployeeClient from "./EmployeeClient";

export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const [
    employees,
    stats,
    fieldDefinitions,
    designationOptions,
    departmentOptions,
    columnConfig,
  ] = await Promise.all([
    getEmployees(),
    getEmployeeStats(),
    getActiveFieldDefinitions("EMPLOYEE"),
    getPicklistOptions("DESIGNATION"),
    getPicklistOptions("DEPARTMENT"),
    getEffectiveColumnsForCurrentUser("EMPLOYEE_MASTER"),
  ]);

  return (
    <EmployeeClient
      initialEmployees={JSON.parse(JSON.stringify(employees))}
      stats={stats}
      fieldDefinitions={JSON.parse(JSON.stringify(fieldDefinitions))}
      designationOptions={JSON.parse(JSON.stringify(designationOptions))}
      departmentOptions={JSON.parse(JSON.stringify(departmentOptions))}
      initialVisibleColumns={columnConfig.visibleColumns}
      columnConfigSource={columnConfig.source}
    />
  );
}
