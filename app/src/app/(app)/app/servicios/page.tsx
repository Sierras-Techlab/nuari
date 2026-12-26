import type { Metadata } from "next";

import { ServicesScreen } from "@/features/workspace/services-screen";
import { guardBusinessSection } from "@/lib/auth/business-section";
import { AccessError } from "@/features/access/access-error";

export const metadata: Metadata = { title: "Servicios | Nuari", description: "Catálogo de servicios de tu negocio." };

export default async function ServicesPage() { if (!await guardBusinessSection("/app/servicios")) return <AccessError />; return <ServicesScreen />; }
