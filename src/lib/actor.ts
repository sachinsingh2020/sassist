"use server";

import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export interface AuthenticatedActor {
  userId: string;
  cmpid: number;
  loginId: string;
  name: string;
  email: string;
  role: string;
}

/**
 * Resolves the currently authenticated user's company ID (cmpid) for multi-tenant scoping.
 * Falls back to 1 only when no session exists (e.g., public/unauthenticated read guard).
 */
export async function getCurrentCmpId(): Promise<number> {
  const cookieStore = await cookies();
  const userId = cookieStore.get("sassist_user_id")?.value;
  if (!userId) return 1;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { cmpid: true },
  });

  return user?.cmpid ?? 1;
}

/**
 * Resolves the currently authenticated user from the session cookie.
 * Never falls back to "System" for user-initiated actions.
 */
export async function getCurrentActor(): Promise<AuthenticatedActor> {
  const cookieStore = await cookies();
  const userId = cookieStore.get("sassist_user_id")?.value;

  if (!userId) {
    throw new Error("Unauthorized: Active user session required to perform this action.");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      employee: {
        select: { empCode: true, name: true },
      },
    },
  });

  if (!user) {
    throw new Error("Unauthorized: Authenticated user account not found.");
  }

  return {
    userId: user.id,
    cmpid: user.cmpid ?? 1,
    loginId: user.employee?.empCode || user.email,
    name: user.employee?.name || user.name,
    email: user.email,
    role: user.role,
  };
}
