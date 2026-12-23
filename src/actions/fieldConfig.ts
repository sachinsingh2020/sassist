"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import {
  DEFAULT_EMPLOYEE_FIELD_REGISTRY,
  EmployeeFieldConfigDTO,
  ValidationType,
} from "@/lib/employeeFieldRegistry";

/**
 * Returns ALL columns/fields for Employee Master:
 * - Core, Default, and Audit fields from DEFAULT_EMPLOYEE_FIELD_REGISTRY
 * - ALL Custom Fields from FieldDefinition (created by any user/admin)
 * Merged with persisted DB settings in EmployeeFieldSetting.
 */
export async function getEmployeeFieldConfigs(): Promise<EmployeeFieldConfigDTO[]> {
  const [savedSettings, customDefs] = await Promise.all([
    prisma.employeeFieldSetting.findMany({
      where: { module: "EMPLOYEE" },
    }),
    prisma.fieldDefinition.findMany({
      where: { module: "EMPLOYEE" },
      orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
    }),
  ]);

  const savedMap = new Map(savedSettings.map((s) => [s.fieldKey, s]));
  const result: EmployeeFieldConfigDTO[] = [];

  // 1. Core, Default & Audit fields
  for (const reg of DEFAULT_EMPLOYEE_FIELD_REGISTRY) {
    const saved = savedMap.get(reg.fieldKey);
    result.push({
      fieldKey: reg.fieldKey,
      label: saved?.label || reg.label,
      category: reg.category,
      validationType: (saved?.validationType as ValidationType) || reg.validationType,
      maxLength: saved ? saved.maxLength : reg.maxLength,
      showInCreateForm: saved ? saved.showInCreateForm : reg.showInCreateForm,
      requiredOnCreate: saved ? saved.requiredOnCreate : reg.requiredOnCreate,
      formFieldOrder: saved ? saved.formFieldOrder : reg.formFieldOrder,
    });
  }

  // 2. ALL Custom Fields (not just self-created)
  let nextCustomOrder = 20;
  for (const def of customDefs) {
    if (def.name === "emergency_contact" || def.name === "territory_vehicle_no") continue;
    const key = `cf_${def.name}`;
    const saved = savedMap.get(key);
    result.push({
      fieldKey: key,
      label: saved?.label || def.label,
      category: "CUSTOM",
      validationType:
        (saved?.validationType as ValidationType) ||
        (def.dataType === "EMAIL"
          ? "EMAIL"
          : def.dataType === "PHONE"
          ? "PHONE"
          : def.dataType === "NUMBER"
          ? "NUMBER"
          : "DEFAULT"),
      maxLength: saved ? saved.maxLength : null,
      showInCreateForm: saved ? saved.showInCreateForm : def.isActive,
      requiredOnCreate: saved ? saved.requiredOnCreate : def.isRequired,
      formFieldOrder: saved ? saved.formFieldOrder : nextCustomOrder++,
      dataType: def.dataType,
    });
  }

  return result.sort((a, b) => a.formFieldOrder - b.formFieldOrder);
}

/**
 * Saves validationType, maxLength, showInCreateForm, requiredOnCreate, formFieldOrder
 * permanently to EmployeeFieldSetting in the database.
 */
export async function upsertEmployeeFieldConfig(item: EmployeeFieldConfigDTO) {
  const saved = await prisma.employeeFieldSetting.upsert({
    where: {
      module_fieldKey: {
        module: "EMPLOYEE",
        fieldKey: item.fieldKey,
      },
    },
    update: {
      label: item.label,
      category: item.category,
      validationType: item.validationType,
      maxLength: item.maxLength ? Number(item.maxLength) : null,
      showInCreateForm: item.showInCreateForm,
      requiredOnCreate: item.requiredOnCreate,
      formFieldOrder: Number(item.formFieldOrder) || 0,
    },
    create: {
      module: "EMPLOYEE",
      fieldKey: item.fieldKey,
      label: item.label,
      category: item.category,
      validationType: item.validationType,
      maxLength: item.maxLength ? Number(item.maxLength) : null,
      showInCreateForm: item.showInCreateForm,
      requiredOnCreate: item.requiredOnCreate,
      formFieldOrder: Number(item.formFieldOrder) || 0,
    },
  });

  revalidatePath("/admin/custom-fields");
  revalidatePath("/employees");
  return { success: true, setting: saved };
}

export async function bulkSaveEmployeeFieldConfigs(items: EmployeeFieldConfigDTO[]) {
  for (const item of items) {
    await prisma.employeeFieldSetting.upsert({
      where: {
        module_fieldKey: {
          module: "EMPLOYEE",
          fieldKey: item.fieldKey,
        },
      },
      update: {
        label: item.label,
        category: item.category,
        validationType: item.validationType,
        maxLength: item.maxLength ? Number(item.maxLength) : null,
        showInCreateForm: item.showInCreateForm,
        requiredOnCreate: item.requiredOnCreate,
        formFieldOrder: Number(item.formFieldOrder) || 0,
      },
      create: {
        module: "EMPLOYEE",
        fieldKey: item.fieldKey,
        label: item.label,
        category: item.category,
        validationType: item.validationType,
        maxLength: item.maxLength ? Number(item.maxLength) : null,
        showInCreateForm: item.showInCreateForm,
        requiredOnCreate: item.requiredOnCreate,
        formFieldOrder: Number(item.formFieldOrder) || 0,
      },
    });
  }

  revalidatePath("/admin/custom-fields");
  revalidatePath("/employees");
  return { success: true };
}
