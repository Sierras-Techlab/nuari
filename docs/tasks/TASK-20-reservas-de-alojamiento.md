# TASK-20 — Reservas y estadías de alojamiento

## Objetivo y estado

Permitir que un huésped reserve una habitación desde la página pública de una organización de tipo Alojamiento, sin crear una cuenta Nuari. Una organización puede administrar varios hoteles; la reserva se confirma inmediatamente cuando hay disponibilidad.

**Estado:** contrato revisado; depende de la base de hoteles, tipos y habitaciones físicas de [TASK-24](TASK-24-gestion-de-hoteles-y-habitaciones.md). Implementación no iniciada. Esta tarea no altera ni reutiliza el dominio de Appointment/Agenda: una estadía tiene fechas, habitaciones y políticas propias.

## Alcance

- Desde el slug público de la organización, listar sus hoteles publicados y permitir elegir uno.
- Mostrar información del hotel y tipos publicados; la disponibilidad se calcula usando habitaciones físicas activas del tipo elegido.
- Buscar por entrada, salida y cantidad de huéspedes. Aplicar horarios locales de check-in/check-out del hotel y mostrar la zona horaria.
- Reservar una habitación física de un tipo para un responsable con nombre y al menos un dato de contacto. Confirmar al instante sólo tras validar disponibilidad y asignación atómicamente.
- Permitir al personal autorizado registrar una reserva telefónica o presencial, eligiendo o creando el cliente responsable y asignando una habitación física.
- Crear o vincular automáticamente un Customer de la organización cuando el responsable reserva públicamente. La reserva puede ser sin cuenta Nuari; se aplican las reglas de duplicados existentes, sin fusión automática.
- Registrar llegada y salida efectiva de una estadía. Una salida confirmada finaliza la estadía y la retira de la vista operativa activa, conservando reserva e historial.
- Mostrar precio total y moneda antes de confirmar; guardar un snapshot de precio, moneda, fechas, hotel y habitación en la reserva.
- Incluir en el checkout la opción de pago en línea y el punto de integración para una pasarela, además de pago en el hotel. Mientras no haya proveedor configurado, mostrar pago en línea como no disponible y no simular una transacción exitosa.
- Entregar comprobante y enlace seguro para consultar o cancelar según la política vigente. La cancelación libera la habitación física cuando corresponda.
- Dar a OWNER/ADMIN gestión interna de reservas y estadías. EMPLOYEE sólo obtiene acceso si permisos existentes y alcance aprobado lo permiten.

## Decisiones de partida para este corte

- El hotel es una propiedad de `Organization`; cada propiedad tiene identidad, zona IANA, horarios locales y estado de publicación propios.
- Cada reserva cubre un hotel, un tipo y una habitación física. La habitación se asigna al confirmar; reservas internas y públicas siguen la misma regla de conflictos.
- Las fechas son locales al hotel, con salida posterior a entrada, capacidad máxima y rango de consulta acotado. La ocupación cubre `[checkIn, checkOut)`.
- “Reservada” y “Ocupada” son estados de disponibilidad derivados de las reservas/estadías y sus fechas, no campos editables de la habitación. Una reserva futura bloquea disponibilidad para su intervalo; “Ocupada” se muestra durante una estadía activa, desde check-in hasta check-out efectivo. El nombre y contacto del responsable se muestran desde el cliente vinculado a esa reserva/estadía; no se guardan directamente en `Room`.
- Cliente es el responsable/contacto de la reserva; huéspedes y cantidad de personas describen quiénes se alojan. El primer corte registra un responsable y cantidad de huéspedes, sin fichas individuales para acompañantes.
- El estado “alojado” comienza con check-in efectivo. La fecha prevista de salida no confirma que el huésped haya salido. Check-out explícito finaliza la estadía; el sistema puede sacar automáticamente las finalizadas de la lista activa, nunca borrar su historial.
- La tarifa inicial es un importe por noche y tipo de habitación. El total queda calculado y validado por API. No hay tarifas estacionales, cupones ni cargos/impuestos configurables en este corte.
- Confirmación inmediata sin pago en línea ni estado PENDING. El huésped puede completar la reserva seleccionando «pago en el alojamiento», incluso mientras no haya pasarela configurada; la interfaz deja claro que aún no se cobró.
- La pasarela se integra detrás de un contrato de proveedor; este corte no captura pagos. Reserva y pago permanecen estados/conceptos separados: una reserva confirmada sin pago en línea no se registra como pagada.
- La cancelación usa un plazo/política visible antes de confirmar; sus condiciones quedan congeladas en la reserva. No se modelan reembolsos.
- Sólo se publican hoteles y tipos de habitación habilitados explícitamente. Despublicar impide nuevas reservas y conserva la gestión de las existentes conforme a sus condiciones.

## Fuera de alcance

Procesamiento real con pasarela, depósitos y reembolsos; canales OTA; sincronización de calendarios externos; asignación de varias habitaciones por reserva; precios por temporada o huésped; paquetes, servicios adicionales, limpieza, mantenimiento avanzado, check-in digital por parte del huésped y mensajería automatizada.

## Criterios de aceptación

| ID | Resultado verificable |
| --- | --- |
| AC1 | Una organización con dos hoteles muestra ambos bajo su slug; cada hotel y tipo de habitación sólo puede leerse y reservarse dentro de su organización. Slugs/hoteles inexistentes o no publicados no revelan datos. |
| AC2 | El huésped elige entrada, salida y huéspedes; ve habitaciones compatibles, capacidad, disponibilidad, horarios locales, zona horaria, precio por noche y total. Fechas inválidas, huéspedes sobre capacidad y rangos fuera del límite se rechazan en API y UI. |
| AC3 | Una habitación física no puede tener estadías activas superpuestas en `[checkIn, checkOut)`. Salida y entrada en la misma fecha no se solapan; dos solicitudes concurrentes por la misma última unidad no pueden confirmar ambas. |
| AC4 | La reserva pública no exige cuenta Nuari. Valida nombre/contacto, consentimiento y políticas vigentes y crea o vincula al cliente responsable dentro del tenant. El backend determina tenant, hotel, tipo, habitación, precio, moneda y capacidad; ignora valores manipulados por el cliente. |
| AC5 | Al confirmar, se persisten reserva, evento y snapshot de condiciones en una transacción. Un reintento idempotente devuelve la misma reserva y comprobante; una clave reutilizada con otro contenido se rechaza. |
| AC5a | El checkout presenta pago en línea y pago en el alojamiento. Sin proveedor configurado, la opción en línea indica que aún no está disponible; seleccionar pago en el alojamiento permite confirmar y probar el flujo completo. La reserva no se registra como pagada. |
| AC6 | Comprobante confirma hotel, habitación, fechas, huéspedes, importe/moneda, horarios y política. El enlace de gestión usa token seguro, no expone PII en URL/logs/analytics y permite sólo acciones permitidas; tokens inválidos, revocados o expirados fallan sin filtrar datos. |
| AC7 | La gestión interna lista reservas por fecha, hotel y habitación, y permite asignación/reasignación con validación de tenant, rol y conflictos. Los cambios de configuración de hotel/habitación corresponden a TASK-24. |
| AC8 | Cancelar una reserva dentro de la política cambia estado una sola vez y libera la habitación atómicamente; replays no duplican eventos ni liberan unidades dos veces. Una cancelación fuera de plazo explica el motivo y no cambia datos. |
| AC9 | Cambios de tarifa, capacidad, horario o publicación no reescriben snapshots de reservas existentes. El catálogo público sólo refleja valores actuales para nuevas reservas. |
| AC10 | El flujo se verifica en móvil, escritorio y teclado; incluye errores recuperables, carga/vacío, CSRF/Origin, límites de tasa, pruebas de tenant, concurrencia y migración desde cero en PostgreSQL desechable. |
| AC11 | La gestión interna registra reservas telefónicas/presenciales con el mismo control de disponibilidad y habitación física; permite elegir un cliente existente o crear el responsable. |
| AC12 | El check-in registra la llegada efectiva; el check-out finaliza la estadía y libera la unidad según la fecha/hora efectiva. Finalizadas desaparecen de la operación activa y permanecen consultables como historial. |
| AC13 | La disponibilidad de una habitación distingue disponible, reservada a futuro, ocupada por una estadía con check-in y fuera de servicio. “Ocupada” se deriva de la estadía activa y nunca se cambia manualmente; la ficha muestra el responsable asociado cuando corresponde. |

## Verificación y documentación

Definir pruebas unitarias de reglas de estadía/precio, integración PostgreSQL para aislamiento y asignación concurrente de habitaciones, E2E público y E2E de gestión interna. Ejecutar typecheck, lint, builds y pruebas relevantes de API/web. Nunca usar producción como base de prueba.

Actualizar modelo conceptual, arquitectura multi-tenant, guía de pruebas/setup si cambian comandos o ambiente, ADR si se fija una decisión de dominio/arquitectura, esta tarea, `.ai/context_snapshot.md` y `.ai/known_issues.md`. Revisar el diff contra AC1–AC12 antes de cerrar.

## Dependencias y preguntas para diseño detallado

- Acordar permisos y suscripción para publicación/gestión según las reglas vigentes de Nuari.
- Precisar política mínima de cancelación y retención de datos del huésped antes de usar datos reales.
- Revisar cómo el rubro Alojamiento y la página pública actual presentan varios hoteles; conservar el slug de organización como entrada.
- Ejecutar TASK-24 antes del bloque de estadías; confirmar permisos de EMPLOYEE y modelo de dinero/moneda antes de implementación.

No empezar implementación sólo por la creación de esta tarea; el alcance de este documento debe revisarse como contrato antes de ejecutar bloques de trabajo.
