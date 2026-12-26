import "server-only";
import { redirect } from "next/navigation";
import { isBusinessRouteAllowed } from "@/features/business-experience";
import { guardPage } from "./server";

export async function guardBusinessSection(pathname: string) {
  const snapshot = await guardPage("business");
  if (!snapshot) return null;
  const member = snapshot.memberships.find((item) => item.organization.id === snapshot.activeOrganizationId);
  const organization = member?.organization;
  if (!organization || !member || !isBusinessRouteAllowed(organization.businessType, pathname, member.role)) redirect("/app");
  return snapshot;
}
