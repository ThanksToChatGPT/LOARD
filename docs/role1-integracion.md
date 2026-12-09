# LOARD · Entrega del rol 1

Base de implementación: `codex/backend-en-pausa`, commit `e1100a382e70f71031dd8a735c005a5e4ca4f7c6`. El contrato se consultó en `main` (`e0b12ab1`), ruta **Hito 2 → Módulo IV → Modelo de datos y API**. El documento describe una propuesta, no una API ya en producción. Esta entrega conserva las rutas de compatibilidad en inglés de la rama base y proporciona rutas en español para la integración.

| Área | Lo que queda en el código |
| --- | --- |
| SST | Cursos y vigencias, aptitud sin diagnósticos, alertas a 30/15 días y rechazo del guardado de cortes con trabajadores no elegibles; permisos por proyecto. |
| Cortes | Adjuntar PDF/JPG/PNG de hasta 15 MiB, descargas privadas, retiro sin borrar la evidencia, visado/devolución con control de versión y auditoría. |
| Dossier | Documentos SIG versionados, seis carpetas, ítems y revisión, juntas, ensayos NDT, avances, fecha límite y ZIP parcial/final. |
| Auditoría | Consulta filtrable por autor, entidad y fechas. El ORM bloquea ediciones y borrados; hay un disparador específico para PostgreSQL que además bloquea UPDATE, DELETE y TRUNCATE. |
| Tablero | Cortes visados, promedio de ratios por actividad (% limitado a 100 para el indicador global), fechas de contrato, atraso y estado del dossier. |
| Entorno | Datos ficticios, Docker Compose local, guía del capítulo 2 e imagen web para Railway. |

## Diferencias que debe conocer el rol 2

- Los soportes usan carga autenticada `multipart/form-data` (campo `archivo` o `file`) y descarga autenticada desde Django. La entrega local no implementa solicitudes de carga ni enlaces firmados de S3; tampoco hace públicos los archivos. Para reintentar un soporte de corte, se puede repetir el encabezado `Idempotency-Key`.
- Una versión visada se conserva. Se mantuvo el flujo existente de la rama base: una corrección de contenido crea otra versión en revisión, sin sobrescribir la visada. Los soportes no se alteran mientras la versión actual está visada. El criterio del Hito 1 que prohíbe toda corrección posterior deberá acordarse antes de cambiar ese comportamiento.
- Hay rutas en español y traducción de campos principales. Las respuestas de cortes preservan también los campos de la rama base; integra según los serializers y pruebas, no asumas igualdad literal con los diagramas de la propuesta.
- El dossier en estas rutas usa el ID de proyecto como ID de dossier: hay un dossier por proyecto. El ZIP se descarga por una ruta autenticada.
- Si no hay fechas contractuales, el tablero devuelve tiempo transcurrido y atraso en `null`. No suma metros con unidades; usa el promedio de los porcentajes individuales sin ponderaciones porque no hay pesos contractuales en la rama base.
- Este trabajo no conecta las pantallas React nuevas del rol 2 ni sustituye la prueba integral y el despliegue del rol 6.

## Probar la API con Postman

Importa la [colección LOARD · API del rol 1](postman/LOARD-Rol-1.postman_collection.json). Usa Railway por defecto y permite apuntar `base_url` a `http://localhost:8080` si ejecutas Docker con los datos ficticios cargados. Los ejemplos usan las rutas desplegadas en inglés.

1. En **Variables** de la colección, completa `demo_password` como valor local con la contraseña que comparte el responsable de la demo. Conserva vacíos los valores compartidos de la contraseña y de los tokens.
2. Ejecuta **01 · Acceso y proyecto** primero. Obtiene los tokens de los cinco perfiles y busca los identificadores del proyecto y sus catálogos. Si vas a ejecutar cada carpeta por separado con Runner, marca **Keep variable values** para reutilizar los valores entre carpetas. Si recibes `401` después de un rato, ejecuta esta carpeta otra vez.
3. Usa **02 · Consultas y descargas** para recorrer los cortes, SST, el dossier, NDT y el tablero. Para conservar el ZIP, envía la solicitud del ZIP individualmente y guarda la respuesta.
4. En **03 · Cortes, adjuntos y permisos**, selecciona el [PDF ficticio de ejemplo](../Hito%202/Modulo-I-Prototipo/prototipo/public/ejemplos/acta-avance-periodo.pdf) en **Body → form-data → file** de la solicitud **Subir un soporte PDF al corte**. Ejecuta los pasos en orden. Cada ejecución crea un corte ficticio, lo devuelve, lo corrige y lo visa. Los casos `400` por trabajador vencido y `403` por rol sin permiso son resultados esperados.

La colección valida las respuestas con pruebas automáticas de estado, permisos y formato. El recorrido de escritura requiere un trabajador de demostración con SST vigente. Si la vigencia de `DEMO-001` expira, usa una instalación con datos de prueba vigentes para repetirlo.

## Archivos para el informe

- [Capítulo 2: guía Docker y adaptación para Railway](role1-docker.md)
- [Capítulo 4: párrafo del ensayo y texto de apoyo](role1-ensayo.md)

## Rama de integración

`codex/rol-1-railway` incorpora el código del ZIP sobre la versión del equipo en `main`. El prototipo del Hito 2 sigue en su propia carpeta. Para revisar la entrega, comparar esta rama con `main` y ejecutar las pruebas del backend y la compilación de `frontend/`.
