# TASK-12 — Logs estructurados de la API

**Estado** — implementada y verificada localmente.

## Presentación en terminal

La salida interactiva de desarrollo muestra una línea legible por evento, con hora UTC, nivel, datos principales y colores cuando la terminal los admite. La salida de producción y las redirecciones conservan JSON por defecto. `LOG_FORMAT` permite seleccionar `auto`, `pretty` o `json`. La vista legible conserva la protección de datos sensibles.

Los criterios adicionales son la selección automática del formato, la ausencia de colores en salidas redirigidas y la conservación de JSON para procesamiento externo.

## Alcance

Registrar en la salida estándar de NestJS el inicio y fin de cada solicitud HTTP, errores, eventos de seguridad y correo, disponibilidad de PostgreSQL y ciclo de vida del servidor. Usar registros estructurados, hora UTC, identificador de solicitud generado por la API y duración monotónica. Incluir la ruta registrada y la organización sólo después de validar la membresía.

Los registros omiten cuerpos, parámetros de consulta, valores de ruta, credenciales, cookies, direcciones y mensajes de excepción. Los fallos inesperados incluyen tipo y ubicación de código cuando estén disponibles. La API devuelve el identificador de solicitud en `X-Request-Id`.

Se mantienen los contratos HTTP existentes. No se añaden dependencias, almacenamiento de logs, migraciones ni servicios externos.

## Criterios de aceptación

| ID | Resultado |
| --- | --- |
| AC1 | Cada solicitud tiene hora UTC, identificador correlacionable, ruta de plantilla, estado y duración al finalizar. Una conexión interrumpida se registra una sola vez. |
| AC2 | Los fallos inesperados y de PostgreSQL se registran con nivel de error y datos técnicos seguros. Los rechazos de seguridad conservan su código y nivel de advertencia. |
| AC3 | Los logs de solicitudes y eventos nunca incluyen valores sensibles de entrada o excepción. Las solicitudes concurrentes mantienen su propio identificador. |
| AC4 | Arranque, cierre y eventos existentes de identidad, correo y límites se emiten como JSON en producción. La documentación explica su lectura y el modo watch local. |
| AC5 | Pasan pruebas HTTP y unitarias relacionadas, lint y typecheck de la API. |

## Implementación y revisión

El middleware genera el identificador y registra el resultado al terminar o interrumpirse la respuesta. El filtro de excepciones registra errores técnicos seguros y conserva los contratos HTTP. El logger integra los eventos de Nest, identidad, correo y límites. El servidor registra su arranque y cierre.

La revisión contra AC1–AC5 comprobó rutas de plantilla, correlación concurrente, omisión de datos sensibles, errores de PostgreSQL y salida JSON. Los logs se envían a la salida estándar. La captura y retención dependen del entorno de despliegue.

La presentación de terminal permite elegir entre salida legible y JSON. Los colores dependen de la terminal y `NO_COLOR`. La vista legible omite mensajes informativos repetitivos de arranque de Nest.

## Verificación

Desde `api/` se ejecutaron con éxito `npm run typecheck`, `npm run lint`, `npm test` (176 pruebas en 31 archivos), `npm run build` y `npx vitest run --config ./vitest.config.e2e.ts test/app.e2e-spec.ts` (1/1). Las pruebas HTTP de logging cubren errores, permisos, entradas sensibles, concurrencia y cierre anticipado.

Se comprobó también el arranque del compilado con una base local inaccesible y una consulta a `/api/health` mediante HTTP. La respuesta y los eventos JSON fueron correctos. Un puerto inválido produjo el evento de error y el código de salida esperado. No se ejecutaron pruebas con PostgreSQL real ni se verificó el cierre por señales en Windows.

Con la presentación de terminal se ejecutaron `npm run lint`, `npm run typecheck`, `npm test` (180 pruebas en 32 archivos) y `npm run build`. El compilado respondió a `/api/health` y emitió correctamente los formatos `pretty` y `auto` con salida redirigida.
