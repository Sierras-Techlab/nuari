const reservedSlugs = [
  "api", "app", "login", "register", "onboarding", "admin", "www", "support", "nuari",
  "forgot-password", "reset-password", "verify-email", "invitacion", "reservar",
];

export function generateSlug(name: string): string {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-").replace(/^-|-$/g, "");
}

export function hasSlugFormat(slug: string): boolean {
  return slug.length >= 3 && slug.length <= 63 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

export function isValidSlug(slug: string): boolean {
  return hasSlugFormat(slug) && !reservedSlugs.includes(slug);
}

export function publicBusinessPath(slug: string): string {
  // Los negocios con un slug anterior a la reserva de rutas conservan su enlace.
  const prefix = reservedSlugs.includes(slug) ? "/reservar" : "";
  return `${prefix}/${encodeURIComponent(slug)}`;
}

export function isValidIdentity(name: string, slug: string): boolean {
  return name.trim().length > 0 && name.trim().length <= 100 && isValidSlug(slug);
}
