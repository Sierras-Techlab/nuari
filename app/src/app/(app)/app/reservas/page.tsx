import type { Metadata } from "next";
import { AccessError } from "@/features/access/access-error";
import { HotelsScreen } from "@/features/hospitality/hotels-screen";
import { guardBusinessSection } from "@/lib/auth/business-section";

export const metadata: Metadata = { title: "Hoteles y habitaciones | Nuari" };

export default async function ReservationsPage() {
  if (!await guardBusinessSection("/app/reservas")) return <AccessError />;
  return <HotelsScreen />;
}
