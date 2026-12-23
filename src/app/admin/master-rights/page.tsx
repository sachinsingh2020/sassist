import { getAllMasterRights } from "@/actions/masterRights";
import { getEmployees } from "@/actions/employee";
import { getPicklistOptions } from "@/actions/picklists";
import MasterRightsClient from "./MasterRightsClient";

export const dynamic = "force-dynamic";

export default async function MasterRightsPage() {
  const [rights, employees, designationOptions] = await Promise.all([
    getAllMasterRights(),
    getEmployees(),
    getPicklistOptions("DESIGNATION"),
  ]);

  return (
    <MasterRightsClient
      initialRights={JSON.parse(JSON.stringify(rights))}
      employees={JSON.parse(JSON.stringify(employees))}
      designationOptions={JSON.parse(JSON.stringify(designationOptions))}
    />
  );
}
