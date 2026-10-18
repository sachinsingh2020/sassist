import { getAllPicklistOptionsAdmin } from "@/actions/picklists";
import PicklistClient from "./PicklistClient";

export const dynamic = "force-dynamic";

export default async function PicklistsPage() {
  const options = await getAllPicklistOptionsAdmin("ALL");

  return <PicklistClient initialOptions={JSON.parse(JSON.stringify(options))} />;
}
