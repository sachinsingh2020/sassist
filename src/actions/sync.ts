"use server";

import { revalidatePath } from "next/cache";

/**
 * Global Sync: Clears Next.js server cache across ALL pages and layouts in the application
 * so every module reflects the latest database state, permissions, column settings, and KPIs.
 */
export async function syncAllPagesGlobally() {
  revalidatePath("/", "layout");
  return { success: true, syncedAt: new Date().toISOString() };
}
