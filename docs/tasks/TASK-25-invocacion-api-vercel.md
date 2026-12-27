# TASK-25 — Invocación de la API en Vercel

## Alcance y criterios

El despliegue de producción `dpl_5H2fc3J9VBKXKVTwy7PjjqejJ3Hv` devuelve 500 al invocar CSRF. El servicio debe exportar Express sin esperar el arranque de Nest en el nivel del módulo. Las solicitudes concurrentes deben compartir la inicialización y recibir una respuesta 503 sin datos sensibles si falla o supera el plazo de espera. Mantener el prefijo `/api`, el contrato de salud y las protecciones de registro.

Verificar el artefacto compilado, las solicitudes simultáneas, la recuperación ante un arranque lento y el flujo HTTP de CSRF. Comprobar el despliegue en Preview antes de promoverlo y distinguir la evidencia local de la remota.

## Implementación y verificación

El entrypoint exporta Express sin espera al cargar el módulo. La primera petición inicia Nest. Se eligió un plazo de 10 segundos por petición, con reutilización del arranque pendiente y reintento después de un error. El comportamiento se documenta en [Despliegue](../architecture/deployment.md).

En `api/` pasaron `npm run build`, `npm run typecheck`, `npm run lint`, tres pruebas unitarias de CSRF y cuatro pruebas HTTP de Vercel y registro. El artefacto `dist/vercel.js` respondió 200 en salud y CSRF en paralelo con configuración de producción sintética, limitador simulado y cookie `__Host-nuari_csrf`. La suite de autenticación con PostgreSQL quedó bloqueada por falta de `TEST_DATABASE_URL` y `TEST_DIRECT_URL`.

Producción devolvió 500 `INTERNAL_FUNCTION_INVOCATION_FAILED` para salud y CSRF antes del cambio. El build identificó `src/vercel.ts` y Vercel no devolvió logs de la aplicación. La causa raíz sigue abierta. Falta validar el cambio en Vercel. El estado de las variables de Preview figura en [problemas conocidos](../../.ai/known_issues.md).
