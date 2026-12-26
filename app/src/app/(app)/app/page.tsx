import { AccessError } from "@/features/access/access-error";
import { WorkspaceHome } from "@/features/workspace/workspace-home";
import { guardPage } from "@/lib/auth/server";

export default async function InternalHomePage() {
  const snapshot = await guardPage("app");
  if (!snapshot) return <AccessError />;
  if (!snapshot.access?.businessAllowed) return null;
  return <WorkspaceHome />;
}
