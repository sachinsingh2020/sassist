"use server";

import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

export interface MasterRightsDTO {
  canAddDepartment: boolean;
  canAddDesignation: boolean;
  canAddTerritory: boolean;
  canAddClientType: boolean;
  canAddAddress: boolean;
}

/**
 * Resolves whether the currently logged-in user has rights to add new items
 * to master dropdowns (Department, Designation, Territory, Client Type).
 * Checks User-specific, Designation-specific, and Role-specific rules.
 */
export async function getEffectiveMasterRightsForCurrentUser(): Promise<MasterRightsDTO> {
  const cookieStore = await cookies();
  const userId = cookieStore.get("sassist_user_id")?.value;

  if (!userId) {
    return {
      canAddDepartment: false,
      canAddDesignation: false,
      canAddTerritory: false,
      canAddClientType: false,
      canAddAddress: false,
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      employee: { select: { designation: true } },
    },
  });

  if (!user) {
    return {
      canAddDepartment: false,
      canAddDesignation: false,
      canAddTerritory: false,
      canAddClientType: false,
      canAddAddress: false,
    };
  }

  // Check explicit User rule -> Designation rule -> Role rule
  const userRule = await prisma.masterAccessRight.findUnique({
    where: { scope_targetKey: { scope: "USER", targetKey: user.id } },
  });
  if (userRule) {
    return {
      canAddDepartment: userRule.canAddDepartment,
      canAddDesignation: userRule.canAddDesignation,
      canAddTerritory: userRule.canAddTerritory,
      canAddClientType: userRule.canAddClientType,
      canAddAddress: userRule.canAddAddress,
    };
  }

  if (user.employee?.designation) {
    const desigRule = await prisma.masterAccessRight.findUnique({
      where: { scope_targetKey: { scope: "DESIGNATION", targetKey: user.employee.designation } },
    });
    if (desigRule) {
      return {
        canAddDepartment: desigRule.canAddDepartment,
        canAddDesignation: desigRule.canAddDesignation,
        canAddTerritory: desigRule.canAddTerritory,
        canAddClientType: desigRule.canAddClientType,
        canAddAddress: desigRule.canAddAddress,
      };
    }
  }

  const roleRule = await prisma.masterAccessRight.findUnique({
    where: { scope_targetKey: { scope: "ROLE", targetKey: user.role } },
  });
  if (roleRule) {
    return {
      canAddDepartment: roleRule.canAddDepartment,
      canAddDesignation: roleRule.canAddDesignation,
      canAddTerritory: roleRule.canAddTerritory,
      canAddClientType: roleRule.canAddClientType,
      canAddAddress: roleRule.canAddAddress,
    };
  }

  // Default: only SUPER_ADMIN has master-add rights unless explicitly configured
  const isSuperAdmin = user.role === "SUPER_ADMIN";
  return {
    canAddDepartment: isSuperAdmin,
    canAddDesignation: isSuperAdmin,
    canAddTerritory: isSuperAdmin,
    canAddClientType: isSuperAdmin,
    canAddAddress: isSuperAdmin,
  };
}

export async function getAllMasterRights() {
  return await prisma.masterAccessRight.findMany({
    orderBy: [{ scope: "asc" }, { updatedAt: "desc" }],
  });
}

export async function upsertMasterRights(data: {
  scope: "ROLE" | "DESIGNATION" | "USER";
  targetKey: string;
  targetLabel?: string;
  canAddDepartment: boolean;
  canAddDesignation: boolean;
  canAddTerritory: boolean;
  canAddClientType: boolean;
  canAddAddress?: boolean;
}) {
  const cookieStore = await cookies();
  const actorId = cookieStore.get("sassist_user_id")?.value || "ADMIN";

  const rule = await prisma.masterAccessRight.upsert({
    where: {
      scope_targetKey: {
        scope: data.scope,
        targetKey: data.targetKey,
      },
    },
    update: {
      targetLabel: data.targetLabel || data.targetKey,
      canAddDepartment: data.canAddDepartment,
      canAddDesignation: data.canAddDesignation,
      canAddTerritory: data.canAddTerritory,
      canAddClientType: data.canAddClientType,
      canAddAddress: Boolean(data.canAddAddress),
      updatedBy: actorId,
    },
    create: {
      scope: data.scope,
      targetKey: data.targetKey,
      targetLabel: data.targetLabel || data.targetKey,
      canAddDepartment: data.canAddDepartment,
      canAddDesignation: data.canAddDesignation,
      canAddTerritory: data.canAddTerritory,
      canAddClientType: data.canAddClientType,
      canAddAddress: Boolean(data.canAddAddress),
      updatedBy: actorId,
    },
  });

  revalidatePath("/admin/master-rights");
  revalidatePath("/employees");
  revalidatePath("/clients");
  return { success: true, rule };
}

export async function deleteMasterRights(id: string) {
  await prisma.masterAccessRight.delete({ where: { id } });
  revalidatePath("/admin/master-rights");
  revalidatePath("/employees");
  return { success: true };
}
