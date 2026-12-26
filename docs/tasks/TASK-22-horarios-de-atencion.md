# TASK-22 — Horarios de atención por organización

## Objetivo y estado

Ofrecer una configuración común de los días y franjas en que un negocio atiende, administrada por OWNER/ADMIN y visible en la ficha pública cuando el negocio lo habilita. La estructura semanal y las excepciones se comparten entre rubros; las reglas que usan esos horarios dependen de cada capacidad.

**Estado:** implementación aplicada y verificada con suites focalizadas; migración correctiva aplicada en Neon dev y estado Prisma al día. E2E y pruebas de integración PostgreSQL no ejecutadas. La implementación reutiliza el calendario BUSINESS del Turnero y no convierte el horario de atención en disponibilidad reservable.

## Contexto y límite de dominio

- FEAT-004 ya tiene calendarios BUSINESS y STAFF, ventanas semanales, overrides y ausencias. BUSINESS participa en disponibilidad de turnos y debe seguir siendo la autoridad de esa capacidad. La implementación debe reutilizarlo o documentar una migración coherente; nunca mantener dos configuraciones editables que puedan contradecirse.
- El horario general de atención describe cuándo el negocio recibe o atiende personas. No prueba por sí solo que un servicio, profesional, habitación, producto o pedido esté disponible.
- La ficha pública por organización ya existe y hoy no muestra horarios comerciales.
- Hotelería necesita además horarios propios de cada propiedad, como check-in/check-out, definidos en TASK-20. No se sustituyen con el horario general de la organización.
- Comercio puede mostrar cuándo atiende el local. Disponibilidad de inventario, retiro, entrega y checkout no queda definida por esta tarea.

## Alcance

- Definir y mantener por organización un horario semanal local con uno o más intervalos por día y días cerrados explícitos.
- Permitir excepciones fechadas para cierres o franjas especiales. Las excepciones reemplazan el horario semanal de esa fecha y no alteran reservas existentes.
- Usar la zona IANA de la organización para presentar y validar fechas y horas. Rechazar intervalos inválidos, solapados o vacíos y tratar correctamente cambios de horario estacional.
- OWNER/ADMIN puede consultar y editar la configuración; EMPLOYEE puede consultarla para operar. Validar membresía, rol, tenant y versión en API.
- Permitir mostrar u ocultar el horario de atención en la ficha pública de la organización. La visibilidad pública no habilita reservas ni expone calendarios internos o ausencias del personal.
- En organizaciones con Turnero, definir explícitamente la relación con el calendario BUSINESS existente. Una única fuente editable debe alimentar la configuración común y la disponibilidad de turnos, o la tarea debe dejar documentada una separación deliberada con sus reglas de sincronización.
- Adaptar rótulos y presentación por rubro sin duplicar la forma de registrar la semana: por ejemplo, “Horario de atención” para el local y “Atención al público” cuando aplique.

## Fuera de alcance

Calendarios de profesionales, asignación de turnos, disponibilidad de habitaciones, check-in/check-out, inventario y horarios de entrega/retiro, sucursales, feriados nacionales precargados, reservas, citas, pedidos, fichaje, control de asistencia y notificaciones.

## Criterios de aceptación

| ID | Resultado verificable |
| --- | --- |
| AC1 | OWNER/ADMIN puede configurar intervalos semanales y días cerrados desde Configuración. Puede representar más de una franja en un día. EMPLOYEE consulta el resultado sin poder editarlo. |
| AC2 | Una excepción fechada puede cerrar el negocio o reemplazar sus franjas por horarios especiales. Al llegar la fecha, se aplica según la zona IANA de la organización; al terminar, vuelve a regir el patrón semanal. |
| AC3 | La API valida formato, orden, límites y solapamientos, aplica tenant y permisos, y evita sobrescrituras concurrentes mediante versión/ETag. Un error conserva el borrador del usuario. |
| AC4 | El horario público aparece sólo cuando la organización habilita su visibilidad. La respuesta contiene únicamente franjas de atención y zona horaria, no calendarios de personal, reservas, contactos privados ni datos de otros tenants. |
| AC5 | En una organización de servicios, cambiar el horario que alimenta disponibilidad no deja reservas confirmadas fuera de las reglas sin resolución. Se conserva la conducta de conflictos aprobada en TASK-10/TASK-11 y no se implementa una segunda fuente editable. |
| AC6 | En Alojamiento, las franjas generales no reemplazan ni cambian horarios por propiedad de check-in/check-out. En Comercio, las franjas no se presentan como disponibilidad o promesa de despacho/entrega. |
| AC7 | Los tres rubros muestran configuración y ficha pública coherentes, con estados sin horario, cerrado y excepción especial distinguibles. Escritorio, móvil y teclado permiten consultar y editar según rol. |
| AC8 | Pruebas cubren zona horaria, cambios estacionales, validación de intervalos, excepciones, concurrencia, permisos, aislamiento tenant y presentación por rubro; typecheck, lint y recorridos relevantes pasan. |

## Dependencias y documentación

El diseño se contrastó con `AvailabilityModule`, el calendario BUSINESS de FEAT-004, Configuración y la ficha pública. ADR-011 registra el calendario BUSINESS como fuente común; no se requiere una migración.

Al implementar, actualizar modelo conceptual, módulos, contratos API, ficha pública y configuración; actualizar ADR si se adopta una decisión de dominio/arquitectura, además de esta tarea, `.ai/context_snapshot.md` y `.ai/known_issues.md`. Verificar el diff contra AC1–AC8.

## Decisión de implementación

`BookingCalendar(kind=BUSINESS)` es la única fuente editable para las franjas generales de atención. Sus ventanas semanales y `CalendarDayOverride` alimentan tanto el Turnero como la presentación pública; las ausencias BUSINESS siguen siendo internas y no se publican. La configuración existente de Agenda edita el patrón semanal y también excepciones fechadas. Se conserva el versionado del calendario y la API rechaza cambios que dejen reservas futuras incompatibles.

La visibilidad se almacena en el campo JSON existente `Organization.publicFields.hours`, desactivada por defecto. La ficha pública consulta exclusivamente el calendario BUSINESS y devuelve sólo zona horaria, franjas semanales y excepciones desde la fecha local actual. Se agregó una migración correctiva para alinear el `CHECK` de weekday persistido con la numeración ISO 1–7 que ya usan DTO, motor y cliente.

## Implementación

- Configuración presenta los horarios para los tres rubros con patrón semanal y excepciones de cierre o franjas especiales. Agenda de Servicios conserva el editor versionado del mismo calendario BUSINESS. OWNER/ADMIN edita; EMPLOYEE puede consultar.
- La ficha pública muestra las franjas sólo tras opt-in de OWNER. Indica días cerrados, ausencia de patrón y excepciones, e incluye la zona IANA. En Comercio usa “Horario de atención”; en los otros rubros, “Atención al público”.
- La reserva sigue calculándose con BUSINESS y STAFF conforme a TASK-10/TASK-11. En Alojamiento y Comercio la ficha no presenta las franjas como disponibilidad de habitaciones, stock, retiro, entrega ni despacho.
- La migración `20261226194500_calendar_weekday_iso_range` cambia el rango de weekday de 0–6 a 1–7. El campo JSON de visibilidad sigue siendo existente y el valor omitido equivale a oculto.

## Resultados de verificación

- API: `npx vitest run src/organizations/organizations.service.spec.ts` — 43/43; `npm run typecheck` y `npm run lint` — PASS.
- API calendario: `npx vitest run src/availability/calendar.service.spec.ts` — 4/4; incluye persistencia de weekday 7. La migración se aplicó en Neon dev (`ep-shiny-firefly-b6z1ay37`) y `npx prisma migrate status` confirmó el esquema al día. Integración PostgreSQL de constraints no ejecutada.
- Web: `npx vitest run src/features/appointments/agenda-settings.test.tsx src/features/public-business/public-business-page.test.tsx src/features/workspace/organization-settings-screen.test.tsx` — 15/15; `npm run typecheck` y `npm run lint` — PASS.
- No se ejecutó E2E ni pruebas de integración con PostgreSQL para esta tarea. El comportamiento transaccional de conflictos continúa cubierto por las pruebas y reglas de disponibilidad existentes de TASK-10/TASK-11.
