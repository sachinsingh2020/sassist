"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getCurrentCmpId, getCurrentActor } from "@/lib/actor";
import { formatMasterId } from "@/lib/masterId";

export interface ActiveEmployeeTarget {
  id: string;
  masterId: string;
  empCode: string;
  name: string;
  designation: string;
  userId: string | null;
}

export interface AssignmentBeatItem {
  id: string;
  code: string;
  name: string;
  dayOfWeek: string | null;
  isAssignedToCurrent: boolean;
  assignedToName: string;
}

export interface AssignmentClientItem {
  id: string;
  clientCode: string;
  businessName: string;
  clientType: string;
  phone: string;
  relation: "OWNER" | "SHARED" | "UNASSIGNED";
  ownerName: string;
}

export interface AssignmentLeadItem {
  id: string;
  businessName: string;
  contactName: string;
  phone: string;
  leadType: string;
  stage: string;
  relation: "OWNER" | "SHARED" | "UNASSIGNED";
  ownerName: string;
}

export interface AssignmentPopupData {
  cmpid: number;
  sourceLabel: string;
  sourceMasterId: string;
  beats: AssignmentBeatItem[];
  clients: AssignmentClientItem[];
  leads: AssignmentLeadItem[];
  activeTargets: ActiveEmployeeTarget[];
}

export async function getAssignmentPopupData(params: {
  sourceType: "EMPLOYEE" | "CLIENT" | "LEAD" | "ADDRESS" | "PRODUCT" | "SCHEME";
  sourceId: string;
  sourceLabel: string;
  sourceMasterId: string;
}): Promise<AssignmentPopupData> {
  const cmpid = await getCurrentCmpId();

  const [employees, beats, clients, leads] = await Promise.all([
    prisma.employee.findMany({
      where: { cmpid },
      select: {
        id: true,
        cmpid: true,
        empid: true,
        empSeq: true,
        empCode: true,
        name: true,
        designation: true,
        status: true,
        userId: true,
      },
      orderBy: [{ empSeq: "asc" }, { name: "asc" }],
    }),
    prisma.beat.findMany({
      include: {
        assignedTo: { select: { id: true, name: true, email: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.client.findMany({
      where: { cmpid },
      include: {
        owner: { select: { id: true, name: true, empCode: true, empid: true } },
        sharedWith: { select: { employeeId: true } },
      },
      orderBy: { businessName: "asc" },
    }),
    prisma.lead.findMany({
      where: { cmpid },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const empById = new Map(employees.map((e) => [e.id, e]));
  const currentEmp =
    params.sourceType === "EMPLOYEE" ? empById.get(params.sourceId) : undefined;

  const activeTargets: ActiveEmployeeTarget[] = employees
    .filter((e) => e.status === "ACTIVE" && e.id !== params.sourceId)
    .map((e, idx) => ({
      id: e.id,
      masterId: e.empid || formatMasterId("E", e.cmpid, e.empSeq || idx + 1),
      empCode: e.empCode,
      name: e.name,
      designation: e.designation,
      userId: e.userId,
    }));

  const beatItems: AssignmentBeatItem[] = beats
    .map((b) => {
      const isAssigned = Boolean(
        currentEmp?.userId && b.assignedToId === currentEmp.userId
      );
      return {
        id: b.id,
        code: b.code,
        name: b.name,
        dayOfWeek: b.dayOfWeek,
        isAssignedToCurrent: isAssigned,
        assignedToName: b.assignedTo?.name || "Unassigned",
      };
    })
    .filter((b) => (params.sourceType === "EMPLOYEE" ? b.isAssignedToCurrent || !currentEmp?.userId : true))
    .slice(0, 100);

  const clientItems: AssignmentClientItem[] = clients
    .map((c) => {
      const isOwner = params.sourceType === "EMPLOYEE" && c.ownerId === params.sourceId;
      const isShared =
        params.sourceType === "EMPLOYEE" &&
        c.sharedWith.some((s) => s.employeeId === params.sourceId);
      const isExact = params.sourceType === "CLIENT" && c.id === params.sourceId;

      if (params.sourceType === "EMPLOYEE" && !isOwner && !isShared) return null;
      if (params.sourceType === "CLIENT" && !isExact) return null;

      return {
        id: c.id,
        clientCode: c.clientCode,
        businessName: c.businessName,
        clientType: c.clientType,
        phone: c.phone,
        relation: isOwner ? "OWNER" : isShared ? "SHARED" : "UNASSIGNED",
        ownerName: c.owner?.name || "Unassigned",
      } as AssignmentClientItem;
    })
    .filter(Boolean) as AssignmentClientItem[];

  const leadItems: AssignmentLeadItem[] = leads
    .map((l) => {
      const cf = (l.customFields && typeof l.customFields === "object"
        ? l.customFields
        : {}) as Record<string, any>;
      const ownerId = typeof cf.ownerId === "string" ? cf.ownerId : null;
      const sharedIds: string[] = Array.isArray(cf.sharedWithIds)
        ? cf.sharedWithIds
        : [];

      const isOwner = params.sourceType === "EMPLOYEE" && ownerId === params.sourceId;
      const isShared =
        params.sourceType === "EMPLOYEE" && sharedIds.includes(params.sourceId);
      const isExact = params.sourceType === "LEAD" && l.id === params.sourceId;

      if (params.sourceType === "EMPLOYEE" && !isOwner && !isShared && ownerId) {
        return null;
      }
      if (params.sourceType === "LEAD" && !isExact) return null;

      const ownerEmp = ownerId ? empById.get(ownerId) : undefined;
      return {
        id: l.id,
        businessName: l.businessName,
        contactName: l.contactName,
        phone: l.phone,
        leadType: l.leadType,
        stage: l.stage,
        relation: isOwner ? "OWNER" : isShared ? "SHARED" : "UNASSIGNED",
        ownerName: ownerEmp?.name || "Unassigned",
      } as AssignmentLeadItem;
    })
    .filter(Boolean) as AssignmentLeadItem[];

  return {
    cmpid,
    sourceLabel: params.sourceLabel,
    sourceMasterId: params.sourceMasterId,
    beats: beatItems,
    clients: clientItems,
    leads: leadItems,
    activeTargets,
  };
}

export async function shareOrTransferAssignment(params: {
  itemType: "BEAT" | "CLIENT" | "LEAD";
  action: "SHARE" | "TRANSFER";
  itemId: string;
  fromEmployeeId?: string;
  toEmployeeId: string;
}): Promise<{ success: boolean; message: string }> {
  const actor = await getCurrentActor();
  const cmpid = actor.cmpid;

  const targetEmp = await prisma.employee.findFirst({
    where: { id: params.toEmployeeId, cmpid, status: "ACTIVE" },
    select: { id: true, name: true, userId: true, empid: true, empCode: true },
  });

  if (!targetEmp) {
    return {
      success: false,
      message: "Selected target ID is not an active employee in this company.",
    };
  }

  if (params.itemType === "CLIENT") {
    const client = await prisma.client.findFirst({
      where: { id: params.itemId, cmpid },
      select: { id: true, businessName: true, ownerId: true, clientCode: true },
    });
    if (!client) return { success: false, message: "Client not found in this company." };

    if (params.action === "SHARE") {
      await prisma.clientShare.upsert({
        where: {
          clientId_employeeId: {
            clientId: client.id,
            employeeId: targetEmp.id,
          },
        },
        update: { accessLevel: "READ_ONLY", grantedBy: actor.name },
        create: {
          clientId: client.id,
          employeeId: targetEmp.id,
          accessLevel: "READ_ONLY",
          grantedBy: actor.name,
        },
      });
      await prisma.auditLog.create({
        data: {
          entityType: "CLIENT",
          entityId: client.id,
          action: "SHARE_CLIENT",
          actorName: actor.name,
          actorEmail: actor.email,
          newValues: {
            clientCode: client.clientCode,
            businessName: client.businessName,
            sharedWith: `${targetEmp.name} (${targetEmp.empid || targetEmp.empCode})`,
            cmpid,
          },
        },
      });
      revalidatePath("/clients");
      revalidatePath("/employees");
      return {
        success: true,
        message: `Shared "${client.businessName}" with ${targetEmp.name} (${targetEmp.empid || targetEmp.empCode}).`,
      };
    } else {
      await prisma.client.update({
        where: { id: client.id },
        data: { ownerId: targetEmp.id },
      });
      if (params.fromEmployeeId) {
        await prisma.clientShare.deleteMany({
          where: { clientId: client.id, employeeId: params.fromEmployeeId },
        });
      }
      await prisma.auditLog.create({
        data: {
          entityType: "CLIENT",
          entityId: client.id,
          action: "TRANSFER_CLIENT",
          actorName: actor.name,
          actorEmail: actor.email,
          oldValues: { ownerId: client.ownerId },
          newValues: {
            clientCode: client.clientCode,
            businessName: client.businessName,
            newOwner: `${targetEmp.name} (${targetEmp.empid || targetEmp.empCode})`,
            cmpid,
          },
        },
      });
      revalidatePath("/clients");
      revalidatePath("/employees");
      return {
        success: true,
        message: `Transferred "${client.businessName}" to ${targetEmp.name} (${targetEmp.empid || targetEmp.empCode}).`,
      };
    }
  }

  if (params.itemType === "BEAT") {
    const beat = await prisma.beat.findUnique({
      where: { id: params.itemId },
      select: { id: true, name: true, code: true },
    });
    if (!beat) return { success: false, message: "Beat not found." };

    if (params.action === "TRANSFER") {
      if (!targetEmp.userId) {
        return {
          success: false,
          message: `Cannot transfer beat: ${targetEmp.name} does not have a linked login user account yet.`,
        };
      }
      await prisma.beat.update({
        where: { id: beat.id },
        data: { assignedToId: targetEmp.userId },
      });
      await prisma.auditLog.create({
        data: {
          entityType: "BEAT",
          entityId: beat.id,
          action: "TRANSFER_BEAT",
          actorName: actor.name,
          actorEmail: actor.email,
          newValues: {
            beatCode: beat.code,
            beatName: beat.name,
            transferredTo: `${targetEmp.name} (${targetEmp.empid || targetEmp.empCode})`,
            cmpid,
          },
        },
      });
      revalidatePath("/beats");
      revalidatePath("/employees");
      return {
        success: true,
        message: `Transferred beat "${beat.name}" to ${targetEmp.name} (${targetEmp.empid || targetEmp.empCode}).`,
      };
    } else {
      await prisma.auditLog.create({
        data: {
          entityType: "BEAT",
          entityId: beat.id,
          action: "SHARE_BEAT",
          actorName: actor.name,
          actorEmail: actor.email,
          newValues: {
            beatCode: beat.code,
            beatName: beat.name,
            sharedWithEmployeeId: targetEmp.id,
            sharedWithName: targetEmp.name,
            cmpid,
          },
        },
      });
      revalidatePath("/beats");
      revalidatePath("/employees");
      return {
        success: true,
        message: `Shared beat "${beat.name}" with ${targetEmp.name} (${targetEmp.empid || targetEmp.empCode}).`,
      };
    }
  }

  if (params.itemType === "LEAD") {
    const lead = await prisma.lead.findFirst({
      where: { id: params.itemId, cmpid },
      select: { id: true, businessName: true, customFields: true },
    });
    if (!lead) return { success: false, message: "Lead not found in this company." };

    const cf = (lead.customFields && typeof lead.customFields === "object"
      ? { ...(lead.customFields as Record<string, any>) }
      : {}) as Record<string, any>;

    if (params.action === "SHARE") {
      const sharedIds: string[] = Array.isArray(cf.sharedWithIds)
        ? [...cf.sharedWithIds]
        : [];
      if (!sharedIds.includes(targetEmp.id)) {
        sharedIds.push(targetEmp.id);
      }
      cf.sharedWithIds = sharedIds;
      await prisma.lead.update({
        where: { id: lead.id },
        data: { customFields: cf },
      });
      await prisma.auditLog.create({
        data: {
          entityType: "LEAD",
          entityId: lead.id,
          action: "SHARE_LEAD",
          actorName: actor.name,
          actorEmail: actor.email,
          newValues: {
            businessName: lead.businessName,
            sharedWith: `${targetEmp.name} (${targetEmp.empid || targetEmp.empCode})`,
            cmpid,
          },
        },
      });
      revalidatePath("/leads");
      revalidatePath("/employees");
      return {
        success: true,
        message: `Shared lead "${lead.businessName}" with ${targetEmp.name} (${targetEmp.empid || targetEmp.empCode}).`,
      };
    } else {
      cf.ownerId = targetEmp.id;
      if (params.fromEmployeeId && Array.isArray(cf.sharedWithIds)) {
        cf.sharedWithIds = cf.sharedWithIds.filter(
          (id: string) => id !== params.fromEmployeeId
        );
      }
      await prisma.lead.update({
        where: { id: lead.id },
        data: { customFields: cf },
      });
      await prisma.auditLog.create({
        data: {
          entityType: "LEAD",
          entityId: lead.id,
          action: "TRANSFER_LEAD",
          actorName: actor.name,
          actorEmail: actor.email,
          newValues: {
            businessName: lead.businessName,
            transferredTo: `${targetEmp.name} (${targetEmp.empid || targetEmp.empCode})`,
            cmpid,
          },
        },
      });
      revalidatePath("/leads");
      revalidatePath("/employees");
      return {
        success: true,
        message: `Transferred lead "${lead.businessName}" to ${targetEmp.name} (${targetEmp.empid || targetEmp.empCode}).`,
      };
    }
  }

  return { success: false, message: "Unsupported item type." };
}

export async function getEntityAuditLogs(entityType: "BEAT" | "CLIENT" | "LEAD", entityId: string) {
  return await prisma.auditLog.findMany({
    where: { entityType, entityId },
    orderBy: { timestamp: "desc" },
    take: 50,
  });
}
