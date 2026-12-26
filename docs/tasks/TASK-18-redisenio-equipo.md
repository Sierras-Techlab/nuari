# TASK-18 — Rediseño de Equipo

## Alcance

Adaptar la referencia `nuari_pantalla_equipo.tsx` al contenido compartido de `/app/equipo` en Servicios, Hotelería y turismo y Comercio. Reutilizar los contratos de [TASK-08](TASK-08-feat-002-organization-members-invitations.md) y la navegación de [TASK-14](TASK-14-navegacion-y-experiencia-operativa.md). El alcance comprende la pantalla y sus pruebas. Quedan fuera el shell, los estilos globales, el backend, las dependencias, la redirección protegida y la aceptación pública.

## Criterios de aceptación

1. Encabezado Equipo, acción de invitación según permisos, listas Con acceso e Invitaciones con contadores, insignias y fechas. Filas alineadas en escritorio y apiladas en móvil. Panel lateral y hoja inferior accesibles por teclado, con Escape y retorno de foco. En Servicios, enlace a Profesionales.
2. Mostrar solo miembros activos, marcar Vos, buscar por nombre o correo, filtrar por rol, limpiar y expandir a partir de cinco cuentas. Cubrir carga, error con reintento, vacío y búsqueda sin resultados.
3. OWNER invita a ADMIN o EMPLOYEE y puede asignar OWNER desde Gestión. ADMIN invita y gestiona únicamente EMPLOYEE, sin elevar roles. EMPLOYEE consulta miembros. Proteger la cuenta propia y el último propietario activo.
4. Validar correo, membresía y duplicados vigentes. Informar los siete días de vigencia. Excluir aceptadas, distinguir estados y permitir revocar solo las pendientes autorizadas. Confirmar cambios de rol, revocación de invitación y pérdida de acceso a la organización con conservación de cuenta e historial.
5. Usar los seis métodos de la API del navegador. Evitar envíos duplicados, actualizar tras éxito y descartar resultados tardíos al cambiar de organización, usuario o rol. Documentar límites de la API y omitir simuladores.
6. Revisar el diff, ejecutar pruebas de componentes, lint, typecheck y Playwright de permisos. Verificar escritorio y móvil con textos largos y teclado. Registrar el alcance de la verificación sintética si falta PostgreSQL aislado.

## Implementación y revisión

- Criterios 1 y 2. `TeamScreen` usa el ancho disponible dentro del shell para apilar las filas y los filtros. Conserva Manrope y usa Phosphor para los iconos. El diálogo nativo abre el panel lateral o la hoja inferior. El directorio muestra cinco cuentas por defecto y busca en todas, sin distinguir tildes. Servicios enlaza a Profesionales al pie.
- Criterios 3 y 4. Los controles dependen de la membresía activa y de la cuenta de destino. ADMIN puede revocar accesos de empleados sin cambiar su rol. EMPLOYEE solo consulta miembros. El cambio de rol requiere confirmación adicional. Se omiten los datos de ejemplo, los selectores de simulación y las acciones locales ficticias de la referencia.
- Criterio 5. La pantalla despliega los datos de los adaptadores de `browser.ts` y vuelve a consultar tras cada operación. El cambio de organización, usuario o rol reinicia el estado y cancela las lecturas. Los resultados de mutaciones tardías se descartan. El diff de código se limita a la pantalla y sus pruebas.

### Límite del historial de invitaciones

`listInvitations` en `api/src/organizations/organizations.service.ts` devuelve solo invitaciones vigentes sin aceptar ni revocar. Equipo distingue los estados disponibles y conserva en memoria los vencimientos observados y las revocaciones confirmadas durante la visita. Una recarga o cambio de contexto descarta ese registro. Consultar el historial previo requiere ampliar el contrato de lectura.

## Verificación

- Criterio 6. En `app/` pasaron 70 pruebas de siete archivos de Equipo, páginas privadas, invitaciones, configuración, navegación móvil, acceso y cliente HTTP. Pasaron `npm run typecheck`, `npm run lint` y `git diff --check` sobre los archivos de la pantalla.
- Playwright con Chromium, Next y respuestas HTTP sintéticas pasó en Servicios con OWNER a 1440 y 320 px, Hotelería y turismo con ADMIN a 390 px y Comercio con EMPLOYEE a 360 px y OWNER a 768 px. Se comprobaron la redirección protegida, la búsqueda, la expansión del listado, los permisos, las confirmaciones y el refresco. Se revisaron capturas con nombres y correos largos y se verificó la ausencia de desbordamiento horizontal. Tab y Shift+Tab recorrieron el diálogo de invitación. Escape devolvió el foco al iniciador de ambos paneles.
- `npm run test:e2e -- authentication.spec.ts` se detuvo al iniciar el entorno por falta de `TEST_DATABASE_URL`. Queda pendiente ejecutar el recorrido con PostgreSQL aislado y comprobar las mutaciones, la entrega y la aceptación de invitaciones con la API real.
