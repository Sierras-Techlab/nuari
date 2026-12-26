import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { hasSlugFormat, isValidSlug, publicBusinessPath } from "@/features/onboarding/slug";

import { PublicBookingManagementScreen } from "@/features/public-booking/public-booking-management-screen";

export const metadata: Metadata = {
  title: "Gestionar reserva | Nuari",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function PublicBookingManagementPage({ params }: PageProps<"/reservar/[slug]/gestionar">) {
  const { slug } = await params;
  if (!hasSlugFormat(slug)) notFound();
  if (isValidSlug(slug)) redirect(`${publicBusinessPath(slug)}/gestionar`);
  return <PublicBookingManagementScreen key={slug} slug={slug} />;
}
