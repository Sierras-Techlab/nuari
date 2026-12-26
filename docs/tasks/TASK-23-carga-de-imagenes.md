# TASK-23 — Carga de imágenes para la ficha pública

## Objetivo y estado

Permitir que una organización cargue y publique logo y portada en su ficha pública existente, conservando la API como autoridad de permisos y metadatos. La carga debe integrarse con Configuración y `/{slug}` sin permitir que el cliente elija rutas u objetos de otra organización.

**Estado:** contrato inicial para revisión; implementación no iniciada. Crear esta tarea no autoriza cambios de código, infraestructura ni configuración de Cloudflare.

## Contexto

- TASK-19 implementó publicación y apariencia por organización. El logo sigue mostrándose como iniciales porque no existe almacenamiento autorizado de archivos.
- La ficha pública actual admite apariencia tipada y no acepta URLs arbitrarias de portada. La referencia de la imagen debe ser propiedad de Nuari, no un URL externo ingresado libremente.
- El stack separa Next.js y NestJS; la API es la única capa que accede a PostgreSQL. R2 está previsto para archivos en `docs/architecture/deployment.md`.
- Logo y portada son contenido público cuando se muestran en `/{slug}`. Esta tarea no habilita carga de documentos privados.

## Alcance

- Añadir carga, reemplazo y eliminación de logo y portada de la organización desde Configuración, dentro del flujo actual de edición de la ficha.
- Integrar la imagen guardada con la ficha pública `/{slug}` y su vista previa existente. Si no hay logo, conservar las iniciales actuales; si no hay portada, conservar el fondo/preset actual.
- Usar Cloudflare R2 mediante API compatible con S3. NestJS emite una URL firmada `PUT` de corta duración para un único objeto; el navegador envía el archivo directamente a R2. No agregar un framework de uploads al frontend.
- Usar `@aws-sdk/client-s3` y `@aws-sdk/s3-request-presigner` sólo en la API. Configurar cliente S3 con endpoint de cuenta R2 y credenciales server-only. El bucket no debe aceptar escritura pública.
- La API deriva organización, rol, tipo de imagen y clave de objeto desde la sesión y la ruta del recurso. Nunca acepta `organizationId`, bucket o key arbitrarios del cliente.
- Usar claves opacas generadas por la API bajo un prefijo tenant-aware y un área temporal. La imagen no se publica hasta que la API confirme la carga.
- Validar extensiones/tipos permitidos (JPEG, PNG y WebP), tamaño máximo de 5 MiB por imagen y dimensiones máximas razonables para evitar archivos desproporcionados. No aceptar SVG, HTML ni URLs remotas.
- Verificar en API la existencia, tamaño y tipo esperado del objeto antes de asociarlo. Validar contenido de imagen por firma/decodificación, no confiar sólo en el `Content-Type` declarado por el navegador. Normalizar la imagen y quitar metadatos EXIF antes de hacerla pública; justificar y encapsular cualquier dependencia de procesamiento (por ejemplo, Sharp) en el módulo de archivos.
- Persistir referencias internas de objeto en la organización o en un modelo de medios mínimo si el esquema existente lo requiere. No persistir URL firmada ni exponer key temporal. La lectura pública debe proyectar sólo la referencia pública necesaria.
- Servir imágenes públicas mediante un dominio de entrega de R2 configurado por ambiente o una estrategia equivalente documentada; no exponer credenciales ni endpoint de administración. Configurar CORS de R2 para los orígenes web explícitos de cada ambiente.
- Al reemplazar/eliminar, desasociar de forma transaccional y borrar el objeto anterior sin dejar la ficha apuntando a una imagen faltante. Limpiar cargas temporales vencidas y fallidas con mecanismo idempotente documentado; no agregar worker/cola sin necesidad.
- Mantener separación por organización en autorización, persistencia y acceso de objetos. OWNER puede administrar estas imágenes conforme al permiso de publicación/apariencia existente; otros roles no pueden cargarlas, reemplazarlas ni borrarlas.

## Fuera de alcance

Imágenes de clientes, personal, servicios, productos, habitaciones o reservas; galerías múltiples; archivos privados; edición avanzada/recorte interactivo; URLs arbitrarias; CDN o servicio de transformación adicional; migración de imágenes externas; y cambios en planes, límites comerciales o suscripciones.

## Contrato de API propuesto

Definir endpoints NestJS bajo la organización autenticada para:

1. Solicitar carga para un tipo permitido (`logo` o `cover`) y recibir URL firmada, método, headers requeridos y un identificador temporal opaco.
2. Confirmar la carga del identificador temporal; la API valida pertenencia al tenant, expiración, límites y bytes del objeto, procesa/normaliza la imagen y asocia la referencia.
3. Eliminar una imagen existente del tipo autorizado.

Las rutas concretas, DTOs, estados HTTP y control de concurrencia se documentarán en el bloque de diseño de implementación. Una URL firmada sólo concede `PUT` sobre una clave, vence pronto y no concede lectura/listado/borrado. La misma URL no puede usarse para otro objeto o tipo.

## Criterios de aceptación

| ID | Resultado verificable |
| --- | --- |
| AC1 | OWNER puede cargar, reemplazar y quitar logo y portada desde Configuración. La vista previa y `/{slug}` muestran la referencia persistida; ausencia de imagen conserva los fallbacks actuales. |
| AC2 | La API valida membresía, tenant y permiso antes de firmar. El cliente no puede elegir tenant, bucket, key, tipo no soportado ni asociar un objeto que pertenezca a otra organización. |
| AC3 | La carga directa usa URL `PUT` de un solo objeto y expiración breve. Credenciales R2, tokens y URLs temporales no aparecen en logs, respuestas de lectura pública ni configuración `NEXT_PUBLIC_*`. |
| AC4 | API rechaza tipo real no permitido, archivo inválido, dimensiones excesivas, archivo superior a 5 MiB y carga expirada/incompleta. El cliente recibe errores recuperables sin perder los demás cambios de Configuración. |
| AC5 | Una imagen se vuelve visible sólo después de verificarla y asociarla. La respuesta pública contiene sólo una URL/referencia pública permitida y nunca expone datos de cuenta, bucket privado, claves temporales ni metadatos EXIF. |
| AC6 | El bucket niega cargas anónimas directas. CORS permite sólo los orígenes configurados; una URL firmada expirada, alterada o reutilizada para otro método/clave falla. |
| AC7 | Reemplazo y eliminación mantienen consistencia entre base y objeto. Un fallo de borrado no rompe la imagen ya asociada; la limpieza temporal se puede reintentar sin borrar objetos vigentes. |
| AC8 | Pruebas cubren permisos y aislamiento entre organizaciones, firmas/expiración, validación real de imagen, reemplazo, eliminación y fallos parciales. E2E cubre escritorio/móvil y teclado; typecheck, lint, builds y pruebas relevantes de API/web pasan. |
| AC9 | Documentación de ambiente explica las variables y el setup de R2 sin secretos. Se actualizan arquitectura/despliegue, TASK-19/ADR-010 si cambia su contrato, snapshot y known issues. |

## Bloques sugeridos

1. **Diseño y contrato:** inspeccionar Organization/publicAppearance, permisos y proyección pública existentes; elegir representación persistida y entrega pública; documentar endpoint/estados y estrategia de limpieza. Registrar ADR si fija una decisión arquitectónica relevante.
2. **API y almacenamiento:** módulo/adaptador R2, firma, finalización, verificación/procesamiento de imagen, persistencia tenant-aware, reemplazo y eliminación.
3. **Frontend y ficha pública:** controles accesibles en Configuración, progreso/errores, vista previa y render de logo/portada en `/{slug}`.
4. **Verificación y documentación:** pruebas focalizadas, E2E aplicables, variables/CORS por ambiente y actualización de documentación viva.

## Dependencias y restricciones

- Confirmar que la cuenta Cloudflare y el bucket R2 para desarrollo/staging estén disponibles antes de integrar o ejecutar E2E reales. No usar credenciales de producción en pruebas.
- No agregar `@aws-sdk/*` ni procesador de imágenes al bundle web; las dependencias de producción se justifican y fijan en API.
- La política y retención de datos reales sigue pendiente. Las imágenes cargadas para esta tarea son contenido público de la organización y deben poder eliminarse desde Configuración.
- Mantener el transporte del frontend por API same-origin para crear/finalizar operaciones; el `PUT` firmado va directo al endpoint R2 requerido por la firma, con CORS explícito.

No iniciar implementación hasta revisar este contrato y completar el diseño del bloque 1. La integración debe extender las funciones de Configuración y ficha pública existentes en vez de crear una pantalla o dominio de medios independiente.
