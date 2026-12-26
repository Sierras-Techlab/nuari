# Documentación de Nuari

Este directorio contiene la fuente de verdad legible para producto, arquitectura y desarrollo. La documentación debe representar el estado vigente del sistema y actualizarse junto con los cambios que describe.

## Producto

- [`product/vision.md`](product/vision.md): problema, propuesta de valor, usuarios y alcance general.
- [`product/mvp.md`](product/mvp.md): objetivo de validación, límites y decisiones pendientes del MVP.
- [`product/glossary.md`](product/glossary.md): vocabulario común del dominio.

## Arquitectura

- [`architecture/overview.md`](architecture/overview.md): arquitectura general y límites desplegables.
- [`architecture/modules.md`](architecture/modules.md): responsabilidades y dependencias de los módulos.
- [`architecture/data-model.md`](architecture/data-model.md): modelo conceptual e invariantes.
- [`architecture/multi-tenancy.md`](architecture/multi-tenancy.md): aislamiento de organizaciones y autorización.
- [`architecture/deployment.md`](architecture/deployment.md): topología y estrategia de despliegue.

### Decisiones arquitectónicas

- [`architecture/decisions/ADR-001-modular-monolith.md`](architecture/decisions/ADR-001-modular-monolith.md)
- [`architecture/decisions/ADR-002-managed-postgresql.md`](architecture/decisions/ADR-002-managed-postgresql.md)
- [`architecture/decisions/ADR-003-tenant-isolation.md`](architecture/decisions/ADR-003-tenant-isolation.md)
- [`architecture/decisions/ADR-004-living-documentation.md`](architecture/decisions/ADR-004-living-documentation.md)
- [`architecture/decisions/ADR-005-custom-authentication.md`](architecture/decisions/ADR-005-custom-authentication.md)
- [`architecture/decisions/ADR-006-same-origin-web-api-transport.md`](architecture/decisions/ADR-006-same-origin-web-api-transport.md)
- [`architecture/decisions/ADR-007-operational-core.md`](architecture/decisions/ADR-007-operational-core.md): decisiones operativas aprobadas y estado de implementación de FEAT-003 B1–B10.
- [`architecture/decisions/ADR-008-scheduling-personalization.md`](architecture/decisions/ADR-008-scheduling-personalization.md): personalización del turnero por organización aprobada; no aprueba el resto de FEAT-004 ni autoriza implementación.
- [`architecture/decisions/ADR-009-scheduling-core-decisions.md`](architecture/decisions/ADR-009-scheduling-core-decisions.md): seis decisiones aprobadas de capacidad, estados, asignación, empleados, público y tiempo/integridad; sin autorización de iniciar B1.
- [ADR-010 — Página pública por organización](architecture/decisions/ADR-010-public-business-page.md) define la ruta común y la publicación por rubro.
- [ADR-011 — Horarios de atención](architecture/decisions/ADR-011-business-hours.md) establece el calendario BUSINESS como fuente única para atención general y su publicación opcional.
- [ADR-012 — Hoteles y habitaciones físicas](architecture/decisions/ADR-012-hospitality-rooms.md) define Hotel, RoomType y Room como entidades tenant-aware y la gestión de tarifas en moneda organizacional.

## Desarrollo

- [`development/setup.md`](development/setup.md): prerrequisitos y puesta en marcha local.
- [`development/testing.md`](development/testing.md): estrategia y comandos de verificación.
- [`development/conventions.md`](development/conventions.md): convenciones de código y colaboración.

## Planes de implementación

- [`tasks/`](tasks/): contratos de implementación y revisión entre agentes.
- [`TASK-09 — FEAT-003`](tasks/TASK-09-feat-003-operational-catalog.md): contrato y cierre del núcleo operativo; B1–B10 completados.
- [`TASK-10 — FEAT-004`](tasks/TASK-10-feat-004-scheduling-availability-appointments.md): personalización y seis principios aprobados; once propuestas de cierre de dominio pendientes de aprobación final, sin iniciar B1.
- [`TASK-11 — Alta inicial de Agenda y publicación del turnero`](tasks/TASK-11-agenda-inicial-y-publicacion-del-turnero.md): configuración de horarios, recuperación de altas, historial y publicación voluntaria.
- [`TASK-12 — Logs estructurados de la API`](tasks/TASK-12-structured-api-logging.md): alcance, implementación y verificación de los registros operativos.
- [`TASK-14 — Experiencia por tipo de negocio y simplificación del Turnero`](tasks/TASK-14-navegacion-y-experiencia-operativa.md) registra la adaptación por rubro, las mejoras operativas y su verificación.
- [`TASK-15 — Rediseño de Clientes`](tasks/TASK-15-redisenio-clientes.md) documenta el directorio, los paneles y la verificación de los tres rubros.
- [TASK-16 — Página pública del negocio](tasks/TASK-16-pagina-publica-del-negocio.md) registra la resolución por slug y la compatibilidad de enlaces.
- [`TASK-17 — Puerto dinámico de la API local`](tasks/TASK-17-puerto-api-local.md) documenta el descubrimiento del puerto en desarrollo.
- [TASK-18 — Rediseño de Equipo](tasks/TASK-18-redisenio-equipo.md) documenta la gestión de accesos, los permisos y el alcance del historial de invitaciones.
- [TASK-19 — Ficha pública personalizable](tasks/TASK-19-ficha-publica-personalizable.md) documenta visibilidad explícita y apariencia persistida por organización.
- [TASK-20 — Reservas y estadías de alojamiento](tasks/TASK-20-reservas-de-alojamiento.md) define reserva pública e interna, asignación de habitación física y ciclo de estadía; depende de TASK-24 y su implementación no inició.
- [TASK-21 — Política de cobro para turnos](tasks/TASK-21-politica-de-cobro-de-turnos.md) define el pago en el local o prepago por defecto del negocio y configurable por servicio; la integración de pasarela queda para una tarea posterior.
- [TASK-22 — Horarios de atención por organización](tasks/TASK-22-horarios-de-atencion.md) implementa la configuración común con excepciones y opt-in de presentación pública, reutilizando el calendario BUSINESS del Turnero.
- [TASK-23 — Carga de imágenes para la ficha pública](tasks/TASK-23-carga-de-imagenes.md) define logo y portada con carga directa a R2 autorizada por la API e integración en Configuración y `/{slug}`; contrato inicial, implementación no iniciada.
- [TASK-24 — Gestión de hoteles y habitaciones](tasks/TASK-24-gestion-de-hoteles-y-habitaciones.md) implementa gestión tenant-aware de hoteles, tipos y habitaciones físicas con API y vista conectada.

- [`superpowers/plans/2026-08-31-npm-root-layout.md`](superpowers/plans/2026-08-31-npm-root-layout.md): migración vigente a `app/` y `api/` como proyectos npm independientes.
- [`superpowers/plans/2026-08-27-project-initialization.md`](superpowers/plans/2026-08-27-project-initialization.md): plan histórico de la inicialización original, reemplazado en su estructura de paquetes.

## Especificaciones

- [`superpowers/specs/2026-08-31-npm-root-layout-design.md`](superpowers/specs/2026-08-31-npm-root-layout-design.md): estructura raíz aprobada y límites de cada proyecto npm.

## Contexto operativo

Los archivos de `.ai/` no sustituyen esta documentación:

- [`.ai/context_snapshot.md`](../.ai/context_snapshot.md): estado breve de la tarea y próximos pasos.
- [`.ai/known_issues.md`](../.ai/known_issues.md): problemas y decisiones abiertas.

## Política de actualización

- Cambios funcionales: actualizar producto, módulos o modelo conceptual según corresponda.
- Cambios estructurales: actualizar arquitectura y registrar un ADR si modifican una decisión relevante.
- Cambios de herramientas o comandos: actualizar desarrollo.
- Finalización de cualquier tarea: actualizar el snapshot y revisar problemas conocidos.
- Si dos documentos se contradicen, se debe resolver la contradicción dentro de la misma tarea que la detectó.
