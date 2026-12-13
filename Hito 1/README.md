# Hito 1 - Historias de usuario

[Volver al inicio del repositorio](../README.md) | [Ir al Hito 2](../Hito%202)

| Documento | Contenido |
| --- | --- |
| [Hito 1 corregido (PDF)](Documento%20Hito%201/Hito%201%20corregido.pdf), [fuente .tex](Documento%20Hito%201/main.tex) | El documento del Hito 1 corregido, de 91 a 26 páginas: problema, necesidades, SAM, gobernanza, Balanced Scorecard, OST, recorridos, roles y los BPMN As-Is y To-Be. |
| [Diagramas BPMN](Documento%20Hito%201/figuras) | Los 5 BPMN en PDF: As-Is de corte y dossier, y To-Be de corte, SST y dossier. Sus fuentes `.bpmn` están en `figuras/bpmn/`. La carpeta `figuras/bpmn/generador/` es la herramienta que los dibuja, no un entregable. |
| [Historias de usuario del MVP (PDF)](Historias%20de%20usuario/Historias%20de%20usuario.pdf), [fuente .tex](Historias%20de%20usuario/Historias%20de%20usuario.tex) | Las 12 historias del MVP (47 puntos): rol, descripción "como / quiero / para", criterios de aceptación y pantalla del prototipo que la resuelve. |
| [Requerimientos del MVP (PDF)](Requerimientos%20del%20MVP/Requerimientos%20del%20MVP.pdf), [fuente .tex](Requerimientos%20del%20MVP/Requerimientos%20del%20MVP.tex) | Corrección del Hito 1: de 49 RF quedan los que cubren las 12 historias, priorización MoSCoW, revisión INVEST y RNF en lenguaje sencillo. |

Las correcciones del Hito 1 (lo que dijo el profesor, qué cambiamos y dónde quedó) están en la sección 3 del [Consolidado de Ingeniería recapitulativo](../Entrega%20final/1.%20Consolidado%20de%20Ingenier%C3%ADa%20recapitulativo.pdf).

## Dónde ver cada historia en el prototipo

El prototipo está publicado en <https://thankstochatgpt.github.io/LOARD/> (contraseña de todas las cuentas: `Demo2026!`).

| Código | Historia | Pantalla |
| --- | --- | --- |
| HU-M01 | Iniciar sesión y ver solo lo que corresponde al rol | [/acceso](https://thankstochatgpt.github.io/LOARD/acceso) |
| HU-M02 | Registrar el corte de obra | [/cortes](https://thankstochatgpt.github.io/LOARD/cortes) |
| HU-M03 | Adjuntar fotografías y soportes al corte | [/cortes/ejemplo-3](https://thankstochatgpt.github.io/LOARD/cortes/ejemplo-3) |
| HU-M04 | Visar o devolver el corte | [/cortes](https://thankstochatgpt.github.io/LOARD/cortes) (perfil Director) |
| HU-M05 | Publicar documentos vigentes y armar la checklist | [/dossier](https://thankstochatgpt.github.io/LOARD/dossier) |
| HU-M06 | Cargar soportes en la checklist y buscar documentos | [/dossier/documentos](https://thankstochatgpt.github.io/LOARD/dossier/documentos) |
| HU-M07 | Registrar ensayos NDT ligados a una junta | [/dossier/ensayos](https://thankstochatgpt.github.io/LOARD/dossier/ensayos) |
| HU-M08 | Monitorear el avance del dossier y exportarlo | [/dossier/avance](https://thankstochatgpt.github.io/LOARD/dossier/avance) |
| HU-M09 | Registrar cursos y aptitud médica con semáforo | [/sst](https://thankstochatgpt.github.io/LOARD/sst) |
| HU-M10 | Asignar personal al corte con bloqueo SST | [/cortes/nuevo/personal](https://thankstochatgpt.github.io/LOARD/cortes/nuevo/personal) |
| HU-M11 | Consultar la bitácora de cambios | [/dossier/bitacora](https://thankstochatgpt.github.io/LOARD/dossier/bitacora) |
| HU-M12 | Consultar el tablero de avance | [/dashboard](https://thankstochatgpt.github.io/LOARD/dashboard) |

La relación completa entre historias, pantallas y flujos de excepción está en la [Cobertura de HU](../Hito%202/Modulo-I-Prototipo/Cobertura%20de%20HU/Cobertura%20de%20HU.pdf) del Hito 2.
