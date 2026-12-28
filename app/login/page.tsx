import { redirect } from "next/navigation";
import { AuthScreen } from "../../components/auth-screen";
import { getSessionUser } from "../../lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/workspace");
  }
  return <AuthScreen />;
}

