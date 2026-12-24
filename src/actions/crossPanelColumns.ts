"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getCrossPanelLinks(targetPanelKey?: string) {
  return await prisma.crossPanelColumnLink.findMany({
    where: targetPanelKey ? { targetPanelKey } : undefined,
    orderBy: { createdAt: "asc" },
  });
}

export async function createCrossPanelLink(data: {
  targetPanelKey: string;
  sourcePanelKey: string;
  sourceColumnKey: string;
  displayLabel: string;
}) {
  if (data.targetPanelKey === data.sourcePanelKey) {
    throw new Error("Source and target panels cannot be the same.");
  }

  const link = await prisma.crossPanelColumnLink.upsert({
    where: {
      targetPanelKey_sourcePanelKey_sourceColumnKey: {
        targetPanelKey: data.targetPanelKey,
        sourcePanelKey: data.sourcePanelKey,
        sourceColumnKey: data.sourceColumnKey,
      },
    },
    update: {
      displayLabel: data.displayLabel.trim(),
    },
    create: {
      targetPanelKey: data.targetPanelKey,
      sourcePanelKey: data.sourcePanelKey,
      sourceColumnKey: data.sourceColumnKey,
      displayLabel: data.displayLabel.trim(),
    },
  });

  revalidatePath("/employees");
  revalidatePath("/clients");
  revalidatePath("/addresses");
  revalidatePath("/products");
  revalidatePath("/admin/column-settings");
  return { success: true, link };
}

export async function deleteCrossPanelLink(id: string) {
  await prisma.crossPanelColumnLink.delete({ where: { id } });
  revalidatePath("/employees");
  revalidatePath("/clients");
  revalidatePath("/addresses");
  revalidatePath("/products");
  revalidatePath("/admin/column-settings");
  return { success: true };
}

/**
 * Enriches a panel's dataset with live values from linked columns in other panels.
 * Keeps foreign-key/lookup mapping synced directly from the database.
 */
export async function enrichRecordsWithCrossPanelData(
  targetPanelKey: string,
  records: Record<string, any>[]
): Promise<{ records: Record<string, any>[]; links: any[] }> {
  const links = await getCrossPanelLinks(targetPanelKey);
  if (links.length === 0 || records.length === 0) {
    return { records, links };
  }

  const neededSources = new Set(links.map((l) => l.sourcePanelKey));

  const [addresses, employees, clients] = await Promise.all([
    neededSources.has("ADDRESS_MASTER") ? prisma.address.findMany() : Promise.resolve([]),
    neededSources.has("EMPLOYEE_MASTER") ? prisma.employee.findMany() : Promise.resolve([]),
    neededSources.has("CLIENT_MASTER") ? prisma.client.findMany() : Promise.resolve([]),
  ]);

  const addrById = new Map(addresses.map((a) => [a.id, a]));
  const empById = new Map(employees.map((e) => [e.id, e]));

  const enriched = records.map((rec) => {
    const copy = { ...rec };

    for (const link of links) {
      const colFieldKey = `linked_${link.sourcePanelKey}_${link.sourceColumnKey}`;
      let val: any = "—";

      if (link.sourcePanelKey === "ADDRESS_MASTER") {
        let matchedAddr = rec.addressId ? addrById.get(rec.addressId) : undefined;
        if (!matchedAddr && (rec.state || rec.city || rec.territoryName)) {
          matchedAddr = addresses.find(
            (a) =>
              (rec.city && a.city.toLowerCase() === String(rec.city).toLowerCase()) ||
              (rec.state && a.state.toLowerCase() === String(rec.state).toLowerCase()) ||
              (rec.territoryName &&
                a.territory &&
                a.territory.toLowerCase() === String(rec.territoryName).toLowerCase())
          );
        }
        if (matchedAddr) {
          val = (matchedAddr as any)[link.sourceColumnKey] ?? "—";
        }
      } else if (link.sourcePanelKey === "EMPLOYEE_MASTER") {
        const empId = rec.ownerId || rec.managerId || rec.id;
        const matchedEmp = empId ? empById.get(empId) : undefined;
        if (matchedEmp) {
          val = (matchedEmp as any)[link.sourceColumnKey] ?? "—";
        }
      } else if (link.sourcePanelKey === "CLIENT_MASTER") {
        const matchedClients = clients.filter(
          (c) =>
            (targetPanelKey === "EMPLOYEE_MASTER" && c.ownerId === rec.id) ||
            (targetPanelKey === "ADDRESS_MASTER" && c.addressId === rec.id)
        );
        if (matchedClients.length > 0) {
          val = matchedClients
            .map((c) => (c as any)[link.sourceColumnKey])
            .filter(Boolean)
            .slice(0, 3)
            .join(", ");
        }
      }

      copy[colFieldKey] = val || "—";
    }

    return copy;
  });

  return { records: enriched, links };
}
