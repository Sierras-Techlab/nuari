# TASK-17 — Puerto dinámico de la API local

## Alcance y criterios

- En desarrollo, Nest debe arrancar aunque 3001 esté ocupado. El sistema elige un puerto de loopback y el log muestra el puerto real.
- Next debe resolver el destino de `/api` y de las consultas server-side al iniciar o reiniciar Nest, en cualquier orden. Mantener método, cuerpo, origen, cookies y query. Si falta el destino, responder 503.
- Conservar los overrides explícitos, la configuración de producción y el contrato CSRF. Probar arranque, reinicio y solicitudes HTTP sin datos reales.

## Implementación y verificación

Nest usa el puerto 0 en desarrollo si se omite `PORT`. Publica el puerto efectivo y el PID en un archivo local ignorado por Git. Next resuelve el destino por solicitud según [ADR-006](../architecture/decisions/ADR-006-same-origin-web-api-transport.md). La configuración está en [setup](../development/setup.md).

Con 3001 ocupado, Nest arrancó en 63610 y luego en 63615. El mismo Next respondió 200 en health y CSRF, entregó la cookie y conservó el token y el origen del POST de Clientes. El origen válido llegó a la guardia de sesión (401 sin sesión) y el ajeno recibió 403. Con la API detenida, health devolvió 503.

Pasaron 9 pruebas unitarias de API, 1 HTTP y 38 de frontend, build de API, ambos typechecks, lint de API y ESLint de los archivos modificados. El lint global de frontend reportó errores en `app/.task14-public-check.cjs` y `app/src/features/workspace/team-screen.tsx`.
