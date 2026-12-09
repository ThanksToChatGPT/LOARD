import { useEffect, useState } from 'react';
import { Banner, Button, Drawer, KpiCard, PageHeader, ProgressBar, ResponsiveTable, Skeleton, StatusBadge, type TableColumn } from '@/components';
import { estadoRequisito } from '@/features/dossier/api';
import { api } from '@/lib/api/cliente';
import { useProyecto } from '@/lib/api/Proyecto';
import { CARPETAS_DOSSIER } from '@/lib/constantes';
import { formatoFecha, formatoFechaHora } from '@/lib/formato';
import { porcentaje } from '@/lib/seguimiento/reglas';
import { ControlesConsulta } from '@/lib/seguimiento/consulta';

/** Respuesta de `/api/proyectos/:id/tablero/` (Módulo IV). El bloque del dossier llega con nombres en inglés. */
interface Faltante { id: number; name: string; status: string }
interface CarpetaApi { folder: number; name: string; total: number; validated: number; percent: number; missing: Faltante[] }
interface ActividadApi { activity: number; code: string; name: string; unit: string; approved_quantity: string; planned_quantity: string; progress: number }
export interface TableroApi {
  id: number; code: string; name: string; contract_start: string | null; contract_end: string | null;
  physical_progress: number | null; contract_time_elapsed: number | null; behind_schedule: boolean | null; approved_cuts: number;
  activities: ActividadApi[];
  dossier: { total: number; validated: number; percent: number; folders: CarpetaApi[]; accepted_on: string | null; acceptance_reference: string | null;
    due_on: string | null; days_remaining: number | null };
}

/**
 * HU-M12 · Tablero del proyecto: avance físico de los cortes visados, tiempo contractual y dossier.
 * Los cálculos los hace el servidor; la pantalla solo los presenta.
 */
export function Tablero() {
  const { proyecto } = useProyecto();
  const [datos, setDatos] = useState<TableroApi | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [consultadoEn, setConsultadoEn] = useState<Date | null>(null);
  const [consulta, setConsulta] = useState(0);
  const [carpeta, setCarpeta] = useState<number | null>(null);
  const proyectoId = proyecto?.id;

  useEffect(() => {
    setDatos(null); setError(''); setCarpeta(null);
    if (!proyectoId) return;
    let vigente = true;
    setCargando(true);
    api<TableroApi>(`/proyectos/${proyectoId}/tablero/`)
      .then(r => { if (vigente) { setDatos(r); setConsultadoEn(new Date()); } })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : 'No se pudo consultar el tablero.'); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [proyectoId, consulta]);

  const d = datos?.dossier;
  const fisico = datos?.physical_progress ?? null;
  const tiempo = datos?.contract_time_elapsed ?? null;
  const diferencia = fisico != null && tiempo != null ? fisico - tiempo : null;
  const dias = d?.days_remaining ?? null;
  const detalle = d?.folders.find(f => f.folder === carpeta);

  const columnas: TableColumn<ActividadApi>[] = [
    { key: 'actividad', header: 'Actividad', primary: true, cell: a => <span className="flex flex-col"><strong className="font-semibold tabular-nums">{a.code}</strong><span>{a.name}</span></span> },
    { key: 'visado', header: 'Visado / previsto', numeric: true, cell: a => `${Number(a.approved_quantity).toLocaleString('es-CO')} / ${Number(a.planned_quantity).toLocaleString('es-CO')} ${a.unit}` },
    { key: 'avance', header: 'Avance', numeric: true, cell: a => porcentaje(a.progress) },
  ];

  return <div className="grid-page"><div className="col-span-full flex min-w-0 flex-col gap-gutter-lg">
    <PageHeader title="Tablero del proyecto" description="Avance físico, tiempo contractual y expediente de calidad en una sola consulta."
      meta={consultadoEn ? `Consultado el ${formatoFechaHora(consultadoEn)} · Hora de Bogotá` : 'Hora de Bogotá'} />
    <ControlesConsulta cargando={cargando} onActualizar={() => setConsulta(n => n + 1)} />
    {!proyecto && <Banner tone="warning" title="Sin proyecto asignado">Tu cuenta aún no tiene proyectos. Pide al administrador que te asigne uno.</Banner>}
    {error && <Banner tone="error" title="No pudimos cargar el tablero" actions={<Button onClick={() => setConsulta(n => n + 1)}>Reintentar</Button>}>{error}</Banner>}
    {cargando && !datos && <div aria-busy="true" role="status" className="card p-gutter-md"><span className="sr-only">Cargando tablero</span>{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="my-gutter-md h-6 w-full" />)}</div>}
    {datos && d && <>
      {dias != null && d.accepted_on ? <Banner tone={dias < 0 ? 'error' : 'warning'} title={dias < 0 ? `Plazo del dossier vencido hace ${-dias} días` : dias === 0 ? 'El plazo del dossier vence hoy' : `Quedan ${dias} días para el dossier`}>
        Acta {d.acceptance_reference ?? ''} aceptada el {formatoFecha(d.accepted_on)}. Plazo: 10 días calendario. {d.total ? `${d.total - d.validated} requisitos por validar.` : 'Sin requisitos configurados.'}
      </Banner> : <Banner title="Plazo del dossier sin iniciar">No hay fecha de aceptación del acta registrada.</Banner>}
      <div className="grid grid-cols-4 gap-gutter-md tablet:grid-cols-8 desktop:grid-cols-12">
        <KpiCard title="Avance físico" value={porcentaje(fisico)} description={`Según ${datos.approved_cuts} ${datos.approved_cuts === 1 ? 'corte visado' : 'cortes visados'}`}>
          {fisico != null && <ProgressBar label="Avance físico" value={Math.min(100, fisico)} />}
        </KpiCard>
        <KpiCard title="Tiempo contractual transcurrido" value={porcentaje(tiempo)} description={tiempo == null || !datos.contract_start || !datos.contract_end ? 'Faltan fechas del contrato para calcularlo.' : `${formatoFecha(datos.contract_start)} — ${formatoFecha(datos.contract_end)}`}>
          {tiempo != null && <ProgressBar label="Tiempo contractual transcurrido" value={tiempo} tone="info" />}
        </KpiCard>
        <KpiCard title="Dossier validado" value={porcentaje(d.total ? d.percent : null)} description={`${d.validated} de ${d.total} requisitos validados`}>
          {d.total > 0 && <ProgressBar label="Dossier validado" value={d.percent} tone="success" />}
        </KpiCard>
      </div>
      <p className="text-body-md text-on-surface-muted">{diferencia == null ? 'Comparación no disponible: faltan cortes visados o fechas contractuales.' :
        `El avance físico está ${Math.abs(diferencia).toLocaleString('es-CO', { maximumFractionDigits: 1 })} puntos porcentuales ${diferencia < 0 ? 'por debajo' : 'por encima'} del tiempo transcurrido.`} La comparación orienta la revisión; no reemplaza el cronograma de actividades.</p>
      <section aria-labelledby="actividades-titulo" className="card flex flex-col gap-gutter-md p-gutter-md">
        <h2 id="actividades-titulo" className="text-headline-sm">Avance por actividad</h2>
        <ResponsiveTable caption="Cantidades visadas frente a las previstas" columns={columnas} rows={datos.activities} rowKey={a => String(a.activity)}
          empty="El proyecto no tiene actividades con cantidad prevista." />
        <p className="text-body-sm text-on-surface-muted">Solo cuentan los cortes visados cuyo periodo ya terminó. El avance físico es el promedio de las actividades, cada una con máximo 100 %.</p>
      </section>
      <section aria-labelledby="carpetas-titulo"><h2 id="carpetas-titulo" className="mb-gutter-sm text-headline-md">Las seis carpetas del dossier</h2>
        <p className="mb-gutter-md text-body-md text-on-surface-muted">Un archivo cargado u observado todavía no cuenta como validado.</p>
        <div className="grid grid-cols-1 gap-gutter-md tablet:grid-cols-2 desktop:grid-cols-3">
          {CARPETAS_DOSSIER.map(c => { const f = d.folders.find(x => x.folder === c.numero); return <article key={c.numero} className="card flex min-w-0 flex-col gap-gutter-md p-gutter-md">
            <p className="text-label-md text-on-surface-muted">CARPETA {c.numero}</p><h3 className="text-title-lg">{c.nombre}</h3>
            <p className="text-headline-md tabular-nums">{porcentaje(f?.total ? f.percent : null)}</p>
            {f && f.total > 0 && <ProgressBar label={`Validación de carpeta ${c.numero}`} value={f.percent} tone="success" />}
            <p className="text-body-sm tabular-nums text-on-surface-muted">{f?.validated ?? 0} de {f?.total ?? 0} validados</p>
            {f && f.total > f.validated
              ? <Button variant="secondary" className="mt-auto" aria-label={`Ver requisitos sin validar de carpeta ${c.numero}`} onClick={() => setCarpeta(c.numero)}>Ver pendientes</Button>
              : <p className="mt-auto text-body-sm text-on-surface-muted">{f?.total ? 'Sin pendientes: todo validado.' : 'Calidad aún no define requisitos.'}</p>}
          </article>; })}
        </div>
      </section>
      <p className="text-body-sm text-on-surface-muted">El progreso global se calcula con todos los requisitos, no promediando los porcentajes de las carpetas.</p>
    </>}
    <Drawer open={detalle != null} onClose={() => setCarpeta(null)} title={`Carpeta ${carpeta} · ${CARPETAS_DOSSIER.find(c => c.numero === carpeta)?.nombre ?? ''}`} meta="Requisitos sin validar · Sin acciones de validación" scrim>
      <div className="flex flex-col gap-gutter-md">
        {detalle?.missing.map(r => { const estado = estadoRequisito(r.status); return <article key={r.id} className="card flex flex-col gap-gutter-sm p-gutter-md">
          <h3 className="text-title-lg">{r.name}</h3><StatusBadge estado={estado} />
          <p className="text-body-sm text-on-surface-muted">{estado === 'Pendiente' ? 'Falta cargar el soporte.' : estado === 'Observado' ? 'Calidad registró observaciones pendientes.' : 'El soporte espera revisión de Calidad.'}</p>
        </article>; })}
        {detalle && !detalle.missing.length && <p>{detalle.total ? 'Todos los requisitos de esta carpeta están validados.' : 'No hay requisitos configurados en esta carpeta.'}</p>}
      </div>
    </Drawer>
  </div></div>;
}
