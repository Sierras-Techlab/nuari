import { notFound } from "next/navigation";
import type { PublicBusinessDTO } from "@/lib/api/contracts";
import { getInternalApiOrigin } from "@/lib/api/internal-origin";
import { PublicBookingScreen } from "@/features/public-booking/public-booking-screen";
import { PublicBusinessCard } from "./public-business-card";

export async function PublicBusinessPage({ slug }: { slug: string }) {
  const response = await fetch(`${getInternalApiOrigin()}/api/public/organizations/${encodeURIComponent(slug)}`, {
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error("No pudimos cargar la página del negocio.");
  const business: PublicBusinessDTO = await response.json();
  return <PublicBusinessCard business={business}>
    {business.businessType === "SERVICES" && business.bookingAvailable ? <PublicBookingScreen key={slug} slug={slug} /> : null}
  </PublicBusinessCard>;
}
