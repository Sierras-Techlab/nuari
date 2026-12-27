# Despliegue

## Topología inicial

```text
Users
  |
  v
  Vercel Services: Next.js web + NestJS API
  |
  | TLS + pooled connection
  v
Neon PostgreSQL: São Paulo
```

## Frontend

Next.js y NestJS se despliegan como servicios separados en el mismo proyecto Vercel mediante [`vercel.json`](../../vercel.json). El rewrite envía `/api/*` al servicio API y el resto a Next. El navegador consume `/api` en el mismo origen web.

Next usa `API_INTERNAL_URL` server-only, inyectada por un service binding hacia Nest, para sus solicitudes server-side según [ADR-006](decisions/ADR-006-same-origin-web-api-transport.md). Vercel solo resuelve bindings en runtime, por eso Next no declara además un rewrite interno durante el build de Vercel. La URL interna no se publica en componentes ni variables `NEXT_PUBLIC_*`.

Vercel Services está en beta. Antes de promover un Preview, configurar las variables de la API para ese entorno, con secretos propios, una base aislada y el origen HTTPS exacto del Preview. Verificar salud, autenticación, CSRF, cookies y acceso a PostgreSQL.

## API

El servicio Express exporta la aplicación de inmediato desde [`api/src/vercel.ts`](../../api/src/vercel.ts). La primera solicitud inicia Nest y las concurrentes comparten ese arranque. Si falla, la solicitud recibe un 503 genérico y la siguiente puede reintentar. Si supera 10 segundos, la solicitud recibe 503 y el arranque sigue en curso. El servidor local usa `api/src/main.ts` y `listen()`.

Los eventos `server.vercel_starting`, `server.vercel_ready`, `server.vercel_start_failed` y `server.vercel_start_timeout` permiten seguir el arranque. Probar primero `GET /api/health`, que no consulta PostgreSQL. Para `GET /api/auth/csrf`, enviar el encabezado `Origin` con el origen configurado o usar el navegador desde ese origen. La emisión del token usa el limitador de PostgreSQL.

La operación inicial debe incluir:

- HTTPS mediante proxy o plataforma administrada.
- Health check.
- Logs estructurados.
- Reinicio automático.
- Variables de ambiente administradas fuera del repositorio.
- Estrategia de despliegue y rollback.

El runtime configura `WEB_ORIGIN` exacto para CORS con credenciales, CSRF y validación de origen. Configurar `TRUSTED_PROXY_CIDRS` explícitamente para la infraestructura de ingreso; no habilitar confianza global.

El servicio API requiere `DATABASE_URL`, `DIRECT_URL`, `WEB_ORIGIN`, `CSRF_SECRET`, `RATE_LIMIT_SECRET`, `BOOKING_SUBMISSION_SECRET`, `MANAGEMENT_TOKEN_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM` y `TRUSTED_PROXY_CIDRS`. Los cuatro secretos deben ser distintos y tener al menos 32 bytes. `DIRECT_URL` se usa para generar Prisma Client durante la instalación y para migraciones; no se usa en solicitudes normales. `API_INTERNAL_URL` llega al servicio Next por el binding de Vercel y no se configura manualmente.

La API emite [logs estructurados](../development/setup.md#logs-de-la-api) por la salida estándar. El entorno de despliegue debe capturarlos y definir sus permisos y retención.

Un único VPS puede ser suficiente para validar, pero no se debe confundir separación de aplicaciones con alta disponibilidad.

## Base de datos

PostgreSQL estará administrado por Neon en São Paulo. La API utilizará una conexión pooled para tráfico normal y una conexión directa separada para migraciones y tareas administrativas.

Las credenciales de producción no estarán disponibles en el frontend ni se versionarán.

Antes de utilizar datos reales se debe contar con:

- Plan apropiado para producción.
- Ventana de restauración configurada.
- Exportación lógica cifrada fuera del proveedor.
- Prueba de restauración documentada.
- Alarmas o monitoreo de capacidad y errores.

## Ambientes

Se mantendrán ambientes separados:

- Desarrollo local.
- Staging o preview.
- Producción.

Cada ambiente tendrá credenciales y base o branch separados. Las migraciones se probarán fuera de producción antes de aplicarse.

`API_INTERNAL_URL`, `WEB_ORIGIN`, secretos de CSRF/rate limiting y credenciales de correo son configuración independiente por ambiente; no exponer secretos al cliente ni habilitar previews no autorizados.

## Región y latencia

La API y la base deben ejecutarse en regiones cercanas entre sí. Si el runtime de la API permite elegir región, São Paulo es la preferencia inicial para mantener baja latencia hacia Neon y hacia usuarios argentinos.

## Procesos asíncronos

Webhooks que requieran confirmación rápida, reintentos o procesamiento prolongado podrán delegarse a un worker futuro. No se agregará Redis, una cola o un worker sin un caso de uso que determine sus requisitos de entrega e idempotencia.

## Archivos y correo

Cloudflare R2 y Resend son proveedores previstos, no dependencias obligatorias de la inicialización. Sus adaptadores se incorporarán desde el módulo de integraciones cuando una funcionalidad aprobada los necesite.
