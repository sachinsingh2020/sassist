import { Prisma } from "@prisma/client";

/**
 * Parses database errors (specifically Prisma unique constraints P2002, foreign keys P2003, etc.)
 * into clear, user-friendly validation error messages.
 */
export function parseDatabaseError(error: any, fallbackMessage = "An unexpected error occurred"): string {
  if (!error) return fallbackMessage;

  // If already a readable string
  if (typeof error === "string") return error;

  // Check Prisma Known Request Errors
  if (error instanceof Prisma.PrismaClientKnownRequestError || error.code) {
    switch (error.code) {
      case "P2002": {
        // Unique constraint failed
        const targets = error.meta?.target;
        let fieldName = "Field";

        if (Array.isArray(targets) && targets.length > 0) {
          const rawField = targets[0];
          fieldName = formatFieldName(rawField);
          return `Validation Error: ${fieldName} already exists. This value must be unique across all records.`;
        } else if (typeof targets === "string") {
          fieldName = formatFieldName(targets);
          return `Validation Error: ${fieldName} already exists. This value must be unique across all records.`;
        }
        return "Validation Error: A unique constraint was violated. A record with this identifier already exists.";
      }

      case "P2003": {
        // Foreign key constraint failed
        const field = error.meta?.field_name || "referenced";
        return `Validation Error: The selected relation (${field}) is invalid or does not exist in the database.`;
      }

      case "P2025": {
        // Record to update or delete not found
        return "Validation Error: The requested record was not found or has already been removed.";
      }

      case "P2000": {
        // Value too long for column
        return "Validation Error: One of the provided field values is too long for the database column.";
      }

      default:
        break;
    }
  }

  // Handle standard Error message
  if (error.message) {
    if (error.message.includes("Unique constraint failed")) {
      const match = error.message.match(/fields:\s*\(`?([^`\)]+)`?\)/i);
      if (match && match[1]) {
        return `Validation Error: ${formatFieldName(match[1])} already exists. Value must be unique.`;
      }
      return "Validation Error: A duplicate record with this unique field already exists.";
    }
    return error.message;
  }

  return fallbackMessage;
}

function formatFieldName(raw: string): string {
  const map: Record<string, string> = {
    empCode: "Employee Code",
    email: "Email address",
    sku: "Product SKU Code",
    code: "Master Code",
    clientCode: "Client Code",
    phone: "Phone number",
    orderNumber: "Order Number",
    name: "Name",
    gstin: "GSTIN number",
  };

  if (map[raw]) return map[raw];

  // Capitalize camelCase or snake_case
  return raw
    .replace(/_/g, " ")
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (str) => str.toUpperCase())
    .trim();
}
