# TASK-16 — Página pública del negocio

## Alcance y criterios

- `/{slug}` identifica a la organización sin sesión. La API devuelve nombre, rubro y disponibilidad de reserva. Los slugs inexistentes devuelven 404.
- Servicios muestra su turnero cuando está habilitado y la suscripción está vigente. La identidad del negocio sigue visible sin turnero. Comercio y Alojamiento muestran su identidad y rubro sin consultar reservas.
- Agenda enlaza a la página pública. Los comprobantes enlazan a `/{slug}/gestionar#token`. Los enlaces anteriores conservan su destino y el fragmento privado.
- Reservar rutas de Nuari al crear o editar el slug. Conservar el acceso antiguo ante colisiones preexistentes. Verificar los tres rubros, el aislamiento de datos y la navegación.

## Implementación y verificación

El contrato inicial está en [ADR-010](../architecture/decisions/ADR-010-public-business-page.md). La ficha inicial fue ampliada con publicación explícita y apariencia por [TASK-19](TASK-19-ficha-publica-personalizable.md). Configuración enlaza al slug guardado en todos los rubros. Agenda y comprobantes usan la misma función para construir las rutas. El token de gestión se conserva en memoria al repetir el efecto de React en desarrollo.

- API: 191 pruebas unitarias, typecheck y lint aprobados.
- Web: 33 pruebas focalizadas, typecheck y lint de los archivos afectados aprobados. La suite completa registró 231 aprobadas y 8 fallos de Equipo. El lint global informó errores en Equipo y en el script temporal de su rediseño.
- Chromium con Next en desarrollo y API simulada verificó los tres rubros, Servicios sin publicación, el 404, una colisión simulada, ambas redirecciones y la limpieza del fragmento al abrir la reserva.
- La integración de reservas y Playwright de Agenda requieren `TEST_DATABASE_URL` y `TEST_DIRECT_URL` aisladas. La revisión automática bloqueó la consulta de colisiones en Neon dev por falta de autorización para acceder a datos de organizaciones.
