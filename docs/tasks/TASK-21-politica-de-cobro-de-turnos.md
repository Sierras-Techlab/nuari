# TASK-21 — Política de cobro para turnos

## Objetivo y estado

Permitir que negocios que gestionan turnos definan si cada servicio se paga en el local o antes de la cita. El negocio configura una regla predeterminada y puede cambiarla por servicio.

**Estado:** contrato de producto inicial; implementación no iniciada. Los cobros permanecen separados de Appointment y no modifican sus estados.

## Alcance

- OWNER/ADMIN configura en el negocio la política predeterminada de cobro.
- OWNER/ADMIN puede definir una política particular por servicio; si no hay override, aplica el valor del negocio.
- Políticas: pago en el local, prepago en línea o elección del cliente entre ambos cuando la pasarela esté disponible.
- En la reserva pública se muestra la política y el monto antes de confirmar. El prepago se habilita sólo cuando exista un proveedor integrado y configurado.
- Si no hay pasarela, las reservas permitidas con pago en el local se pueden completar normalmente; el UI identifica el pago como pendiente/no realizado y nunca como pagado.
- Preparar un límite de integración para pasarelas y el flujo futuro de Mercado Pago, sin acoplar Appointment a un proveedor.

## Fuera de alcance

Integración efectiva de Mercado Pago, captura y conciliación de pagos, reembolsos, pagos parciales, facturación/impuestos, múltiples monedas por organización y pagos manuales registrados por personal. Esos trabajos requieren contrato y verificación propios.

## Criterios de aceptación

| ID | Resultado verificable |
| --- | --- |
| AC1 | La política predeterminada se guarda por organización con validación de OWNER/ADMIN y aislamiento tenant-aware. EMPLOYEE y visitantes no pueden modificarla. |
| AC2 | Un servicio puede heredar el default o tener override explícito. Cambiar el default no reemplaza overrides; borrar un override vuelve a heredar. Servicio y política pertenecen a la misma organización. |
| AC3 | La ficha/flujo público muestra la política efectiva del servicio, importe y moneda antes de confirmar. Respuestas no publican precios o políticas de otro tenant ni aceptan total o estado de pago enviados por cliente como autoridad. |
| AC4 | Sin proveedor listo, los flujos con pago en el local completan la reserva y registran que el pago no se realizó. Prepago se muestra como no disponible y no crea un pago falso ni bloquea la reserva cuando la política permite pago local. Si el servicio exige prepago, no se confirma sin proveedor; el mensaje explica cómo continuar. |
| AC5 | Appointment y pago tienen estados independientes. Crear/cancelar/reprogramar un turno no marca automáticamente pagos como completados ni dispara cobros o reembolsos. Cambios de política no reescriben snapshots de reservas existentes. |
| AC6 | Con proveedor configurado en un trabajo futuro, la interfaz de integración debe poder iniciar una intención de pago idempotente y recibir un resultado verificable del servidor; el retorno del navegador por sí solo no prueba pago. |
| AC7 | Pruebas cubren defaults/overrides, roles, tenant, concurrencia de configuración, reservas públicas, idempotencia y estados; API/web pasan typecheck, lint, builds y E2E relacionados. |

## Dependencias y documentación

Coordinar con FEAT-004 sin convertir Payment en parte de Appointment, y con [TASK-20](TASK-20-reservas-de-alojamiento.md) para mantener un contrato reutilizable sin mezclar reserva de estadía con turnos. Antes de integrar Mercado Pago, crear una tarea que defina credenciales, webhooks firmados, idempotencia, expiración, cancelación, reembolso y estados del proveedor. No guardar datos de tarjeta en Nuari.

Actualizar modelo conceptual, arquitectura multi-tenant, docs de API/web, ADR si se fija la arquitectura de pagos, esta tarea y los archivos `.ai/` al implementar. No iniciar la integración del proveedor como parte de este contrato.
