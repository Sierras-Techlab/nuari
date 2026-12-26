import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isValidSlug } from "@/features/onboarding/slug";
import { PublicBookingManagementScreen } from "@/features/public-booking/public-booking-management-screen";

export const metadata: Metadata = {
  title: "Gestionar reserva | Nuari",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function PublicBookingManagementPage({ params }: PageProps<"/[slug]/gestionar">) {
  const { slug } = await params;
  if (!isValidSlug(slug)) notFound();
  return <PublicBookingManagementScreen key={slug} slug={slug} />;
}
