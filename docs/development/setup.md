# Configuración de desarrollo

## Requisitos

- Node.js 24.
- npm 11.
- Una cuenta y proyecto de Neon sólo cuando se necesite ejecutar consultas o migraciones reales.

El frontend y la API son proyectos npm independientes. No existe un workspace ni un `package.json` en la raíz.

## Instalación

Frontend:

```bash
cd app
npm ci
```

API:

```bash
cd api
npm ci
```

Cada aplicación tiene su propio `package-lock.json`. Usar `npm install` al agregar o actualizar dependencias y `npm ci` para reproducir el lockfile sin modificarlo.

## Variables de ambiente

### API

Copiar `api/.env.example` a `api/.env` y reemplazar los placeholders cuando corresponda:

```text
WEB_ORIGIN=http://localhost:3000
DATABASE_URL=postgresql://...        conexión pooled para el runtime
DIRECT_URL=postgresql://...          conexión directa para Prisma CLI
CSRF_SECRET=<secreto aleatorio de 32 bytes o más>
RATE_LIMIT_SECRET=<otro secreto aleatorio de 32 bytes o más>
RESEND_API_KEY=<clave server-only>
EMAIL_FROM=<remitente verificado>
TRUSTED_PROXY_CIDRS=<proxies configurados explícitamente, si aplica>
```

En desarrollo, omití `PORT` o usá `PORT=0` para que el sistema asigne un puerto libre en `127.0.0.1`. El evento `server.started` muestra el puerto efectivo. Si necesitás un puerto fijo, definí `PORT` entre 1 y 65535. En producción el valor predeterminado es 3001.

La API puede iniciar y responder el health check sin consultar PostgreSQL porque Prisma conecta de forma diferida. Las operaciones de datos sí requieren un `DATABASE_URL` válido.

### Frontend

En desarrollo, dejá `API_INTERNAL_URL` sin definir para descubrir la API local. Para apuntar a un destino fijo, configurá el origen en `app/.env.local` y reiniciá Next:

```text
API_INTERNAL_URL=http://localhost:3001
```

`API_INTERNAL_URL` es sólo server-side y es obligatorio en producción. El navegador llama al origen actual por `/api`, que Next reescribe a la API. No definir un origen API cross-site ni poner secretos en variables `NEXT_PUBLIC_*`.

### Origen web y CSRF

`WEB_ORIGIN` debe coincidir exactamente con el origen que se abre en el navegador, incluidos protocolo, nombre y puerto. El valor predeterminado es `http://localhost:3000`. Si Next inicia en otro puerto o se usa `127.0.0.1`, configurá ese origen en `api/.env` y reiniciá la API. El navegador debe acceder a la API mediante `/api` en el origen web.

Ante un 403 con `CSRF_INVALID`, buscá el evento `security.csrf_rejected` con el mismo identificador de solicitud. `CSRF_ORIGIN_MISMATCH` indica un origen distinto del configurado; `CSRF_TOKEN_MISSING` o `CSRF_TOKEN_MISMATCH` indican un problema con la cookie o el token. La web renueva el token y reintenta una vez ante un rechazo CSRF. Los logs omiten orígenes, cookies y tokens.

## Ejecución local

En `app/`:

```bash
npm run dev
```

El frontend fija `turbopack.root` en la raíz del repositorio desde `app/next.config.ts`. Esto evita que Next infiera una raíz distinta según los lockfiles presentes y genere una carpeta `app/app/` que oculta las rutas reales de `app/src/app/`.

En `api/`:

```bash
npm run start:dev
```

- Web: `http://localhost:3000`
- API directa: `http://127.0.0.1:<puerto>/api` con el puerto del log de Nest.
- Proxy same-origin de la API: `http://localhost:3000/api`
- Health: `http://localhost:3000/api/health`

`start:dev` ejecuta `nest start --watch` y recompila y reinicia la API al cambiar archivos TypeScript. El modo de producción se inicia con `npm run start:prod` después de `npm run build`.

## Logs de la API

Los registros se ven en la terminal al ejecutar `npm run start:dev`. En una terminal interactiva de desarrollo se muestran líneas legibles con colores. El compilador de Nest puede imprimir también texto propio.

```text
2026-12-20 15:30:00.123Z INFO  HTTP ← GET /api/health 200 2.4 ms req=11111111-1111-4111-8111-111111111111
```

`LOG_FORMAT=auto` es el valor predeterminado. Usa la vista legible en terminales de desarrollo y JSON en producción o al redirigir la salida. `LOG_FORMAT=pretty` y `LOG_FORMAT=json` permiten elegir el formato. `NO_COLOR` desactiva los colores. La vista legible omite los mensajes informativos repetitivos de arranque de Nest. El formato JSON incluye esos eventos.

Ejemplo del formato JSON

```json
{"time":"2026-12-20T15:30:00.123Z","level":"info","event":"http.request.completed","requestId":"11111111-1111-4111-8111-111111111111","method":"GET","route":"/api/health","durationMs":2.4,"status":200}
```

- `time` usa UTC en formato ISO 8601. `requestId` se genera en la API y se devuelve en `X-Request-Id` para localizar los registros de una respuesta.
- `http.request.started` marca el ingreso. `http.request.completed` incluye estado, duración y plantilla de ruta. `http.request.aborted` indica un cierre anticipado. La ruta figura como `unresolved` cuando el servidor no llegó a identificarla.
- Los errores inesperados y de conexión a PostgreSQL generan `http.request.failed` o `database.unavailable`. Los eventos de autenticación, límites, correo y ciclo de vida usan nombres propios. Los estados 401, 403 y 429 se registran como advertencias, y los 5xx como errores.
- La organización se incluye sólo si la API validó la membresía. Los registros omiten cuerpos, consultas, valores de ruta, credenciales, cookies, direcciones y mensajes de excepción.

La API no guarda archivos ni aplica rotación. En un despliegue, la plataforma debe capturar la salida estándar y definir acceso, retención y rotación. Estos logs operativos son independientes de la auditoría de negocio persistida.

## Prisma

Prisma 7 genera el cliente en `api/src/generated/prisma`, directorio ignorado y regenerable.

Desde `api/`:

```bash
npm run db:generate
npm run db:migrate:dev
npm run db:migrate:deploy
npm run db:studio
```

Los comandos leen `DIRECT_URL` mediante `api/prisma.config.ts`. Las migraciones de identidad, organizaciones y suscripciones se ejecutan sólo sobre una base aislada de desarrollo/staging; no usar `db push` ni bases productivas para pruebas.

## Instalación productiva

La API no necesita Prisma CLI en ejecución. Para excluir dependencias de desarrollo y peers opcionales:

```bash
npm ci --omit=dev --omit=optional
```

Ese árbol productivo se verifica con `npm audit --omit=dev --omit=optional`.

## Versiones iniciales relevantes

- Next.js 16.3.3 y React 19.2.8.
- NestJS 12.0.1.
- Prisma y adaptador PostgreSQL 7.10.0.
- Axios 1.20.0.
- Vitest 4.1.x.
- TypeScript 5.9.x en el frontend y 6.0.x en la API.

## Resolución de problemas

- Si falta el cliente Prisma generado, ejecutar `npm run db:generate` desde `api/` con `DIRECT_URL` definido.
- Si Next informa que no existe `LayoutProps`, ejecutar `npm run typecheck` desde `app/`; el script genera los tipos antes de invocar TypeScript.
- Si Next responde 404 o `PageNotFoundError` para todas las rutas, comprobar que el servidor se inició desde `app/` y que no existe una carpeta generada `app/app/`. Detener el servidor antes de limpiar sus artefactos y reiniciarlo.
- Si Prisma no puede conectarse, comprobar que el runtime usa la URL pooled en `DATABASE_URL` y Prisma CLI la directa en `DIRECT_URL`.
- Si el puerto fijo de la API está ocupado, quitá `PORT` y `API_INTERNAL_URL` de los archivos locales y reiniciá ambos procesos. Si `/api` devuelve 503, verificá que Nest esté activo en el mismo repositorio.
