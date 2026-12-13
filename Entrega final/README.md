# Entrega final

[Volver al inicio del repositorio](../README.md)

Entrega final de Loard: cómo el proyecto pasó del diseño de los hitos 1 y 2 al sistema que funciona hoy (MVP 1). Aquí está todo lo que hicimos. Desde este README se llega a cualquier archivo del repositorio que lo respalda.

## Las partes de la entrega

1. [Consolidado de Ingeniería recapitulativo](1.%20Consolidado%20de%20Ingenier%C3%ADa%20recapitulativo.pdf): cómo el BPMN To-Be llevó a las pantallas y al sistema, qué cambió en historias y requerimientos, las correcciones de los hitos 1 y 2, y la trazabilidad de requerimiento a pantalla, endpoint y tabla.
2. [Manual de mantenimiento y operación](2.%20Manual%20de%20mantenimiento%20y%20operaci%C3%B3n.pdf): por qué se eligió cada herramienta, el plan ante cambios de ley, la deuda técnica, la seguridad, el crecimiento y la guía para que otro ingeniero siga el proyecto.
3. [Business case](3.%20Business%20case.pdf): cuánto cuesta, cuánto se ahorra en horas de trabajo, el ROI y por qué vale la pena construir el sistema.
4. [Reflexión del equipo](4.%20Reflexi%C3%B3n%20del%20equipo.pdf): el ensayo del equipo, con un párrafo de cada integrante.
5. [Presentación](Presentacion/Presentaci%C3%B3n.pptx): la presentación final con las diapositivas de todo el equipo.

## El sistema (MVP 1)

Loard ayuda en tres trabajos que antes se hacían a mano: el residente registra el corte de obra y el director lo visa, los residentes arman el dossier para cobrar la obra, y SST controla que nadie entre a la obra con cursos vencidos o sin aptitud médica. Un "corte" es el avance de obra que se cobra; el "dossier" es la carpeta de soportes que exige el cliente; "SST" es seguridad y salud en el trabajo.

Está hecho con Django y PostgreSQL en el servidor, React y Tailwind en las pantallas, y se levanta con Docker. Está publicado en Railway.

Cómo probarlo: el [manual de mantenimiento, sección 6](2.%20Manual%20de%20mantenimiento%20y%20operaci%C3%B3n.pdf) explica cómo levantarlo con Docker y comprobarlo. El [README del repositorio](../README.md#inicio-rápido) trae el inicio rápido.

Lo que respalda el sistema:

| Enlace | Qué muestra |
| --- | --- |
| [backend/](../backend) | Servidor en Django con PostgreSQL. Maneja los 5 perfiles, los cortes, el SST y el dossier, con datos de prueba. |
| [frontend/](../frontend) | Pantallas en React conectadas al servidor. |
| [deployment/docker/](../deployment/docker) y [compose.yaml](../compose.yaml) | Para levantarlo con Docker y publicarlo en Railway. |
| [docs/Manual de mantenimiento y operación.md](../docs/Manual%20de%20mantenimiento%20y%20operaci%C3%B3n.md) | La guía completa para levantar, probar y publicar el sistema, con los comandos. |
| [docs/postman/](../docs/postman) | Colección de Postman para probar la API con los 5 perfiles. |
| [Prototipo del Hito 2](https://thankstochatgpt.github.io/LOARD/) | El prototipo publicado, con datos de ejemplo. |

Así se ve el sistema real:

![Inicio de sesión](capturas/01-acceso.png)
![Cortes del residente](capturas/02-cortes-residente.png)
![Checklist del dossier](capturas/05-checklist-dossier.png)
![Personal SST](capturas/09-personal-sst.png)

Las 11 pantallas completas están en [capturas/](capturas).

## Los hitos

| Hito | Qué se entregó | Correcciones |
| --- | --- | --- |
| [Hito 1](../Hito%201/README.md) | El problema, el OST, la cadena de valor, los BPMN y los requerimientos. | Van completas en la [parte 1, sección 3](1.%20Consolidado%20de%20Ingenier%C3%ADa%20recapitulativo.pdf). |
| [Hito 2](../Hito%202/README.md) | El prototipo de alta fidelidad y los cuatro módulos (frontend, QC y persistencia). | Van completas en la [parte 1, sección 3](1.%20Consolidado%20de%20Ingenier%C3%ADa%20recapitulativo.pdf). |

## 1. Consolidado de Ingeniería recapitulativo

[Consolidado de Ingeniería recapitulativo (PDF)](1.%20Consolidado%20de%20Ingenier%C3%ADa%20recapitulativo.pdf). Cuenta cómo el BPMN To-Be llevó a las pantallas, cómo pasamos de 37 historias a 12 y de 49 requerimientos a 23, trae completas las correcciones que pidió el profesor en los dos hitos y termina con la trazabilidad de requerimiento a pantalla, endpoint y tabla, con las capturas del sistema junto a cada parte.

Lo respaldan:

| Enlace | Qué muestra |
| --- | --- |
| [Hito 1 corregido](../Hito%201/Documento%20Hito%201/Hito%201%20corregido.pdf) | El Hito 1 corregido, de 91 a 26 páginas, con el problema, el OST, los procesos y la estrategia (SAM, gobernanza y Balanced Scorecard). |
| [Diagramas BPMN](../Hito%201/Documento%20Hito%201/figuras) | Los 5 BPMN: As-Is de corte y dossier, y To-Be de corte, SST y dossier. |
| [Requerimientos del MVP](../Hito%201/Requerimientos%20del%20MVP/Requerimientos%20del%20MVP.pdf) | Los 23 requerimientos funcionales que quedaron, con MoSCoW, INVEST y no funcionales en lenguaje sencillo. |
| [Historias de usuario](../Hito%201/Historias%20de%20usuario/Historias%20de%20usuario.pdf) | Las 12 historias del MVP con sus criterios de aceptación. |
| [Cobertura de HU](../Hito%202/Modulo-I-Prototipo/Cobertura%20de%20HU/Cobertura%20de%20HU.pdf) | Qué historia cubre cada pantalla del prototipo del Hito 2. |
| [Módulo II: frontend](../Hito%202/Modulo-II-Frontend) | Inventario de componentes, diseño responsivo y heurísticas de Nielsen del prototipo. |
| [Reporte de validación RITE](../Hito%202/Modulo-III-QC/Reporte%20de%20validacion%20RITE/Reporte%20de%20validacion%20RITE.pdf) | Las pruebas con usuarios del Hito 2: los problemas encontrados y cómo se corrigieron. |
| [Modelo de datos y API](../Hito%202/Modulo-IV-Persistencia/Modelo%20de%20datos%20y%20API/Modelo%20de%20datos%20y%20API.pdf) | Las tablas y endpoints que se diseñaron en el Hito 2. |
| [backend/](../backend) | Servidor en Django con PostgreSQL: los endpoints y tablas de la trazabilidad. |
| [frontend/](../frontend) | Pantallas en React conectadas al servidor: las rutas de la columna Pantalla de la trazabilidad. |

## 2. Manual de mantenimiento y operación

[Manual de mantenimiento y operación (PDF)](2.%20Manual%20de%20mantenimiento%20y%20operaci%C3%B3n.pdf). Explica por qué se eligió cada herramienta, qué hacer ante cambios de ley (Decreto 1072, Ley 1581 y lo que pide Chevron), la deuda técnica, la seguridad (ISO 27001, Ley 1581 y respaldos), el crecimiento en nube, y una guía para que otro ingeniero siga el proyecto, con los diagramas de arquitectura y del modelo de datos.

Lo respaldan:

| Enlace | Qué muestra |
| --- | --- |
| [docs/Manual de mantenimiento y operación.md](../docs/Manual%20de%20mantenimiento%20y%20operaci%C3%B3n.md) | El manual completo en markdown, con los comandos y los diagramas en mermaid. Se mantiene junto al código. |
| [docs/postman/](../docs/postman) | Colección de Postman para comprobar que la API funciona con los 5 perfiles. |
| [deployment/docker/](../deployment/docker) y [compose.yaml](../compose.yaml) | Imágenes y configuración para levantarlo con Docker y publicarlo en Railway. |
| [backend/requirements.txt](../backend/requirements.txt) | Las versiones de las librerías del servidor. |

## 3. Business case

[Business case (PDF)](3.%20Business%20case.pdf). Trae el CAPEX, el OPEX mensual en Railway, el ROI y el tiempo de recuperación, la mejora del KPI (dossier en 10 días o menos y cero trabajadores con SST vencido), las pruebas con usuarios y el plan de pruebas a futuro, qué cambió del prototipo al MVP, y por qué vale la pena construir el sistema. Los beneficios se cuentan en horas de trabajo ahorradas.

Lo respaldan:

| Enlace | Qué muestra |
| --- | --- |
| [Reporte de validación RITE](../Hito%202/Modulo-III-QC/Reporte%20de%20validacion%20RITE/Reporte%20de%20validacion%20RITE.pdf) | Las pruebas con usuarios del prototipo y el plan de 5 pruebas más. |
| [Auditoría de accesibilidad](../Hito%202/Modulo-III-QC/Auditoria%20de%20accesibilidad) | La auditoría WCAG 2.1 AA del prototipo: contraste, tamaño de letra y teclado. |
| [Hito 1 corregido](../Hito%201/Documento%20Hito%201/Hito%201%20corregido.pdf) | El SAM, la gobernanza y el Balanced Scorecard (secciones 1.4 a 1.6), de donde salen el KPI del dossier y el KRI de SST, cada uno con su meta y cómo se mide. |
| [Prototipo del Hito 2](https://thankstochatgpt.github.io/LOARD/) | El prototipo publicado que se probó con usuarios. |

## 4. Reflexión del equipo

[Reflexión del equipo (PDF)](4.%20Reflexi%C3%B3n%20del%20equipo.pdf). Es el ensayo del equipo, con un párrafo de cada integrante. Está escrito sin IA, como pide el curso.

Lo respalda:

| Enlace | Qué muestra |
| --- | --- |
| [Informe de uso de IA del prototipo](../Hito%202/Modulo-I-Prototipo/Informe%20de%20uso%20de%20ia) | Cómo se usó la IA al crear el prototipo del Hito 2, como apoyo a la reflexión. |

## Presentación

[Presentación (PowerPoint)](Presentacion/Presentaci%C3%B3n.pptx). Es una sola presentación con las diapositivas de todo el equipo: el problema, el BPMN antes y después, las pantallas del sistema, el mantenimiento, el business case y el ROI. Las pantallas que usa salen de [capturas/](capturas).

## Dónde se cumple cada criterio de la rúbrica

| Criterio | Dónde se ve |
| --- | --- |
| I. Sistema funcional y correcciones de los hitos | El [sistema](#el-sistema-mvp-1) ([backend/](../backend) y [frontend/](../frontend)) y la [parte 1](1.%20Consolidado%20de%20Ingenier%C3%ADa%20recapitulativo.pdf), secciones 3 y 4 (correcciones y trazabilidad). |
| II. Documentación de mantenimiento y operación | La [parte 2](2.%20Manual%20de%20mantenimiento%20y%20operaci%C3%B3n.pdf) y el [manual en markdown](../docs/Manual%20de%20mantenimiento%20y%20operaci%C3%B3n.md). |
| III. Mantenibilidad, seguridad y crecimiento | La [parte 2](2.%20Manual%20de%20mantenimiento%20y%20operaci%C3%B3n.pdf), secciones de herramientas, seguridad, deuda técnica y crecimiento. |
| IV. Business case | La [parte 3](3.%20Business%20case.pdf): CAPEX, OPEX, ROI y beneficios. |
