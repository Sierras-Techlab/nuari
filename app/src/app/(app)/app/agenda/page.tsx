import type { Metadata } from "next";

import { AgendaScreen } from "@/features/appointments/agenda-screen";
import { guardBusinessSection } from "@/lib/auth/business-section";
import { AccessError } from "@/features/access/access-error";

export const metadata: Metadata = {
  title: "Agenda de turnos | Nuari",
  description: "Consultá y gestioná los turnos de tu negocio.",
};

export default async function AgendaPage() {
  if (!await guardBusinessSection("/app/agenda")) return <AccessError />;
  return <AgendaScreen />;
}
