# Audit Changelog — Employee Master, Column Settings, Matte Theme & Master Rights

**Date:** 2026-12-23  
**Scope:** Audit Tracking Fix, Overwrite-Based Column Settings (with Custom Display Names & Drag-and-Drop Order), Missing Report Columns Root Cause Fix, Matte 4-Color Theme, Strict Predefined Master Dropdowns, and Dedicated Rights Management Page.

---

## 1. Audit Fields Fix (`Edited By` / `Modified Name` Showing `"System"`)
- **Root Cause Identified:**
  1. `Employee` table in `prisma/schema.prisma` lacked dedicated `createdBy`, `createdByName`, `modifiedBy`, and `modifiedName` columns, causing UI fallback rendering (`|| "System"`).
  2. Server actions in `src/actions/employee.ts` called `recordAuditLog()` without resolving the authenticated user from the `sassist_user_id` session cookie, causing `actorName` to fall back to `"System Admin"`.
- **Changes Made:**
  - `prisma/schema.prisma`: Added `createdBy`, `createdByName`, `modifiedBy`, `modifiedName` to `Employee`.
  - `src/lib/actor.ts` *(New)*: Added `getCurrentActor()` to resolve the active user's `userId`, `loginId` (`empCode` or `email`), `name`, and `email` from the session cookie (never falling back to `"System"` for user-initiated edits).
  - `src/actions/employee.ts`: Updated `createEmployee`, `updateEmployee`, `toggleEmployeeStatus`, and `markPositionVacant` to persist `createdBy`, `createdByName`, `modifiedBy`, `modifiedName`, and pass real `actorEmail` & `actorName` to `recordAuditLog()`.
  - `src/app/employees/EmployeeClient.tsx`: Updated `sys_createdBy`, `sys_updatedBy`, and `sys_modifiedName` cells & exports to render real user values (`emp.modifiedBy`, `emp.modifiedName`, `emp.createdByName || emp.createdBy`).

---

## 2. Column Settings: Overwrite Model (No Priority Hierarchy) & Enhancements
- **Changes Made:**
  - `src/actions/columnSettings.ts`:
    - Removed priority-order resolution (`User -> Designation -> Global`).
    - Saved configurations for `Global`, each `Designation`, and each `User` are stored independently in `ColumnSettingRule` and are **never deleted or wiped** when saving another scope.
    - Clicking **Save** on any scope immediately **overwrites** active `UserColumnPreference` records for its exact target group:
      - **Save Global** → overwrites all users.
      - **Save Designation-wise** → overwrites only users with that designation.
      - **Save User-wise** → overwrites only that specific user.
  - `src/lib/columnCatalog.ts` & `src/app/admin/column-settings/ColumnSettingsClient.tsx`:
    - Added per-column `displayName` (custom header name) and `order` (position number `1, 2, 3...`).
    - Added HTML5 **Drag-and-Drop** reordering with `GripVertical` handles; dragging automatically syncs `order` numbers, and editing `order` numbers automatically reorders rows.
    - Replaced radio/tab buttons with `<select>` **Dropdowns** for View Type (`Panel` vs `Report`), Target Panel/Report, Scope (`Global`, `Designation-wise`, `User-wise`), and searchable Designation/User selection.
  - `src/app/employees/EmployeeClient.tsx`:
    - Table headers and cells now render in the exact configured `order` with custom `displayName` headers.
    - **Export Staff** (`exportData`) strictly exports only enabled Report columns, in exact `order`, with custom `displayName` headers, while respecting active page filters.

---

## 3. Root Cause Fix: Missing Columns in Report Column Settings
- **Root Cause Identified:**
  - `src/lib/columnCatalog.ts` previously used a static hardcoded list (`EMPLOYEE_MASTER` only) that omitted `Employee Report` (`EMPLOYEE_REPORT`), `Email`, `Effective Start Date`, `Emergency Phone`, and `Vehicle Number` (the latter two were only stored in `FieldDefinition` / `customFields` JSON and were never merged into the catalog).
- **Changes Made:**
  - `prisma/schema.prisma`: Added first-class `emergencyPhone` and `vehicleNumber` fields to `Employee`.
  - `src/lib/columnCatalog.ts`: Added `EMPLOYEE_REPORT` alongside `EMPLOYEE_MASTER` and registered `Territory`, `Emergency Phone`, `Vehicle Number`, `Email`, `Joining / Start Date`, and all System/Audit columns (`System Unique ID`, `Created By`, `Created Date & Time`, `Edited By (Login ID)`, `Modified Name`, `Modified Date & Time`, `Record Status / Is Active`, `Last Login Date & Time`).
  - `src/actions/columnSettings.ts`: Added `getFullCatalogForPanel()` which dynamically merges active `FieldDefinition` records from the database so new custom fields are never silently dropped.

---

## 4. Matte, Low-Glare Eye-Friendly Theme (Max 4 Colors per Mode)
- **Changes Made:**
  - `src/app/globals.css`: Configured CSS variables and matte utility classes:
    - **Light Mode:** Background `#F2F1ED`, Surface/Border `#E9E7E1`, Primary Text `#2C3036`, Muted `#6B7280`, Accent `#4A6B82`.
    - **Dark Mode:** Background `#1E2024`, Surface `#26292E`, Primary Text `#D6D9DE`, Muted `#868E9A`, Accent `#6E94B0`.
  - Applied matte low-glare surfaces and muted status styling across `src/components/AppShell.tsx`, `src/app/employees/EmployeeClient.tsx`, `src/app/admin/column-settings/ColumnSettingsClient.tsx`, `src/components/MasterSelectWithAdd.tsx`, and `src/app/admin/master-rights/MasterRightsClient.tsx`.

---

## 5. Strict Predefined Master Dropdowns & Access Rights Management Page
- **Changes Made:**
  - `prisma/schema.prisma`: Added `designationId` to `Employee` and created `MasterAccessRight` model (`scope`, `targetKey`, `canAddDepartment`, `canAddDesignation`, `canAddTerritory`, `canAddClientType`).
  - `src/actions/employee.ts`: Enforced strict predefined `PicklistOption` validation for `Designation` in both `createEmployee` and `updateEmployee` (rejects free-text/non-existent values).
  - `src/actions/masterRights.ts` *(New)*: Resolves and persists `canAddDepartment`, `canAddDesignation`, `canAddTerritory`, `canAddClientType` per Role, Designation, or User.
  - `src/app/api/master-picklists/route.ts` *(New)*: Server-side `POST` endpoint that checks `getEffectiveMasterRightsForCurrentUser()` and returns **HTTP `403 Forbidden`** for unauthorized users.
  - `src/components/MasterSelectWithAdd.tsx` *(New)*: Strict `<select>` dropdown with permission-gated `+ Add New` inline popover that saves to DB, refreshes options, and auto-selects the new item without clearing the form.
  - `src/app/admin/master-rights/page.tsx` & `MasterRightsClient.tsx` *(New)*: Dedicated **Access & Master Rights** admin page using dropdown selectors and matte toggles.
  - `src/lib/permissions.ts` & `src/components/Sidebar.tsx`: Registered `/admin/master-rights` in system modules and sidebar navigation.
