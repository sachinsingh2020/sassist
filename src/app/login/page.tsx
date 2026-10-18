import { getDummyRoleUsers } from "@/actions/auth";
import LoginClient from "./LoginClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sign In • SAssist FMCG CRM",
  description: "User Login and Access Authentication",
};

export default async function LoginPage() {
  const sampleUsers = await getDummyRoleUsers();
  return <LoginClient initialSampleUsers={sampleUsers} />;
}

