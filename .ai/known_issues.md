# Problemas conocidos y decisiones abiertas

- Actualizado: 2026-12-27

## Despliegue

Vercel Services está configurado en `vercel.json` para Next.js y NestJS. Production tiene los cuatro secretos distintos de seguridad, `TRUSTED_PROXY_CIDRS` explícito y `WEB_ORIGIN=https://nuari-nine.vercel.app`. El deployment `dpl_APqHhBzZd5bJXizsY6su4KoqibiC` (commit `e2f11fe`) está Ready, pero `/api/health` sigue con 500 `INTERNAL_FUNCTION_INVOCATION_FAILED`; los requests web a `/`, `/login` y `/register` responden 200. El dashboard muestra la función `api` esperando respuesta y no registra salida de runtime para ella. El código ya declara Express y envuelve las importaciones/inicialización con respuesta 503 de respaldo, pero ese handler no está llegando a responder en producción. En local, Nest inicia con variables de producción válidas. Falta identificar el fallo de invocación en Vercel y luego verificar API, autenticación, CSRF, cookies y Neon. Request reciente: `dhz47-1798408885420-63f380c4f23b`.

## Decisiones de producto abiertas

### Historial de invitaciones de Equipo

La API solo lista invitaciones vigentes. [TASK-18](../docs/tasks/TASK-18-redisenio-equipo.md) conserva los vencimientos y cancelaciones observados durante la visita. Para consultar estados anteriores o recuperarlos tras recargar, falta definir un contrato de historial.

### Experiencia por tipo de negocio

La ficha pública común cubre identidad, contacto, ubicación, apariencia y, con opt-in, horarios del calendario BUSINESS según [TASK-19](../docs/tasks/TASK-19-ficha-publica-personalizable.md) y [TASK-22](../docs/tasks/TASK-22-horarios-de-atencion.md). TASK-24 implementa el catálogo interno de hoteles, tipos y unidades físicas; la migración ya está desplegada en Neon dev y falta integración PostgreSQL aislada. TASK-20 sigue pendiente para reservas públicas/internas, asignación e historia de estadías. “Reservada” y “Ocupada” deben derivarse de reservas/estadías; el responsable se toma del cliente vinculado, según el contrato actualizado de TASK-20. Los permisos operativos de EMPLOYEE para alojamiento y la política de retención de datos de huéspedes siguen pendientes. Comercio sigue sin catálogo operativo. La consulta de colisiones de slugs en dev quedó bloqueada por la revisión automática. Los enlaces anteriores de los nombres reservados siguen disponibles según [ADR-010](../docs/architecture/decisions/ADR-010-public-business-page.md).

La política de cobro de turnos está definida inicialmente en [TASK-21](../docs/tasks/TASK-21-politica-de-cobro-de-turnos.md): default por negocio y override por servicio, con pago local o prepago cuando haya pasarela. Mercado Pago y cualquier captura real siguen fuera de ese contrato y requieren tarea propia.

La carga de logo y portada para la ficha pública está definida como contrato inicial en [TASK-23](../docs/tasks/TASK-23-carga-de-imagenes.md): API NestJS autoriza cargas directas a R2 mediante URL S3 firmada. No hay implementación ni configuración de bucket todavía; no se deben incorporar URLs arbitrarias ni imágenes de otras entidades dentro de ese alcance.

La [TASK-14](../docs/tasks/TASK-14-navegacion-y-experiencia-operativa.md) adapta navegación, textos y acciones al tipo de organización y simplifica Agenda, Profesionales y Servicios. TASK-20 define la etapa de reservas y estadías de alojamiento, precedida por TASK-24; Productos, Pedidos e Inventario de Comercio siguen pendientes. Falta ejecutar los recorridos Playwright de Agenda y catálogo actualizados en [TASK-15](../docs/tasks/TASK-15-redisenio-clientes.md) contra una base de pruebas aislada.

### Negocio piloto del MVP

Se eligieron barberías y negocios de servicios similares como segmento inicial de exploración. Todavía falta seleccionar un negocio piloto concreto y confirmar con él si la agenda de turnos es el registro manual que conviene reemplazar primero.

### Flujo y métrica de validación

El objetivo general es reemplazar un registro manual o Excel, pero todavía no se definieron el flujo exacto, el período de prueba ni la métrica cuantitativa de éxito.

### Persistencia del Turnero

Caja conserva datos operativos locales que se reinician al recargar. `/app/agenda` usa reservas, disponibilidad, calendarios y catálogos reales; B8a está implementada y espera revisión visual/manual. B8b incluye `/[slug]`, comprobante y la interfaz `/[slug]/gestionar` integrada con el HTML Gemini aprobado. B8b espera revisión visual/manual del usuario; sus pruebas de integración pasaron en PostgreSQL local aislado. B9 no fue iniciado. `/app/equipo` administra accesos. No hay fuente local Satoshi; el diseño usa Satoshi cuando está instalada y Manrope como fallback, sin CDN. Antes de usar datos de terceros falta cerrar la política de retención.

### Alcance funcional del Turnero

Agenda ya consume persistencia API conforme a B8a; Caja conserva demostración local. Clientes, Servicios y Profesionales también consumen persistencia API. Equipo administra miembros con acceso real según TASK-08. [TASK-09 — FEAT-003](../docs/tasks/TASK-09-feat-003-operational-catalog.md) define el núcleo persistente de clientes, catálogo y personal. FEAT-003 B1–B10 cubren esquema, permisos, APIs, pantallas y validación cruzada focalizada. FEAT-004 B1–B8a incluyen persistencia, configuración/calendarios, disponibilidad, ciclo de vida, gestión pública disponible en API y Agenda administrativa. B8b incluye el turnero público, el comprobante y Gestión de Reserva basada en el diseño Gemini aprobado; falta su revisión visual/manual. Las pruebas de gestión pública pasaron en PostgreSQL local aislado. B9 no se inició. Caja no equivale a ventas o pagos. La lista de espera, hotelería y reservas por recursos requieren definiciones posteriores. El piloto y su métrica siguen pendientes.

En turnos, las fichas de Clientes se vinculan por Customer ID y la reserva pública crea un Guest Customer separado, sin fusión automática; la integración pasó con `test/public-booking.integration-spec.ts` en PostgreSQL local aislado. Para alojamiento, TASK-20 define que el responsable de una reserva pública se crea o vincula como Customer de la organización, aplicando las reglas de duplicados existentes.

### Planificación de FEAT-004

El usuario aprobó las once reglas y precisiones E1–E5 de [TASK-10](../docs/tasks/TASK-10-feat-004-scheduling-availability-appointments.md), registradas en [ADR-008](../docs/architecture/decisions/ADR-008-scheduling-personalization.md) y [ADR-009](../docs/architecture/decisions/ADR-009-scheduling-core-decisions.md). B1 está aplicado y verificado en Neon Feat10 aislada, y su migración también está aplicada en Neon dev (`ep-shiny-firefly-b6z1ay37`); `migrate deploy` confirmó que ambas están al día. En dev se regeneró Prisma Client y pasaron typecheck, lint y pruebas unitarias focalizadas de scheduling (29/29); no se ejecutaron pruebas con fixtures contra dev. B2–B7 están implementados; B8a está implementada y espera revisión. B8b incluye el turnero, comprobante, contratos técnicos de gestión e interfaz `/[slug]/gestionar` integrada al HTML Gemini aprobado. Las verificaciones focalizadas frontend (30/30 tests), typecheck y ESLint de los archivos tocados pasan. Queda pendiente la revisión visual/manual de B8b La gestión pública se verificó con PostgreSQL local aislado. B9 sigue pendiente. El archivo TASK-10 conserva su texto histórico porque el usuario pidió no modificarlo; snapshot y ADRs reflejan la situación actual. Neon producción no se tocó para FEAT-004. Piloto/métrica y política de retención/privacidad siguen pendientes antes de validar MVP o usar datos de terceros. El borrador antiguo PROPOSAL-appointments-persistence queda sustituido por TASK-09/TASK-10.

### Dependencias futuras por empleado

TASK-09 sección 4.5 documenta la dirección aprobada para ventas/servicios desde móviles, fichaje y estadísticas opcionales por organización, capacidades configurables sin elevar EMPLOYEE a ADMIN y ejecutante separado del actor de carga. No se implementan en FEAT-003. Ventas, asistencia y reportes deberán definir configuración, acceso propio/equipo, registro por terceros, métricas, privacidad y correcciones. Ya están aprobadas notas internas para OWNER/ADMIN, archivo lógico sin perder historial y privacidad del personal con datos básicos visibles y sensibles sólo OWNER/ADMIN. Archivo/reactivación está aprobado sólo para OWNER/ADMIN; EMPLOYEE no modifica el estado.

### Detalles restantes de FEAT-003

La tabla de producto cerró duplicados con advertencia por correo/teléfono sin bloqueo, duración entera 5–720, configuración de profesional por servicio y sección operativa independiente conservando rutas de Clientes/Servicios. No reabrir esas decisiones. El cierre técnico también define modos y default condicional, IN_PERSON inicial con remoto futuro, /app/profesionales con etiqueta Profesionales y /app/equipo para accesos, archivo OWNER/ADMIN y política monetaria. No reabrirlos. FEAT-003 B1–B10 están implementados; piloto, métrica y retención siguen abiertos. Las APIs operativas aplican la matriz B2. La pantalla Profesionales muestra habilitaciones en la ficha; las modificaciones se hacen desde el detalle de Servicios. No se hizo revisión manual de diseño Canvas en desktop/móvil ni despliegue desde cero; esos límites constan en TASK-09.

### Promesas de la landing antes del piloto

La landing muestra capacidades, planes con importes concretos y un selector mensual/anual sin comportamiento. Registro, login, onboarding y la prueba de 14 días ya están conectados al backend; antes de publicar la página como oferta comercial, alinear capacidades, precios y llamadas a la acción con el alcance aprobado y el estado real del producto. Los textos de Términos y Política de Privacidad del formulario de registro tampoco enlazan documentos.

## Decisiones técnicas abiertas

### Captura y retención de logs operativos

La API emite logs JSON por la salida estándar. El proveedor de despliegue sigue pendiente y deberá definir captura, acceso y retención antes de operar con datos reales. Detalle en [la guía de logs](../docs/development/setup.md#logs-de-la-api).

### Preparación de Agenda desde una organización nueva

La [TASK-11](../docs/tasks/TASK-11-agenda-inicial-y-publicacion-del-turnero.md) corrige las pruebas de acceso, la configuración semanal, la recuperación de altas, la visibilidad del historial y la publicación por servicio y negocio. Los resultados de verificación están registrados en la tarea. La revisión visual/manual de B8b sigue pendiente.

### Credenciales y ambiente Neon

La conexión a Neon dev, configuración pooled/direct y migraciones de FEAT-001/FEAT-002 fueron ejecutadas y verificadas en sus tareas. FEAT-004 B1 también está migrada en dev; la última conexión local de `api/.env` usa `ep-shiny-firefly-b6z1ay37` (runtime pooled y Prisma CLI direct). No asumir que la base de desarrollo representa producción; antes de un despliegue, confirmar el proyecto, región, credenciales y procedimiento de migración del ambiente destino.

### Advisory de Prisma CLI

El lockfile de `api/` reporta 4 vulnerabilidades altas de tooling (`deepmerge-ts` y `mysql2` transitivas de Prisma CLI). Afectan desarrollo/configuración y npm sólo propone bajar a Prisma 6.19.3 como corrección automática, incompatible con la decisión vigente de Prisma 7. El árbol productivo excluyendo desarrollo y peers opcionales devuelve 0 vulnerabilidades con `npm audit --omit=dev --omit=optional`.

Revisar este advisory al actualizar Prisma. No usar `npm audit fix --force` sin evaluar la migración de versión mayor.

### Runtime de la API

Se acordó desplegar NestJS como proceso o contenedor, pero no se eligió entre VPS y plataforma administrada.

### Autenticación

FEAT-001 y FEAT-002 se cerraron el 2026-10-14 después de validar manualmente los flujos principales. El reenvío usa la infraestructura existente, pero el dispatcher en memoria no garantiza entrega final, rebotes ni reintentos durables; evaluar transporte durable/outbox si la operación lo requiere. La validación manual no sustituye una verificación de correo real, cookies, proxy y transporte en staging antes de publicar.

### Auditoría de dependencias TASK-07

El 2026-10-12 `npm audit` de `app/` reportó seis vulnerabilidades, incluida una crítica en Next.js 16.3.3 (fix indicado por npm fuera de la versión fijada) y advisories altas transitivas; la actualización a Next 16.4.0 no pudo instalarse porque Windows devolvió `EBUSY` al copiar el binario SWC. `npm audit` de `api/` mantiene cuatro advisories altas en tooling Prisma 7 (`deepmerge-ts`/`mysql2`); `npm audit --omit=dev --omit=optional` sí reporta cero vulnerabilidades. No usar `npm audit fix --force` ni bajar Prisma: resolver con versiones compatibles, instalador desbloqueado y verificación de builds antes de publicar.

### Política monetaria y temporal

Están aprobados Decimal(12,2), ausencia de conversión automática, confirmación de todo cambio monetario efectivo y bloqueo ante importes persistidos hasta una migración explícita, incluso vía country y con precios cero/inactivos. B4 implementa `confirmCurrencyChange`, sincronización transaccional de metadata en servicios sin precio y locks ante alta/primer precio concurrentes. Configuración solicita confirmación antes del cambio monetario; cuando hay importes, mantiene el formulario y explica que falta una migración explícita. Ventas y pagos deberán definir además redondeo de totales, impuestos y condiciones históricas; no quedan resueltos por el catálogo. Hoy el filtro inicial de Caja usa la fecha local del navegador y cada movimiento manual exige una fecha explícita; al conectarlo a la API, la jornada debe seguir la zona horaria definida para la organización.

### Row-Level Security

RLS queda pospuesto hasta validar su interacción con Prisma, pooling y roles de PostgreSQL. La primera implementación no puede depender de RLS para corregir consultas sin tenant context.

## Herramientas pospuestas

### Graphify

No se instaló durante la inicialización. Se evaluará cuando el tamaño y las dependencias hagan repetitiva la exploración. Sus artefactos generados no serán fuente canónica.

### Prisma 8

La base utiliza Prisma 7. La siguiente versión mayor se evaluará por separado después de estabilizar el primer flujo con generación, adaptador PostgreSQL y migraciones.

## Riesgos a vigilar

- Documentación que no se actualice junto con el código.
- Reglas de negocio duplicadas entre frontend y API.
- Filtrado multi-tenant aplicado de manera inconsistente.
- Incorporación prematura de módulos fuera del flujo piloto.
- Dependencias externas añadidas antes de contar con un caso de uso aprobado.
