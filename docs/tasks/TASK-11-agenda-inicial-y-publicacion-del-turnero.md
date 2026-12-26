# TASK-11 — Alta inicial de Agenda y publicación del turnero

**Estado:** implementada y verificada técnicamente con datos sintéticos y PostgreSQL local aislado.

## Objetivo

Permitir que una organización nueva configure horarios y confirme su primer turno desde Nuari, conservar la consulta de turnos cuando cambie el catálogo y recuperar un alta cuyo resultado es incierto. Completar también el camino de publicación por organización y servicio para que la reserva y su gestión pública se puedan probar desde una cuenta nueva con datos sintéticos.

El trabajo continúa sobre FEAT-004 y preserva sus reglas aprobadas. Para revisar la implementación futura, usar este contrato junto con la [TASK-10](TASK-10-feat-004-scheduling-availability-appointments.md), el [ADR-008](../architecture/decisions/ADR-008-scheduling-personalization.md) y el [ADR-009](../architecture/decisions/ADR-009-scheduling-core-decisions.md). La revisión visual de B8b y el cierre general de B9 conservan su estado en el [snapshot](../../.ai/context_snapshot.md#próximo-paso).

## Evidencia de partida

| Problema | Evidencia |
| --- | --- |
| Regresiones reproducibles en la suite de acceso | Dos casos renderizan Servicios, esperan `Servicio estándar` del demo y simulan sólo operaciones de acceso. Servicios ya consulta el catálogo por API. [Pruebas](../../app/src/features/access/access-provider.test.tsx#L9-L20) · [Cambio de tenant](../../app/src/features/access/access-provider.test.tsx#L55-L62) · [Cambio de identidad](../../app/src/features/access/access-provider.test.tsx#L92-L100). |
| Configuración inicial incompleta | El onboarding crea el calendario BUSINESS sin ventanas. La API ofrece alta de calendarios y escritura de ventanas semanales. Agenda sólo carga esa configuración para mostrarla. [Onboarding](../../api/src/organizations/organizations.service.ts#L158-L164) · [Calendarios HTTP](../../api/src/availability/calendar.controller.ts#L23-L58) · [Carga de Agenda](../../app/src/features/appointments/agenda-data.ts#L32-L40). |
| Alta con respuesta incierta | La API admite repetición idempotente. El helper web genera un UUID nuevo en cada llamada de alta. [Helper web](../../app/src/features/appointments/agenda-data.ts#L74-L76) · [Replay de API](../../api/src/appointments/appointments.service.ts#L355-L368). |
| Agenda oculta turnos al quedarse sin catálogo activo | Las condiciones de servicios/profesionales rodean la grilla completa. [Renderizado](../../app/src/features/appointments/agenda-screen.tsx#L115-L128). |
| Publicación sin recorrido normal | `publicBookable` nace en `false`. El CRUD de servicios no escribe el flag. El catálogo público requiere tanto publicación de la organización como servicios activos y publicables. La integración actual prepara el flag directamente en la fixture. [Esquema](../../api/prisma/schema.prisma#L331-L356) · [DTO de servicio](../../api/src/service-catalog/services.dto.ts#L50-L125) · [Catálogo público](../../api/src/public-booking/public-booking.service.ts#L38-L55) · [Fixture](../../api/test/public-booking.integration-spec.ts#L25-L39). |

## Alcance de implementación

### 1. Restablecer las pruebas de acceso

- Actualizar los dobles de prueba al contrato que consume Servicios. Usar respuestas distinguibles por organización e identidad y controlar cuándo se resuelve una petición del contexto anterior.
- Conservar los casos de preflight, cambio de organización y revalidación al cambiar de usuario. Comprobar que el catálogo y los borradores previos desaparecen al cambiar de contexto y que la respuesta tardía no los vuelve a mostrar.
- Si las pruebas revelan un defecto de producción, corregirlo en el límite de acceso o de carga responsable. Mantener la expectativa de aislamiento.

### 2. Habilitar configuración mínima y primer turno interno

- Incorporar en Agenda un acceso para que OWNER/ADMIN consulten y editen ventanas semanales del negocio. Si el servicio usa asignación, incluir creación/configuración del calendario del profesional y orientar al usuario a Servicios y Profesionales para crear las fichas y asociarlas. Reutilizar los endpoints y la política de disponibilidad existentes.
- Usar la zona horaria de la organización, `If-Match` en mutaciones versionadas y los filtros de tenant, rol y suscripción de la API. Ante edición concurrente, conservar el borrador y permitir recargar la versión actual. Si el servidor rechaza un horario incompatible con turnos existentes, mostrar el conflicto y conservar los datos ingresados.
- Orientar el estado inicial hacia las precondiciones que falten para crear un turno. OWNER/ADMIN y EMPLOYEE conservan sus permisos actuales sobre creación, lectura y cambios de turnos. EMPLOYEE puede leer la información operativa necesaria y no accede a las mutaciones de calendario.
- Alcance inicial de configuración limitado a ventanas semanales del negocio y del profesional. Mantener lectura de excepciones y ausencias y el comportamiento existente de sus API.

### 3. Recuperar altas inciertas y mantener visible el historial

- Vincular `Idempotency-Key` a la intención de alta y a su contexto activo. Conservar el borrador y la misma clave al reintentar el mismo envío si se pierde la respuesta o el resultado es incierto. Mostrar confirmación cuando la API devuelva el turno. Un borrador con contenido distinto es otro intento y debe recibir otra clave. Limpiar el estado del intento al confirmar, descartar el borrador o cambiar de identidad/tenant. Mantener el alcance de recuperación dentro del borrador activo.
- Separar el estado de la grilla y el detalle del estado del formulario de alta. Si el catálogo activo está vacío, mantener visibles los turnos devueltos por la API, con sus snapshots y operaciones de ficha compatibles con el estado y rol. El catálogo vacío bloquea únicamente las altas que carecen de sus precondiciones. Mantener distinguibles la agenda vacía y la carga fallida.

### 4. Completar la publicación voluntaria

- Extender el contrato tipado de Servicios para que OWNER/ADMIN puedan leer, publicar y despublicar un servicio mediante el editor existente. Reutilizar su mutación versionada o una operación equivalente del módulo con autorización explícita, CSRF, verificación de tenant y auditoría. Conservar el valor persistido cuando el cliente omite el campo. Los servicios nuevos quedan privados por defecto y se publican mediante una acción explícita.
- Conectar el opt-in del negocio al endpoint de settings de Agenda. Validar en backend, de acuerdo con TASK-10, configuración suficiente y al menos un servicio activo y publicable antes de activar el turnero. Al configurar la publicación de un servicio validar su modo de asignación y los recursos y calendarios requeridos de ese tenant. Explicar el motivo si falta configuración. Disponibilidad y conflictos conservan las reglas del motor actual.
- Verificar que despublicar un servicio o deshabilitar el turnero quite la oferta afectada para nuevas reservas y que los turnos previos y su gestión conserven la política vigente. Probar con los tres modos vigentes y con un servicio privado del mismo negocio. El enlace de prueba debe salir del flujo normal de reserva y permanecer fuera de las trazas.
- La aceptación de este bloque ocurre con datos sintéticos. La exposición a terceros y el uso de datos reales siguen sujetos a los criterios de piloto, privacidad y operación vigentes del proyecto.

## Criterios de aceptación

| ID | Resultado verificable | Evidencia esperada |
| --- | --- | --- |
| AC1 | Al cambiar tenant o identidad, una respuesta tardía del contexto anterior no repuebla la pantalla. La carga operativa conserva preflight y muestra datos del contexto vigente. | Los dos casos de acceso vuelven a pasar con un transporte simulado acorde al catálogo real. Suite web completa verde. |
| AC2 | Una organización recién creada por onboarding configura horarios, servicio y cliente y confirma un primer turno persistente. Puede hacerlo con servicio sin asignación y, en otro caso, con ficha laboral habilitada y calendario configurado. El turno aparece tras recarga. | Recorrido web con datos sintéticos, usando formularios de producto y sus endpoints. Ninguna fixture de calendario o servicio preconfigura el camino que se está verificando. |
| AC3 | OWNER/ADMIN pueden guardar ventanas. EMPLOYEE y otra organización no pueden mutarlas. Una versión obsoleta o una modificación incompatible con un turno vigente conserva los datos del formulario y explica cómo continuar. | Prueba de permisos y conflictos en backend y pruebas de estado de la interfaz. |
| AC4 | Si el backend confirma el primer envío y la web no recibe el resultado, reintentar desde el mismo borrador devuelve el mismo ID. Hay un turno y un evento de alta. Una intención distinta recibe otra clave y un cambio de identidad/tenant descarta el intento anterior. | Prueba de componente/contrato para la gestión de clave y validación de replay con la API y base aislada. |
| AC5 | Una cita existente sigue visible en las vistas diaria y semanal y su ficha abre cuando el catálogo activo queda vacío. El formulario de alta ofrece la salida adecuada y la Agenda diferencia historial, rango vacío y error de carga. | Pruebas de componente con servicio archivado, ausencia de profesionales activos y datos devueltos por la API. |
| AC6 | OWNER/ADMIN pueden activar y desactivar flags con la versión vigente. EMPLOYEE y otro tenant reciben la denegación correspondiente. Un PATCH de servicio que omite la publicación conserva el valor. La oferta pública sólo incluye servicios activos, publicados y pertenecientes al negocio habilitado. | Pruebas de DTO, permisos, aislamiento, versiones y lectura pública. |
| AC7 | Desde una cuenta nueva se publica un servicio, un visitante reserva, abre el enlace del comprobante y administra su reserva según reglas vigentes. Tras despublicar, el servicio queda fuera de nuevas reservas y las reservas previas se conservan. | E2E con estado inicial obtenido desde altas y ajustes de producto. Verificación de oferta pública y de la operación posterior permitida por el enlace. |

## Límites y verificación

Orden sugerido **1 → 2 → 3 → 4**. Los bloques 1–3 entregan el recorrido interno. El bloque 4 entrega la variante pública y se registra como resultado separado. Reusar el esquema y las reglas existentes de organización, permisos, idempotencia y disponibilidad. Quedan fuera recordatorios, recuperación automática del enlace, rediseño de Agenda, Caja, cobros y despliegue.

Las verificaciones usan PostgreSQL local aislado, navegador desktop y móvil, y navegación por teclado. Los artefactos con enlaces de gestión permanecen fuera del repositorio. La revisión visual/manual de B8b y B9 quedan pendientes según el [snapshot](../../.ai/context_snapshot.md).

## Implementación

Agenda configura ventanas semanales y calendarios de profesionales con versiones y conservación del borrador ante conflictos. Servicios permite publicar o despublicar explícitamente. La API valida permisos, tenant, cobertura semanal y profesionales habilitados antes de publicar. La configuración del negocio controla el opt-in público. El alta interna conserva su clave mientras el contenido del borrador se mantiene y la grilla sigue mostrando reservas históricas con catálogos archivados.

## Resultados de verificación

El 2026-12-20 se ejecutaron las siguientes verificaciones según la [guía de pruebas](../development/testing.md).

- `app/` ejecutó `npm test` con 207/207 pruebas, `npm run typecheck` y `npm run lint` correctamente.
- `api/` ejecutó `npm test` con 180/180 pruebas, `npm run typecheck` y `npm run lint` correctamente.
- `api/` ejecutó `npm run test:integration -- test/task-11.integration-spec.ts` con 1/1 prueba y las suites de reservas públicas, citas y disponibilidad con 7/7 pruebas. Se utilizó PostgreSQL 18.6 local con las seis migraciones aplicadas.
- `app/` ejecutó `npm run test:e2e -- e2e/task-11-agenda.spec.ts` con 1/1 prueba y build de producción. El recorrido cubrió alta por onboarding, configuración, reserva interna y replay, reserva pública móvil, despublicación y cancelación. La prueba desactiva trazas, capturas y vídeo para proteger el enlace de gestión.
