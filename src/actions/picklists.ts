"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export interface PicklistOptionInput {
  category: string;
  label: string;
  value: string;
  description?: string;
  colorBadge?: string;
  sortOrder?: number;
  isActive?: boolean;
  isDefault?: boolean;
}

export async function seedDefaultPicklists() {
  const count = await prisma.picklistOption.count();
  if (count > 0) return;

  const defaults: PicklistOptionInput[] = [
    // Designations
    { category: "DESIGNATION", label: "Sales Representative", value: "Sales Representative", sortOrder: 1, isDefault: true },
    { category: "DESIGNATION", label: "Area Sales Manager", value: "Area Sales Manager", sortOrder: 2 },
    { category: "DESIGNATION", label: "Regional Director", value: "Regional Director", sortOrder: 3 },
    { category: "DESIGNATION", label: "Zonal Head", value: "Zonal Head", sortOrder: 4 },
    { category: "DESIGNATION", label: "Key Account Manager", value: "Key Account Manager", sortOrder: 5 },
    { category: "DESIGNATION", label: "Merchandiser", value: "Merchandiser", sortOrder: 6 },
    { category: "DESIGNATION", label: "Delivery Executive", value: "Delivery Executive", sortOrder: 7 },
    { category: "DESIGNATION", label: "Stockist Coordinator", value: "Stockist Coordinator", sortOrder: 8 },

    // Departments
    { category: "DEPARTMENT", label: "Field Sales", value: "Field Sales", sortOrder: 1, isDefault: true },
    { category: "DEPARTMENT", label: "Trade Marketing", value: "Trade Marketing", sortOrder: 2 },
    { category: "DEPARTMENT", label: "Supply Chain & Logistics", value: "Supply Chain & Logistics", sortOrder: 3 },
    { category: "DEPARTMENT", label: "Finance & Accounts", value: "Finance & Accounts", sortOrder: 4 },
    { category: "DEPARTMENT", label: "Operations", value: "Operations", sortOrder: 5 },
    { category: "DEPARTMENT", label: "HR & Admin", value: "HR & Admin", sortOrder: 6 },

    // Outlet Types
    { category: "OUTLET_TYPE", label: "Kirana / General Store", value: "Kirana / General Store", sortOrder: 1, isDefault: true },
    { category: "OUTLET_TYPE", label: "Supermarket / Modern Trade", value: "Supermarket / Modern Trade", sortOrder: 2 },
    { category: "OUTLET_TYPE", label: "Paan Shop / Kiosk", value: "Paan Shop / Kiosk", sortOrder: 3 },
    { category: "OUTLET_TYPE", label: "Wholesale Stockist", value: "Wholesale Stockist", sortOrder: 4 },
    { category: "OUTLET_TYPE", label: "Chemist / Pharmacy", value: "Chemist / Pharmacy", sortOrder: 5 },

    // Territory Zones
    { category: "TERRITORY_ZONE", label: "North Zone", value: "North", sortOrder: 1 },
    { category: "TERRITORY_ZONE", label: "South Zone", value: "South", sortOrder: 2 },
    { category: "TERRITORY_ZONE", label: "West Zone", value: "West", sortOrder: 3, isDefault: true },
    { category: "TERRITORY_ZONE", label: "East Zone", value: "East", sortOrder: 4 },
    { category: "TERRITORY_ZONE", label: "Central Zone", value: "Central", sortOrder: 5 },
  ];

  for (const opt of defaults) {
    await prisma.picklistOption.create({
      data: {
        ...opt,
        isActive: true,
      },
    });
  }
}

export async function getPicklistOptions(category?: string) {
  await seedDefaultPicklists();
  const where: any = { isActive: true };
  if (category && category !== "ALL") {
    where.category = category;
  }
  return await prisma.picklistOption.findMany({
    where,
    orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
  });
}

export async function getAllPicklistOptionsAdmin(category?: string) {
  await seedDefaultPicklists();
  const where: any = {};
  if (category && category !== "ALL") {
    where.category = category;
  }
  return await prisma.picklistOption.findMany({
    where,
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { label: "asc" }],
  });
}

export async function createPicklistOption(data: PicklistOptionInput) {
  const option = await prisma.picklistOption.create({
    data: {
      category: data.category.toUpperCase().trim(),
      label: data.label.trim(),
      value: data.value ? data.value.trim() : data.label.trim(),
      description: data.description?.trim() || null,
      colorBadge: data.colorBadge || null,
      sortOrder: data.sortOrder || 0,
      isActive: data.isActive !== undefined ? data.isActive : true,
      isDefault: data.isDefault || false,
    },
  });

  revalidatePath("/admin/picklists");
  revalidatePath("/employees");
  revalidatePath("/clients");
  return { success: true, option };
}

export async function updatePicklistOption(
  id: string,
  data: Partial<PicklistOptionInput>
) {
  const updateData: any = {};
  if (data.label !== undefined) updateData.label = data.label.trim();
  if (data.value !== undefined) updateData.value = data.value.trim();
  if (data.category !== undefined) updateData.category = data.category.toUpperCase().trim();
  if (data.description !== undefined) updateData.description = data.description?.trim() || null;
  if (data.colorBadge !== undefined) updateData.colorBadge = data.colorBadge || null;
  if (data.sortOrder !== undefined) updateData.sortOrder = Number(data.sortOrder);
  if (data.isActive !== undefined) updateData.isActive = data.isActive;
  if (data.isDefault !== undefined) updateData.isDefault = data.isDefault;

  const option = await prisma.picklistOption.update({
    where: { id },
    data: updateData,
  });

  revalidatePath("/admin/picklists");
  revalidatePath("/employees");
  return { success: true, option };
}

export async function deletePicklistOption(id: string) {
  await prisma.picklistOption.delete({ where: { id } });
  revalidatePath("/admin/picklists");
  return { success: true };
}
