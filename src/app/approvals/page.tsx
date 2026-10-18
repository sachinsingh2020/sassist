import {
  getApprovalRequests,
  getApprovalHierarchyRules,
  getUserNotifications,
} from "@/actions/approvals";
import { getEmployees } from "@/actions/employee";
import ApprovalsClient from "./ApprovalsClient";

export const dynamic = "force-dynamic";

export default async function ApprovalsPage() {
  const [requests, rules, notifications, employees] = await Promise.all([
    getApprovalRequests("ALL"),
    getApprovalHierarchyRules(),
    getUserNotifications(),
    getEmployees(),
  ]);

  return (
    <ApprovalsClient
      initialRequests={JSON.parse(JSON.stringify(requests))}
      initialRules={JSON.parse(JSON.stringify(rules))}
      initialNotifications={JSON.parse(JSON.stringify(notifications))}
      employeesList={JSON.parse(JSON.stringify(employees))}
    />
  );
}
