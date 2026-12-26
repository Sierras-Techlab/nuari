import type { Metadata } from "next";

import { notFound, redirect } from "next/navigation";
import { hasSlugFormat, isValidSlug, publicBusinessPath } from "@/features/onboarding/slug";
import { PublicBusinessPage } from "@/features/public-business/public-business-page";

export const metadata: Metadata = {
  title: "Negocio | Nuari",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function PublicBookingPage({ params }: PageProps<"/reservar/[slug]">) {
  const { slug } = await params;
  if (!hasSlugFormat(slug)) notFound();
  if (isValidSlug(slug)) redirect(publicBusinessPath(slug));
  return <PublicBusinessPage slug={slug} />;
}
