import { getEmployees, getEmployeeStats } from "@/actions/employee";
import { getActiveFieldDefinitions } from "@/actions/masters";
import { getPicklistOptions } from "@/actions/picklists";
import EmployeeClient from "./EmployeeClient";

export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const [employees, stats, fieldDefinitions, designationOptions, departmentOptions] = await Promise.all([
    getEmployees(),
    getEmployeeStats(),
    getActiveFieldDefinitions("EMPLOYEE"),
    getPicklistOptions("DESIGNATION"),
    getPicklistOptions("DEPARTMENT"),
  ]);

  return (
    <EmployeeClient
      initialEmployees={employees}
      stats={stats}
      fieldDefinitions={JSON.parse(JSON.stringify(fieldDefinitions))}
      designationOptions={JSON.parse(JSON.stringify(designationOptions))}
      departmentOptions={JSON.parse(JSON.stringify(departmentOptions))}
    />
  );
}
