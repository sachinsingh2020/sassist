"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export interface SystemFieldSettingMap {
  disabledKeys: Record<string, boolean>;
  labelOverrides: Record<string, string>;
  validationOverrides: Record<string, string>;
}

export async function getSystemFieldSettings(moduleKey: string): Promise<SystemFieldSettingMap> {
  const rows = await prisma.employeeFieldSetting.findMany({
    where: { module: moduleKey },
  });

  const disabledKeys: Record<string, boolean> = {};
  const labelOverrides: Record<string, string> = {};
  const validationOverrides: Record<string, string> = {};

  for (const row of rows) {
    if (row.showInCreateForm === false) {
      disabledKeys[row.fieldKey] = true;
    }
    if (row.label && row.label.trim()) {
      labelOverrides[row.fieldKey] = row.label.trim();
    }
    if (row.validationType && row.validationType.trim()) {
      validationOverrides[row.fieldKey] = row.validationType.trim();
    }
  }

  return { disabledKeys, labelOverrides, validationOverrides };
}

/**
 * Persists a single system field's enabled/disabled status and label override to PostgreSQL.
 */
export async function saveSystemFieldSetting(params: {
  moduleKey: string;
  fieldKey: string;
  label: string;
  enabled: boolean;
  category?: string;
  validationType?: string;
}) {
  const saved = await prisma.employeeFieldSetting.upsert({
    where: {
      module_fieldKey: {
        module: params.moduleKey,
        fieldKey: params.fieldKey,
      },
    },
    update: {
      label: params.label.trim(),
      showInCreateForm: params.enabled,
      ...(params.validationType ? { validationType: params.validationType } : {}),
    },
    create: {
      module: params.moduleKey,
      fieldKey: params.fieldKey,
      label: params.label.trim(),
      category: params.category || "CORE",
      validationType: params.validationType || "DEFAULT",
      showInCreateForm: params.enabled,
      requiredOnCreate: false,
      formFieldOrder: 0,
    },
  });

  revalidatePath("/admin/custom-fields");
  revalidatePath("/employees");
  revalidatePath("/addresses");
  revalidatePath("/clients");
  revalidatePath("/leads");
  revalidatePath("/products");
  revalidatePath("/schemes");

  return { success: true, setting: saved };
}
