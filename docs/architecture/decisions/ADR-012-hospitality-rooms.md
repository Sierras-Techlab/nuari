# ADR-012 — Hoteles y habitaciones físicas

- Estado: Aceptada
- Fecha: 2026-12-26

## Contexto

La operación hotelera necesita representar varias propiedades por organización y unidades físicas identificables como “101” o “Habitación 1”. Una cantidad de inventario por tipo no alcanza para la hoja operativa que organiza el trabajo por habitación. El contrato de reservas y estadías queda en TASK-20.

## Decisión

- Persistir `Hotel`, `RoomType` y `Room` como entidades operativas de `Organization`.
- `Hotel` define nombre, zona horaria, horarios locales de entrada/salida, publicación y archivo.
- `RoomType` define nombre, capacidad, características, publicación y tarifa base. `Room` es una unidad física dentro del hotel y pertenece a un `RoomType` del mismo hotel.
- Usar claves foráneas compuestas con `organizationId` y `hotelId` para impedir referencias cruzadas entre tenants o hoteles. Los nombres de hotel son únicos por organización; los nombres de tipo y unidad, por hotel.
- Usar `Decimal(12,2)` para tarifas y la moneda vigente de Organization, sin una moneda configurable por tipo. Organizations bloquea cambios de moneda con tarifas de habitación persistidas hasta una migración explícita.
- Archivar lógicamente para conservar datos. Despublicar sólo afecta la oferta futura; no elimina el catálogo.
- En esta etapa sólo OWNER/ADMIN puede leer y administrar la configuración. Los permisos de EMPLOYEE se definirán junto a la operación de estadías.
- Mantener la lógica en el módulo NestJS Hospitality; Next.js consume sus contratos mediante el transporte same-origin existente.

## Consecuencias

- TASK-24 implementa el catálogo y su gestión interna; no calcula ocupación ni crea estadías.
- TASK-20 debe asignar una habitación física por reserva inicial y proteger la disponibilidad bajo concurrencia.
- Las referencias de una unidad siempre quedan limitadas al tenant y hotel incluso ante escrituras que no pasen por la aplicación.
- Un cambio de moneda organizacional no puede reinterpretar importes de habitación ya persistidos.

## Alternativas consideradas

- Mantener sólo unidades contadas por tipo: descartado porque no permite identificar o administrar una habitación física concreta.
- Asignar el número de habitación directamente al tipo: descartado porque el tipo es una categoría y las unidades tienen estados/notas propios.
- Guardar moneda independiente por tipo: descartado porque agrega monedas incompatibles dentro del catálogo del tenant.
- Permitir lectura a EMPLOYEE desde el primer corte: pospuesto hasta que TASK-20 determine qué datos de habitaciones necesita la operación diaria.
