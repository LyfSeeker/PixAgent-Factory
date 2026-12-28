import { redirect } from "next/navigation";
import { PixAgentApp } from "../../components/pixagent-app";
import { getSessionUser } from "../../lib/auth";

export const dynamic = "force-dynamic";

export default async function ViewPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  return <PixAgentApp initialUser={user} />;
}
