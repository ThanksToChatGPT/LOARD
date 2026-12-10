# LOARD - Sistema de información para Loard Construcciones S.A.S.

Loard es una empresa de obras para la industria petrolera. Este sistema le ayuda en tres trabajos que hoy se hacen a mano: el residente registra el corte de obra y el director lo visa, Calidad arma el dossier para cobrar la obra, y SST controla que nadie entre a la obra con cursos vencidos o sin aptitud médica.

Está hecho con Django, PostgreSQL, React y Tailwind, y se levanta con Docker.

**La entrega final del curso está en [Entrega final](Entrega%20final/README.md).**

## Inicio rápido

Se necesitan Git, Docker y Docker Compose v2. Desde la raíz del repositorio:

1. Crear un archivo `.env` con dos valores aleatorios. Git lo ignora. En Bash:

   ```bash
   test ! -e .env && (
     umask 077
     printf 'POSTGRES_PASSWORD=%s\nDJANGO_SECRET_KEY=%s\n' \
       "$(openssl rand -hex 24)" "$(openssl rand -hex 32)" > .env
   )
   ```

2. Levantar el sistema:

   ```bash
   docker compose up --build -d --wait
   ```

3. Cargar los datos de prueba con una contraseña de al menos 12 caracteres, como explica el [manual, sección 6.3](docs/Manual%20de%20mantenimiento%20y%20operaci%C3%B3n.md#63-cómo-levantar-el-sistema-en-un-computador).

Loard queda en <http://localhost:8080/>. Las cuentas de prueba son `resident`, `director`, `quality`, `sst` y `management`, todas con `@loard.test`. Para apagarlo sin perder datos: `docker compose down`.

## Pruebas

```bash
docker compose exec api python manage.py test
```

```bash
cd frontend
npm test
npm run build
```

La [colección de Postman](docs/postman/LOARD-Rol-1.postman_collection.json) recorre la API con los 5 perfiles.

## Documentación

| Documento | Qué tiene |
| --- | --- |
| [Manual de mantenimiento y operación](docs/Manual%20de%20mantenimiento%20y%20operaci%C3%B3n.md) | Por qué se eligió cada herramienta, qué hacer si hay un cambio, deuda técnica, seguridad y respaldos, crecimiento, y la guía completa para levantar, probar y publicar el sistema en Railway. |
| [Entrega final](Entrega%20final/README.md) | Los PDF de la entrega final y dónde se cumple cada criterio. |
| [Modelo de datos y API](Hito%202/Modulo-IV-Persistencia/Modelo%20de%20datos%20y%20API/Modelo%20de%20datos%20y%20API.pdf) | Las tablas y los endpoints. |
| [docs/role1-ensayo.md](docs/role1-ensayo.md) | Párrafo del ensayo y diagramas del rol 1. |

## Mapa del repositorio

| Carpeta | Contenido |
| --- | --- |
| [backend](backend) | Servidor en Django con PostgreSQL: inicio de sesión, cortes, SST, dossier, bitácora y tablero. |
| [frontend](frontend) | Pantallas en React conectadas a la API. |
| [deployment/docker](deployment/docker) y [compose.yaml](compose.yaml) | Imágenes y configuración para levantarlo con Docker y publicarlo en Railway. |
| [docs](docs) | Manual de mantenimiento y operación y colección de Postman. |
| [Hito 1](Hito%201) | [Historias de usuario del MVP](Hito%201/Historias%20de%20usuario/Historias%20de%20usuario.pdf): las 12 historias, sus criterios y la pantalla del prototipo que las resuelve. |
| [Hito 2](Hito%202) | Prototipo y documentos de los cuatro módulos. |
| [Hito 2 - Módulo I](Hito%202/Modulo-I-Prototipo) | Prototipo (código), cobertura de HU e informe de uso de IA. |
| [Hito 2 - Módulo II](Hito%202/Modulo-II-Frontend) | Inventario de componentes, diseño responsivo y heurísticas de Nielsen. |
| [Hito 2 - Módulo III](Hito%202/Modulo-III-QC) | Reporte de validación RITE y auditoría de accesibilidad. |
| [Hito 2 - Módulo IV](Hito%202/Modulo-IV-Persistencia) | Modelo entidad-relación y mapa de API. |
| [Hito 2/design.md](Hito%202/design.md) | Sistema de diseño: colores, tipografía, retícula, componentes y comportamiento sin señal. |
| [Entrega final](Entrega%20final) | Los PDF de la entrega final y las capturas del sistema. |

## Documentos (PDF)

| Hito / módulo | Documento |
| --- | --- |
| Hito 1 | [Historias de usuario](Hito%201/Historias%20de%20usuario/Historias%20de%20usuario.pdf) |
| Hito 1 | [Requerimientos del MVP](Hito%201/Requerimientos%20del%20MVP/Requerimientos%20del%20MVP.pdf) |
| Módulo I | [Cobertura de HU](Hito%202/Modulo-I-Prototipo/Cobertura%20de%20HU/Cobertura%20de%20HU.pdf) |
| Módulo I | [Creación del prototipo: uso de IA](Hito%202/Modulo-I-Prototipo/Informe%20de%20uso%20de%20ia/Creacion%20de%20prototipo%20-%20Uso%20de%20IA.pdf) |
| Módulo II | [Inventario de componentes](Hito%202/Modulo-II-Frontend/Inventario%20de%20componentes/Inventario%20de%20componentes.pdf) |
| Módulo II | [Diseño responsivo](Hito%202/Modulo-II-Frontend/Dise%C3%B1o%20responsivo/Dise%C3%B1o%20responsivo.pdf) |
| Módulo II | [Heurísticas de Nielsen](Hito%202/Modulo-II-Frontend/Heur%C3%ADsticas%20de%20Nielsen/Heur%C3%ADsticas%20de%20Nielsen.pdf) |
| Módulo III | [Reporte de validación RITE](Hito%202/Modulo-III-QC/Reporte%20de%20validacion%20RITE/Reporte%20de%20validacion%20RITE.pdf) |
| Módulo III | [Auditoría de accesibilidad](Hito%202/Modulo-III-QC/Auditoria%20de%20accesibilidad/Auditoria%20de%20accesibilidad.pdf) |
| Módulo IV | [Modelo de datos y API](Hito%202/Modulo-IV-Persistencia/Modelo%20de%20datos%20y%20API/Modelo%20de%20datos%20y%20API.pdf) |

## Prototipo del Hito 2

El prototipo de alta fidelidad sigue publicado en <https://thankstochatgpt.github.io/LOARD/>. Usa datos de ejemplo, el reloj está fijo en el 17/11/2026 y todo se guarda en el navegador: no tiene servidor. La página [/muestra](https://thankstochatgpt.github.io/LOARD/muestra) reúne los componentes del sistema de diseño.

| Perfil | Correo | Qué puede recorrer |
| --- | --- | --- |
| Residente | `residente@loard.demo` | [Cortes de obra](https://thankstochatgpt.github.io/LOARD/cortes), soportes y personal del corte |
| Director | `director@loard.demo` | Cortes por revisar (visar o devolver) y [tablero](https://thankstochatgpt.github.io/LOARD/dashboard) |
| Calidad | `calidad@loard.demo` | [Dossier de calidad](https://thankstochatgpt.github.io/LOARD/dossier), ensayos NDT y [bitácora](https://thankstochatgpt.github.io/LOARD/dossier/bitacora) |
| SST | `sst@loard.demo` | [Personal SST](https://thankstochatgpt.github.io/LOARD/sst): cursos y aptitud médica |
| Gerencia | `gerencia@loard.demo` | Consulta de cortes y tablero del proyecto |

Para correrlo en local se necesita Node.js 22.12 o superior. Los comandos de la raíz ejecutan el prototipo de [`Hito 2/Modulo-I-Prototipo/prototipo`](Hito%202/Modulo-I-Prototipo/prototipo):

```bash
npm ci
npm run dev
```

Abre <http://127.0.0.1:5173>. Para comprobarlo: `npm test`, `npm run typecheck` y `npm run build`.
