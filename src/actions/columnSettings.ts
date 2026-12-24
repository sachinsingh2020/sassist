"use server";

import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  PANEL_COLUMN_CATALOG,
  ColumnCatalogItem,
  ColumnConfigItem,
  normalizeColumnConfigs,
} from "@/lib/columnCatalog";

/**
 * Dynamically merges active FieldDefinitions from DB into the panel's column catalog
 * so fields like Emergency Phone or Vehicle Reg No (or any future custom fields)
 * are never silently missing from Report or Panel Column Settings.
 */
export async function getFullCatalogForPanel(panelKey: string): Promise<ColumnCatalogItem[]> {
  const basePanel = PANEL_COLUMN_CATALOG.find((p) => p.panelKey === panelKey);
  const baseColumns = basePanel ? [...basePanel.columns] : [];

  let moduleName: "EMPLOYEE" | "CLIENT" | "PRODUCT" | "ORDER" | null = null;
  if (panelKey === "EMPLOYEE_MASTER" || panelKey === "EMPLOYEE_REPORT") moduleName = "EMPLOYEE";
  else if (panelKey === "CLIENT_MASTER") moduleName = "CLIENT";
  else if (panelKey === "PRODUCT_MASTER") moduleName = "PRODUCT";
  else if (panelKey === "ORDER_REPORT") moduleName = "ORDER";

  if (moduleName) {
    const customDefs = await prisma.fieldDefinition.findMany({
      where: { module: moduleName, isActive: true },
      orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
    });

    customDefs.forEach((def) => {
      // Avoid duplicating if already mapped as a first-class column
      if (def.name === "emergency_contact" && baseColumns.some((c) => c.key === "emergencyPhone")) return;
      if (def.name === "territory_vehicle_no" && baseColumns.some((c) => c.key === "vehicleNumber")) return;

      const customKey = `cf_${def.name}`;
      if (!baseColumns.some((c) => c.key === customKey)) {
        baseColumns.push({
          key: customKey,
          label: def.label,
          category: "CUSTOM",
          defaultVisible: def.showInList,
          description: `Custom field (${def.dataType})`,
        });
      }
    });
  }

  // Merge Cross-Panel Linked Columns persisted in DB
  const crossLinks = await prisma.crossPanelColumnLink.findMany({
    where: { targetPanelKey: panelKey },
    orderBy: { createdAt: "asc" },
  });

  crossLinks.forEach((link) => {
    const linkedKey = `linked_${link.sourcePanelKey}_${link.sourceColumnKey}`;
    if (!baseColumns.some((c) => c.key === linkedKey)) {
      baseColumns.push({
        key: linkedKey,
        label: link.displayLabel,
        category: "CUSTOM",
        defaultVisible: true,
        description: `Linked from ${link.sourcePanelKey} (${link.sourceColumnKey})`,
      });
    }
  });

  return baseColumns;
}

/**
 * Fetch active column configuration for the currently logged-in user.
 * No priority order: simply reads the user's active UserColumnPreference (which is
 * overwritten whenever Global, Designation-wise, or User-wise is saved),
 * falling back to Global rule or built-in defaults only if no preference exists yet.
 */
export async function getEffectiveColumnsForCurrentUser(panelKey: string): Promise<{
  columnConfigs: ColumnConfigItem[];
  visibleColumns: string[];
  catalogColumns: ColumnCatalogItem[];
}> {
  const cookieStore = await cookies();
  const userId = cookieStore.get("sassist_user_id")?.value;
  const catalogColumns = await getFullCatalogForPanel(panelKey);

  let rawSaved: any = null;

  if (userId) {
    const userPref = await prisma.userColumnPreference.findUnique({
      where: { userId_panelKey: { userId, panelKey } },
    });
    if (userPref) {
      rawSaved = userPref.visibleColumns;
    }
  }

  if (!rawSaved) {
    const globalRule = await prisma.columnSettingRule.findUnique({
      where: {
        panelKey_scope_targetKey: {
          panelKey,
          scope: "GLOBAL",
          targetKey: "GLOBAL",
        },
      },
    });
    if (globalRule) {
      rawSaved = globalRule.visibleColumns;
    }
  }

  const columnConfigs = normalizeColumnConfigs(catalogColumns, rawSaved);
  const visibleColumns = columnConfigs.filter((c) => c.visible).map((c) => c.key);

  return {
    columnConfigs,
    visibleColumns,
    catalogColumns,
  };
}

/**
 * Save per-user column visibility/order/displayName permanently in DB mapped to their userId.
 */
export async function saveUserColumnPreference(
  panelKey: string,
  columns: ColumnConfigItem[] | string[]
) {
  const cookieStore = await cookies();
  const userId = cookieStore.get("sassist_user_id")?.value;

  if (!userId) {
    throw new Error("Authentication required to save column preferences.");
  }

  const catalogColumns = await getFullCatalogForPanel(panelKey);
  const normalized = normalizeColumnConfigs(catalogColumns, columns);

  const saved = await prisma.userColumnPreference.upsert({
    where: { userId_panelKey: { userId, panelKey } },
    update: { visibleColumns: normalized as any },
    create: {
      userId,
      panelKey,
      visibleColumns: normalized as any,
    },
  });

  revalidatePath("/employees");
  return { success: true, preference: saved, columnConfigs: normalized };
}

/**
 * Reset user's personal column preference to Global or built-in defaults.
 */
export async function resetUserColumnPreference(panelKey: string) {
  const cookieStore = await cookies();
  const userId = cookieStore.get("sassist_user_id")?.value;
  if (!userId) return { success: false };

  await prisma.userColumnPreference.deleteMany({
    where: { userId, panelKey },
  });

  const resolved = await getEffectiveColumnsForCurrentUser(panelKey);
  revalidatePath("/employees");
  return { success: true, ...resolved };
}

/**
 * Admin: Fetch all independently saved column setting rules across panels/scopes.
 */
export async function getAllColumnSettingRules(panelKey?: string) {
  return await prisma.columnSettingRule.findMany({
    where: panelKey ? { panelKey } : undefined,
    orderBy: [{ panelKey: "asc" }, { scope: "asc" }, { updatedAt: "desc" }],
  });
}

/**
 * Admin: Fetch full catalogs for all panels (including merged dynamic fields).
 */
export async function getAllPanelCatalogsWithCustomFields() {
  const result: Record<string, ColumnCatalogItem[]> = {};
  for (const panel of PANEL_COLUMN_CATALOG) {
    result[panel.panelKey] = await getFullCatalogForPanel(panel.panelKey);
  }
  return result;
}

/**
 * Admin: Save a Global, Designation-wise, or User-wise rule.
 * - Independent Saved Configs: NEVER deletes or wipes saved rules of other scopes.
 * - Overwrite Behavior:
 *   1. Save Global -> Immediately overwrites active UserColumnPreference for ALL users.
 *   2. Save Designation-wise -> Immediately overwrites active UserColumnPreference ONLY for users with that designation.
 *   3. Save User-wise -> Immediately overwrites active UserColumnPreference ONLY for that specific user.
 */
export async function upsertColumnSettingRule(data: {
  panelKey: string;
  scope: "GLOBAL" | "DESIGNATION" | "USER";
  targetKey: string;
  targetLabel?: string;
  columns: ColumnConfigItem[];
}) {
  const cookieStore = await cookies();
  const actorId = cookieStore.get("sassist_user_id")?.value || "ADMIN";

  const normalizedKey = data.scope === "GLOBAL" ? "GLOBAL" : data.targetKey;
  const normalizedLabel =
    data.scope === "GLOBAL" ? "All Employees (Global)" : data.targetLabel || data.targetKey;

  const catalogColumns = await getFullCatalogForPanel(data.panelKey);
  const normalizedColumns = normalizeColumnConfigs(catalogColumns, data.columns);

  // 1. Save this scope's independent config in ColumnSettingRule (other scopes remain untouched)
  const rule = await prisma.columnSettingRule.upsert({
    where: {
      panelKey_scope_targetKey: {
        panelKey: data.panelKey,
        scope: data.scope,
        targetKey: normalizedKey,
      },
    },
    update: {
      visibleColumns: normalizedColumns as any,
      targetLabel: normalizedLabel,
      updatedBy: actorId,
    },
    create: {
      panelKey: data.panelKey,
      scope: data.scope,
      targetKey: normalizedKey,
      targetLabel: normalizedLabel,
      visibleColumns: normalizedColumns as any,
      updatedBy: actorId,
    },
  });

  // 2. Immediately overwrite active UserColumnPreference for targeted users
  let targetUserIds: string[] = [];

  if (data.scope === "GLOBAL") {
    const allUsers = await prisma.user.findMany({ select: { id: true } });
    targetUserIds = allUsers.map((u) => u.id);
  } else if (data.scope === "DESIGNATION") {
    const matchingEmployees = await prisma.employee.findMany({
      where: {
        designation: { equals: normalizedKey, mode: "insensitive" },
        userId: { not: null },
      },
      select: { userId: true },
    });
    targetUserIds = matchingEmployees.map((e) => e.userId!).filter(Boolean);
  } else if (data.scope === "USER" && normalizedKey) {
    targetUserIds = [normalizedKey];
  }

  for (const uid of targetUserIds) {
    await prisma.userColumnPreference.upsert({
      where: { userId_panelKey: { userId: uid, panelKey: data.panelKey } },
      update: { visibleColumns: normalizedColumns as any },
      create: {
        userId: uid,
        panelKey: data.panelKey,
        visibleColumns: normalizedColumns as any,
      },
    });
  }

  revalidatePath("/admin/column-settings");
  revalidatePath("/employees");
  return { success: true, rule, affectedUsersCount: targetUserIds.length };
}

/**
 * Admin: Delete a saved column setting template rule (does not wipe other scopes).
 */
export async function deleteColumnSettingRule(id: string) {
  const existing = await prisma.columnSettingRule.findUnique({ where: { id } });
  if (!existing) return { success: false };

  await prisma.columnSettingRule.delete({ where: { id } });

  revalidatePath("/admin/column-settings");
  revalidatePath("/employees");
  return { success: true };
}
