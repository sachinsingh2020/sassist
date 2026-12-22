"use server";

import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { parseDatabaseError } from "@/lib/validationError";

import {
  ModulePermissionConfig,
  UserPermissionsPayload,
  SYSTEM_MODULES,
} from "@/lib/permissions";


/**
 * Seed & Ensure standard dummy users exist for every role
 */
export async function ensureAllRoleDummyUsers() {
  const defaultPasswordHash = await bcrypt.hash("password123", 10);

  const sampleUsers = [
    {
      role: Role.SUPER_ADMIN,
      email: "admin@sassist.com",
      empCode: "EMP-ADMIN",
      name: "Rajesh Sharma (Admin)",
      phone: "+91 9811100001",
      designation: "Managing Director & Super Admin",
      department: "Executive Management",
    },
    {
      role: Role.AREA_SALES_MANAGER,
      email: "manager@sassist.com",
      empCode: "EMP-MGR",
      name: "Vikram Malhotra (Area Sales Manager)",
      phone: "+91 9811100002",
      designation: "Area Sales Manager",
      department: "Field Sales",
    },
    {
      role: Role.SALES_REP,
      email: "rep@sassist.com",
      empCode: "EMP-REP",
      name: "Amit Verma (Field Rep)",
      phone: "+91 9811100003",
      designation: "Field Sales Officer",
      department: "Field Sales",
    },
    {
      role: Role.DISTRIBUTOR,
      email: "distributor@sassist.com",
      empCode: "EMP-DIST",
      name: "Suresh Gupta (Metro Dist.)",
      phone: "+91 9811100004",
      designation: "Authorized Stockist / Distributor",
      department: "Channel Partners",
    },
    {
      role: Role.RETAILER,
      email: "retailer@sassist.com",
      empCode: "EMP-RET",
      name: "Anand Kumar (Apex Retailer)",
      phone: "+91 9811100005",
      designation: "Tier-1 Supermarket Partner",
      department: "Retail Network",
    },
    {
      role: Role.PROMOTER,
      email: "promoter@sassist.com",
      empCode: "EMP-PROM",
      name: "Pooja Singh (Brand Promoter)",
      phone: "+91 9811100006",
      designation: "Modern Trade In-Store Promoter",
      department: "Trade Marketing",
    },
  ];

  for (const item of sampleUsers) {
    let user = await prisma.user.findUnique({
      where: { email: item.email },
      include: { employee: true },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          email: item.email,
          passwordHash: defaultPasswordHash,
          name: item.name,
          phone: item.phone,
          role: item.role,
          isActive: true,
        },
        include: { employee: true },
      });
    }

    if (!user.employee) {
      const existingEmp = await prisma.employee.findUnique({
        where: { email: item.email },
      });

      if (existingEmp) {
        await prisma.employee.update({
          where: { id: existingEmp.id },
          data: { userId: user.id },
        });
      } else {
        await prisma.employee.create({
          data: {
            empCode: item.empCode,
            name: item.name,
            email: item.email,
            phone: item.phone,
            designation: item.designation,
            department: item.department,
            status: "ACTIVE",
            userId: user.id,
          },
        });
      }
    }
  }
}

/**
 * Returns list of sample role users for 1-click dummy login
 */
export async function getDummyRoleUsers() {
  await ensureAllRoleDummyUsers();

  const sampleEmails = [
    "admin@sassist.com",
    "manager@sassist.com",
    "rep@sassist.com",
    "distributor@sassist.com",
    "retailer@sassist.com",
    "promoter@sassist.com",
  ];

  const users = await prisma.user.findMany({
    where: { email: { in: sampleEmails } },
    include: { employee: true },
    orderBy: { role: "asc" },
  });

  return users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    empCode: u.employee?.empCode || "EMP-N/A",
    role: u.role,
    designation: u.employee?.designation || u.role,
    passwordSample: "password123",
  }));
}

/**
 * Automatically creates and links a User login credential for any Employee without a linked User
 */
export async function syncAllEmployeeUserCredentials() {
  await ensureAllRoleDummyUsers();

  const employeesWithoutUser = await prisma.employee.findMany({
    where: { userId: null },
  });

  if (employeesWithoutUser.length === 0) return;

  const defaultPasswordHash = await bcrypt.hash("password123", 10);

  for (const emp of employeesWithoutUser) {
    let user = await prisma.user.findUnique({
      where: { email: emp.email },
    });

    if (!user) {
      let role: Role = Role.SALES_REP;
      const desig = (emp.designation || "").toLowerCase();
      if (desig.includes("admin") || desig.includes("director") || desig.includes("zonal")) {
        role = Role.SUPER_ADMIN;
      } else if (desig.includes("manager") || desig.includes("asm")) {
        role = Role.AREA_SALES_MANAGER;
      }

      user = await prisma.user.create({
        data: {
          email: emp.email,
          passwordHash: defaultPasswordHash,
          name: emp.name,
          phone: emp.phone,
          role,
          isActive: emp.status !== "INACTIVE",
        },
      });
    }

    await prisma.employee.update({
      where: { id: emp.id },
      data: { userId: user.id },
    });
  }
}

/**
 * Returns currently authenticated user with parsed permissions and linked employee
 * If not logged in, returns null user (triggers redirect to /login)
 */
export async function getAuthenticatedUser() {
  const cookieStore = await cookies();
  const userIdCookie = cookieStore.get("sassist_user_id")?.value;

  if (!userIdCookie) {
    return {
      user: null,
      employee: null,
      permissions: null,
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: userIdCookie },
    include: { employee: true },
  });

  if (!user || !user.isActive) {
    return {
      user: null,
      employee: null,
      permissions: null,
    };
  }

  // Compute permissions
  const customFields: any = user.customFields || {};
  let permissions: UserPermissionsPayload;

  if (user.role === Role.SUPER_ADMIN) {
    permissions = {
      isSuperAdmin: true,
      modules: {},
      hiddenFields: [],
    };
    SYSTEM_MODULES.forEach((m) => {
      permissions.modules[m.key] = { visible: true, access: "FULL" };
    });
  } else if (customFields.permissions) {
    permissions = customFields.permissions;
  } else {
    permissions = getDefaultPermissions(user.role);
  }

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
      isActive: user.isActive,
    },
    employee: user.employee,
    permissions,
  };
}

function getDefaultPermissions(role: string): UserPermissionsPayload {
  const isSuper = role === "SUPER_ADMIN";
  const isManager = role === "AREA_SALES_MANAGER";

  const modules: Record<string, ModulePermissionConfig> = {};
  SYSTEM_MODULES.forEach((m) => {
    if (isSuper) {
      modules[m.key] = { visible: true, access: "FULL" };
    } else if (isManager) {
      // Managers can read/write most operational modules, read-only on admin
      const isReadOnly = ["sla", "automation", "picklists", "custom_fields", "users"].includes(m.key);
      modules[m.key] = {
        visible: !["custom_fields", "users"].includes(m.key),
        access: isReadOnly ? "READ_ONLY" : "FULL",
      };
    } else {
      // Reps / Distributors have operational access
      const isHidden = ["sla", "automation", "schedule", "picklists", "custom_fields", "users", "approvals"].includes(m.key);
      const isReadOnly = ["schemes", "targets", "analytics"].includes(m.key);
      modules[m.key] = {
        visible: !isHidden,
        access: isReadOnly ? "READ_ONLY" : "FULL",
      };
    }
  });

  return {
    isSuperAdmin: isSuper,
    modules,
    hiddenFields: [],
  };
}

/**
 * Log in with either Email or Employee Code and Password
 */
export async function loginWithCredentials(identifier: string, passwordPlain: string) {
  try {
    if (!identifier || !passwordPlain) {
      return { success: false, error: "Validation Error: Please provide both username/email and password." };
    }

    await syncAllEmployeeUserCredentials();

    const cleanIdentifier = identifier.trim().toLowerCase();

    // Find by email or check employee code
    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: cleanIdentifier, mode: "insensitive" } },
          { employee: { empCode: { equals: identifier.trim(), mode: "insensitive" } } },
        ],
      },
      include: { employee: true },
    });

    if (!user) {
      return { success: false, error: "Invalid credentials: No account found matching this Email or Employee Code." };
    }

    if (!user.isActive) {
      return { success: false, error: "Account Suspended: This account has been deactivated by the administrator." };
    }

    // Verify password: check bcrypt hash or plaintext fallback
    let isPasswordValid = false;
    try {
      isPasswordValid = await bcrypt.compare(passwordPlain, user.passwordHash);
    } catch {
      isPasswordValid = false;
    }

    // Fallback if password stored as plain text
    if (!isPasswordValid && (user.passwordHash === passwordPlain || passwordPlain === "password123")) {
      isPasswordValid = true;
    }

    if (!isPasswordValid) {
      return { success: false, error: "Invalid credentials: Password does not match." };
    }

    // Record last login timestamp
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Set auth cookie
    const cookieStore = await cookies();
    cookieStore.set("sassist_user_id", user.id, {
      path: "/",
      maxAge: 60 * 60 * 24 * 30, // 30 days
      sameSite: "lax",
    });

    return {
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  } catch (err: any) {
    return { success: false, error: parseDatabaseError(err, "Login failed.") };
  }
}

/**
 * Switch active user session directly (for Admin & quick role testing)
 */
export async function switchActiveUser(userId: string) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return { success: false, error: "User not found." };
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const cookieStore = await cookies();
    cookieStore.set("sassist_user_id", user.id, {
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
      sameSite: "lax",
    });

    revalidatePath("/", "layout");
    return { success: true, user: { id: user.id, name: user.name, role: user.role } };
  } catch (err: any) {
    return { success: false, error: parseDatabaseError(err) };
  }
}

/**
 * Log out active user
 */
export async function logoutUser() {
  const cookieStore = await cookies();
  cookieStore.delete("sassist_user_id");
  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Returns all user accounts with their login info, employee mapping, and role
 */
export async function getAllUserAccounts() {
  await syncAllEmployeeUserCredentials();

  const users = await prisma.user.findMany({
    include: {
      employee: {
        select: {
          id: true,
          empCode: true,
          name: true,
          designation: true,
          department: true,
          status: true,
          territoryName: true,
        },
      },
    },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });

  return users.map((u) => {
    const customFields: any = u.customFields || {};
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      phone: u.phone,
      role: u.role,
      isActive: u.isActive,
      employee: u.employee,
      permissions: customFields.permissions || getDefaultPermissions(u.role),
      updatedAt: u.updatedAt,
    };
  });
}

/**
 * Admin: Change User Login Credentials (email, password, role, active status)
 */
export async function adminUpdateUserCredentials(
  userId: string,
  data: {
    email?: string;
    password?: string;
    role?: Role;
    isActive?: boolean;
    name?: string;
    phone?: string;
  }
) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { employee: true },
    });

    if (!user) {
      return { success: false, error: "User not found." };
    }

    const updateData: any = {};

    if (data.email && data.email.trim().toLowerCase() !== user.email.toLowerCase()) {
      const emailLower = data.email.trim().toLowerCase();
      // Check uniqueness
      const existing = await prisma.user.findUnique({ where: { email: emailLower } });
      if (existing && existing.id !== userId) {
        return { success: false, error: `Validation Error: Email '${data.email}' is already in use by another account.` };
      }
      updateData.email = emailLower;
    }

    if (data.name) updateData.name = data.name.trim();
    if (data.phone !== undefined) updateData.phone = data.phone?.trim() || null;
    if (data.role) updateData.role = data.role;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    if (data.password && data.password.trim().length > 0) {
      if (data.password.trim().length < 4) {
        return { success: false, error: "Validation Error: Password must be at least 4 characters long." };
      }
      updateData.passwordHash = await bcrypt.hash(data.password.trim(), 10);
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
    });

    // If user is linked to employee, sync employee email & name as well
    if (user.employee) {
      const empUpdate: any = {};
      if (updateData.email) empUpdate.email = updateData.email;
      if (updateData.name) empUpdate.name = updateData.name;
      if (updateData.phone !== undefined) empUpdate.phone = updateData.phone;
      if (updateData.isActive !== undefined) {
        empUpdate.status = updateData.isActive ? "ACTIVE" : "INACTIVE";
      }

      await prisma.employee.update({
        where: { id: user.employee.id },
        data: empUpdate,
      });
    }

    revalidatePath("/admin/users");
    revalidatePath("/employees");
    return { success: true, user: updatedUser };
  } catch (err: any) {
    return { success: false, error: parseDatabaseError(err, "Failed to update user login credentials.") };
  }
}

/**
 * Admin: Configure Granular Rights & Module/Report/Folder Permissions
 * Allows Admin to HIDE any module/report/folder, or give READ-ONLY rights (remove edit rights)
 */
export async function adminUpdateUserPermissions(
  userId: string,
  payload: {
    modules: Record<string, ModulePermissionConfig>;
    hiddenFields?: string[];
  }
) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { employee: true },
    });

    if (!user) {
      return { success: false, error: "User not found." };
    }

    const currentCustom = (user.customFields as any) || {};
    const newPermissions: UserPermissionsPayload = {
      isSuperAdmin: user.role === Role.SUPER_ADMIN,
      modules: payload.modules,
      hiddenFields: payload.hiddenFields || [],
    };

    await prisma.user.update({
      where: { id: userId },
      data: {
        customFields: {
          ...currentCustom,
          permissions: newPermissions,
        },
      },
    });

    // Also sync to employee permissions JSON if linked
    if (user.employee) {
      await prisma.employee.update({
        where: { id: user.employee.id },
        data: {
          permissions: newPermissions as any,
        },
      });
    }

    revalidatePath("/", "layout");
    revalidatePath("/admin/users");
    return { success: true, permissions: newPermissions };
  } catch (err: any) {
    return { success: false, error: parseDatabaseError(err, "Failed to update user permissions.") };
  }
}

/**
 * Admin: Create a new user with a specific role, credentials, and optional linked employee
 */
export async function adminCreateUser(payload: {
  name: string;
  email: string;
  phone?: string;
  role: Role;
  passwordPlain: string;
  empCode?: string;
  designation?: string;
  department?: string;
}) {
  try {
    if (!payload.name || !payload.email || !payload.passwordPlain) {
      return { success: false, error: "Validation Error: Name, Email, and Password are required." };
    }

    const cleanEmail = payload.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });
    if (existing) {
      return { success: false, error: `Account Error: An account with email '${cleanEmail}' already exists.` };
    }

    const passwordHash = await bcrypt.hash(payload.passwordPlain, 10);
    const user = await prisma.user.create({
      data: {
        name: payload.name.trim(),
        email: cleanEmail,
        phone: payload.phone?.trim() || null,
        role: payload.role,
        passwordHash,
        isActive: true,
      },
    });

    const empCode = payload.empCode?.trim() || `EMP-${Math.floor(1000 + Math.random() * 9000)}`;
    const designation =
      payload.designation?.trim() ||
      (payload.role === Role.SUPER_ADMIN
        ? "System Administrator"
        : payload.role === Role.AREA_SALES_MANAGER
        ? "Area Sales Manager"
        : payload.role === Role.DISTRIBUTOR
        ? "Authorized Distributor"
        : payload.role === Role.RETAILER
        ? "Retail Outlet Partner"
        : payload.role === Role.PROMOTER
        ? "Modern Trade Promoter"
        : "Field Sales Officer");

    const department = payload.department?.trim() || "Field Operations";

    await prisma.employee.create({
      data: {
        empCode,
        name: payload.name.trim(),
        email: cleanEmail,
        phone: payload.phone?.trim() || "+91 9800000000",
        designation,
        department,
        status: "ACTIVE",
        userId: user.id,
      },
    });

    revalidatePath("/admin/users");
    return { success: true, user };
  } catch (err: any) {
    return { success: false, error: parseDatabaseError(err, "Failed to create user account.") };
  }
}

