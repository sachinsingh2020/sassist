import { getAllColumnSettingRules } from "@/actions/columnSettings";
import { getEmployees } from "@/actions/employee";
import { getPicklistOptions } from "@/actions/picklists";
import ColumnSettingsClient from "./ColumnSettingsClient";

export const dynamic = "force-dynamic";

export default async function ColumnSettingsPage() {
  const [rules, employees, designationOptions] = await Promise.all([
    getAllColumnSettingRules(),
    getEmployees(),
    getPicklistOptions("DESIGNATION"),
  ]);

  return (
    <ColumnSettingsClient
      initialRules={JSON.parse(JSON.stringify(rules))}
      employees={JSON.parse(JSON.stringify(employees))}
      designationOptions={JSON.parse(JSON.stringify(designationOptions))}
    />
  );
}
