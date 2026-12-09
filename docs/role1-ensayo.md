# Capítulo 4 · Párrafo del rol 1

En LOARD, las reglas críticas se verifican en el servidor para que no dependan de una pantalla o de la información que conserve el navegador. Antes de guardar un corte, el backend comprueba que los trabajadores asignados estén habilitados en SST; para esto registra el concepto de aptitud, pero no diagnósticos médicos. El sistema conserva las versiones de los cortes y deja en la bitácora quién hizo cada cambio y cuándo, lo que permite reconstruir decisiones como un visado o una devolución. También agrupa las evidencias del dossier en seis carpetas y distingue una exportación parcial de un cierre validado. Estas decisiones hacen que los datos del tablero tengan una fuente verificable: el avance físico se calcula con los cortes visados, no con los que aún están en revisión.

## Apoyo para exponer

1. **Arquitectura:** React envía solicitudes al backend. Django verifica permisos y reglas, registra los cambios y protege las descargas. PostgreSQL conserva los registros y un volumen privado guarda los soportes.
2. **Modelo:** el proyecto vincula personal, cortes y dossier. Cada corte conserva versiones; cada trabajador tiene registros de SST; las juntas se relacionan con ensayos NDT. La bitácora permite rastrear los cambios de cada módulo.

## Diapositiva de arquitectura

```mermaid
flowchart LR
    Browser["Navegador · React"] -->|HTTPS y API| Django["Django · permisos y reglas de negocio"]
    Django --> PostgreSQL[("PostgreSQL · registros y bitácora")]
    Django --> Media["Volumen privado · evidencias"]
```

Docker Compose sirve React desde Nginx y reenvía la API a Django. En Railway, Django sirve también la compilación de React en el mismo dominio.

## Diapositiva del modelo de datos

```mermaid
erDiagram
    Usuario }o--o{ Proyecto : integra
    Proyecto ||--o{ Trabajador : registra
    Trabajador ||--o{ CursoSST : acredita
    Trabajador ||--o{ AptitudMedica : tiene
    Proyecto ||--o{ Corte : agrupa
    Corte ||--o{ VersionCorte : conserva
    Corte ||--o{ SoporteCorte : adjunta
    Proyecto ||--o{ DocumentoSIG : versiona
    Proyecto ||--o{ ItemDossier : organiza
    ItemDossier ||--o{ SoporteDossier : adjunta
    Proyecto ||--o{ Junta : registra
    Junta ||--o{ EnsayoNDT : recibe
    Proyecto ||--o{ EventoAuditoria : registra
```
