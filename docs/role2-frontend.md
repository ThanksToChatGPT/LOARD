# Rol 2 - Frontend conectado a la API

[Volver al inicio del repositorio](../README.md)

La aplicación de `frontend/` parte del prototipo del Hito 2 y ya no usa datos guardados en el navegador: cada pantalla lee y escribe en la API de Django. Las rutas son las del documento [Modelo de datos y API](../Hito%202/Modulo-IV-Persistencia/Modelo%20de%20datos%20y%20API/Modelo%20de%20datos%20y%20API.pdf) del Hito 2.

## Qué quedó conectado

| Módulo | Pantallas | Qué hace contra la API |
| --- | --- | --- |
| Acceso | `/acceso` | Inicio de sesión real con correo y contraseña. Los tokens viven en `sessionStorage`: se borran al cerrar la pestaña. No hay contraseñas en el código. |
| Cortes | `/cortes`, `/cortes/nuevo`, `/cortes/:id` | Registrar, corregir, visar o devolver cortes; cargar y quitar soportes. |
| SST | `/sst`, `/sst/:id` | Cursos con certificado, aptitud médica y semáforo a 30 y 15 días. |
| Dossier | `/dossier`, `/dossier/documentos`, `/dossier/ensayos`, `/dossier/avance` | Documentos del SIG, checklist de 6 carpetas, ensayos NDT, plazo de 10 días y exportación en ZIP. |
| Seguimiento | `/dossier/bitacora`, `/dashboard` | Bitácora de cortes y requisitos, y tablero de avance. |

La trazabilidad completa (requerimiento, pantalla, endpoint y tabla) está en el [Consolidado de Ingeniería recapitulativo](../Entrega%20final/1.%20Consolidado%20de%20Ingenier%C3%ADa%20recapitulativo.pdf), sección 4.

## Mensajes cuando la API rechaza algo

- **Trabajador bloqueado.** Si un corte llega al servidor con alguien que no está habilitado, el mensaje nombra a cada persona y el motivo, por ejemplo: «Laura Torres (Aptitud médica venció hace 1 día)».
- **Archivo inválido.** El formato y el peso se revisan antes de subir. Si el servidor igual lo rechaza, se muestra su motivo en español.
- **Sesión vencida o sin permiso.** La sesión se renueva sola mientras se usa; si no se puede, la aplicación pide entrar de nuevo. Un perfil que abre un módulo ajeno ve el aviso de acceso restringido.

## Ejecutar en local

1. Levantar la API como dice la [guía del rol 1](role1-docker.md), con los datos de demostración.
2. En otra terminal:

   ```sh
   cd frontend
   npm ci
   npm run dev
   ```

   Vite envía `/api` a `http://127.0.0.1:8000`. Para otra dirección se usa la variable `API_PROXY`. En producción, `VITE_API_URL` define el origen de la API; si se deja vacía, se usa el mismo dominio.

3. Entrar con las cuentas de demostración (`resident@loard.test`, `director@loard.test`, `quality@loard.test`, `sst@loard.test` y `management@loard.test`) y la contraseña elegida al cargar los datos.

## Pruebas

```sh
cd frontend
npm test
npm run build
```

Al 9 de diciembre de 2026 pasan 99 pruebas en 12 archivos, y el build incluye la revisión de tipos. Además, cada perfil se probó de punta a punta en el navegador contra la API local.

## Pendientes para el backend

Estas diferencias se encontraron al conectar las pantallas. El frontend las maneja, pero conviene resolverlas en la API:

- No hay ciudad, cliente, actividades propias del corte ni número de corte (se muestra el id).
- Los soportes del dossier no traen nombre ni tamaño del archivo; la pantalla arma un nombre a partir del requisito.
- El director no tiene acceso al dossier, y el historial de documentos del SIG solo lo ve Calidad.
- Un requisito solo se revisa en estado «Archivo cargado».
- La API deja corregir un corte visado; la pantalla no lo permite.
- La versión de un documento del SIG se guarda como texto; la pantalla exige que sea mayor que la anterior.
- Un curso nuevo siempre reemplaza al anterior, así que no se distingue una renovación de una corrección.
- Si se cierra la pestaña en los 5 segundos de «Deshacer», la validación de un requisito no se envía.
- No se probó el build de Docker para Railway en este equipo.
