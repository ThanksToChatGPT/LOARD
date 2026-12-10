# Capítulo 2. Mantenimiento, seguridad y crecimiento

## Herramientas del sistema

Elegimos las herramientas para mantener separados los datos, las reglas del negocio y las pantallas. Esto facilita corregir una parte sin rehacer todo el sistema.

- **Django:** organiza las reglas de cortes, SST y dossier en módulos. Su manejo de usuarios, permisos y migraciones permite mantener controles en el servidor y actualizar la base de datos de forma ordenada. La API usa Django REST Framework.
- **React:** permite reutilizar formularios, tablas y mensajes entre pantallas. Conservamos esta tecnología desde el prototipo para conectar la interfaz con la API sin cambiar la forma de trabajar de los usuarios.
- **PostgreSQL:** guarda las relaciones entre proyectos, trabajadores, cortes y documentos. Sus restricciones y transacciones ayudan a conservar datos consistentes. La implementación del backend también incluye una protección de la bitácora contra modificaciones y borrados en esta base de datos.
- **Tailwind:** permite mantener colores, tamaños y distribución consistentes y adaptar las pantallas a celular y escritorio. Los cambios compartidos se concentran en los estilos y componentes, evitando corregir cada pantalla por separado.
- **Docker:** reúne la configuración de la aplicación y sus dependencias para reproducir el entorno. La configuración local separa base de datos, API y servidor web; los datos y soportes se conservan en volúmenes. Los contenedores no reemplazan las copias de respaldo.

El prototipo del Hito 2 se conserva como antecedente. La aplicación actual está en `frontend/` y consulta la API de `backend/` para acceso, cortes, SST, dossier, bitácora y tablero. Ambos están integrados en la rama principal. La guía de ejecución y Docker se encuentra en `docs/role1-docker.md`.

## Mantenimiento y cambios de requisitos

Proponemos registrar cada solicitud con su origen, responsable, fecha de aplicación y criterio de aceptación. El responsable funcional valida la necesidad y el equipo técnico revisa qué pantallas, reglas, datos y pruebas se deben modificar.

1. **Registrar:** describir el cambio y adjuntar la norma o el requisito aprobado del cliente.
2. **Evaluar:** identificar los registros afectados, el riesgo y la necesidad de migrar datos. Priorizar fallos que permitan asignar personal no elegible o exponer información personal.
3. **Aprobar:** acordar alcance y fecha con el responsable de SST, Calidad o Dirección, según corresponda.
4. **Implementar y probar:** trabajar en una rama, actualizar las pruebas de aceptación y revisar permisos y errores. Conservar la trazabilidad de los registros anteriores.
5. **Publicar y comprobar:** generar un respaldo, aplicar las migraciones y revisar los flujos afectados. Si falla, detener los cambios y ejecutar el procedimiento de recuperación compatible con la versión de la base de datos.
6. **Documentar:** registrar la versión, actualizar el manual y explicar el cambio a quienes usan el sistema.

**Cambios en SST.** Si cambia una disposición aplicable del Decreto 1072 o una exigencia de seguridad, el responsable de SST revisará su impacto antes de modificar las reglas del sistema. Las pruebas deben cubrir documentos vigentes, próximos a vencer y vencidos, además del rechazo de personal no elegible. Los avisos de 30 y 15 días son una regla del proyecto; no se presentan como un plazo general impuesto por el decreto [1].

**Protección de datos.** Ante un cambio aplicable de la Ley 1581 o de la política de tratamiento, revisaremos finalidad, datos solicitados, accesos, conservación y atención de solicitudes de los titulares. Mantendremos el concepto de aptitud y sus fechas, sin incorporar diagnósticos médicos [2].

**Requisitos de Chevron.** Calidad deberá entregar la versión aprobada de los requisitos del cliente antes de modificar carpetas, formatos o criterios de aceptación. La actualización conservará las versiones anteriores y se probará con un dossier de ejemplo. No se incorporan exigencias contractuales que no estén documentadas.

## Seguridad y respaldo

Usamos ISO/IEC 27001 como referencia para organizar riesgos, responsabilidades y revisión de controles. Este plan no equivale a una certificación del sistema ni de la empresa [3].

Proponemos aplicar los siguientes controles antes de utilizar información real:

- Cuentas individuales y permisos según rol y proyecto; revocar accesos cuando una persona deje de necesitarlos. Verificar los permisos en la API, no solamente ocultar botones.
- Acceso por HTTPS, secretos fuera del repositorio y modo de depuración desactivado en el despliegue público.
- Descargas autenticadas de soportes. Limitar tipo y tamaño de los archivos y restringir los documentos de SST a los perfiles autorizados.
- Revisar dependencias y actualizaciones de seguridad antes de cada publicación. Probar los cambios en un entorno separado.
- Mantener una bitácora de acciones sin contraseñas, tokens ni diagnósticos. Restringir también las cuentas administrativas de la base de datos: la protección de la aplicación no elimina el riesgo de un administrador con privilegios elevados.
- Aplicar una política de tratamiento de datos y un canal para solicitudes de los titulares. Incluso el concepto de aptitud requiere acceso restringido por tratarse de información relacionada con la salud [2].

### Copias de respaldo y recuperación

Proponemos una copia diaria de PostgreSQL y de los soportes, además de una copia previa a cada actualización. Deben corresponder al mismo punto de recuperación; para obtener una copia consistente se detendrán temporalmente las escrituras. Cada respaldo se identificará con fecha y versión de la aplicación, se cifrará y se almacenará fuera del servidor principal con acceso restringido.

Como punto de partida, proponemos conservar 30 copias diarias y realizar una restauración mensual en un entorno aislado. Esta política deberá ajustarse a las obligaciones de conservación y a las necesidades de Loard; no fija un plazo para eliminar los registros originales. El responsable de operación registrará el resultado de cada restauración.

La recuperación comprende restaurar base de datos y archivos, levantar la versión compatible y verificar acceso, cortes, documentos y bitácora. Con una copia diaria, el objetivo inicial es perder como máximo 24 horas de cambios y recuperar el servicio en 8 horas. Son metas propuestas, pendientes de comprobar mediante una prueba de restauración y de aprobar con la empresa.

Si ocurre un incidente, se restringirá el acceso afectado, se conservarán las evidencias, se informará al responsable de la empresa y se revisarán las obligaciones de notificación aplicables. Después de recuperar el servicio se documentarán la causa y las medidas correctivas.

## Crecimiento en nube o servidor propio

En la nube, la configuración de Railway disponible usa un servicio web, PostgreSQL y un volumen privado de soportes. El plan inicial mantiene una sola réplica. Antes de aumentar recursos mediremos tiempos de respuesta, errores, espacio ocupado y comportamiento de las consultas.

Si la carga aumenta, primero se ajustarán consultas, paginación y capacidad de la instancia. Para usar varias réplicas será necesario separar los soportes en un almacenamiento privado compartido y revisar las tareas que no deban ejecutarse dos veces. La exportación de dossiers grandes podría pasar a una cola de trabajos. Estas mejoras se incorporarán cuando las mediciones las justifiquen.

En un servidor propio se podrá usar la distribución con Docker, pero Loard deberá asignar un responsable de actualizaciones, energía, conectividad, acceso físico y respaldo externo. Si se necesita acceso remoto, se habilitará una conexión segura; PostgreSQL no se expondrá directamente a internet. Un servidor local no garantiza por sí solo el funcionamiento sin conexión de los dispositivos de obra.

La elección entre nube y servidor propio se coordinará con el análisis de costos del capítulo 3 y con la capacidad de soporte de Loard. No se propone una capacidad de usuarios simultáneos sin medirla.

## Pendientes y deuda técnica

**Consistencia de la versión actual.** El frontend impide editar cortes visados, mientras que la API conserva un flujo que crea una nueva versión. El criterio debe ser único y debe aplicarse en el servidor. El catálogo de permisos también debe contrastarse con las responsabilidades acordadas: el reporte de integración identifica restricciones de acceso del Director al dossier. Estas diferencias se tratan como correcciones del MVP, no como funciones futuras.

**Deuda identificada en la integración.** El número de corte se representa con su identificador y la API no incluye ciudad, cliente ni actividades propias del corte. Los soportes del dossier no devuelven nombre ni tamaño. La interfaz controla el orden de versiones de documentos SIG, pero esta regla también necesita protección en la API. Una renovación de curso y una corrección comparten el mismo comportamiento. Priorizaremos cada ajuste según los criterios vigentes y mantendremos pruebas que cubran el comportamiento acordado.

**Tablero y validaciones.** El avance físico del backend corresponde a un promedio de porcentajes individuales sin ponderaciones contractuales. Su interpretación se debe mantener visible y no equivale a sumar cantidades con unidades diferentes. Cuando faltan fechas contractuales, los indicadores correspondientes no se pueden calcular. La confirmación de requisitos después del intervalo de Deshacer necesita una comprobación específica cuando se cierra la pestaña.

**Para una versión 2:** hacer configurables las reglas que hoy requieran cambios de código; mejorar la gestión de conflictos de sincronización; separar el almacenamiento de archivos para varias réplicas; automatizar exportaciones pesadas; y ampliar el monitoreo con datos de uso reales. Si alguna mejora resulta necesaria para cumplir un requisito obligatorio vigente, se resolverá antes del cierre del MVP.

Compras, cotizaciones e inventario siguen fuera del alcance actual. Su inclusión requeriría priorización y aprobación, no forma parte del mantenimiento comprometido.

## Continuidad del mantenimiento

La distribución del código permite localizar cada cambio sin recorrer todo el proyecto:

| Elemento | Ubicación | Uso en mantenimiento |
| --- | --- | --- |
| Pantallas y servicios de conexión | `frontend/src/` | Ajustes de formularios, consultas y mensajes de error. |
| Colores y clases compartidas | `frontend/src/styles/tokens.css` y `frontend/tailwind.config.ts` | Cambios de apariencia con revisión de contraste en ambos temas. |
| Reglas del negocio | `backend/cuts/`, `backend/sst/`, `backend/dossier/` | Validaciones de cortes, elegibilidad y documentos. |
| Usuarios y proyectos | `backend/accounts/` y `backend/projects/` | Sesión, roles y acceso a los datos del proyecto. |
| Auditoría | `backend/audit/` | Registro de cambios y protección del historial. |
| Configuración y despliegue | `backend/config/`, `compose.yaml` y `deployment/docker/` | Variables de entorno, imágenes y arranque. |

Antes de publicar una corrección ejecutaremos las pruebas del backend indicadas en la guía Docker y, en `frontend/`, `npm test` y `npm run build`. Después comprobaremos en el entorno de prueba el flujo modificado y sus errores esperados. Un rechazo por falta de permisos o por SST vencido es un resultado correcto cuando corresponde a la regla del negocio.

La revisión preventiva propuesta es mensual: dependencias, cuentas activas, espacio disponible, errores y restauración de una copia. Las correcciones de seguridad o fallos que bloqueen la operación tendrán atención prioritaria. El responsable técnico registrará el diagnóstico, la versión corregida y la comprobación posterior. Si una migración no puede revertirse de forma segura, recuperaremos la versión compatible desde el respaldo y evaluaremos cómo conservar los cambios posteriores.

## Referencias

[1] Decreto 1072 de 2015, artículo 2.2.4.6.26, Gestión del cambio. Función Pública. https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=72173

[2] Ley 1581 de 2012, principios, datos sensibles y derechos de los titulares. Función Pública. https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981

[3] ISO/IEC 27001:2022, Sistemas de gestión de seguridad de la información. ISO. https://www.iso.org/es/norma/27001
