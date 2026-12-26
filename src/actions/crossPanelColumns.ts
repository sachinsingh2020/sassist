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
  if (!data.sourceColumnKey.trim() || !data.displayLabel.trim()) {
    throw new Error("Source field and display label are required.");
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
  revalidatePath("/leads");
  revalidatePath("/addresses");
  revalidatePath("/products");
  revalidatePath("/schemes");
  revalidatePath("/admin/column-settings");
  revalidatePath("/admin/custom-fields");
  return { success: true, link };
}

export async function deleteCrossPanelLink(id: string) {
  await prisma.crossPanelColumnLink.delete({ where: { id } });
  revalidatePath("/employees");
  revalidatePath("/clients");
  revalidatePath("/leads");
  revalidatePath("/addresses");
  revalidatePath("/products");
  revalidatePath("/schemes");
  revalidatePath("/admin/column-settings");
  revalidatePath("/admin/custom-fields");
  return { success: true };
}

/**
 * Enriches a panel's dataset with live values directly from ANY linked database table/field.
 * Supports: EMPLOYEE_MASTER, ADDRESS_MASTER, CLIENT_MASTER, LEAD_MASTER, PRODUCT_MASTER, SCHEME_MASTER,
 * plus direct database model aliases (DB_EMPLOYEE, DB_ADDRESS, DB_CLIENT, DB_LEAD, DB_PRODUCT, DB_SCHEME).
 */
export async function enrichRecordsWithCrossPanelData(
  targetPanelKey: string,
  records: Record<string, any>[]
): Promise<{ records: Record<string, any>[]; links: any[] }> {
  const links = await getCrossPanelLinks(targetPanelKey);
  if (links.length === 0 || records.length === 0) {
    return { records, links };
  }

  const normalizeSrc = (k: string) =>
    k
      .replace(/^DB_/, "")
      .replace(/_MASTER$/, "")
      .replace(/_REPORT$/, "");

  const needed = new Set(links.map((l) => normalizeSrc(l.sourcePanelKey)));

  const [addresses, employees, clients, leads, products, schemes] = await Promise.all([
    needed.has("ADDRESS") ? prisma.address.findMany() : Promise.resolve([]),
    needed.has("EMPLOYEE")
      ? prisma.employee.findMany({
          include: {
            manager: {
              select: { id: true, empid: true, empCode: true, name: true, designation: true, email: true, phone: true },
            },
          },
        })
      : Promise.resolve([]),
    needed.has("CLIENT") ? prisma.client.findMany() : Promise.resolve([]),
    needed.has("LEAD") ? prisma.lead.findMany() : Promise.resolve([]),
    needed.has("PRODUCT") ? prisma.product.findMany() : Promise.resolve([]),
    needed.has("SCHEME") ? prisma.scheme.findMany() : Promise.resolve([]),
  ]);

  const getNestedValue = (obj: any, dotPath: string): any => {
    if (!obj || !dotPath) return undefined;
    return dotPath.split(".").reduce((acc, part) => (acc != null ? acc[part] : undefined), obj);
  };

  const addrById = new Map(addresses.map((a) => [a.id, a]));
  const empById = new Map(employees.map((e) => [e.id, e]));
  const clientById = new Map(clients.map((c) => [c.id, c]));

  const enriched = records.map((rec) => {
    const copy = { ...rec };

    for (const link of links) {
      const colFieldKey = `linked_${link.sourcePanelKey}_${link.sourceColumnKey}`;
      const src = normalizeSrc(link.sourcePanelKey);
      let val: any = "—";

      if (src === "ADDRESS") {
        let matchedAddr = rec.addressId ? addrById.get(rec.addressId) : undefined;
        if (!matchedAddr && (rec.state || rec.city || rec.territoryName || rec.zone)) {
          matchedAddr = addresses.find(
            (a) =>
              (rec.city && a.city.toLowerCase() === String(rec.city).toLowerCase()) ||
              (rec.state && a.state.toLowerCase() === String(rec.state).toLowerCase()) ||
              (rec.territoryName &&
                a.territory &&
                a.territory.toLowerCase() === String(rec.territoryName).toLowerCase()) ||
              (rec.zone && a.zone && a.zone.toLowerCase() === String(rec.zone).toLowerCase())
          );
        }
        if (matchedAddr) {
          val = (matchedAddr as any)[link.sourceColumnKey] ?? "—";
        }
      } else if (src === "EMPLOYEE") {
        const cfOwner =
          rec.customFields && typeof rec.customFields === "object"
            ? (rec.customFields as Record<string, any>).ownerId
            : undefined;
        const empId = rec.ownerId || rec.managerId || cfOwner || (targetPanelKey === "EMPLOYEE_MASTER" ? rec.id : undefined);
        const matchedEmp = empId ? empById.get(empId) : undefined;
        if (matchedEmp) {
          val = getNestedValue(matchedEmp, link.sourceColumnKey) ?? "—";
        }
      } else if (src === "CLIENT") {
        const direct = rec.clientId ? clientById.get(rec.clientId) : undefined;
        if (direct) {
          val = (direct as any)[link.sourceColumnKey] ?? "—";
        } else {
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
      } else if (src === "LEAD") {
        const matchedLeads = leads.filter((l) => {
          const cf = (l.customFields && typeof l.customFields === "object"
            ? l.customFields
            : {}) as Record<string, any>;
          return (
            (targetPanelKey === "EMPLOYEE_MASTER" && cf.ownerId === rec.id) ||
            (rec.phone && l.phone === rec.phone)
          );
        });
        if (matchedLeads.length > 0) {
          val = matchedLeads
            .map((l) => (l as any)[link.sourceColumnKey])
            .filter(Boolean)
            .slice(0, 3)
            .join(", ");
        }
      } else if (src === "PRODUCT") {
        const matchedProd = products.find(
          (p) => (rec.sku && p.sku === rec.sku) || (rec.productId && p.id === rec.productId)
        );
        if (matchedProd) val = (matchedProd as any)[link.sourceColumnKey] ?? "—";
      } else if (src === "SCHEME") {
        const matchedScheme = schemes.find(
          (s) => (rec.code && s.code === rec.code) || (rec.schemeId && s.id === rec.schemeId)
        );
        if (matchedScheme) val = (matchedScheme as any)[link.sourceColumnKey] ?? "—";
      }

      copy[colFieldKey] = val !== null && val !== undefined && val !== "" ? val : "—";
    }

    return copy;
  });

  return { records: enriched, links };
}
