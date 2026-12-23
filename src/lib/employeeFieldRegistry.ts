export type ValidationType = "DEFAULT" | "EMAIL" | "GMAIL" | "PHONE" | "NUMBER";

export interface EmployeeFieldConfigDTO {
  fieldKey: string;
  label: string;
  category: "CORE" | "DEFAULT" | "AUDIT" | "CUSTOM";
  validationType: ValidationType;
  maxLength: number | null;
  showInCreateForm: boolean;
  requiredOnCreate: boolean;
  formFieldOrder: number;
  dataType?: string;
}

export const DEFAULT_EMPLOYEE_FIELD_REGISTRY: EmployeeFieldConfigDTO[] = [
  { fieldKey: "empCode", label: "Employee ID / Code", category: "CORE", validationType: "DEFAULT", maxLength: 30, showInCreateForm: true, requiredOnCreate: true, formFieldOrder: 1 },
  { fieldKey: "name", label: "Full Name", category: "CORE", validationType: "DEFAULT", maxLength: 100, showInCreateForm: true, requiredOnCreate: true, formFieldOrder: 2 },
  { fieldKey: "email", label: "Email Address", category: "CORE", validationType: "EMAIL", maxLength: 120, showInCreateForm: true, requiredOnCreate: true, formFieldOrder: 3 },
  { fieldKey: "phone", label: "Phone Number", category: "CORE", validationType: "PHONE", maxLength: 20, showInCreateForm: true, requiredOnCreate: true, formFieldOrder: 4 },
  { fieldKey: "designation", label: "Designation", category: "DEFAULT", validationType: "DEFAULT", maxLength: 80, showInCreateForm: true, requiredOnCreate: true, formFieldOrder: 5 },
  { fieldKey: "department", label: "Department", category: "DEFAULT", validationType: "DEFAULT", maxLength: 80, showInCreateForm: true, requiredOnCreate: true, formFieldOrder: 6 },
  { fieldKey: "managerId", label: "Reporting Manager", category: "DEFAULT", validationType: "DEFAULT", maxLength: null, showInCreateForm: true, requiredOnCreate: false, formFieldOrder: 7 },
  { fieldKey: "territoryName", label: "Assigned Territory", category: "DEFAULT", validationType: "DEFAULT", maxLength: 100, showInCreateForm: true, requiredOnCreate: false, formFieldOrder: 8 },
  { fieldKey: "emergencyPhone", label: "Emergency Phone", category: "DEFAULT", validationType: "PHONE", maxLength: 20, showInCreateForm: true, requiredOnCreate: false, formFieldOrder: 9 },
  { fieldKey: "vehicleNumber", label: "Vehicle Number", category: "DEFAULT", validationType: "DEFAULT", maxLength: 30, showInCreateForm: true, requiredOnCreate: false, formFieldOrder: 10 },
  { fieldKey: "status", label: "Status", category: "CORE", validationType: "DEFAULT", maxLength: 20, showInCreateForm: true, requiredOnCreate: true, formFieldOrder: 11 },
  { fieldKey: "effectiveStartDate", label: "Joining / Start Date", category: "DEFAULT", validationType: "DEFAULT", maxLength: null, showInCreateForm: false, requiredOnCreate: false, formFieldOrder: 12 },
  // Audit / System Fields (shown in Metadata Admin, hidden on Create Form by default)
  { fieldKey: "sys_id", label: "System Unique ID", category: "AUDIT", validationType: "DEFAULT", maxLength: null, showInCreateForm: false, requiredOnCreate: false, formFieldOrder: 90 },
  { fieldKey: "sys_createdBy", label: "Created By", category: "AUDIT", validationType: "DEFAULT", maxLength: null, showInCreateForm: false, requiredOnCreate: false, formFieldOrder: 91 },
  { fieldKey: "sys_createdAt", label: "Created Date & Time", category: "AUDIT", validationType: "DEFAULT", maxLength: null, showInCreateForm: false, requiredOnCreate: false, formFieldOrder: 92 },
  { fieldKey: "sys_updatedBy", label: "Edited By (Login ID)", category: "AUDIT", validationType: "DEFAULT", maxLength: null, showInCreateForm: false, requiredOnCreate: false, formFieldOrder: 93 },
  { fieldKey: "sys_modifiedName", label: "Modified Name", category: "AUDIT", validationType: "DEFAULT", maxLength: null, showInCreateForm: false, requiredOnCreate: false, formFieldOrder: 94 },
  { fieldKey: "sys_updatedAt", label: "Modified Date & Time", category: "AUDIT", validationType: "DEFAULT", maxLength: null, showInCreateForm: false, requiredOnCreate: false, formFieldOrder: 95 },
  { fieldKey: "sys_isActive", label: "Record Status / Is Active", category: "AUDIT", validationType: "DEFAULT", maxLength: null, showInCreateForm: false, requiredOnCreate: false, formFieldOrder: 96 },
  { fieldKey: "sys_lastLoginAt", label: "Last Login Date & Time", category: "AUDIT", validationType: "DEFAULT", maxLength: null, showInCreateForm: false, requiredOnCreate: false, formFieldOrder: 97 },
];

/**
 * Shared validation helper enforced on both Frontend forms & Backend APIs / Bulk Importer.
 */
export function validateFieldValue(
  value: any,
  validationType: ValidationType | string,
  maxLength: number | null | undefined,
  label: string,
  isRequired: boolean = false
): string | null {
  const strVal = value !== undefined && value !== null ? String(value).trim() : "";

  if (isRequired && !strVal) {
    return `${label} is required.`;
  }
  if (!strVal) return null;

  if (maxLength && maxLength > 0 && strVal.length > maxLength) {
    return `${label} exceeds maximum length of ${maxLength} characters (got ${strVal.length}).`;
  }

  switch (validationType) {
    case "EMAIL": {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(strVal)) {
        return `${label} must be a valid email address.`;
      }
      break;
    }
    case "GMAIL": {
      const gmailRegex = /^[^\s@]+@gmail\.com$/i;
      if (!gmailRegex.test(strVal)) {
        return `${label} must be a valid @gmail.com address.`;
      }
      break;
    }
    case "PHONE": {
      const digits = strVal.replace(/[\s+\-()]/g, "");
      if (!/^\d{7,15}$/.test(digits)) {
        return `${label} must be a valid phone number (7 to 15 digits).`;
      }
      break;
    }
    case "NUMBER": {
      if (!/^-?\d+(\.\d+)?$/.test(strVal)) {
        return `${label} must be a valid numeric value.`;
      }
      break;
    }
  }

  return null;
}
