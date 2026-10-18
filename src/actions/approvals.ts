"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export interface FieldChangeItem {
  fieldKey: string;
  fieldLabel: string;
  oldValue: string | null;
  newValue: string | null;
}

/**
 * Ensures default enterprise approval rules exist
 */
export async function seedDefaultApprovalRules() {
  const count = await prisma.approvalHierarchyRule.count();
  if (count > 0) return;

  const defaultRules = [
    {
      approvalType: "EMPLOYEE_PROFILE_CHANGE",
      name: "Employee Profile Detail Changes",
      description: "Requires approval for designation, department, contact info, or territory changes.",
      approverRole: "SUPER_ADMIN",
      approverType: "ROLE_BASED",
      autoApproveAfterHours: 48,
    },
    {
      approvalType: "CLIENT_CHANGE",
      name: "Client / Lead KYC & Credit Limit Changes",
      description: "Approval required when modifying credit limits, GSTIN, or ownership.",
      approverRole: "AREA_SALES_MANAGER",
      approverType: "REPORTING_MANAGER",
      autoApproveAfterHours: 24,
    },
    {
      approvalType: "EXPENSE_APPROVAL",
      name: "Field Travel & Daily Allowance (TA/DA)",
      description: "Daily conveyance and night halt expense claim approvals.",
      approverRole: "AREA_SALES_MANAGER",
      approverType: "REPORTING_MANAGER",
      autoApproveAfterHours: 48,
    },
    {
      approvalType: "LEAVE_ATTENDANCE_APPROVAL",
      name: "Leave & Attendance Regularization",
      description: "Sick leave, casual leave, and manual check-in regularization.",
      approverRole: "SUPER_ADMIN",
      approverType: "REPORTING_MANAGER",
      autoApproveAfterHours: 72,
    },
    {
      approvalType: "ORDER_DISCOUNT_APPROVAL",
      name: "Special Secondary Order Discounts",
      description: "Orders exceeding standard scheme discount caps.",
      approverRole: "SUPER_ADMIN",
      approverType: "ROLE_BASED",
      autoApproveAfterHours: 12,
    },
  ];

  for (const rule of defaultRules) {
    await prisma.approvalHierarchyRule.create({ data: rule });
  }
}

/**
 * Fetch all approval hierarchy configuration rules
 */
export async function getApprovalHierarchyRules() {
  await seedDefaultApprovalRules();
  return await prisma.approvalHierarchyRule.findMany({
    orderBy: { createdAt: "asc" },
  });
}

/**
 * Update an approval hierarchy rule
 */
export async function updateApprovalHierarchyRule(
  id: string,
  data: {
    name?: string;
    description?: string;
    approverRole?: string;
    approverType?: string;
    specificApproverId?: string | null;
    specificApproverName?: string | null;
    isActive?: boolean;
    autoApproveAfterHours?: number;
  }
) {
  const updated = await prisma.approvalHierarchyRule.update({
    where: { id },
    data,
  });
  revalidatePath("/approvals");
  return { success: true, rule: updated };
}

/**
 * Create a new custom approval hierarchy rule
 */
export async function createApprovalHierarchyRule(data: {
  approvalType: string;
  name: string;
  description?: string;
  approverRole?: string;
  approverType: string;
  specificApproverId?: string;
  specificApproverName?: string;
  autoApproveAfterHours?: number;
}) {
  const rule = await prisma.approvalHierarchyRule.create({
    data: {
      ...data,
      isActive: true,
    },
  });
  revalidatePath("/approvals");
  return { success: true, rule };
}

/**
 * Submit Profile or Entity change request with Granular Field Items
 */
export async function submitProfileChangeRequest(
  employeeId: string,
  changes: FieldChangeItem[],
  submittedReason?: string
) {
  if (!changes || changes.length === 0) {
    throw new Error("No field modifications detected to submit for approval.");
  }

  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: { manager: true },
  });

  if (!employee) throw new Error("Employee record not found.");

  // Lookup matching rule
  const rule = await prisma.approvalHierarchyRule.findFirst({
    where: { approvalType: "EMPLOYEE_PROFILE_CHANGE", isActive: true },
  });

  let assignedApproverId: string | null = null;
  let assignedApproverName: string | null = null;
  let assignedApproverRole: string = rule?.approverRole || "SUPER_ADMIN";

  if (rule?.approverType === "REPORTING_MANAGER" && employee.manager) {
    assignedApproverId = employee.manager.id;
    assignedApproverName = employee.manager.name;
    assignedApproverRole = employee.manager.designation;
  } else if (rule?.approverType === "SPECIFIC_USER" && rule.specificApproverId) {
    assignedApproverId = rule.specificApproverId;
    assignedApproverName = rule.specificApproverName;
  }

  // Create Parent ApprovalRequest
  const request = await prisma.approvalRequest.create({
    data: {
      approvalType: "EMPLOYEE_PROFILE_CHANGE",
      entityType: "EMPLOYEE",
      entityId: employee.id,
      entityName: employee.name,
      requestedById: employee.id,
      requestedByName: employee.name,
      requestedByEmail: employee.email,
      approverId: assignedApproverId,
      approverName: assignedApproverName,
      approverRole: assignedApproverRole,
      status: "PENDING",
      submittedReason: submittedReason || "Profile detail modification request",
      items: {
        create: changes.map((c) => ({
          fieldKey: c.fieldKey,
          fieldLabel: c.fieldLabel,
          oldValue: c.oldValue ? String(c.oldValue) : "",
          newValue: c.newValue ? String(c.newValue) : "",
          status: "PENDING",
        })),
      },
    },
    include: { items: true },
  });

  // Log in AppNotification for user & approver
  await prisma.appNotification.create({
    data: {
      recipientEmail: employee.email,
      recipientName: employee.name,
      title: "Profile Change Request Submitted",
      message: `Your request with ${changes.length} field change(s) has been submitted to ${assignedApproverName || assignedApproverRole} for review.`,
      type: "APPROVAL_SUBMITTED",
      metadata: { requestId: request.id, changesCount: changes.length },
      emailSent: true,
    },
  });

  revalidatePath("/approvals");
  revalidatePath("/employees");
  return { success: true, request };
}

/**
 * Fetch all approval requests with filtering
 */
export async function getApprovalRequests(status?: string) {
  const where: any = {};
  if (status && status !== "ALL") {
    where.status = status;
  }

  return await prisma.approvalRequest.findMany({
    where,
    include: {
      items: {
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Review individual item or batch of items within an ApprovalRequest.
 * Crucial Requirement: Each changed field is reviewed SEPARATELY. Approver can
 * approve field 1 and reject field 2!
 */
export async function batchReviewApprovalItems(
  requestId: string,
  decisions: {
    itemId: string;
    decision: "APPROVED" | "REJECTED";
    rejectionReason?: string;
  }[],
  reviewerName: string = "Admin Approver"
) {
  const request = await prisma.approvalRequest.findUnique({
    where: { id: requestId },
    include: { items: true },
  });

  if (!request) throw new Error("Approval request not found.");

  const approvedFields: Record<string, string> = {};
  const rejectedFields: Array<{ label: string; reason: string }> = [];

  // Update each item in the database
  for (const dec of decisions) {
    const item = request.items.find((i) => i.id === dec.itemId);
    if (!item) continue;

    await prisma.approvalRequestItem.update({
      where: { id: dec.itemId },
      data: {
        status: dec.decision,
        reviewedAt: new Date(),
        reviewedBy: reviewerName,
        rejectionReason: dec.decision === "REJECTED" ? dec.rejectionReason || "Declined by approver" : null,
      },
    });

    if (dec.decision === "APPROVED" && item.newValue !== null) {
      approvedFields[item.fieldKey] = item.newValue;
    } else if (dec.decision === "REJECTED") {
      rejectedFields.push({
        label: item.fieldLabel,
        reason: dec.rejectionReason || "Declined by approver",
      });
    }
  }

  // If this was an Employee Profile Change, apply approved fields immediately to the Employee record!
  if (request.entityType === "EMPLOYEE" && Object.keys(approvedFields).length > 0) {
    const updateData: any = {};
    if (approvedFields.phone) updateData.phone = approvedFields.phone;
    if (approvedFields.designation) updateData.designation = approvedFields.designation;
    if (approvedFields.department) updateData.department = approvedFields.department;
    if (approvedFields.territoryName) updateData.territoryName = approvedFields.territoryName;
    if (approvedFields.name) updateData.name = approvedFields.name;

    await prisma.employee.update({
      where: { id: request.entityId },
      data: updateData,
    });
  }

  // Check overall request status
  const updatedItems = await prisma.approvalRequestItem.findMany({
    where: { requestId },
  });

  const pendingCount = updatedItems.filter((i) => i.status === "PENDING").length;
  const approvedCount = updatedItems.filter((i) => i.status === "APPROVED").length;
  const rejectedCount = updatedItems.filter((i) => i.status === "REJECTED").length;

  let overallStatus = "PENDING";
  if (pendingCount === 0) {
    if (approvedCount > 0 && rejectedCount === 0) {
      overallStatus = "APPROVED";
    } else if (rejectedCount > 0 && approvedCount === 0) {
      overallStatus = "REJECTED";
    } else {
      overallStatus = "PARTIALLY_APPROVED";
    }
  }

  const updatedRequest = await prisma.approvalRequest.update({
    where: { id: requestId },
    data: {
      status: overallStatus,
      finalDecisionAt: pendingCount === 0 ? new Date() : null,
    },
    include: { items: true },
  });

  // Construct Notification Message with Itemized Breakdown
  let notificationMsg = `Your change request has been reviewed by ${reviewerName}. `;
  if (approvedCount > 0 && rejectedCount === 0) {
    notificationMsg += `All ${approvedCount} field(s) were approved and applied.`;
  } else if (approvedCount > 0 && rejectedCount > 0) {
    notificationMsg += `${approvedCount} field(s) approved, ${rejectedCount} rejected (${rejectedFields.map((r) => `${r.label}: ${r.reason}`).join("; ")}).`;
  } else {
    notificationMsg += `All ${rejectedCount} field(s) were rejected. Reason(s): ${rejectedFields.map((r) => `${r.label}: ${r.reason}`).join("; ")}.`;
  }

  // Dispatch In-App Notification and Simulated Mail
  await prisma.appNotification.create({
    data: {
      recipientEmail: request.requestedByEmail,
      recipientName: request.requestedByName,
      title: `Approval Decision: ${overallStatus.replace("_", " ")}`,
      message: notificationMsg,
      type: "APPROVAL_DECISION",
      metadata: {
        requestId,
        overallStatus,
        approvedCount,
        rejectedCount,
        approvedFields,
        rejectedFields,
      },
      emailSent: true,
    },
  });

  revalidatePath("/approvals");
  revalidatePath("/employees");
  return { success: true, request: updatedRequest, message: notificationMsg };
}

/**
 * Fetch notifications for user
 */
export async function getUserNotifications(email?: string) {
  const where: any = {};
  if (email) {
    where.recipientEmail = email;
  }
  return await prisma.appNotification.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

/**
 * Mark notification as read
 */
export async function markNotificationRead(id: string) {
  return await prisma.appNotification.update({
    where: { id },
    data: { isRead: true },
  });
}
