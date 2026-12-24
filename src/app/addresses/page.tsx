import { getAddresses, getAddressStats } from "@/actions/address";
import { enrichRecordsWithCrossPanelData } from "@/actions/crossPanelColumns";
import { getActiveFieldDefinitions } from "@/actions/masters";
import AddressClient from "./AddressClient";

export const dynamic = "force-dynamic";

export default async function AddressesPage() {
  const [addresses, stats, fieldDefinitions] = await Promise.all([
    getAddresses(),
    getAddressStats(),
    getActiveFieldDefinitions("ADDRESS"),
  ]);

  const { records: enrichedAddresses } = await enrichRecordsWithCrossPanelData("ADDRESS_MASTER", addresses);

  return (
    <AddressClient
      initialAddresses={enrichedAddresses}
      stats={stats}
      fieldDefinitions={JSON.parse(JSON.stringify(fieldDefinitions))}
    />
  );
}
