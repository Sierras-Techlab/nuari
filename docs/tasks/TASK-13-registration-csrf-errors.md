# TASK-13 — Errores de registro y CSRF

## Alcance

Corregir la interpretación de errores HTTP en la web para que el registro recupere el código de la API y pueda renovar un token CSRF rechazado. Mantener la validación de origen y la firma de la API. Registrar la causa técnica del rechazo mediante valores fijos, sin datos de solicitudes ni credenciales.

## Criterios de aceptación

| ID | Resultado |
| --- | --- |
| AC1 | Un rechazo HTTP con `CSRF_INVALID` renueva el token y reintenta una sola vez con los mismos datos. |
| AC2 | Si el rechazo persiste, la interfaz muestra una indicación en español y nunca el mensaje interno de Axios. |
| AC3 | Los errores de transporte o respuestas inesperadas se presentan con mensajes seguros y no se reintentan automáticamente. |
| AC4 | La API mantiene sus controles y registra una causa técnica fija para cada rechazo CSRF, sin tokens, cookies ni orígenes. |
| AC5 | Pruebas de errores, reintento y validación CSRF, además de lint y typecheck de ambos proyectos. |

## Implementación y verificación

La web interpreta primero la respuesta de Axios y conserva el código de la API para renovar CSRF. Los errores inesperados muestran mensajes seguros. La API registra motivos fijos de rechazo y mantiene la validación de origen y firma. La API local se reinició con `WEB_ORIGIN=http://localhost:3000` para coincidir con Next.

Pasaron 37 pruebas focalizadas de web, 17 pruebas de seguridad de API y una prueba HTTP de registro con token vencido o reemplazado y origen ajeno. Lint y typecheck pasaron en ambos proyectos. Playwright de autenticación no inició por falta de `TEST_DATABASE_URL`; queda pendiente la verificación completa con PostgreSQL aislado.

El 26 de diciembre de 2026, Next escuchaba en el puerto 3000 y la API aún validaba el puerto 3002. Tras corregir `api/.env` y reiniciar Nest, `GET /api/auth/csrf` devolvió 200 por el proxy y directamente. Con el token y la cookie emitidos, `POST /api/organizations/:id/customers` desde el puerto 3000 llegó a la guardia de sesión (401 sin sesión). Desde el puerto 3002 devolvió 403 `CSRF_INVALID`. Pasaron las 9 pruebas unitarias de configuración y CSRF, la prueba HTTP de registro, lint y typecheck de la API.
