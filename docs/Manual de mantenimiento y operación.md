# Manual de mantenimiento y operación

[Volver al README del repositorio](../README.md)

Este es el manual del sistema Loard en markdown, para leerlo y mantenerlo junto al código. Tiene lo mismo que el PDF [2. Manual de mantenimiento y operación](../Entrega%20final/2.%20Manual%20de%20mantenimiento%20y%20operaci%C3%B3n.pdf) de la entrega final, y en la sección 6 agrega los comandos completos. Si cambia el sistema, se actualiza primero este archivo.

Loard es una empresa de obras para la industria petrolera, y su cliente principal es Chevron. El MVP 1 resuelve tres trabajos que hoy se hacen a mano. El residente registra el corte de obra (el reporte de lo que la cuadrilla hizo en un periodo) y el director lo visa, o sea, lo aprueba. Calidad arma el dossier, la carpeta de documentos que prueba que la obra se hizo bien y sin la cual no se cobra. Y SST (seguridad y salud en el trabajo) controla que nadie entre a la obra con un curso vencido o sin aptitud médica.

## Contenido

1. [Las herramientas y por qué las elegimos](#1-las-herramientas-y-por-qué-las-elegimos)
2. [Qué hacer si hay un cambio](#2-qué-hacer-si-hay-un-cambio)
3. [Deuda técnica](#3-deuda-técnica)
4. [Seguridad y respaldos](#4-seguridad-y-respaldos)
5. [Crecer en la nube o en un servidor propio](#5-crecer-en-la-nube-o-en-un-servidor-propio)
6. [Guía para que otro ingeniero siga el proyecto](#6-guía-para-que-otro-ingeniero-siga-el-proyecto)
7. [Referencias](#referencias)

## 1. Las herramientas y por qué las elegimos

Elegimos herramientas que separan tres cosas: los datos, las reglas del negocio y las pantallas. Así se puede corregir una parte sin rehacer las otras. Por ejemplo, si cambia el plazo del aviso de un curso por vencer, se cambia una regla en el servidor y ninguna pantalla se toca. Todas son de uso libre, así que no hay licencias que pagar.

| Herramienta | Qué hace en Loard | Por qué la elegimos |
| --- | --- | --- |
| Django 5.2 y Django REST Framework | El servidor. Tiene las reglas de cortes, SST y dossier, revisa los permisos de cada perfil y ofrece la API. | Trae listo el manejo de usuarios, permisos y cambios a la base de datos (las migraciones). Cada módulo de Loard queda en su propia carpeta. |
| PostgreSQL 16 | Guarda proyectos, trabajadores, cortes, documentos y la bitácora. | Maneja bien datos que se relacionan entre sí, como un corte que apunta a sus trabajadores. Permite bloquear la bitácora para que nadie la edite ni la borre. |
| React 19 con Vite | Las pantallas de los 5 perfiles. | Ya la usamos en el prototipo del Hito 2, así que pasamos al MVP sin cambiar lo que los usuarios probaron. Los formularios, tablas y mensajes se reutilizan entre pantallas. |
| Tailwind 3.4 | Los colores, tamaños y la distribución de las pantallas en celular y en escritorio. | Los colores tienen nombre de uso, como "color principal", y viven en un solo archivo. Si cambian, se cambian en un solo lugar y no pantalla por pantalla. |
| Docker y Docker Compose | Empaqueta la base de datos, el servidor y las pantallas para levantarlos con un comando. | El sistema corre igual en cualquier computador. Quien lo reciba no tiene que instalar Python, Node.js ni PostgreSQL. |
| Railway | Publica la demo en internet. | Toma la misma imagen de Docker, da HTTPS y una base PostgreSQL privada, y cuesta poco para una sola obra. |

Las versiones exactas están en [`backend/requirements.txt`](../backend/requirements.txt) y [`frontend/package.json`](../frontend/package.json). El prototipo del Hito 2 se conserva aparte como antecedente; el sistema real está en [`backend/`](../backend) y [`frontend/`](../frontend).

## 2. Qué hacer si hay un cambio

Las reglas de Loard vienen de tres fuentes que pueden cambiar: el Decreto 1072 de 2015 (las reglas de SST en Colombia), la Ley 1581 de 2012 (protección de datos personales) y los requisitos de Chevron para el dossier. Hay una cuarta fuente, igual de importante: las personas que usan el sistema todos los días, que van a pedir ajustes cuando algo no les sirva en la obra.

Todo cambio se trabaja con el cliente de principio a fin, como hicimos en el Hito 2, cuando el prototipo pasó por pruebas con usuarios reales antes de construir el sistema. Cualquier cambio, venga de donde venga, sigue estos pasos:

1. **Registrar.** Anotar qué cambia, de dónde sale (la norma, el requisito aprobado del cliente o la queja de un usuario), quién lo pide y desde cuándo aplica.
2. **Entenderlo con el cliente.** Antes de tocar el código, sentarse con quien usa el módulo (el residente, el director, Calidad o SST) y ver cómo hace hoy esa tarea. Se le muestra un boceto o una versión de prueba con el cambio y se ajusta con sus comentarios. Muchas veces lo que pide la norma se puede cumplir de una forma más sencilla para quien está en la obra.
3. **Evaluar.** Revisar qué pantallas, reglas, datos y pruebas toca. Va primero lo que pueda dejar en obra a alguien no habilitado o exponer datos personales.
4. **Aprobar.** El responsable de SST, Calidad o Dirección, según el caso, acuerda el alcance, la fecha y cómo se sabrá que el cambio quedó bien, escrito con sus palabras.
5. **Hacer y probar.** Trabajar en una rama aparte, ajustar las pruebas automáticas y revisar permisos y mensajes de error. Los registros viejos se conservan.
6. **Probar con usuarios.** Antes de publicar, una persona del perfil afectado hace la tarea en el entorno de prueba, sin ayuda, mientras alguien del equipo mira dónde se traba. Lo que la trabe se corrige y se prueba con la siguiente persona, como en las pruebas RITE del Hito 2. Proponemos de 3 a 5 sesiones cortas por cambio. Al final cada participante llena el cuestionario SUS, para comparar con los 87,5 puntos del prototipo (que salieron de solo 2 respuestas).
7. **Publicar y comprobar.** Sacar un respaldo, publicar y recorrer el flujo que cambió. Si algo falla, se vuelve a la versión anterior con ese respaldo.
8. **Avisar y escuchar.** Anotar la versión, actualizar este manual y contarles el cambio a quienes usan el sistema. En las semanas siguientes se les pregunta cómo les ha ido. Lo que digan vuelve al paso 1.

**Si cambia el Decreto 1072.** El responsable de SST revisa el impacto antes de tocar el sistema. La gestión del cambio está en el artículo 2.2.4.6.26 del decreto [1]. Las pruebas deben cubrir a un trabajador con todo vigente, a uno con un curso por vencer y a uno vencido, y comprobar que el servidor rechaza el corte del vencido. Los avisos a 30 y 15 días son una regla que acordamos para Loard, no un plazo del decreto.

**Si cambia la Ley 1581.** Se revisa qué datos pedimos, para qué, quién los ve, cuánto tiempo se guardan y cómo atiende Loard las solicitudes de los trabajadores sobre sus datos [2]. El sistema guarda solo si el trabajador es apto y hasta cuándo, nunca el diagnóstico médico, y así debe seguir.

**Si cambia lo que pide Chevron.** Calidad entrega la versión aprobada de los requisitos antes de cambiar carpetas, formatos o criterios. Hoy el dossier tiene 6 carpetas. Las versiones anteriores de los documentos se guardan, y el cambio se prueba exportando un dossier de ejemplo. No se agrega nada que no esté escrito en el contrato.

## 3. Deuda técnica

Al conectar las pantallas con el servidor, Angel y Juan anotaron diferencias entre lo que hace la API y lo que muestra la pantalla. Hoy la pantalla las maneja, pero lo correcto es resolverlas en el servidor, porque una regla que solo vive en la pantalla se puede saltar. Las separamos en lo que hay que corregir en el MVP y lo que puede esperar a una versión 2.

### Para corregir en el MVP

| Qué pasa | Por qué importa | Dónde se arregla |
| --- | --- | --- |
| La pantalla no deja editar un corte visado, pero la API sí lo permite y crea una versión nueva. | Una regla debe ser una sola y vivir en el servidor. Hay que acordar con Dirección cuál es la correcta. | [`backend/cuts/`](../backend/cuts) |
| El director no tiene acceso al dossier por la API, y el historial de documentos del SIG solo lo ve Calidad. | Los permisos deben coincidir con lo que hace cada perfil en la obra. | [`backend/dossier/`](../backend/dossier) |
| La versión de un documento del SIG se guarda como texto. La pantalla exige que sea mayor que la anterior, la API no. | Desde Postman se podría guardar una versión más vieja encima de la nueva. | [`backend/dossier/`](../backend/dossier) |
| Un curso nuevo siempre reemplaza al anterior. | No se distingue si el trabajador renovó el curso o si se corrigió un error al digitarlo. | [`backend/sst/`](../backend/sst) |
| Si se cierra la pestaña en los 5 segundos de "Deshacer", la validación de un requisito del dossier no se envía. | Calidad cree que validó algo que quedó pendiente. | [`frontend/src/`](../frontend/src) |

### Para la versión 2

Faltan datos que la pantalla tiene que inventar o mostrar a medias. El corte no tiene número propio (se muestra su identificador interno), ni ciudad, ni cliente, ni actividades propias. Los soportes del dossier no traen nombre ni tamaño de archivo, así que la pantalla arma un nombre con el requisito. Y un requisito solo se puede revisar cuando está en "Archivo cargado".

El tablero calcula el avance físico como el promedio de los porcentajes de cada actividad, sin pesos, porque el contrato no los da. No suma metros con unidades distintas. Si faltan las fechas del contrato, el tablero no calcula el atraso y lo deja vacío. Cuando Loard tenga los pesos de cada actividad, hay que cambiar el cálculo y explicarlo en la pantalla.

Para crecer conviene, además, que las reglas que hoy están en el código (como los avisos a 30 y 15 días) se puedan cambiar desde la administración, que los soportes se guarden en un almacenamiento compartido (ver la sección 5) y que la exportación de un dossier grande se haga en segundo plano, sin que el usuario espere frente a la pantalla. Compras, cotizaciones e inventario siguen fuera del alcance.

## 4. Seguridad y respaldos

Usamos la norma ISO/IEC 27001 [3] como guía para ordenar los riesgos, los controles y quién responde por cada uno. No es una certificación: es la lista con la que revisamos el sistema. Para Loard el riesgo más serio es que alguien vea datos de salud de un trabajador o cambie un corte sin que quede rastro.

### Lo que ya hace el sistema

- Cada persona tiene su cuenta y ve solo los módulos de su perfil y los proyectos donde es miembro. El servidor revisa el permiso en cada consulta; esconder un botón no basta.
- La sesión se guarda en la pestaña del navegador y se borra al cerrarla. No hay contraseñas escritas en el código.
- Los soportes se suben y se descargan solo con sesión iniciada. Se aceptan PDF, JPG y PNG de hasta 15 MB, y se guardan en un espacio privado, fuera de la carpeta pública de las pantallas.
- La bitácora no se puede editar ni borrar: lo impide el servidor y, además, una regla dentro de PostgreSQL. Registra quién hizo cada cambio y cuándo, sin contraseñas ni diagnósticos.
- Para SST solo se guarda si el trabajador es apto y hasta cuándo. Así lo pide la Ley 1581 para los datos de salud [2].
- En la versión publicada, las claves están fuera del repositorio, el modo de depuración está apagado y todo pasa por HTTPS.

### Lo que falta antes de usar datos reales

Loard necesita una política de tratamiento de datos y un canal para que los trabajadores pidan ver o corregir los suyos. Además, alguien debe quitar las cuentas de quien sale del proyecto, revisar las actualizaciones de seguridad de Django y React antes de cada publicación y probar los cambios en un entorno separado. Las cuentas de administrador de la base de datos también se restringen, porque la protección de la bitácora no detiene a alguien con acceso total al servidor.

### Respaldos y recuperación

Proponemos una copia diaria de la base de datos y de los soportes, más una copia justo antes de cada actualización. Las dos van juntas, porque la copia de PostgreSQL no incluye los archivos subidos. Cada copia lleva la fecha y la versión del sistema, va cifrada y se guarda fuera del servidor principal.

Para empezar, se guardan las últimas 30 copias diarias y una vez al mes se restaura una en un entorno aparte, para comprobar que sirve. Con una copia diaria, la meta es perder como máximo 24 horas de cambios y tener el sistema de vuelta en 8 horas. Son metas propuestas: hay que medirlas en la primera prueba de restauración y aprobarlas con Loard.

Si hay un incidente, se cierra el acceso afectado, se guardan las evidencias, se avisa al responsable en Loard y se revisa si la ley obliga a notificar a alguien. Después de recuperar el servicio se escribe qué pasó y qué se cambió para que no se repita.

## 5. Crecer en la nube o en un servidor propio

Recomendamos la nube. En la parte 3 de la entrega final ([Business case](../Entrega%20final/3.%20Business%20case.pdf)) comparamos los costos a tres años: la nube sale unos $13.771.000 más barata que un servidor propio, con un OPEX de $600.250 al mes. Además, los frentes de obra y la oficina entran por internet sin montar una red privada. El servidor propio solo conviene si Loard ya tiene el equipo y alguien de sistemas con tiempo.

**En la nube.** Hoy la demo en Railway usa un servicio web, una base PostgreSQL y un volumen privado para los soportes, con una sola copia del servidor corriendo. Antes de pagar más, medimos tiempos de respuesta, errores, espacio ocupado y las consultas lentas. Si la carga sube, el orden es:

1. Ajustar las consultas lentas y paginar las listas largas.
2. Darle más memoria y procesador al mismo servidor.
3. Correr varias copias del servidor. Para eso, antes hay que pasar los soportes a un almacenamiento compartido, porque hoy viven en el disco de una sola copia, y revisar las tareas que no deben correr dos veces.
4. Mandar la exportación de dossiers grandes a segundo plano.

No prometemos un número de usuarios a la vez hasta medirlo con uso real.

**En un servidor propio.** Funciona con el mismo Docker Compose de la sección 6. Pero Loard tendría que poner a alguien a cargo de las actualizaciones, la energía, el internet, el acceso físico al equipo y las copias fuera de la oficina. Si se necesita entrar desde la obra, se habilita una conexión segura (VPN), y la base de datos nunca queda abierta a internet. Un servidor en la oficina tampoco resuelve por sí mismo el trabajo sin señal en la obra.

## 6. Guía para que otro ingeniero siga el proyecto

### 6.1. Cómo está armado

El navegador carga las pantallas de React y le pide todo a la API de Django. Django revisa el permiso y la regla del negocio, y solo entonces lee o escribe en PostgreSQL o en el volumen de soportes. Ni la base de datos ni el volumen se ven desde afuera.

```mermaid
flowchart LR
    Nav["Navegador<br/>pantallas en React"] -->|HTTPS| Web["Servidor web<br/>Nginx en local,<br/>Django en Railway"]
    Web -->|/api/| Api["Django<br/>API, permisos<br/>y reglas de negocio"]
    subgraph Privada["Red privada"]
        Api --> Db[("PostgreSQL<br/>registros y bitácora")]
        Api --> Media["Volumen privado<br/>soportes"]
    end
```

En Docker Compose, Nginx sirve las pantallas y reenvía `/api/`, `/admin/` y `/healthz/` a Django. En Railway, Django sirve también las pantallas desde el mismo dominio.

El modelo de datos gira alrededor del proyecto. Cada proyecto tiene sus miembros, frentes de obra, actividades, trabajadores e insumos. Un corte registra actividades del frente, guarda cada versión que tuvo y sus soportes. Cada trabajador tiene sus cursos y su aptitud médica. Las juntas son las uniones soldadas de la tubería, y cada una recibe sus ensayos NDT, pruebas que revisan la soldadura sin dañarla. La bitácora anota los cambios de todos los módulos. El diagrama usa los nombres del código.

```mermaid
erDiagram
    User }o--o{ Project : "es miembro"
    Project ||--o{ AuditEvent : registra
    Project ||--o{ Front : tiene
    Project ||--o{ Activity : tiene
    Project ||--o{ Worker : tiene
    Project ||--o{ Supply : tiene
    Project ||--o{ Cut : agrupa
    Cut }o--|| Front : "es de"
    Cut ||--o{ CutRevision : conserva
    CutRevision ||--o{ CutSupport : adjunta
    Cut ||--o{ ActivityEntry : registra
    Cut ||--o{ LaborEntry : registra
    Cut ||--o{ SupplyEntry : registra
    LaborEntry }o--|| Worker : asigna
    Worker ||--o{ CourseRequirement : "debe tener"
    Worker ||--o{ CourseRecord : acredita
    Worker ||--o{ MedicalFitness : tiene
    Project ||--o{ SIGDocument : versiona
    Project ||--o{ DossierItem : organiza
    DossierItem }o--o| SIGDocument : usa
    DossierItem ||--o{ CheckSupport : adjunta
    Project ||--o{ WeldJoint : registra
    WeldJoint ||--o{ NDTTest : recibe
    DossierItem ||--o{ NDTTest : agrupa
    Project ||--|| DossierMilestone : "fecha límite"
```

El detalle de cada tabla y cada endpoint está en [Modelo de datos y API](../Hito%202/Modulo-IV-Persistencia/Modelo%20de%20datos%20y%20API/Modelo%20de%20datos%20y%20API.pdf), del Hito 2. La trazabilidad de requerimiento, pantalla, endpoint y tabla está en la sección 4 del [Consolidado de Ingeniería recapitulativo](../Entrega%20final/1.%20Consolidado%20de%20Ingenier%C3%ADa%20recapitulativo.pdf).

### 6.2. Dónde está cada cosa

| Qué | Dónde | Qué se cambia ahí |
| --- | --- | --- |
| Pantallas y conexión con la API | [`frontend/src/`](../frontend/src) | Formularios, consultas y mensajes de error. |
| Colores y estilos compartidos | [`frontend/src/styles/tokens.css`](../frontend/src/styles/tokens.css) y [`frontend/tailwind.config.ts`](../frontend/tailwind.config.ts) | La apariencia de todo el sistema. Revisar el contraste en tema claro y oscuro. |
| Reglas de cortes, SST y dossier | [`backend/cuts/`](../backend/cuts), [`backend/sst/`](../backend/sst) y [`backend/dossier/`](../backend/dossier) | Validaciones, bloqueo SST, carpetas del dossier y ensayos NDT. |
| Usuarios y proyectos | [`backend/accounts/`](../backend/accounts) y [`backend/projects/`](../backend/projects) | Inicio de sesión, perfiles y quién ve qué proyecto. |
| Bitácora | [`backend/audit/`](../backend/audit) | Qué se registra y la protección contra cambios. |
| Configuración del servidor | [`backend/config/`](../backend/config) | Variables de entorno, rutas de la API y ajustes de seguridad. |
| Docker y Railway | [`compose.yaml`](../compose.yaml) y [`deployment/docker/`](../deployment/docker) | Imágenes, arranque y publicación. |
| Pruebas de la API | [`docs/postman/`](postman) | La colección que recorre el sistema con los 5 perfiles. |

### 6.3. Cómo levantar el sistema en un computador

Se necesitan Git, Docker y Docker Compose v2. No hace falta instalar Python, Node.js ni PostgreSQL. La primera vez tarda unos minutos mientras se descargan las imágenes. Al final se tiene Loard abierto en el navegador con datos de prueba. Todo se ejecuta desde la raíz del repositorio.

**1. Crear el archivo `.env`.** Lleva un valor aleatorio para cada clave y Git lo ignora, así que nunca se sube. La contraseña de PostgreSQL debe usar solo caracteres hexadecimales (letras de la a a la f y números), porque va dentro de una dirección de conexión. En Bash se puede generar así, solo si el archivo no existe todavía:

```bash
test ! -e .env && (
  umask 077
  printf 'POSTGRES_PASSWORD=%s\nDJANGO_SECRET_KEY=%s\n' \
    "$(openssl rand -hex 24)" "$(openssl rand -hex 32)" > .env
)
```

En Windows se puede crear a mano con un generador de contraseñas y las mismas dos claves. Si el puerto 8080 está ocupado, se agrega `LOARD_PORT=8081`.

**2. Levantar los tres servicios** (base de datos, API y servidor web):

```bash
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps
```

Django aplica las migraciones y prepara los archivos estáticos antes de aceptar peticiones. Loard queda en <http://localhost:8080/>, la administración en <http://localhost:8080/admin/> y <http://localhost:8080/healthz/> debe responder 200. Si se cambió el puerto, se usa el del `.env`.

**3. Cargar los datos de prueba.** Se elige una contraseña solo para esta instalación, de al menos 12 caracteres. Este bloque abre una consola dentro del contenedor y la pide sin mostrarla ni dejarla en el código:

```bash
docker compose exec api sh
```

Dentro del contenedor:

```sh
printf 'Contraseña de demostración: '
stty -echo
IFS= read -r LOARD_DEMO_PASSWORD
stty echo
printf '\n'
export LOARD_DEMO_PASSWORD
python manage.py seed_demo
unset LOARD_DEMO_PASSWORD
exit
```

Quedan 5 cuentas, una por perfil, todas con la contraseña elegida:

| Perfil | Cuenta |
| --- | --- |
| Residente | `resident@loard.test` |
| Director | `director@loard.test` |
| Calidad | `quality@loard.test` |
| SST | `sst@loard.test` |
| Gerencia | `management@loard.test` |

Para una instalación sin datos de prueba se crea solo el administrador y los catálogos se cargan desde la administración de Django:

```bash
docker compose exec api python manage.py createsuperuser
```

**Apagar sin perder datos:** `docker compose down`. Nunca con `-v`, porque eso borra los volúmenes de la base de datos, los soportes y los archivos estáticos.

**Trabajar solo en las pantallas.** Con la API corriendo, en otra terminal:

```sh
cd frontend
npm ci
npm run dev
```

Vite envía `/api` a `http://127.0.0.1:8000`. Para otra dirección se usa la variable `API_PROXY`. En producción, `VITE_API_URL` define el origen de la API; si se deja vacía, se usa el mismo dominio.

### 6.4. Cómo comprobar que funciona

Antes de publicar cualquier cambio se corren las pruebas del servidor y de las pantallas:

```bash
docker compose exec api python manage.py check
docker compose exec api python manage.py makemigrations --check --dry-run
docker compose exec api python manage.py test
```

```sh
cd frontend
npm test
npm run build
```

El 10 de diciembre de 2026 pasaron las 99 pruebas automáticas del frontend. La compilación también revisa los tipos de TypeScript.

Después se prueba a mano el flujo que cambió. Para eso sirve la [colección de Postman](postman/LOARD-Rol-1.postman_collection.json):

1. Importarla. Usa la demo de Railway por defecto; para probar en local, se cambia `base_url` a `http://localhost:8080`.
2. En las variables de la colección, poner `demo_password` como valor local (no el compartido) con la contraseña de los datos de prueba. Los valores compartidos de la contraseña y de los tokens se dejan vacíos.
3. Correr primero la carpeta "01 Acceso y proyecto". Saca los tokens de los 5 perfiles y los identificadores del proyecto. Si se corre cada carpeta por separado, marcar "Keep variable values". Si aparece un `401` después de un rato, se vuelve a correr esta carpeta.
4. "02 Consultas y descargas" recorre cortes, SST, dossier, NDT y tablero.
5. "03 Cortes, adjuntos y permisos" crea un corte de prueba, le sube un PDF, lo devuelve, lo corrige y lo visa. En la solicitud de subir el soporte se elige el [PDF de ejemplo](../Hito%202/Modulo-I-Prototipo/prototipo/public/ejemplos/acta-avance-periodo.pdf) en "Body", "form-data", campo `file`.

Si la colección muestra que el servidor rechaza un corte con un trabajador vencido (`400`) o le niega algo a un perfil sin permiso (`403`), está bien: es la regla funcionando. El recorrido de escritura necesita un trabajador de prueba con SST vigente; si la vigencia de `DEMO-001` venció, hay que usar datos de prueba nuevos.

**Si algo falla:**

```bash
docker compose logs --tail=100 api db web
```

Lo más común es que falte el `.env` o que la base de datos no haya terminado de arrancar. Cambiar `POSTGRES_PASSWORD` en el `.env` no cambia la contraseña de una base ya creada.

### 6.5. Cómo actualizar sin perder datos

1. Revisar las migraciones nuevas del cambio.
2. Respaldar juntos PostgreSQL y el volumen `media`. Un `pg_dump` no incluye los archivos subidos. Los respaldos se guardan fuera del repositorio y se prueba restaurarlos en una instalación aparte antes de depender de ellos.
3. Reconstruir con `docker compose up --build -d --wait`. Los cambios del servidor y de las pantallas necesitan reconstruir sus imágenes. Si algo falla, se leen los registros antes de reintentar.

### 6.6. Cómo publicar en Railway

El servicio web compila las pantallas y las sirve desde el mismo dominio que Django, con la imagen [`deployment/docker/railway.Dockerfile`](../deployment/docker/railway.Dockerfile). PostgreSQL queda en la red privada. Los soportes se guardan en el volumen del servicio web y se descargan por la API con sesión iniciada.

1. Crear un proyecto solo para la demo. Agregar PostgreSQL 16 con un volumen y conectar el servicio web a la rama de la entrega. Usar la raíz del repositorio y `deployment/docker/railway.Dockerfile` como ruta de compilación.
2. En el servicio web, configurar:
   - `DATABASE_URL` con la conexión privada de PostgreSQL.
   - `DJANGO_SECRET_KEY` con un secreto propio y `DJANGO_DEBUG=0`.
   - `DJANGO_ALLOWED_HOSTS` con el dominio de la demo y `healthcheck.railway.app`.
   - `DJANGO_CSRF_TRUSTED_ORIGINS` con el origen HTTPS de la demo.
   - `DJANGO_TRUST_PROXY=1`, porque Railway pone su propio proxy HTTPS delante.
3. Montar el volumen de soportes en `/app/media`, apuntar `DJANGO_MEDIA_ROOT` a esa ruta y dejar una sola copia del servidor. El arranque prepara los permisos del volumen y corre Gunicorn con un usuario sin privilegios en el `PORT` del servicio.
4. Poner `gosu loard python manage.py migrate --noinput` como comando previo a cada publicación, usar `/healthz/` como revisión de salud y generar un dominio público solo para el servicio web.
5. Para cargar los datos de prueba, poner por un momento `LOARD_ALLOW_DEMO_SEED=1` y `LOARD_DEMO_PASSWORD` con una contraseña generada de al menos 12 caracteres. Se cargan solo datos ficticios, en la base de la demo, y quedan las 5 cuentas de la tabla de arriba. Cuando el acceso funcione, se quitan las dos variables. La carga no cambia la contraseña de cuentas que ya existen.

Para comprobar la publicación:

- Entrar como `resident@loard.test` y revisar los cortes y el historial. El formulario guarda un corte con personal vigente y muestra el rechazo del servidor si se asigna a alguien vencido.
- Con `POST /api/auth/login/` (con `email` y `password`) se obtiene un token. Las consultas siguientes llevan `Authorization: Bearer <access>`. `GET /api/projects/` devuelve el identificador del proyecto.
- Con la cuenta SST, `GET /api/sst/workers/?project=<id>`. Con Calidad, `GET /api/projects/<id>/dossier/progress/` y la exportación `GET /api/projects/<id>/dossier/export/?mode=draft`. Con Gerencia, `GET /api/dashboard/<id>/`.
- Subir un soporte, publicar de nuevo y comprobar que el soporte sigue ahí.

Para cerrar la demo hay que borrar también los volúmenes de la base de datos y de los soportes, que guardan los datos aunque se detenga el servicio.

### 6.7. Mantenimiento de rutina

Una vez al mes se revisan las actualizaciones de las dependencias, las cuentas activas, el espacio libre, los errores registrados y se restaura una copia de prueba. Los fallos de seguridad o los que frenan la operación, como un residente que no puede registrar un corte, se atienden de inmediato. De cada arreglo se anota qué falló, en qué versión se corrigió y cómo se comprobó. Si un cambio a la base de datos no se puede deshacer con seguridad, se recupera la versión anterior desde el respaldo y después se ve cómo rescatar lo que se registró entre tanto.

## Referencias

1. Decreto 1072 de 2015, artículo 2.2.4.6.26, Gestión del cambio. Función Pública. <https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=72173>
2. Ley 1581 de 2012, principios, datos sensibles y derechos de los titulares. Función Pública. <https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981>
3. ISO/IEC 27001:2022, Sistemas de gestión de seguridad de la información. ISO. <https://www.iso.org/es/norma/27001>
