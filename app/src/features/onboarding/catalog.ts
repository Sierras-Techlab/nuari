export type OnboardingStep = 1 | 2 | 3 | 4;
import type { BusinessType } from "@/lib/api/contracts";
export type { BusinessType } from "@/lib/api/contracts";
export type Plan = "BASIC" | "PRO" | "BUSINESS" | "TOURISM";

export const businessTypes = [
  { id: "SERVICES", name: "Servicios", description: "Barberías, estética, salud, profesionales y negocios con turnos.", color: "bg-[#DDF6E8] text-[#7ED6A5]", badge: "border-[#7ED6A5]/20 bg-[#DDF6E8] text-[#35645D]" },
  { id: "COMMERCE", name: "Comercio", description: "Tiendas físicas y negocios de venta online.", color: "bg-[#E8F0FF] text-[#7EA8F8]", badge: "border-[#7EA8F8]/20 bg-[#E8F0FF] text-[#526B9B]" },
  { id: "HOSPITALITY", name: "Hotelería y turismo", description: "Hoteles, cabañas y otros alojamientos.", color: "bg-[#FFF1E2] text-[#FFB86B]", badge: "border-[#FFB86B]/20 bg-[#FFF1E2] text-[#8A5F33]" },
] as const satisfies ReadonlyArray<{ id: BusinessType; name: string; description: string; color: string; badge: string }>;

export const plans = [
  { id: "BASIC", name: "Básico", description: "Para emprendimientos y negocios pequeños." },
  { id: "PRO", name: "Pro", description: "Para negocios establecidos." },
  { id: "BUSINESS", name: "Business", description: "Para equipos de trabajo más grandes." },
  { id: "TOURISM", name: "Turismo", description: "Para organizaciones de hotelería y turismo." },
] as const satisfies ReadonlyArray<{ id: Plan; name: string; description: string }>;

export function planFeatures(type: BusinessType | null): readonly string[] {
  const common = ["Clientes y equipo", "Configuración del negocio", "Caja manual de demostración"];
  if (type === "SERVICES") return [...common, "Agenda, servicios y profesionales"];
  if (type === "HOSPITALITY") return [...common, "Gestión de estadías pendiente"];
  if (type === "COMMERCE") return [...common, "Productos, pedidos e inventario pendientes"];
  return common;
}

export function isPlanSuggested(type: BusinessType | null, plan: Plan) {
  return type === "HOSPITALITY" ? plan === "TOURISM" : plan !== "TOURISM";
}
