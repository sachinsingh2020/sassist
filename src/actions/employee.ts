"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { validateCustomFields, recordAuditLog } from "@/lib/customFields";
import { detectCircularHierarchy } from "@/lib/hierarchy";
import { parseDatabaseError } from "@/lib/validationError";
import { getCurrentActor, getCurrentCmpId } from "@/lib/actor";
import { seedDefaultPicklists } from "@/actions/picklists";
import { getEmployeeFieldConfigs } from "@/actions/fieldConfig";
import { validateFieldValue } from "@/lib/employeeFieldRegistry";

export interface EmployeeInput {
  empCode: string;
  name: string;
  email: string;
  phone: string;
  designationId?: string;
  designation: string;
  department?: string;
  emergencyPhone?: string | null;
  vehicleNumber?: string | null;
  status?: string; // ACTIVE, INACTIVE, ON_LEAVE, VACANT
  territoryId?: string | null;
  territoryName?: string | null;
  addressId?: string | null;
  state?: string | null;
  city?: string | null;
  town?: string | null;
  managerId?: string | null;
  effectiveStartDate?: Date | string;
  effectiveEndDate?: Date | string | null;
  permissions?: {
    canView?: boolean;
    canCreate?: boolean;
    canEdit?: boolean;
    canDelete?: boolean;
    canImport?: boolean;
    canExport?: boolean;
    canAssign?: boolean;
    canTransfer?: boolean;
    isSuperAdmin?: boolean;
  };
  customFields?: Record<string, any>;
}

export async function getEmployees(params?: {
  search?: string;
  department?: string;
  status?: string;
  managerId?: string;
}) {
  const cmpid = await getCurrentCmpId();
  const where: any = { cmpid };

  if (params?.status && params.status !== "ALL") {
    where.status = params.status;
  }

  if (params?.department && params.department !== "ALL") {
    where.department = params.department;
  }

  if (params?.managerId && params.managerId !== "ALL") {
    where.managerId = params.managerId;
  }

  if (params?.search && params.search.trim()) {
    const s = params.search.trim();
    where.OR = [
      { name: { contains: s, mode: "insensitive" } },
      { empCode: { contains: s, mode: "insensitive" } },
      { empid: { contains: s, mode: "insensitive" } },
      { email: { contains: s, mode: "insensitive" } },
      { phone: { contains: s, mode: "insensitive" } },
      { designation: { contains: s, mode: "insensitive" } },
      { territoryName: { contains: s, mode: "insensitive" } },
    ];
  }

  return await prisma.employee.findMany({
    where,
    include: {
      manager: {
        select: { id: true, name: true, empCode: true, designation: true },
      },
      directReports: {
        select: { id: true, name: true, empCode: true, status: true },
      },
      delegationsGiven: {
        where: { status: "ACTIVE" },
        include: { toEmployee: { select: { id: true, name: true, empCode: true } } },
      },
      user: {
        select: { id: true, isActive: true, lastLoginAt: true, role: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getEmployeeStats() {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const cmpid = await getCurrentCmpId();

  const [
    total,
    active,
    onLeave,
    vacant,
    deactivated,
    departments,
    activeEmployeesList,
    todayVisits,
    todayApprovedLeaves,
  ] = await Promise.all([
    prisma.employee.count({ where: { cmpid } }),
    prisma.employee.count({ where: { cmpid, status: "ACTIVE" } }),
    prisma.employee.count({ where: { cmpid, status: "ON_LEAVE" } }),
    prisma.employee.count({ where: { cmpid, status: "VACANT" } }),
    prisma.employee.count({ where: { cmpid, status: { in: ["INACTIVE", "DEACTIVATED"] } } }),
    prisma.employee.groupBy({ by: ["department"], where: { cmpid } }).then((d) => d.length),
    prisma.employee.findMany({
      where: { cmpid, status: "ACTIVE" },
      select: {
        id: true,
        userId: true,
        designation: true,
        department: true,
        user: { select: { id: true, lastLoginAt: true, role: true } },
      },
    }),
    prisma.visit.findMany({
      where: { checkIn: { gte: startOfToday } },
      select: { repId: true },
    }),
    prisma.approvalRequest.findMany({
      where: {
        approvalType: "LEAVE_ATTENDANCE_APPROVAL",
        status: "APPROVED",
        createdAt: { gte: startOfToday },
      },
      select: { entityId: true },
    }),
  ]);

  const presentUserIds = new Set(todayVisits.map((v) => v.repId));
  const approvedLeaveEmpIds = new Set(todayApprovedLeaves.map((l) => l.entityId));

  let mgmtNotMarked = 0;
  let presentCount = 0;
  let nlyCount = 0;
  let absentCount = 0;

  activeEmployeesList.forEach((emp) => {
    const isMgmt =
      emp.user?.role === "SUPER_ADMIN" ||
      /director|admin|head|manager|exec/i.test(emp.designation || "") ||
      /management|executive/i.test(emp.department || "");

    const hasMarkedAttendance = emp.userId ? presentUserIds.has(emp.userId) : false;
    const isOnLeaveToday = approvedLeaveEmpIds.has(emp.id);
    const hasLoggedInToday = emp.user?.lastLoginAt ? new Date(emp.user.lastLoginAt) >= startOfToday : false;

    if (hasMarkedAttendance) {
      presentCount++;
    } else if (isMgmt && !isOnLeaveToday) {
      mgmtNotMarked++;
    } else if (!isOnLeaveToday) {
      absentCount++;
    }

    if (!hasLoggedInToday) {
      nlyCount++;
    }
  });

  const leaveCount = onLeave + approvedLeaveEmpIds.size;

  return {
    total: active + deactivated,
    active,
    onLeave,
    vacant,
    deactivated,
    departments,
    attendance: {
      mgmt: mgmtNotMarked,
      present: presentCount,
      absent: absentCount,
      leave: leaveCount,
      nly: nlyCount,
    },
    presentUserIds: Array.from(presentUserIds),
    approvedLeaveEmpIds: Array.from(approvedLeaveEmpIds),
  };
}

export async function getEmployeeById(id: string) {
  const employee = await prisma.employee.findUnique({
    where: { id },
    include: {
      manager: true,
      directReports: true,
      delegationsGiven: {
        include: { toEmployee: true },
        orderBy: { createdAt: "desc" },
      },
      delegationsReceived: {
        include: { fromEmployee: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!employee) return null;

  const auditHistory = await prisma.auditLog.findMany({
    where: {
      entityType: "EMPLOYEE",
      entityId: id,
    },
    orderBy: { timestamp: "desc" },
    take: 25,
  });

  return { ...employee, auditHistory };
}

export async function createEmployee(data: EmployeeInput) {
  try {
    const actor = await getCurrentActor();
    if ((data as any).cmpid !== undefined || (data as any).empid !== undefined) {
      throw new Error("Validation Error: cmpid and empid are system-generated immutable fields and cannot be manually set.");
    }
    await seedDefaultPicklists();

    // 1. Mandatory Fields & Dynamic Field Validation Rules (Validation Type + Max Length + Required on Create)
    const fieldConfigs = await getEmployeeFieldConfigs();
    const validationErrors: string[] = [];
    for (const cfg of fieldConfigs) {
      if (cfg.category === "AUDIT") continue;
      let val: any = (data as any)[cfg.fieldKey];
      if (cfg.fieldKey.startsWith("cf_")) {
        val = data.customFields?.[cfg.fieldKey.slice(3)];
      }
      const err = validateFieldValue(
        val,
        cfg.validationType,
        cfg.maxLength,
        cfg.label,
        cfg.showInCreateForm && cfg.requiredOnCreate
      );
      if (err) validationErrors.push(err);
    }
    if (validationErrors.length > 0) {
      throw new Error("Validation Error: " + validationErrors.join(" "));
    }

    if (!data.empCode?.trim()) throw new Error("Validation Error: Employee Code is required and cannot be empty.");
    if (!data.name?.trim()) throw new Error("Validation Error: Employee Name is required and cannot be empty.");
    if (!data.email?.trim()) throw new Error("Validation Error: Email Address is required and cannot be empty.");
    if (!data.phone?.trim()) throw new Error("Validation Error: Phone Number is required and cannot be empty.");
    if (!data.designation?.trim()) throw new Error("Validation Error: Designation is required and cannot be empty.");

    // Strict Predefined Designation Master Validation (no free-text allowed)
    const desigOption = await prisma.picklistOption.findFirst({
      where: {
        category: "DESIGNATION",
        isActive: true,
        OR: [
          ...(data.designationId ? [{ id: data.designationId }] : []),
          { value: { equals: data.designation.trim(), mode: "insensitive" } },
          { label: { equals: data.designation.trim(), mode: "insensitive" } },
        ],
      },
    });
    if (!desigOption) {
      throw new Error(
        `Validation Error: Designation '${data.designation}' is not a valid predefined master designation. Please select an existing designation.`
      );
    }

    // 2. Email & Code Uniqueness Check
    const existingCode = await prisma.employee.findUnique({ where: { empCode: data.empCode.trim().toUpperCase() } });
    if (existingCode) throw new Error(`Validation Error: Employee Code '${data.empCode}' is already registered. Employee codes must be unique.`);

    const existingEmail = await prisma.employee.findUnique({ where: { email: data.email.trim().toLowerCase() } });
    if (existingEmail) throw new Error(`Validation Error: Email Address '${data.email}' is already in use by another employee.`);

    // 3. Circular Hierarchy Prevention
    if (data.managerId) {
      const cycle = await detectCircularHierarchy("NEW_EMPLOYEE", data.managerId);
      if (cycle.isCircular) {
        throw new Error(cycle.message || "Invalid reporting manager selection: Circular loop detected.");
      }
    }

    // 4. Custom fields validation
    let customFieldsData: any = data.customFields || {};
    if (data.customFields && Object.keys(data.customFields).length > 0) {
      const valResult = await validateCustomFields("EMPLOYEE", data.customFields);
      if (!valResult.isValid) {
        throw new Error(valResult.errors.map((e) => e.message).join(", "));
      }
      customFieldsData = valResult.sanitizedValues;
    }

    // 5. Auto-increment unique empid scoped by cmpid
    const maxSeqRow = await prisma.employee.aggregate({
      where: { cmpid: actor.cmpid },
      _max: { empSeq: true },
    });
    const nextSeq = (maxSeqRow._max.empSeq || 0) + 1;
    const generatedEmpId = `E${actor.cmpid}${nextSeq}`;

    // 6. Creation
    const employee = await prisma.employee.create({
      data: {
        cmpid: actor.cmpid,
        empSeq: nextSeq,
        empid: generatedEmpId,
        empCode: data.empCode.trim().toUpperCase(),
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        phone: data.phone.trim(),
        designationId: desigOption.id,
        designation: desigOption.value,
        department: data.department?.trim() || "Field Sales",
        emergencyPhone: data.emergencyPhone?.trim() || (customFieldsData?.emergency_contact ? String(customFieldsData.emergency_contact) : null),
        vehicleNumber: data.vehicleNumber?.trim() || (customFieldsData?.territory_vehicle_no ? String(customFieldsData.territory_vehicle_no) : null),
        status: data.status || "ACTIVE",
        territoryId: data.territoryId || null,
        territoryName: data.territoryName || null,
        addressId: data.addressId || null,
        state: data.state || null,
        city: data.city || null,
        town: data.town || null,
        managerId: data.managerId || null,
        effectiveStartDate: data.effectiveStartDate ? new Date(data.effectiveStartDate) : new Date(),
        effectiveEndDate: data.effectiveEndDate ? new Date(data.effectiveEndDate) : null,
        createdBy: actor.loginId,
        createdByName: actor.name,
        modifiedBy: actor.loginId,
        modifiedName: actor.name,
        permissions: data.permissions || {
          canView: true,
          canCreate: true,
          canEdit: true,
          canDelete: false,
          canImport: false,
          canExport: true,
          canAssign: false,
          canTransfer: false,
          isSuperAdmin: false,
        },
        customFields: customFieldsData,
      },
    });

    // 6. Ensure Linked User Login Credential exists
    try {
      let user = await prisma.user.findUnique({ where: { email: employee.email } });
      if (!user) {
        const defaultPasswordHash = await bcrypt.hash("password123", 10);
        let role: Role = Role.SALES_REP;
        const desig = (employee.designation || "").toLowerCase();
        if (desig.includes("admin") || desig.includes("director") || desig.includes("zonal")) {
          role = Role.SUPER_ADMIN;
        } else if (desig.includes("manager") || desig.includes("asm")) {
          role = Role.AREA_SALES_MANAGER;
        }

        user = await prisma.user.create({
          data: {
            cmpid: actor.cmpid,
            email: employee.email,
            passwordHash: defaultPasswordHash,
            name: employee.name,
            phone: employee.phone,
            role,
            isActive: employee.status !== "INACTIVE",
          },
        });
      }

      await prisma.employee.update({
        where: { id: employee.id },
        data: { userId: user.id },
      });
    } catch {
      // Continue if user already linked
    }

    // 7. Audit Logging
    await recordAuditLog({
      entityType: "EMPLOYEE",
      entityId: employee.id,
      action: "CREATE",
      actorEmail: actor.email,
      actorName: actor.name,
      newValues: employee,
      reason: `Registered employee ${employee.name} (${employee.empCode}) as ${employee.designation}`,
    });

    revalidatePath("/employees");
    return { success: true, employee };
  } catch (err: any) {
    throw new Error(parseDatabaseError(err));
  }
}

export async function updateEmployee(id: string, data: Partial<EmployeeInput>) {
  try {
    const actor = await getCurrentActor();
    if ((data as any).cmpid !== undefined && Number((data as any).cmpid) !== actor.cmpid) {
      throw new Error("Validation Error: cmpid is immutable and cannot be modified.");
    }
    if ((data as any).empid !== undefined) {
      throw new Error("Validation Error: empid is immutable and cannot be modified.");
    }
    await seedDefaultPicklists();

    const existing = await prisma.employee.findUnique({ where: { id } });
    if (!existing) throw new Error("Validation Error: Employee not found.");

    // Enforce Validation Type & Max Length for updated fields
    const fieldConfigs = await getEmployeeFieldConfigs();
    const validationErrors: string[] = [];
    for (const cfg of fieldConfigs) {
      if (cfg.category === "AUDIT") continue;
      let val: any = (data as any)[cfg.fieldKey];
      if (cfg.fieldKey.startsWith("cf_")) {
        val = data.customFields?.[cfg.fieldKey.slice(3)];
      }
      if (val !== undefined) {
        const err = validateFieldValue(val, cfg.validationType, cfg.maxLength, cfg.label, false);
        if (err) validationErrors.push(err);
      }
    }
    if (validationErrors.length > 0) {
      throw new Error("Validation Error: " + validationErrors.join(" "));
    }

    // Strict Predefined Designation validation if designation is provided
    let resolvedDesignationId = existing.designationId;
    let resolvedDesignation = existing.designation;
    if (data.designation !== undefined || data.designationId !== undefined) {
      const targetDesig = (data.designation || "").trim();
      const desigOption = await prisma.picklistOption.findFirst({
        where: {
          category: "DESIGNATION",
          isActive: true,
          OR: [
            ...(data.designationId ? [{ id: data.designationId }] : []),
            ...(targetDesig ? [{ value: { equals: targetDesig, mode: "insensitive" as const } }, { label: { equals: targetDesig, mode: "insensitive" as const } }] : []),
          ],
        },
      });
      if (!desigOption) {
        throw new Error(
          `Validation Error: Designation '${targetDesig || data.designationId}' is not a valid predefined master designation.`
        );
      }
      resolvedDesignationId = desigOption.id;
      resolvedDesignation = desigOption.value;
    }

    // Check unique constraints if updated
    if (data.empCode && data.empCode.trim().toUpperCase() !== existing.empCode) {
      const dup = await prisma.employee.findUnique({ where: { empCode: data.empCode.trim().toUpperCase() } });
      if (dup) throw new Error(`Validation Error: Employee Code '${data.empCode}' is already taken.`);
    }

    if (data.email && data.email.trim().toLowerCase() !== existing.email) {
      const dup = await prisma.employee.findUnique({ where: { email: data.email.trim().toLowerCase() } });
      if (dup) throw new Error(`Validation Error: Email Address '${data.email}' is already taken.`);
    }

    // Circular Reporting Loop Prevention!
    if (data.managerId !== undefined && data.managerId !== existing.managerId) {
      const cycle = await detectCircularHierarchy(id, data.managerId);
      if (cycle.isCircular) {
        throw new Error(cycle.message || "Invalid reporting manager: Circular reporting relationship detected!");
      }
    }

    let customFieldsData = existing.customFields as any;
    if (data.customFields) {
      const valResult = await validateCustomFields("EMPLOYEE", data.customFields);
      if (!valResult.isValid) {
        throw new Error(valResult.errors.map((e) => e.message).join(", "));
      }
      customFieldsData = valResult.sanitizedValues;
    }

    const updated = await prisma.employee.update({
      where: { id },
      data: {
        empCode: data.empCode ? data.empCode.trim().toUpperCase() : existing.empCode,
        name: data.name ? data.name.trim() : existing.name,
        email: data.email ? data.email.trim().toLowerCase() : existing.email,
        phone: data.phone ? data.phone.trim() : existing.phone,
        designationId: resolvedDesignationId,
        designation: resolvedDesignation,
        department: data.department ? data.department.trim() : existing.department,
        emergencyPhone:
          data.emergencyPhone !== undefined
            ? data.emergencyPhone?.trim() || null
            : customFieldsData?.emergency_contact
            ? String(customFieldsData.emergency_contact)
            : existing.emergencyPhone,
        vehicleNumber:
          data.vehicleNumber !== undefined
            ? data.vehicleNumber?.trim() || null
            : customFieldsData?.territory_vehicle_no
            ? String(customFieldsData.territory_vehicle_no)
            : existing.vehicleNumber,
        status: data.status !== undefined ? data.status : existing.status,
        territoryId: data.territoryId !== undefined ? data.territoryId : existing.territoryId,
        territoryName: data.territoryName !== undefined ? data.territoryName : existing.territoryName,
        addressId: data.addressId !== undefined ? data.addressId : existing.addressId,
        state: data.state !== undefined ? data.state : existing.state,
        city: data.city !== undefined ? data.city : existing.city,
        town: data.town !== undefined ? data.town : existing.town,
        managerId: data.managerId !== undefined ? data.managerId : existing.managerId,
        effectiveStartDate: data.effectiveStartDate ? new Date(data.effectiveStartDate) : existing.effectiveStartDate,
        modifiedBy: actor.loginId,
        modifiedName: actor.name,
        permissions: data.permissions !== undefined ? (data.permissions as any) : (existing.permissions as any),
        customFields: customFieldsData as any,
      },
    });

    // Sync linked user login credentials if email or name changed
    if (existing.userId) {
      try {
        await prisma.user.update({
          where: { id: existing.userId },
          data: {
            email: updated.email,
            name: updated.name,
            phone: updated.phone,
            isActive: updated.status !== "INACTIVE",
          },
        });
      } catch {
        // Ignore user sync error
      }
    }

    await recordAuditLog({
      entityType: "EMPLOYEE",
      entityId: id,
      action: "UPDATE",
      actorEmail: actor.email,
      actorName: actor.name,
      oldValues: existing,
      newValues: updated,
      reason: `Updated employee profile for ${updated.name} by ${actor.name}`,
    });

    revalidatePath("/employees");
    return { success: true, employee: updated };
  } catch (err: any) {
    throw new Error(parseDatabaseError(err));
  }
}

/**
 * Marks an employee's position as Vacant while preserving their historical
 * records, direct reporting structure, and ownership audit trail.
 */
export async function markPositionVacant(employeeId: string, reason: string) {
  const actor = await getCurrentActor();
  const existing = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: { directReports: true },
  });

  if (!existing) throw new Error("Employee record not found.");
  if (existing.status === "VACANT") {
    throw new Error("This record is already a Vacant dummy position.");
  }

  const oldEmpIdRaw = existing.empid || `E${existing.cmpid}${existing.empSeq || 1}`;
  const cleanOldEmpId = oldEmpIdRaw.replace(/-/g, "");
  const vacantEmpId = cleanOldEmpId.startsWith("V") ? cleanOldEmpId : `V${cleanOldEmpId}`;
  const vacantName = existing.name.startsWith("Vacant ") ? existing.name : `Vacant ${existing.name}`;

  // 1. Deactivate the original employee (old ID goes to Deactivated)
  await prisma.employee.update({
    where: { id: employeeId },
    data: {
      status: "INACTIVE",
      vacatedAt: new Date(),
      modifiedBy: actor.loginId,
      modifiedName: actor.name,
    },
  });

  // 2. Create or reactivate dummy Vacant placeholder ID (V + old empid, e.g. VE11)
  const existingVacant = await prisma.employee.findFirst({
    where: { cmpid: existing.cmpid, empid: vacantEmpId },
  });

  const existingCf = (existing.customFields && typeof existing.customFields === "object"
    ? existing.customFields
    : {}) as Record<string, any>;

  const vacantEmp = existingVacant
    ? await prisma.employee.update({
        where: { id: existingVacant.id },
        data: {
          name: vacantName,
          status: "VACANT",
          managerId: existing.managerId,
          vacantPositionTitle: existing.designation,
          vacatedAt: new Date(),
          modifiedBy: actor.loginId,
          modifiedName: actor.name,
          customFields: {
            ...existingCf,
            isVacantPlaceholder: true,
            originalEmployeeId: existing.id,
            originalEmpId: cleanOldEmpId,
            originalName: existing.name,
          },
        },
      })
    : await prisma.employee.create({
        data: {
          cmpid: existing.cmpid,
          empid: vacantEmpId,
          empCode: `V${existing.empCode}`.slice(0, 40),
          name: vacantName,
          email: `vacant.${cleanOldEmpId.toLowerCase()}.${Date.now()}@placeholder.local`,
          phone: existing.phone,
          designation: existing.designation,
          department: existing.department,
          state: existing.state,
          city: existing.city,
          town: existing.town,
          addressId: existing.addressId,
          status: "VACANT",
          vacantPositionTitle: existing.designation,
          vacatedAt: new Date(),
          managerId: existing.managerId,
          permissions: existing.permissions as any,
          createdBy: actor.loginId,
          createdByName: actor.name,
          modifiedBy: actor.loginId,
          modifiedName: actor.name,
          customFields: {
            ...existingCf,
            isVacantPlaceholder: true,
            originalEmployeeId: existing.id,
            originalEmpId: cleanOldEmpId,
            originalName: existing.name,
          },
        },
      });

  // 3. Move direct reports & client ownership to the Vacant placeholder to preserve all data & rights
  if (existing.directReports.length > 0) {
    await prisma.employee.updateMany({
      where: { managerId: existing.id },
      data: { managerId: vacantEmp.id },
    });
  }
  await prisma.client.updateMany({
    where: { cmpid: existing.cmpid, ownerId: existing.id },
    data: { ownerId: vacantEmp.id },
  });

  await recordAuditLog({
    entityType: "EMPLOYEE",
    entityId: employeeId,
    action: "VACATE_POSITION",
    actorEmail: actor.email,
    actorName: actor.name,
    oldValues: existing,
    newValues: vacantEmp,
    reason: `Old ID ${cleanOldEmpId} moved to INACTIVE; dummy vacant ID ${vacantEmpId} (${vacantName}) created. Reason: ${reason}.`,
  });

  revalidatePath("/employees");
  return { success: true, employee: vacantEmp, deactivatedId: existing.id };
}

/**
 * Occupies a vacant dummy position (V<oldId>) with an EXISTING employee selected from dropdown
 * (can also restore the original employee). Transfers direct reports & client ownership back.
 */
export async function occupyVacantWithExistingEmployee(
  vacantPositionEmployeeId: string,
  targetEmployeeId: string,
  updateReportingHead = false
) {
  const actor = await getCurrentActor();
  const [vacantEmp, targetEmp] = await Promise.all([
    prisma.employee.findUnique({
      where: { id: vacantPositionEmployeeId },
      include: { directReports: true, manager: { select: { id: true, status: true } } },
    }),
    prisma.employee.findUnique({
      where: { id: targetEmployeeId },
    }),
  ]);

  if (!vacantEmp || vacantEmp.status !== "VACANT") {
    throw new Error("Specified record is not a vacant position.");
  }
  if (!targetEmp) {
    throw new Error("Selected employee not found.");
  }

  const vacantRhIsVacant = vacantEmp.manager?.status === "VACANT";
  const shouldChangeRh = updateReportingHead && !vacantRhIsVacant && Boolean(vacantEmp.managerId);

  // Reactivate target employee & optionally change reporting head
  const updatedTarget = await prisma.employee.update({
    where: { id: targetEmp.id },
    data: {
      status: "ACTIVE",
      ...(shouldChangeRh ? { managerId: vacantEmp.managerId } : {}),
      modifiedBy: actor.loginId,
      modifiedName: actor.name,
    },
  });

  // Transfer direct reports & client ownership from vacant dummy ID to selected employee
  await prisma.employee.updateMany({
    where: { managerId: vacantEmp.id },
    data: { managerId: targetEmp.id },
  });
  await prisma.client.updateMany({
    where: { cmpid: vacantEmp.cmpid, ownerId: vacantEmp.id },
    data: { ownerId: targetEmp.id },
  });

  // Remove the temporary vacant dummy record now that it has been occupied
  await prisma.employee.delete({ where: { id: vacantEmp.id } });

  await recordAuditLog({
    entityType: "EMPLOYEE",
    entityId: updatedTarget.id,
    action: "OCCUPY_VACANT_POSITION",
    actorEmail: actor.email,
    actorName: actor.name,
    newValues: updatedTarget,
    reason: `Vacant ID ${vacantEmp.empid || vacantEmp.empCode} occupied by ${updatedTarget.name} (${updatedTarget.empid || updatedTarget.empCode}). ${shouldChangeRh ? "Reporting head updated." : "Team & data assigned only (current RH kept)."}`,
  });

  revalidatePath("/employees");
  return { success: true, employee: updatedTarget };
}

/**
 * Occupies a vacant position with an authorized replacement employee,
 * preserving original historical records and reassigning direct reports.
 */
export async function occupyVacantPosition(
  vacantPositionEmployeeId: string,
  replacementData: {
    name: string;
    email: string;
    phone: string;
    empCode: string;
    reassignDirectReports: boolean;
  }
) {
  const vacantEmp = await prisma.employee.findUnique({
    where: { id: vacantPositionEmployeeId },
    include: { directReports: true },
  });

  if (!vacantEmp || vacantEmp.status !== "VACANT") {
    throw new Error("Specified record is not currently a vacant position.");
  }

  // Create new replacement employee inheriting the vacant hierarchy
  const newEmp = await prisma.employee.create({
    data: {
      empCode: replacementData.empCode.trim().toUpperCase(),
      name: replacementData.name.trim(),
      email: replacementData.email.trim().toLowerCase(),
      phone: replacementData.phone.trim(),
      designation: vacantEmp.vacantPositionTitle || vacantEmp.designation,
      department: vacantEmp.department,
      status: "ACTIVE",
      managerId: vacantEmp.managerId,
      territoryId: vacantEmp.territoryId,
      territoryName: vacantEmp.territoryName,
      effectiveStartDate: new Date(),
    },
  });

  // Reassign direct reports if requested
  if (replacementData.reassignDirectReports && vacantEmp.directReports.length > 0) {
    await prisma.employee.updateMany({
      where: { managerId: vacantEmp.id },
      data: { managerId: newEmp.id },
    });
  }

  // Mark vacant placeholder as archived/inactive
  await prisma.employee.update({
    where: { id: vacantPositionEmployeeId },
    data: { status: "INACTIVE" },
  });

  await recordAuditLog({
    entityType: "EMPLOYEE",
    entityId: newEmp.id,
    action: "OCCUPY_VACANT_POSITION",
    newValues: newEmp,
    reason: `Replacement employee ${newEmp.name} occupied vacant position previously held by ${vacantEmp.name} (${vacantEmp.empCode}).`,
  });

  revalidatePath("/employees");
  return { success: true, employee: newEmp };
}

/**
 * Temporary Delegated Access management with auto-expiry
 */
export async function createDelegatedAccess(data: {
  fromEmployeeId: string;
  toEmployeeId: string;
  effectiveEnd: string | Date;
  scope?: string;
  reason?: string;
}) {
  if (data.fromEmployeeId === data.toEmployeeId) {
    throw new Error("Cannot delegate access to oneself.");
  }

  const delegation = await prisma.delegatedAccess.create({
    data: {
      fromEmployeeId: data.fromEmployeeId,
      toEmployeeId: data.toEmployeeId,
      effectiveStart: new Date(),
      effectiveEnd: new Date(data.effectiveEnd),
      scope: data.scope || "ALL",
      status: "ACTIVE",
      reason: data.reason || "Temporary assignment / leave coverage",
    },
  });

  await recordAuditLog({
    entityType: "DELEGATED_ACCESS",
    entityId: delegation.id,
    action: "GRANT_DELEGATION",
    newValues: delegation,
    reason: `Delegated access granted to employee ID ${data.toEmployeeId} until ${new Date(data.effectiveEnd).toLocaleDateString()}`,
  });

  revalidatePath("/employees");
  return { success: true, delegation };
}

export async function revokeDelegatedAccess(delegationId: string) {
  const existing = await prisma.delegatedAccess.findUnique({ where: { id: delegationId } });
  if (!existing) throw new Error("Delegation record not found.");

  const revoked = await prisma.delegatedAccess.update({
    where: { id: delegationId },
    data: { status: "REVOKED" },
  });

  await recordAuditLog({
    entityType: "DELEGATED_ACCESS",
    entityId: delegationId,
    action: "REVOKE_DELEGATION",
    oldValues: existing,
    newValues: revoked,
    reason: `Delegated access manually revoked early`,
  });

  revalidatePath("/employees");
  return { success: true };
}

/**
 * Direct 1-Click Status Switcher: Active <-> Inactive, Vacant <-> Active, On Leave
 */
export async function toggleEmployeeStatus(
  employeeId: string,
  newStatus: "ACTIVE" | "INACTIVE" | "VACANT" | "ON_LEAVE",
  reason?: string
) {
  const actor = await getCurrentActor();
  const existing = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: { directReports: true },
  });

  if (!existing) throw new Error("Employee not found.");

  // Block deactivating Vacant dummy IDs — they can only be occupied/replaced or restored
  if (existing.status === "VACANT" && (newStatus === "INACTIVE")) {
    throw new Error(
      "Vacant dummy position IDs cannot be deactivated. Use Occupy to replace it with another employee or restore the original employee."
    );
  }

  // Intercept switching to VACANT to execute proper dummy VE<id> logic
  if (newStatus === "VACANT" && existing.status !== "VACANT") {
    return await markPositionVacant(employeeId, reason || "Position marked vacant");
  }

  // If reactivating an employee whose V<empid> dummy vacant placeholder exists, replace & remove placeholder automatically
  if (newStatus === "ACTIVE" && existing.status === "INACTIVE") {
    const cleanOld = (existing.empid || `E${existing.cmpid}${existing.empSeq || 1}`).replace(/-/g, "");
    const vacantId = cleanOld.startsWith("V") ? cleanOld : `V${cleanOld}`;
    const placeholder = await prisma.employee.findFirst({
      where: { cmpid: existing.cmpid, empid: vacantId, status: "VACANT" },
    });
    if (placeholder) {
      return await occupyVacantWithExistingEmployee(placeholder.id, existing.id, false);
    }
  }

  const updateData: any = {
    status: newStatus,
    modifiedBy: actor.loginId,
    modifiedName: actor.name,
  };
  if (newStatus === "VACANT") {
    updateData.vacantPositionTitle = existing.designation;
    updateData.vacatedAt = new Date();
  } else if (existing.status === "VACANT" && newStatus === "ACTIVE") {
    updateData.vacatedAt = null;
  }

  const updated = await prisma.employee.update({
    where: { id: employeeId },
    data: updateData,
  });

  await recordAuditLog({
    entityType: "EMPLOYEE",
    entityId: employeeId,
    action: "STATUS_CHANGE",
    actorEmail: actor.email,
    actorName: actor.name,
    oldValues: { status: existing.status },
    newValues: { status: newStatus },
    reason: reason || `Status manually changed from ${existing.status} to ${newStatus} by ${actor.name}`,
  });

  revalidatePath("/employees");
  return { success: true, employee: updated };
}

/**
 * Returns current logged-in employee profile (linked to active user session, defaults to Super Admin)
 */
export async function getCurrentUserProfile() {
  const cookieStore = await cookies();
  const userIdCookie = cookieStore.get("sassist_user_id")?.value;

  let employee = null;

  if (userIdCookie) {
    employee = await prisma.employee.findFirst({
      where: {
        OR: [
          { userId: userIdCookie },
          { user: { id: userIdCookie } },
        ],
      },
      include: {
        manager: true,
        directReports: true,
      },
    });
  }

  // Fallback to first active admin employee
  if (!employee) {
    employee = await prisma.employee.findFirst({
      where: {
        OR: [
          { email: { contains: "rajesh", mode: "insensitive" } },
          { designation: { contains: "Admin", mode: "insensitive" } },
          { status: "ACTIVE" },
        ],
      },
      include: {
        manager: true,
        directReports: true,
      },
      orderBy: { createdAt: "asc" },
    });
  }

  // If no employee exists in DB, auto-seed default profile
  if (!employee) {
    employee = await prisma.employee.create({
      data: {
        empCode: "EMP-1001",
        name: "Rajesh Sharma",
        email: "rajesh.sharma@sassist.crm",
        phone: "+91 98200 11223",
        designation: "Zonal Head & Director",
        department: "Field Sales",
        status: "ACTIVE",
        territoryName: "North & West Zone",
        effectiveStartDate: new Date(),
        permissions: { isSuperAdmin: true, canView: true, canCreate: true, canEdit: true, canDelete: true },
      },
      include: {
        manager: true,
        directReports: true,
      },
    });
  }

  // Fetch pending approval request for this employee if any
  const pendingRequest = await prisma.approvalRequest.findFirst({
    where: {
      entityId: employee.id,
      status: "PENDING",
    },
    include: {
      items: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return { employee, pendingRequest };
}

/**
 * Fetches fresh dropdown options (Designations, Departments, Address Geo Options, Managers)
 * for the Employee Create/Edit Modal Refresh button without losing unsaved form inputs.
 */
export async function getFreshEmployeeModalOptions() {
  const [designations, departments, addresses, managers] = await Promise.all([
    prisma.picklistOption.findMany({
      where: { category: "DESIGNATION", isActive: true },
      orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
      select: { id: true, label: true, value: true },
    }),
    prisma.picklistOption.findMany({
      where: { category: "DEPARTMENT", isActive: true },
      orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
      select: { id: true, label: true, value: true },
    }),
    prisma.address.findMany({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        country: true,
        state: true,
        stateCode: true,
        city: true,
        cityCode: true,
        territory: true,
        taluka: true,
        townLocality: true,
        pincode: true,
      },
      orderBy: [{ state: "asc" }, { city: "asc" }],
    }),
    prisma.employee.findMany({
      select: { id: true, name: true, empCode: true, designation: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return {
    designations,
    departments,
    geoOptions: {
      rows: addresses,
      states: Array.from(new Set(addresses.map((r) => r.state).filter(Boolean))).sort(),
      cities: Array.from(new Set(addresses.map((r) => r.city).filter(Boolean))).sort(),
      towns: Array.from(
        new Set(addresses.map((r) => r.townLocality || r.taluka).filter(Boolean) as string[])
      ).sort(),
      territories: Array.from(new Set(addresses.map((r) => r.territory).filter(Boolean) as string[])).sort(),
    },
    managers,
  };
}
