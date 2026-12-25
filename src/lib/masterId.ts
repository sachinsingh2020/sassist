/**
 * Multi-Tenant Master ID Helper
 * Pattern: <Master Prefix><cmpid><Auto-Incrementing Number> (NO hyphens/dashes)
 * Examples:
 *   Employee (E), Company 1 -> E11, E12, E13...
 *   Employee (E), Company 2 -> E21, E22, E26...
 *   Client   (C), Company 1 -> C11, C12...
 *   Lead     (L), Company 1 -> L11, L12...
 *   Address  (A), Company 1 -> A11, A12...
 *   Product  (P), Company 1 -> P11, P12...
 *   Scheme   (S), Company 1 -> S11, S12...
 */

export const MASTER_ID_PREFIX = {
  EMPLOYEE: "E",
  CLIENT: "C",
  LEAD: "L",
  ADDRESS: "A",
  PRODUCT: "P",
  SCHEME: "S",
  BEAT: "B",
} as const;

export function formatMasterId(prefix: string, cmpid: number | null | undefined, seq: number): string {
  const safeCmp = cmpid && cmpid > 0 ? cmpid : 1;
  const safeSeq = seq > 0 ? seq : 1;
  return `${prefix}${safeCmp}${safeSeq}`;
}

/**
 * Strips any legacy hyphen (e.g. "1-5" -> "E15") and ensures clean prefix formatting.
 */
export function normalizeMasterIdString(raw: string, prefix: string): string {
  const cleaned = raw.trim().replace(/-/g, "");
  if (!cleaned) return "";
  if (cleaned.toUpperCase().startsWith(prefix.toUpperCase())) {
    return `${prefix.toUpperCase()}${cleaned.slice(prefix.length)}`;
  }
  return `${prefix.toUpperCase()}${cleaned}`;
}

/**
 * Resolves a stable, immutable, hyphen-free display ID for any master record.
 */
export function resolveMasterDisplayId(
  record: Record<string, any> | null | undefined,
  prefix: string,
  fallbackSeq = 1
): string {
  if (!record) return formatMasterId(prefix, 1, fallbackSeq);

  const cmpid = typeof record.cmpid === "number" && record.cmpid > 0 ? record.cmpid : 1;

  if (typeof record.empid === "string" && record.empid.trim()) {
    return normalizeMasterIdString(record.empid, prefix);
  }
  if (typeof record.masterId === "string" && record.masterId.trim()) {
    return normalizeMasterIdString(record.masterId, prefix);
  }
  if (record.customFields && typeof record.customFields === "object") {
    const cfId = (record.customFields as Record<string, any>).masterId;
    if (typeof cfId === "string" && cfId.trim()) {
      return normalizeMasterIdString(cfId, prefix);
    }
  }
  if (typeof record.empSeq === "number" && record.empSeq > 0) {
    return formatMasterId(prefix, cmpid, record.empSeq);
  }

  return formatMasterId(prefix, cmpid, fallbackSeq);
}
