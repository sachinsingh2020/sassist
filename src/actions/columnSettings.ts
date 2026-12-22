"use server";

import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getDefaultVisibleColumns } from "@/lib/columnCatalog";

/**
 * Resolve effective visible columns for a user on a given panel.
 * Priority Order (highest specificity wins):
 * 1. User-wise override (UserColumnPreference OR ColumnSettingRule with scope="USER")
 * 2. Designation-wise default (ColumnSettingRule with scope="DESIGNATION")
 * 3. Global default (ColumnSettingRule with scope="GLOBAL")
 * 4. Built-in default columns
 */
export async function getEffectiveColumnsForCurrentUser(panelKey: string): Promise<{
  visibleColumns: string[];
  source: "USER_PREFERENCE" | "USER_RULE" | "DESIGNATION_RULE" | "GLOBAL_RULE" | "DEFAULT";
}> {
  const cookieStore = await cookies();
  const userId = cookieStore.get("sassist_user_id")?.value;

  let designation: string | null = null;
  if (userId) {
    const emp = await prisma.employee.findFirst({
      where: { OR: [{ userId }, { user: { id: userId } }] },
      select: { designation: true },
    });
    designation = emp?.designation || null;
  }

  // 1a. Check per-user personal saved preference in DB
  if (userId) {
    const userPref = await prisma.userColumnPreference.findUnique({
      where: { userId_panelKey: { userId, panelKey } },
    });
    if (userPref && Array.isArray(userPref.visibleColumns)) {
      return {
        visibleColumns: userPref.visibleColumns as string[],
        source: "USER_PREFERENCE",
      };
    }

    // 1b. Check Admin User-wise rule
    const userRule = await prisma.columnSettingRule.findUnique({
      where: {
        panelKey_scope_targetKey: {
          panelKey,
          scope: "USER",
          targetKey: userId,
        },
      },
    });
    if (userRule && Array.isArray(userRule.visibleColumns)) {
      return {
        visibleColumns: userRule.visibleColumns as string[],
        source: "USER_RULE",
      };
    }
  }

  // 2. Check Designation-wise default
  if (designation) {
    const desigRule = await prisma.columnSettingRule.findUnique({
      where: {
        panelKey_scope_targetKey: {
          panelKey,
          scope: "DESIGNATION",
          targetKey: designation,
        },
      },
    });
    if (desigRule && Array.isArray(desigRule.visibleColumns)) {
      return {
        visibleColumns: desigRule.visibleColumns as string[],
        source: "DESIGNATION_RULE",
      };
    }
  }

  // 3. Check Global default
  const globalRule = await prisma.columnSettingRule.findUnique({
    where: {
      panelKey_scope_targetKey: {
        panelKey,
        scope: "GLOBAL",
        targetKey: "GLOBAL",
      },
    },
  });
  if (globalRule && Array.isArray(globalRule.visibleColumns)) {
    return {
      visibleColumns: globalRule.visibleColumns as string[],
      source: "GLOBAL_RULE",
    };
  }

  // 4. Built-in fallback
  return {
    visibleColumns: getDefaultVisibleColumns(panelKey),
    source: "DEFAULT",
  };
}

/**
 * Save per-user column visibility permanently in DB mapped to their userId.
 */
export async function saveUserColumnPreference(panelKey: string, visibleColumns: string[]) {
  const cookieStore = await cookies();
  const userId = cookieStore.get("sassist_user_id")?.value;

  if (!userId) {
    throw new Error("Authentication required to save column preferences.");
  }

  const saved = await prisma.userColumnPreference.upsert({
    where: { userId_panelKey: { userId, panelKey } },
    update: { visibleColumns },
    create: {
      userId,
      panelKey,
      visibleColumns,
    },
  });

  revalidatePath("/employees");
  return { success: true, preference: saved };
}

/**
 * Reset user's personal column preference so they inherit Designation/Global defaults again.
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
 * Admin: Fetch all column setting rules across panels/scopes.
 */
export async function getAllColumnSettingRules(panelKey?: string) {
  return await prisma.columnSettingRule.findMany({
    where: panelKey ? { panelKey } : undefined,
    orderBy: [{ panelKey: "asc" }, { scope: "asc" }, { updatedAt: "desc" }],
  });
}

/**
 * Admin: Create or update a Global, Designation-wise, or User-wise column rule.
 * When scope === "USER", also updates UserColumnPreference so the user's view reflects the admin override immediately.
 */
export async function upsertColumnSettingRule(data: {
  panelKey: string;
  scope: "GLOBAL" | "DESIGNATION" | "USER";
  targetKey: string;
  targetLabel?: string;
  visibleColumns: string[];
}) {
  const cookieStore = await cookies();
  const actorId = cookieStore.get("sassist_user_id")?.value || "ADMIN";

  const normalizedKey = data.scope === "GLOBAL" ? "GLOBAL" : data.targetKey;
  const normalizedLabel =
    data.scope === "GLOBAL" ? "All Employees (Global Default)" : data.targetLabel || data.targetKey;

  const rule = await prisma.columnSettingRule.upsert({
    where: {
      panelKey_scope_targetKey: {
        panelKey: data.panelKey,
        scope: data.scope,
        targetKey: normalizedKey,
      },
    },
    update: {
      visibleColumns: data.visibleColumns,
      targetLabel: normalizedLabel,
      updatedBy: actorId,
    },
    create: {
      panelKey: data.panelKey,
      scope: data.scope,
      targetKey: normalizedKey,
      targetLabel: normalizedLabel,
      visibleColumns: data.visibleColumns,
      updatedBy: actorId,
    },
  });

  // If Admin sets a User-wise override, sync it to UserColumnPreference so it wins over old personal preferences
  if (data.scope === "USER" && normalizedKey) {
    await prisma.userColumnPreference.upsert({
      where: { userId_panelKey: { userId: normalizedKey, panelKey: data.panelKey } },
      update: { visibleColumns: data.visibleColumns },
      create: {
        userId: normalizedKey,
        panelKey: data.panelKey,
        visibleColumns: data.visibleColumns,
      },
    });
  }

  revalidatePath("/admin/column-settings");
  revalidatePath("/employees");
  return { success: true, rule };
}

/**
 * Admin: Delete a column setting rule.
 */
export async function deleteColumnSettingRule(id: string) {
  const existing = await prisma.columnSettingRule.findUnique({ where: { id } });
  if (!existing) return { success: false };

  await prisma.columnSettingRule.delete({ where: { id } });

  if (existing.scope === "USER" && existing.targetKey) {
    await prisma.userColumnPreference.deleteMany({
      where: { userId: existing.targetKey, panelKey: existing.panelKey },
    });
  }

  revalidatePath("/admin/column-settings");
  revalidatePath("/employees");
  return { success: true };
}
