# ADR-011 — Horarios de atención por organización

- Estado: Aceptada
- Fecha: 2026-12-26

## Contexto

La Agenda necesita horarios generales y excepciones fechadas, y la ficha pública puede mostrarlos con permiso explícito. FEAT-004 ya utiliza calendarios BUSINESS para calcular disponibilidad de turnos. Mantener otro horario editable permitiría divergencias y podría sugerir disponibilidad en rubros sin reservas.

## Decisión

- El calendario `BUSINESS` es la única fuente editable para las franjas generales de atención.
- Sus `CalendarWeeklyWindow` y `CalendarDayOverride` representan semana y excepciones. Una excepción vacía significa cierre en esa fecha; al siguiente día vuelve a aplicar la semana.
- Se mantienen las reglas existentes del Turnero: las mutaciones son tenant-aware, versionadas y rechazan cambios incompatibles con reservas futuras.
- `Organization.publicFields.hours` controla la publicación optativa. La ficha pública sólo recibe ventanas BUSINESS, excepciones futuras y zona IANA; no recibe calendarios STAFF ni ausencias.
- Las franjas generales no representan disponibilidad de turnos por sí solas ni disponibilidad de habitaciones, productos, retiro o entrega.
- No se agrega una entidad paralela; una migración correctiva alinea la restricción persistida de weekday con la numeración ISO 1–7 ya usada por el calendario.

## Consecuencias

Agenda sirve como editor del horario general y del calendario de negocio del Turnero. La proyección pública no puede prometer disponibilidad operativa de otros módulos. Hotelería conserva check-in/check-out por propiedad cuando se implemente TASK-20.

## Alternativas consideradas

- Agregar una entidad `BusinessHours` separada: descartada porque duplicaría ventanas y excepciones de BUSINESS.
- Publicar el horario automáticamente: descartada para conservar el opt-in de la ficha.
