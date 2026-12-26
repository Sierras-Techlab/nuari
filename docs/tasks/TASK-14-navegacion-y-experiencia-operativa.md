# TASK-14 — Experiencia por tipo de negocio y simplificación del Turnero

**Estado** — Implementada. Verificación automatizada completada con los límites indicados al final.

## Objetivo

Hacer que toda la experiencia de la organización activa corresponda a su rubro. Cada negocio debe encontrar pantallas, términos y acciones reconocibles para su operación. En los negocios que trabajan con turnos, facilitar la consulta y el alta de turnos, fichas de profesionales y servicios.

## Problemas observados

- El onboarding guarda el tipo por organización en `Organization.businessType`. El menú, el encabezado y el inicio presentan el Turnero en los tres tipos. Las promesas del onboarding también requieren revisión. Por ejemplo, el plan Turismo anuncia gestión de cuartos y motor de reservas aunque el flujo de alojamiento todavía está pendiente.
- Agenda muestra navegación por fecha, vistas, filtros y configuración en el espacio principal. Profesionales y Servicios muestran formularios de alta junto a los listados, incluso cuando la persona sólo quiere buscar. Servicios agrega la gestión de categorías en la misma vista inicial.
- La lentitud es una observación de uso. Agenda obtiene la organización después de otras consultas de configuración. El detalle de Servicios espera la carga del servicio, sus habilitaciones y el directorio de profesionales antes de mostrar la ficha. Registrar una línea base antes de optimizar.

## A. Experiencia completa por organización activa

Usar el tipo de la organización activa devuelto por la API. En onboarding, usar el tipo seleccionado. Crear un inventario por rubro de las pantallas y acciones visibles. Aplicar y revisar la misma selección a lo largo del recorrido.

| Superficie | Qué adaptar |
| --- | --- |
| Entrada y navegación | Onboarding, mensajes posteriores al alta, Inicio, menú de escritorio y móvil, encabezados y accesos rápidos. La acción principal debe llevar a una tarea pertinente y disponible. |
| Pantallas de cada rubro | Nombres, entidades, formularios, campos, filtros y acciones según la operación del rubro. Incluir los enlaces entre pantallas, los estados vacíos, los errores y la ayuda contextual. |
| Secciones comunes | Mantener nombres y acciones comunes cuando describan la misma operación. Ajustar los textos y accesos específicos de Configuración, Clientes, Equipo y Caja al rubro cuando corresponda. |
| Funciones pendientes | Identificarlas como pendientes cuando se muestren. Respetar su estado real en onboarding, planes, Inicio y pantallas. |

| Tipo existente | Experiencia propuesta para este corte |
| --- | --- |
| Servicios con turnos (`SERVICES`) | Agenda, Servicios y Profesionales, con lenguaje de turnos, disponibilidad y atención. El Turnero conserva su flujo de citas. |
| Hotelería y turismo (`HOSPITALITY`) | Inicio orientado a alojamientos y sección **Reservas**. Las pantallas específicas usan conceptos de alojamiento como estadía, entrada y salida cuando correspondan a la operación. El Turnero, los servicios por duración y las habilitaciones de profesionales quedan fuera de esta experiencia. |
| Comercio y ecommerce (`COMMERCE`) | Inicio orientado al comercio y acceso a las secciones comunes disponibles. Productos, Pedidos e Inventario entrarán en la experiencia cuando se habiliten. Las pantallas y acciones del Turnero quedan fuera de esta experiencia. |

Inicio, Clientes, Equipo, Configuración y Caja siguen el alcance y los permisos vigentes. Al cambiar de organización desde una pantalla que deja de aplicar, volver a Inicio del negocio activo. Usar la misma salida al ingresar directamente a una ruta de otra vertical. Mantener la validación de membresía, roles y suscripción en los límites existentes. El tipo de negocio orienta la presentación.

Para este corte, la propuesta es mostrar **Reservas** con un estado informativo mientras se define el flujo de alojamientos. El modelo de estadías, huéspedes y unidades disponibles se definirá en su propia tarea. La adaptación actual abarca las pantallas disponibles y sus mensajes.

## B. Simplificar el Turnero

| Pantalla | Primera vista | Acciones bajo demanda |
| --- | --- | --- |
| Agenda | Fecha, vista Día/Semana, calendario o listado móvil y **Nuevo turno**. Mostrar el siguiente paso cuando falte una precondición. | Agrupar filtros y mantener visibles los filtros activos. Abrir configuración y detalle por acción explícita. Conservar la gestión de horarios, publicación, reprogramación y cancelación. |
| Profesionales | Directorio con búsqueda, filtro de estado y **Nuevo profesional** para quien pueda gestionar fichas. | Abrir ficha, alta y edición cuando se soliciten. Mostrar contactos y servicios habilitados dentro de la ficha según el rol. Conservar archivo y reactivación. |
| Servicios | Catálogo con búsqueda, datos básicos de cada servicio y **Nuevo servicio** para quien pueda gestionar el catálogo. | Agrupar filtros secundarios. Abrir ficha, edición, categorías, publicación y habilitaciones según la acción elegida. Mantener los precios y los modos de asignación existentes. |

En móvil, la acción principal y la búsqueda o navegación por fecha deben verse antes de los controles secundarios. Los formularios y paneles deben poder cerrarse con teclado, devolver el foco al punto de entrada y conservar el borrador si falla un guardado. Al cerrar una ficha, conservar filtros y página del listado.

## C. Reducir esperas evitables

- Registrar las solicitudes y el tiempo hasta que se pueda usar cada pantalla inicial. Medir también la apertura de una ficha de Servicios y el cambio de fecha de Agenda. Comparar antes y después con los mismos datos sintéticos, navegador y perfil de red.
- Revisar solicitudes duplicadas o en serie sin dependencia. Diferir cargas que sólo se usan al abrir una acción secundaria. Una consulta secundaria lenta o fallida no debe bloquear la agenda, el directorio o el catálogo cuando los datos esenciales están disponibles.
- Diferenciar carga inicial, actualización, rango o búsqueda vacíos y error. Al cambiar fecha, filtros u organización, evitar que una respuesta tardía reponga datos de la selección anterior.

## Fuera de alcance

Motor de reservas de alojamiento, habitaciones, estadías, inventario, pedidos, ecommerce, cambios de planes o permisos y rediseño del turnero público. La tarea conserva los contratos de [catálogo y personal](TASK-09-feat-003-operational-catalog.md) y de [Agenda y publicación](TASK-11-agenda-inicial-y-publicacion-del-turnero.md) dentro del [alcance del MVP](../product/mvp.md).

## Criterios de aceptación y verificación

| ID | Resultado verificable |
| --- | --- |
| AC1 | Recorrer las tres verticales desde el onboarding hasta el espacio de trabajo en escritorio y móvil. Revisar Inicio, navegación, Configuración, secciones comunes, pantallas específicas, formularios, acciones y estados vacíos. Los textos, campos y destinos corresponden al rubro. Hotelería muestra Reservas y Comercio muestra sus secciones disponibles. Ambos carecen de accesos y textos propios del Turnero. Las funciones pendientes se identifican como tales. |
| AC2 | Se puede consultar la agenda diaria o semanal, aplicar y limpiar filtros, abrir un turno y registrar uno nuevo. El historial sigue visible con un catálogo archivado y los horarios se muestran en la zona del negocio. |
| AC3 | Se puede buscar en cada catálogo y abrir alta, ficha y edición bajo demanda. Al salir de una ficha se recupera el listado con su contexto. OWNER y ADMIN conservan sus acciones de gestión, y EMPLOYEE mantiene su acceso operativo según los permisos vigentes. |
| AC4 | Con una respuesta secundaria demorada, el contenido principal puede usarse al llegar sus datos esenciales. Registrar la comparación de solicitudes y tiempos, y demostrar al menos una espera o petición inicial eliminada en los flujos analizados. |
| AC5 | Revisar escritorio, móvil y teclado. Ejecutar pruebas de componentes, typecheck, lint y los recorridos Playwright pertinentes de Agenda y catálogo según la [guía de pruebas](../development/testing.md). Registrar resultados y límites. |
| AC6 | Probar acceso por URL y cambio de organización entre rubros. El contenido, los accesos y el lenguaje se actualizan juntos. Una ruta que deja de aplicar vuelve a Inicio y una respuesta tardía del negocio anterior se descarta. |

## Implementación y verificación

### Alcance aplicado

La presentación usa el tipo de la organización activa. El servidor valida las rutas de cada rubro y el espacio de trabajo vuelve a Inicio cuando cambia la organización a un rubro incompatible. Las autorizaciones y suscripciones existentes siguen aplicándose en la API.

| Superficie | Servicios con turnos | Hotelería y turismo | Comercio y ecommerce |
| --- | --- | --- | --- |
| Inicio y navegación | Agenda, Servicios y Profesionales | Reservas con estado informativo | Secciones comunes disponibles |
| Acción inicial | Consultar Agenda | Consultar el estado de Reservas | Consultar Clientes |
| Secciones comunes | Clientes, Equipo, Configuración y Caja según permisos | Las mismas secciones, con ayuda contextual | Las mismas secciones, con ayuda contextual |
| Capacidades pendientes | Caja sigue siendo una demostración local | Estadías, entradas y salidas pendientes de definición | Productos, Pedidos e Inventario pendientes |

El onboarding y la presentación de planes identifican las capacidades pendientes. Se conservan los códigos de plan y permisos. Reservas informa el estado actual de alojamiento y no introduce un modelo de estadías. La navegación específica se concentra en `app/src/features/business-experience.ts`.

Agenda muestra sus datos principales mientras llega la configuración. Los filtros activos se pueden limpiar y la fecha usa la zona del negocio. Servicios y Profesionales presentan primero sus listados; las fichas, altas y ediciones se abren bajo demanda. Categorías y habilitaciones se consultan al solicitarlas. Los diálogos permiten cerrar con Escape, devuelven el foco y conservan los datos ante errores de guardado. Las solicitudes anteriores se cancelan o descartan al cambiar de contexto.

### Medición

El script `app/e2e/task-14-performance.mjs` utiliza Chromium, Next.js en modo desarrollo con rutas calentadas y una API sintética con 100 ms de demora por solicitud. Se cuentan también las solicitudes de fondo durante los 500 ms posteriores a la señal de disponibilidad. Cada valor es una muestra, sensible a la carga de la máquina. La línea base se capturó antes de la implementación con los mismos datos y perfil de red.

Para repetir la medición posterior, ejecutar `node e2e/task-14-performance.mjs` desde `app/`. Requiere Chrome instalado, dependencias de la aplicación y los puertos 3198 y 3199 libres.

| Flujo | Antes, solicitudes / ms | Después, solicitudes / ms |
| --- | --- | --- |
| Agenda inicial | 13 / 295 | 6 / 663 |
| Cambio de fecha | 3 / 857 | 1 / 228 |
| Servicios inicial | 10 / 1125 | 2 / 652 |
| Ficha de servicio | 4 / 330 | 2 / 42 |
| Profesionales inicial | 7 / 1080 | 2 / 570 |
| Clientes inicial | 7 / 264 | 2 / 302 |

La medición inicial de Agenda anterior esperaba que el botón estuviera visible, incluso deshabilitado. La posterior espera que **Nuevo turno** esté habilitado, por lo que esos tiempos no son directamente comparables. El resto de los tiempos también corresponde a señales de interfaz específicas y no representa percentiles de producción. Se eliminaron, entre otras, las consultas de contexto antes de cambiar fecha y las cargas iniciales de categorías en Servicios.

### Verificación y límites

- AC1 y AC6 cuentan con pruebas de navegación y guardas por rubro. Playwright con API sintética recorrió los tres tipos desde onboarding en escritorio y móvil, verificó rutas incompatibles y cambió de organización entre los tres tipos.
- AC2 y AC3 cuentan con pruebas de componentes para Agenda, catálogos, permisos, diálogos y borradores. La prueba de navegador verificó el cierre con Escape y la devolución del foco.
- AC4 se verificó con respuestas secundarias demoradas en pruebas de componentes y con la medición anterior.
- AC5 incluyó `npm test` con 225 pruebas en 37 archivos, `npm run typecheck`, `npm run lint` y la ejecución sintética de navegador. Los recorridos Playwright de Agenda y catálogo contra la API real quedaron bloqueados por falta de `TEST_DATABASE_URL` aislada. Deben ejecutarse cuando esté disponible ese entorno.
- La revisión de navegador fue automatizada. La validación visual manual de B8b y las decisiones sobre el piloto y la retención siguen pendientes.
