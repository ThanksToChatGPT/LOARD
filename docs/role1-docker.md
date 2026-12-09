# Capítulo 2 · Puesta en marcha y continuidad de LOARD

El entorno reproducible usa tres servicios: PostgreSQL guarda los datos
relacionales, Django sirve la API y Nginx sirve la compilación de React.
Nginx reenvía `/api/`, `/admin/` y `/healthz/` al backend. Así la aplicación
usa un mismo origen y no necesita abrir PostgreSQL ni Django al host.
Los archivos de soporte se guardan en el volumen privado `media`, no en el
directorio público del frontend. Solo se publican los archivos estáticos
necesarios para Django Admin.

## Arranque local

Requisitos: Git, Docker y Docker Compose v2. Ejecutar desde la raíz del
repositorio, en la rama de trabajo del backend. No se requiere instalar
Python, Node.js o PostgreSQL en el computador.

1. Crear un archivo `.env` en la raíz (está excluido de Git) con un valor
   aleatorio para cada opción. Usar caracteres hexadecimales para la
   contraseña de PostgreSQL, dado que se incluye en una URL de conexión.
   En Bash, se puede generar el archivo con el comando siguiente
   **solo si no existe ya**. En Windows también se puede crear a mano,
   usando un generador de contraseñas y las mismas dos claves.

   ```bash
   test ! -e .env && (
     umask 077
     printf 'POSTGRES_PASSWORD=%s\nDJANGO_SECRET_KEY=%s\n' \
       "$(openssl rand -hex 24)" "$(openssl rand -hex 32)" > .env
   )
   ```

   Opcional: añadir `LOARD_PORT=8081` si el puerto local 8080 está ocupado.

2. Validar y levantar los servicios:

   ```bash
   docker compose config --quiet
   docker compose up --build -d --wait
   docker compose ps
   ```

   Django aplica las migraciones y recopila los estáticos antes de aceptar
   peticiones. Abrir [LOARD](http://localhost:8080/) y comprobar que
   [el endpoint de salud](http://localhost:8080/healthz/) responde HTTP 200.
   La administración está en [Django Admin](http://localhost:8080/admin/).
   Si se cambió el puerto, usar el valor definido en `.env`.

3. Para una instalación local de demostración, cargar datos ficticios.
   Elegir una contraseña exclusiva de esta instalación, de al menos 12
   caracteres. El siguiente comando abre un shell dentro del contenedor;
   no escribe la contraseña en el código ni la pasa como argumento:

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

   Para iniciar sesión como residente, usar `resident@loard.test` con la
   contraseña elegida. Para una instalación sin datos ficticios, crear
   solo el administrador mediante `docker compose exec api python manage.py
   createsuperuser` y cargar los catálogos desde Django Admin.

## Verificación y diagnóstico

```bash
docker compose logs --tail=100 api db web
docker compose exec api python manage.py check
docker compose exec api python manage.py makemigrations --check --dry-run
docker compose exec api python manage.py test
```

Comprobar también el ingreso desde React y el listado de cortes del
proyecto de demostración. Si Django no inicia, verificar primero el estado
de `db`, la ejecución de las migraciones y que el archivo `.env` exista.
Cambiar `POSTGRES_PASSWORD` en el archivo no cambia automáticamente la
contraseña de un volumen de PostgreSQL ya inicializado.

## Actualizar, apagar y preservar datos

- Antes de actualizar, revisar las migraciones nuevas y respaldar juntos
  PostgreSQL y `media`. Un `pg_dump` no incluye los archivos subidos.
  Guardar los respaldos fuera del repositorio y comprobar la restauración en
  una instalación separada antes de depender de ellos.
- Para reconstruir con cambios del código: `docker compose up --build -d
  --wait`. Si hace falta inspeccionar un fallo, revisar los logs antes de
  reintentar. Los cambios del backend y del frontend requieren reconstruir
  sus imágenes.
- Para parar sin perder datos: `docker compose down`. No añadir `-v`: eso
  elimina los volúmenes de PostgreSQL, archivos subidos y estáticos.

## Despliegue de la demo en Railway

El servicio web compila React y lo sirve desde el mismo dominio que Django. PostgreSQL queda en la red privada. Los soportes se guardan en el volumen del servicio web y se descargan por la API con autenticación.

1. Crear un proyecto dedicado para la demo. Añadir PostgreSQL 16 con un volumen persistente y conectar el servicio web a la rama que contiene la entrega. Usar la raíz del repositorio y `deployment/docker/railway.Dockerfile` como ruta de compilación.
2. En el servicio web, configurar `DATABASE_URL` con la conexión privada de PostgreSQL, `DJANGO_SECRET_KEY` con un secreto propio y `DJANGO_DEBUG=0`. Incluir el dominio de la demo y `healthcheck.railway.app` en `DJANGO_ALLOWED_HOSTS`. Incluir el origen HTTPS de la demo en `DJANGO_CSRF_TRUSTED_ORIGINS` y usar `DJANGO_TRUST_PROXY=1` detrás del proxy HTTPS de Railway.
3. Montar el volumen de soportes en `/app/media`, apuntar `DJANGO_MEDIA_ROOT` a esa ruta y mantener una réplica. El arranque prepara los permisos del montaje y ejecuta Gunicorn con un usuario sin privilegios en el `PORT` del servicio.
4. Configurar `gosu loard python manage.py migrate --noinput` como comando de predespliegue. Usar `/healthz/` como comprobación de salud y generar un dominio público solo para el servicio web.
5. Para inicializar la demo, establecer temporalmente `LOARD_ALLOW_DEMO_SEED=1` y `LOARD_DEMO_PASSWORD` con una contraseña generada de al menos 12 caracteres. Cargar únicamente datos ficticios sobre la base dedicada. El arranque crea las cuentas `resident`, `director`, `quality`, `sst` y `management` con el dominio `@loard.test`. Una vez comprobado el acceso, desactivar la carga de datos y retirar la contraseña de las variables del servicio. La carga no modifica las contraseñas de las cuentas que ya existen.

### Recorrido de comprobación

- En el navegador, ingresar como `resident@loard.test` y consultar los cortes y el historial del proyecto de demostración. El formulario permite guardar un corte con personal vigente y muestra el rechazo del servidor al intentar asignar personal vencido.
- Con `POST /api/auth/login/` se obtiene un token usando `email` y `password`. Enviar `Authorization: Bearer <access>` en las consultas siguientes. `GET /api/projects/` devuelve el identificador del proyecto.
- Con la cuenta SST, consultar el estado y las alertas del personal en `GET /api/sst/workers/?project=<id>`. Con Calidad, consultar `GET /api/projects/<id>/dossier/progress/` y descargar `GET /api/projects/<id>/dossier/export/?mode=draft`. Con Gerencia, consultar `GET /api/dashboard/<id>/`.
- Probar la descarga autenticada y comprobar la persistencia de un soporte después de un redespliegue. Para cerrar la demo, considerar también los volúmenes de base de datos y soportes, que conservan los datos cuando se detiene el cómputo.
