# TASK-24 — Gestión de hoteles y habitaciones

## Objetivo y estado

Dar a OWNER/ADMIN de una organización HOSPITALITY una base interna para registrar sus propiedades, tipos de habitación y habitaciones físicas. La habitación física (por ejemplo, “Habitación 1”) será la unidad que el personal reconoce en la operación; el tipo describe capacidad y características comunes.

**Estado:** implementación de esquema, API y UI integrada. Migración `20261227010000_hospitality_rooms` aplicada en Neon dev; `prisma migrate status` confirma que el schema está actualizado. No se modificó producción. API: typecheck, lint y build PASS; pruebas relacionadas de Organizations 44/44 PASS. Web: typecheck y lint PASS; pruebas focalizadas de vista/navegación/ruta 18/18 PASS antes del ajuste visual y prueba de hoteles 3/3 PASS después. El detalle del hotel sigue el mockup con selector de propiedad, resumen, pestañas contadas, filtros por estado/tipo y tarjetas de habitaciones. Las mutaciones conservan hotel y sección. “Reservada” y “Ocupada” se derivarán de TASK-20, no se simulan en este catálogo. El build web quedó bloqueado porque Next intentó descargar Geist Mono y Manrope de Google Fonts en el entorno sin acceso de red. Integración PostgreSQL aislada pendiente de disponer de URLs de prueba. Esta es la primera etapa de alojamiento y antecede reservas/estadías de [TASK-20](TASK-20-reservas-de-alojamiento.md).

## Contexto

- El rubro Alojamiento ya tiene `/app/reservas` como placeholder y no dispone de persistencia para hoteles o habitaciones.
- TASK-20 proponía disponibilidad por cantidades de habitaciones de un tipo y dejaba la asignación física fuera del alcance. Ese contrato se actualiza para que las reservas puedan asociarse a una unidad concreta.
- `Organization` es el tenant. Una organización puede operar uno o varios hoteles; sus datos operativos no se comparten entre organizaciones.
- La gestión de habitaciones no reutiliza Appointment/Agenda ni los horarios generales de atención.

## Alcance

- Permitir a OWNER/ADMIN crear, consultar, editar, publicar/no publicar y archivar hoteles de su organización. Cada hotel tiene nombre, zona horaria IANA, horarios locales de entrada/salida y estado de publicación.
- Administrar tipos de habitación dentro de cada hotel: nombre, descripción opcional, capacidad máxima, características incluidas, publicación y tarifa base por noche con moneda del tenant. La tarifa puede quedar pendiente si el producto permite configurar el catálogo antes de publicar; no se admiten importes negativos.
- Administrar habitaciones físicas vinculadas a un hotel y a un tipo: identificador visible (número o nombre, como “Habitación 1”), estado operativo disponible/fuera de servicio y notas operativas opcionales sujetas a los permisos aprobados. “Ocupada” y una reserva futura se derivan de TASK-20; no se guardan como estados operativos editables de la habitación.
- Listar y filtrar hoteles, tipos y habitaciones para que el personal ubique una unidad y vea su estado actual. La UI debe funcionar en escritorio, móvil y teclado.
- Soportar alta, edición y baja lógica. No borrar un hotel, tipo o habitación con referencias operativas; las reglas concretas de conflicto y resolución se definirán con el modelo de reservas.
- Aplicar validación estricta en API, permisos en backend y aislamiento tenant-aware en todas las lecturas y escrituras.

## Fuera de alcance

Crear o modificar reservas/estadías; asignar huéspedes; check-in/check-out; calendario de ocupación; reservas manuales o públicas; pagos; temporadas, descuentos o cargos; sincronización con OTAs; housekeeping, mantenimiento detallado, automatizaciones y mensajería; imágenes de habitaciones; y cambios de planes/permisos comerciales.

## Decisiones de partida

- `Hotel` es una propiedad de `Organization`; hotel, tipos y habitaciones son datos operativos del mismo tenant.
- `RoomType` representa una categoría vendible y `Room` una unidad física asignable. El número/nombre de habitación es único dentro del hotel, sin requerir unicidad global.
- Capacidad, características y tarifa base viven en el tipo. Las tarifas usan `Decimal(12,2)` y heredan la moneda de Organization para evitar monedas divergentes dentro de un tenant.
- La moneda de Organization no puede cambiar mientras haya una tarifa de habitación persistida; cualquier conversión necesita una migración explícita.
- La disponibilidad futura se determina con habitaciones físicas activas y estadías que ocupen fechas; no se mantiene un contador de inventario duplicado.
- Publicar un hotel o tipo permite ofrecerlo en un flujo público posterior, pero no crea una reserva ni implica que la habitación esté disponible.
- Fuera de servicio impide asignaciones nuevas. No se cambia a ese estado silenciosamente si hay una estadía futura/en curso asociada.
- Los nombres y estados visibles en la interfaz deben distinguir hotel, tipo y unidad física.

## Criterios de aceptación

| ID | Resultado verificable |
| --- | --- |
| AC1 | OWNER/ADMIN puede crear y editar dos hoteles de la misma organización, cada uno con su zona IANA, horarios y estado de publicación; otro tenant no puede consultarlos ni modificarlos. |
| AC2 | OWNER/ADMIN puede administrar tipos con capacidad y tarifa válida, y habitaciones físicas dentro de un hotel. Rechaza capacidad inválida, nombre vacío y duplicado de unidad dentro del hotel. |
| AC3 | Una habitación física siempre referencia un tipo del mismo hotel y tenant. La API rechaza referencias cruzadas o identificadores manipulados por el cliente. |
| AC4 | El listado muestra hotel, tipo, habitación y estado operativo de forma comprensible; admite estados vacío/cargando/error y uso móvil/teclado. |
| AC5 | OWNER/ADMIN puede consultar y administrar hoteles, tipos y habitaciones. EMPLOYEE no tiene acceso a esta configuración en esta etapa; sus permisos operativos se definirán junto a TASK-20. |
| AC6 | Archivar/despublicar conserva datos e historial. No se puede eliminar una entidad referenciada ni sacar de servicio una habitación ocupada por una reserva futura/en curso sin una resolución explícita. |
| AC7 | Restricciones de tenant y relaciones se protegen en API y base de datos; pruebas cubren aislamiento entre organizaciones y concurrencia de cambios que puedan duplicar identificadores. |
| AC8 | Migración se aplica desde cero en PostgreSQL aislado; typecheck, lint, pruebas focalizadas y recorridos de UI relevantes pasan. No se usa producción como entorno de prueba. |
| AC9 | Se actualizan modelo conceptual, permisos y documentación viva que corresponda; el snapshot refleja el estado verificable y los siguientes pasos. |

## Bloques sugeridos

1. **Diseño detallado:** inspeccionar matriz de permisos, modelo de Organization/Customer y convenciones de auditoría; definir campos, estados, constraints e invariantes de referencias tenant-aware. Actualizar `data-model.md` y registrar ADR si se fija una decisión arquitectónica nueva.
2. **Persistencia y API:** migración aditiva, DTOs estrictos, servicios y endpoints tenant-aware para hoteles, tipos y habitaciones; auditoría sin valores PII.
3. **Operación web:** reemplazar el placeholder de alojamiento por administración de hoteles y habitaciones con roles y estados accesibles.
4. **Verificación y documentación:** pruebas de aislamiento/integridad, typecheck, lint, pruebas relevantes y actualización de TASK-20, snapshot y known issues.

## Dependencias

- La implementación de reservas de TASK-20 debe usar estas entidades y resolver la asignación a habitación física.
- La asignación de EMPLOYEE a reservas y habitaciones debe quedar definida en el contrato de la etapa de estadías; esta tarea no concede permisos nuevos.
- La política de retención de datos personales del huésped sigue abierta antes de usar datos reales.

## Implementación registrada

- Prisma añade `Hotel`, `RoomType`, `Room` y `RoomOperationalStatus`; FKs compuestas protegen las relaciones dentro de un tenant. `20261227010000_hospitality_rooms` es la migración versionada.
- `HospitalityModule` expone listado y mutaciones tenant-aware. Las escrituras están versionadas con `If-Match`; nombres duplicados se rechazan y archivo es lógico. La API acepta operación sólo para organizaciones HOSPITALITY y los permisos actuales limitan lectura/escritura a OWNER/ADMIN.
- `/app/reservas` ahora administra hoteles, tipos y habitaciones mediante API, con tarjetas de propiedad y detalle de hotel acordes al mockup. El detalle incluye selector de propiedad, horarios, resumen de inventario, pestañas con conteos, filtros de estado y tipo, y tarjetas con capacidad, tarifa, nota y acciones. Después de una mutación, la vista conserva la propiedad y pestaña activas. El shell y la navegación existentes se conservan.
- La prueba de integración PostgreSQL cubre tenant, roles, duplicados, referencias entre hotel/tipo, archivos y versiones. Su ejecución requiere `TEST_DATABASE_URL` y `TEST_DIRECT_URL` aisladas.
