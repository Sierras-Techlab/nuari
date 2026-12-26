# TASK-15 — Rediseño de Clientes

## Alcance

Adaptar la referencia `nuari_pantalla_clientes.tsx` al contenido de `/app/clientes` para Servicios, Hotelería y turismo y Comercio. Mantener los contratos de [TASK-09](TASK-09-feat-003-operational-catalog.md) y la experiencia por rubro de [TASK-14](TASK-14-navegacion-y-experiencia-operativa.md). El alcance incluye la pantalla compartida, sus pruebas y los pasos de alta de catálogo y Agenda.

La pantalla inicial tiene un directorio y un formulario permanente en dos columnas. La referencia usa una cabecera compacta, un directorio con filtros segmentados y paneles laterales bajo demanda. Adoptar esa distribución, la paleta verde y los estados de la maqueta con Manrope, Tailwind y Phosphor.

## Criterios de aceptación

- Mostrar nombre, teléfono, correo y estado en escritorio y filas compactas en móvil. Conservar el texto sobre huéspedes. Verificar escritorio y móvil sin desbordes, teclado, Escape y retorno del foco.
- Consultar búsqueda, estado y páginas por API. Distinguir carga, error con reintento, directorio vacío y búsqueda sin resultados. Consultar la ficha sólo al abrirla.
- Permitir alta, consulta y edición a todos los roles. Exigir nombre, admitir contactos opcionales y advertir coincidencias sin impedir el guardado. Reservar notas, archivo y reactivación a OWNER y ADMIN.
- Validar acceso antes de escribir, enviar la versión en cambios y conservar el borrador ante errores. Descartar respuestas, fichas y borradores al cambiar de usuario u organización.
- Revisar el diff, ejecutar pruebas, lint, typecheck y Playwright. Documentar diferencias con la maqueta y límites de verificación. Mantener el shell, los estilos globales, las dependencias y el backend fuera del alcance.

## Implementación y revisión

- `ClientsScreen` conserva la ruta y usa la membresía activa. El directorio se reinicia al cambiar usuario, organización o rol. Las consultas se cancelan al desmontar y las mutaciones comprueban que el panel siga montado después de validar el acceso y al recibir la respuesta.
- La vista de escritorio usa columnas alineadas y la móvil muestra los contactos bajo el nombre. El diálogo nativo abre la ficha, el alta o la edición. Revisar una coincidencia conserva el borrador. El archivo y la reactivación requieren confirmación. La copia de contactos usa el portapapeles del navegador.
- El adaptador de clientes provee las páginas, el detalle, las coincidencias y las escrituras. Se mantienen 25 registros por página frente a los 7 de la maqueta. La paginación usa `pageInfo` y muestra la cantidad de la página actual. Los duplicados se consultan por contacto y se excluye la ficha editada. Se omitieron los datos de ejemplo, los controles de simulación de rubro, rol, estado y tamaño, y el cálculo local de coincidencias. Los textos usan los rubros de Nuari.
- El diff se revisó contra los criterios. Las pruebas de Clientes cubren permisos, búsqueda, paginación, carga diferida, estados vacíos, reintento, validación, duplicados, borradores, versiones y cambio de contexto. Los recorridos de catálogo y Agenda abren el alta desde «Nuevo cliente». Catálogo también comprueba teclado, edición y persistencia tras recargar.

## Verificación

- En `app/`, `npm test` pasó con 231 pruebas en 37 archivos. `npm run typecheck`, `npm run lint` y `git diff --check` de los archivos versionados afectados pasaron.
- Playwright con Next.js y API sintética pasó en los tres rubros a 320, 390, 768 y 1440 px. Se revisaron capturas, anchos de documento, contenido y paneles con datos largos, búsqueda, teclado, Escape y retorno del foco. También se verificaron las solicitudes de alta, edición, archivo y reactivación con CSRF y versiones en PATCH. El navegador usó la copia local de Manrope del build porque Google Fonts estaba inaccesible durante la prueba.
- Pendiente la ejecución con API real de `npm run test:e2e -- operational-catalog.spec.ts task-11-agenda.spec.ts`. El arnés detuvo el arranque por ausencia de `TEST_DATABASE_URL`. Requiere esa URL y `TEST_DIRECT_URL` de una base aislada. La persistencia real y el recorrido completo de Agenda quedan pendientes de esa ejecución.
