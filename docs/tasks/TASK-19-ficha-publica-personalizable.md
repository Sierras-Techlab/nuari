# TASK-19 — Ficha pública personalizable

## Alcance y decisiones

Ampliar `/{slug}` y Configuración con publicación explícita de descripción, contacto y ubicación, además de una apariencia tipada por organización. Mantener nombre y rubro públicos, usar la ficha como entrada del turnero existente de Servicios y entregar una ficha completa para Comercio y Alojamiento. Catálogo y reservas de otros rubros quedan fuera.

La API es la fuente de verdad: aplica publicación antes de responder, valida apariencia y rol OWNER para cambios de publicación/apariencia, y conserva las validaciones actuales para los demás campos. La persistencia será aditiva y tendrá defaults seguros. No se aceptan URLs arbitrarias para portadas ni CSS/HTML del usuario; el logo actual sigue sujeto a la restricción existente.

## Criterios de aceptación

- El JSON público sólo incluye los opcionales publicados y no vacíos; incluye apariencia y disponibilidad de reserva.
- Configuración permite editar visibilidad y apariencia, previsualizar el formulario y abrir el slug guardado.
- Los tres rubros tienen identidad/contacto/ubicación y acciones válidas; Servicios conserva el turnero activo.
- Colores, presets, fondo y recorte se validan en backend y quedan aislados por organización.
- Pruebas, documentación, ADR-010, snapshot y known issues reflejan el comportamiento y verificaciones reales.

## Implementación y verificación

Se añadieron `publicFields` y `publicAppearance` a Organization con defaults privados y una migración aditiva. El endpoint público hace una proyección explícita y elimina claves opcionales no publicadas; URL de sitio sólo admite HTTP(S). Configuración persiste los controles vía el PATCH existente y muestra una vista previa local. El logo continúa como iniciales porque no hay almacenamiento autorizado implementado.

El backend acepta colores hexadecimales claros y oscuros; la ficha elige automáticamente texto de alto contraste para acciones y etiquetas.

La tarjeta pública conserva el fondo configurable existente, con cubierta, identidad y acciones en la tarjeta principal. La sección inferior agrupa dirección/contacto con horarios cuando están publicados. El horario inicia cerrado como dropdown: muestra estado de apertura, horario de hoy y “Ver semana”; al abrirlo presenta la semana y fechas especiales. La distribución se adapta a móvil. Los archivos fotográficos de portada siguen pendientes de TASK-23.

API: suite de Organizations 40/40, suite de DTOs 24/24 (incluye ambos objetos por el `ValidationPipe` global), typecheck, lint, build y validación de Prisma PASS. Web: typecheck, lint y pruebas focalizadas PASS, incluida la tarjeta pública (4/4). La migración `20261226010000_public_business_page` se aplicó a Neon dev (`ep-shiny-firefly-b6z1ay37`) luego de reproducir el `P2022`; `prisma migrate status` confirmó el esquema al día. No hay `TEST_DATABASE_URL` ni `TEST_DIRECT_URL` en el entorno, por lo que integración PostgreSQL y los recorridos E2E aislados no pudieron ejecutarse. El último ajuste visual sigue el mockup de ficha compacta, conserva el fondo previo y usa el dropdown cerrado por defecto; la portada fotográfica depende de TASK-23.
