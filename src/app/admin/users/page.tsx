import { getAllUserAccounts, getAuthenticatedUser } from "@/actions/auth";
import UsersAccessClient from "./UsersAccessClient";

export const dynamic = "force-dynamic";

export default async function UsersAccessPage() {
  const [users, authData] = await Promise.all([
    getAllUserAccounts(),
    getAuthenticatedUser(),
  ]);

  return (
    <UsersAccessClient
      initialUsers={JSON.parse(JSON.stringify(users))}
      currentUser={JSON.parse(JSON.stringify(authData.user))}
    />
  );
}
