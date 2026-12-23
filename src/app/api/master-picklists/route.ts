import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getEffectiveMasterRightsForCurrentUser } from "@/actions/masterRights";
import { cookies } from "next/headers";

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const userId = cookieStore.get("sassist_user_id")?.value;
    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized: Login required." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const category = String(body.category || "").toUpperCase().trim();
    const label = String(body.label || "").trim();
    const value = String(body.value || label).trim();

    if (!category || !label) {
      return NextResponse.json(
        { error: "Validation Error: Category and label are required." },
        { status: 400 }
      );
    }

    // Strict Permission Check
    const rights = await getEffectiveMasterRightsForCurrentUser();
    const isAllowed =
      (category === "DEPARTMENT" && rights.canAddDepartment) ||
      (category === "DESIGNATION" && rights.canAddDesignation) ||
      ((category === "TERRITORY" || category === "TERRITORY_ZONE") && rights.canAddTerritory) ||
      (category === "CLIENT_TYPE" && rights.canAddClientType);

    if (!isAllowed) {
      return NextResponse.json(
        { error: `403 Forbidden: You do not have permission to add new ${category.toLowerCase()} entries.` },
        { status: 403 }
      );
    }

    // Prevent duplicates
    const existing = await prisma.picklistOption.findFirst({
      where: {
        category,
        OR: [
          { value: { equals: value, mode: "insensitive" } },
          { label: { equals: label, mode: "insensitive" } },
        ],
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: `'${label}' already exists in ${category}.`, option: existing },
        { status: 409 }
      );
    }

    const option = await prisma.picklistOption.create({
      data: {
        category,
        label,
        value,
        isActive: true,
        sortOrder: 99,
      },
    });

    return NextResponse.json({ success: true, option }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to create master option." },
      { status: 500 }
    );
  }
}
