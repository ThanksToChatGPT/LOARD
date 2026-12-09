import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Banner, PageHeader, Select, Skeleton, StatusBadge, Timeline, type TimelineEntry } from '@/components';
import { useCortes } from '@/features/cortes/CortesContext';
import { api } from '@/lib/api/cliente';
import { useProyecto } from '@/lib/api/Proyecto';
import type { EstadoOficial } from '@/lib/estados';
import { historialDeEventos } from '@/lib/seguimiento/bitacora';
import { ControlesConsulta } from '@/lib/seguimiento/consulta';
import type { EventoAuditoriaApi } from './api';
import { useDossier } from './DossierContext';

interface Registro { clave: string; tipo: 'cuts.cut' | 'dossier.dossieritem'; id: string; nombre: string; estado: EstadoOficial; carpeta?: number }

/**
 * HU-M11 · Bitácora del registro: quién cambió el estado de un corte o de un requisito, cuándo y por qué.
 * Consulta de solo lectura sobre la bitácora de auditoría del servidor.
 */
export function Bitacora() {
  const { proyecto } = useProyecto();
  const { cortes, error: errorCortes, cargando: cargandoCortes, recargar: recargarCortes } = useCortes();
  const { confirmado, error: errorDossier, cargando: cargandoDossier, recargar: recargarDossier } = useDossier();
  const [params, setParams] = useSearchParams();
  const [eventos, setEventos] = useState<TimelineEntry[] | null>(null);
  const [error, setError] = useState('');
  const [consulta, setConsulta] = useState(0);

  const registros: Registro[] = [
    ...cortes.map(c => ({ clave: `corte-${c.id}`, tipo: 'cuts.cut' as const, id: c.id, nombre: `Corte #${c.numero} · ${c.versiones[0].datos.frenteNombre ?? ''}`, estado: c.versiones[0].estado })),
    ...confirmado.items.map(i => ({ clave: `requisito-${i.id}`, tipo: 'dossier.dossieritem' as const, id: i.id, nombre: i.nombre, estado: i.estado, carpeta: i.carpeta })),
  ];
  const clave = params.get('registro') ?? registros[0]?.clave ?? '';
  const registro = registros.find(r => r.clave === clave);
  const proyectoId = proyecto?.id;
  const tipo = registro?.tipo;
  const id = registro?.id;

  useEffect(() => {
    setEventos(null);
    setError('');
    if (!proyectoId || !tipo || !id) return;
    let vigente = true;
    api<{ results: EventoAuditoriaApi[] }>(`/audit/?project=${proyectoId}&entity_type=${tipo}&entity_id=${id}&limit=200`)
      .then(r => { if (vigente) setEventos(historialDeEventos(r.results)); })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : 'No se pudo consultar la bitácora.'); });
    return () => { vigente = false; };
  }, [proyectoId, tipo, id, consulta]);

  const cargando = cargandoCortes || cargandoDossier;
  function actualizar() { recargarCortes(); recargarDossier(); setConsulta(n => n + 1); }

  return <div className="grid-page"><div className="col-span-full flex min-w-0 flex-col gap-gutter-lg">
    <PageHeader title="Bitácora del registro" description="Consulta quién cambió un estado, cuándo y por qué."
      meta="Hora de Bogotá · Consulta de solo lectura" />
    <ControlesConsulta cargando={cargando || (Boolean(registro) && eventos === null && !error)} onActualizar={actualizar} />
    {errorCortes && <Banner tone="error" title="No se pudieron leer los cortes">{errorCortes}</Banner>}
    {errorDossier && <Banner tone="error" title="No se pudo leer el dossier">{errorDossier}</Banner>}
    {cargando ? <div aria-busy="true" role="status" className="card p-gutter-md"><span className="sr-only">Cargando registros</span>{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="my-gutter-md h-6 w-full" />)}</div>
      : !registros.length ? <Banner title="Sin registros">Este proyecto aún no tiene cortes ni requisitos para consultar.</Banner> : <>
        <Select label="Registro" value={clave} options={registros.map(r => ({ value: r.clave, label: `${r.tipo === 'cuts.cut' ? 'Corte' : `Carpeta ${r.carpeta}`} · ${r.nombre}` }))}
          onChange={e => setParams(p => { const n = new URLSearchParams(p); n.set('registro', e.target.value); return n; }, { replace: true })} />
        {!registro ? <Banner tone="warning" title="Registro no disponible">Selecciona un registro del proyecto actual.</Banner> : <section className="card p-gutter-md tablet:p-gutter-lg" aria-labelledby="registro-titulo">
          <div className="mb-gutter-lg flex flex-wrap items-start justify-between gap-gutter-md">
            <div><p className="text-body-sm text-on-surface-muted">{registro.tipo === 'cuts.cut' ? `Corte ${registro.id}` : `Requisito ${registro.id}`}</p><h2 id="registro-titulo" className="text-headline-sm">{registro.nombre}</h2></div>
            <StatusBadge estado={registro.estado} />
          </div>
          {error ? <Banner tone="error" title="No se pudo consultar la bitácora">{error}</Banner>
            : eventos === null ? <p role="status" className="text-body-md text-on-surface-muted">Consultando la bitácora…</p>
            : <>
              <p className="mb-gutter-md text-body-sm text-on-surface-muted">Más reciente primero · {eventos.length} eventos confirmados</p>
              <Timeline label={`Historial de ${registro.nombre}`} entries={eventos} empty="Aún no hay cambios registrados." />
            </>}
          <p className="mt-gutter-lg border-t border-outline-variant pt-gutter-md text-body-sm text-on-surface-muted">Solo se muestran cambios confirmados en el servidor. Una validación deshecha antes de confirmarse no genera un evento.</p>
        </section>}
      </>}
  </div></div>;
}
