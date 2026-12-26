import type { BusinessType, OrganizationRole } from "@/lib/api/contracts";

export const businessNames: Record<BusinessType, string> = {
  SERVICES: "Servicios",
  COMMERCE: "Comercio",
  HOSPITALITY: "Hotelería y turismo",
};

type Section = "home" | "agenda" | "services" | "staff" | "reservations" | "clients" | "cash" | "team" | "settings";

export const workspaceSections: Record<Section, { href: string; label: string; description: string }> = {
  home: { href: "/app", label: "Inicio", description: "Accedé a las herramientas de tu negocio." },
  agenda: { href: "/app/agenda", label: "Agenda", description: "Consultá el calendario y registrá turnos." },
  services: { href: "/app/servicios", label: "Servicios", description: "Administrá el catálogo, precios y duraciones." },
  staff: { href: "/app/profesionales", label: "Profesionales", description: "Consultá las fichas y sus servicios habilitados." },
  reservations: { href: "/app/reservas", label: "Hoteles", description: "Administrá hoteles y habitaciones." },
  clients: { href: "/app/clientes", label: "Clientes", description: "Consultá y actualizá sus datos de contacto." },
  cash: { href: "/app/caja", label: "Caja", description: "Consultá los movimientos manuales de caja." },
  team: { href: "/app/equipo", label: "Equipo", description: "Administrá las cuentas con acceso al negocio." },
  settings: { href: "/app/configuracion", label: "Configuración", description: "Actualizá los datos y preferencias del negocio." },
};

const operationSections: Record<BusinessType, readonly Section[]> = {
  SERVICES: ["agenda", "services", "staff"],
  HOSPITALITY: ["reservations"],
  COMMERCE: [],
};

export const commonSections: readonly Section[] = ["clients", "cash", "team", "settings"];

export const businessExperience = {
  SERVICES: { heading: "Servicios con turnos", description: "Organizá los turnos, servicios y profesionales de tu negocio.", primary: "agenda" as Section, action: "Abrir agenda", pending: [] as string[] },
  HOSPITALITY: { heading: "Hotelería y turismo", description: "Organizá tus hoteles, habitaciones y la operación de alojamiento.", primary: "reservations" as Section, action: "Gestionar hoteles", pending: ["Reservas, estadías, entradas y salidas"] },
  COMMERCE: { heading: "Comercio", description: "Consultá tus clientes y organizá el acceso de tu equipo.", primary: "clients" as Section, action: "Abrir clientes", pending: ["Productos", "Pedidos", "Inventario"] },
} satisfies Record<BusinessType, { heading: string; description: string; primary: Section; action: string; pending: string[] }>;

export function sectionsFor(type: BusinessType, role?: OrganizationRole) {
  const operation = type === "HOSPITALITY" && role === "EMPLOYEE"
    ? operationSections[type].filter(section => section !== "reservations")
    : operationSections[type];
  return { operation, common: commonSections };
}

export function isBusinessRouteAllowed(type: BusinessType, pathname: string, role?: OrganizationRole) {
  const operation = ["agenda", "services", "staff", "reservations"] as const;
  const section = operation.find((key) => pathname === workspaceSections[key].href || pathname.startsWith(`${workspaceSections[key].href}/`));
  return !section || sectionsFor(type, role).operation.includes(section);
}
