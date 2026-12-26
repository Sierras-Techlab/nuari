# ADR-010 — Página pública por organización

- Estado: aceptado.
- Fecha: 2026-12-26.

## Decisión

Cada negocio comparte `/{slug}` como dirección pública. El slug identifica a la organización y la API determina su rubro. Así, un comercio puede compartir su página sin asociar su dirección a un flujo de reservas.

`GET /api/public/organizations/:slug` es anónimo, sin caché y limitado por slug. Devuelve nombre, rubro, disponibilidad del turnero, apariencia validada y sólo los campos opcionales publicados por OWNER. La API filtra los datos antes de responder; valores ocultos no aparecen como claves ni valores en el JSON. Los datos opcionales existentes empiezan ocultos. La página se mantiene disponible aunque la suscripción venza o el turnero esté deshabilitado. En Servicios, la API requiere publicación y suscripción vigente para habilitar el turnero. El catálogo aplica además el filtro por servicio.

La configuración de publicación y apariencia vive en columnas JSONB aditivas de `Organization`, con defaults seguros. La apariencia admite sólo colores hexadecimales, fondos y portadas de un conjunto fijo y coordenadas 0–100. La ficha no acepta CSS, HTML ni URLs de portada arbitrarias. Nombre y rubro siempre son públicos; descripción, contacto y ubicación requieren opt-in separado. Sólo OWNER administra publicación y apariencia; los permisos existentes para editar campos de organización se conservan. Servicios integra la ficha en la entrada al turnero; Comercio y Alojamiento muestran la misma ficha informativa sin reservar espacios de catálogo futuro.

Los comprobantes usan `/{slug}/gestionar#token`. La gestión conserva las reglas de [ADR-009](ADR-009-scheduling-core-decisions.md). El navegador retira el fragmento antes de resolver la reserva y conserva el token en memoria.

Las rutas anteriores bajo `/reservar/` redirigen a la dirección pública y a la gestión correspondiente. Los slugs reservados quedan excluidos del alta y la edición. Si un negocio ya usaba uno, conserva la ruta anterior hasta cambiarlo. Al agregar una ruta estática de primer nivel, actualizar las reservas de nombres en web y API.

La implementación inicial y las rutas están en [TASK-16](../../tasks/TASK-16-pagina-publica-del-negocio.md); la ficha personalizable se amplía en [TASK-19](../../tasks/TASK-19-ficha-publica-personalizable.md).
