import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '@/features/acceso/Auth';
import { api, ApiError } from '@/lib/api/cliente';
import { useProyecto } from '@/lib/api/Proyecto';
import { pluralDias } from '@/lib/formato';
import { corteDesdeApi, cuerpoCorte, versionDesdeApi, type Corte, type CorteApi, type DatosCorte, type DecisionCorte, type RevisionApi } from './modelo';
import { soporteDesdeApi, validarSoporte, type Soporte, type SoporteApi } from './soportes';

export interface SolicitudCorte {
  /** Corte que se corrige; vacío para registrar uno nuevo. */
  anterior?: Corte;
  datos: DatosCorte;
  /** Identificador de la solicitud: si se reintenta, el servidor no crea un corte repetido. */
  solicitud: string;
  motivo: string;
  versionEsperada?: number;
}

export interface RevisionCorte { corte: Corte; decision: DecisionCorte; observacion: string; versionEsperada: number }

interface CortesApi {
  cortes: Corte[];
  cargando: boolean;
  error: string;
  recargar: () => void;
  /** Trae el historial de versiones de un corte (detalle y bitácora). */
  cargarHistorial: (id: string) => Promise<void>;
  guardar: (solicitud: SolicitudCorte) => Promise<Corte>;
  /** HU-M04: visar o devolver con observaciones. */
  revisar: (solicitud: RevisionCorte) => Promise<Corte>;
  /** HU-M03: soportes vigentes de los cortes cargados. */
  soportes: Soporte[];
  errorSoportes: string;
  agregarSoporte: (corte: Corte, archivo: File, clave: string) => Promise<Soporte>;
  retirarSoporte: (corte: Corte, soporteId: string) => Promise<void>;
}
const Contexto = createContext<CortesApi | null>(null);

const ROLES_CON_CORTES = new Set(['residente', 'director', 'calidad', 'gerencia']);

/** Explica con nombres el rechazo del servidor por personal no habilitado (HU-M10). */
export function mensajeGuardado(error: unknown, nombres: (id: string) => string | undefined): string {
  if (error instanceof ApiError && error.datos && typeof error.datos === 'object' && 'blocked_workers' in error.datos &&
      Array.isArray(error.datos.blocked_workers)) {
    const detalle = (error.datos.blocked_workers as { worker: number | string; reason?: string }[])
      .map(b => `${nombres(String(b.worker)) ?? `Trabajador ${b.worker}`} (${pluralDias(b.reason ?? 'no habilitado').replace(/^Bloqueado:\s*/, '').replace(/\.$/, '')})`);
    return `El servidor bloqueó el corte porque hay personal no habilitado por SST: ${detalle.join('; ')}. Quítalo de la lista y vuelve a guardar.`;
  }
  return error instanceof Error ? error.message : 'No se pudo guardar el corte. Intenta de nuevo.';
}

export function CortesProvider({ children }: { children: ReactNode }) {
  const { usuario } = useAuth();
  const { proyecto } = useProyecto();
  const [cortes, setCortes] = useState<Corte[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [soportes, setSoportes] = useState<Soporte[]>([]);
  const [errorSoportes, setErrorSoportes] = useState('');
  const [version, setVersion] = useState(0);
  const habilitado = Boolean(proyecto && usuario && ROLES_CON_CORTES.has(usuario.rol));

  useEffect(() => {
    setCortes([]); setSoportes([]); setError(''); setErrorSoportes('');
    if (!habilitado || !proyecto) return;
    let vigente = true;
    setCargando(true);
    (async () => {
      const lista = (await api<CorteApi[]>(`/proyectos/${proyecto.id}/cortes/`)).map(corteDesdeApi);
      if (!vigente) return;
      setCortes(lista);
      // Los soportes de cada corte se piden en paralelo; si alguno falla, la lista de cortes sigue visible.
      const resultados = await Promise.allSettled(lista.map(async c =>
        (await api<SoporteApi[]>(`/cortes/${c.id}/soportes/`)).map(s => soporteDesdeApi(s, c))));
      if (!vigente) return;
      setSoportes(resultados.flatMap(r => (r.status === 'fulfilled' ? r.value : [])));
      if (resultados.some(r => r.status === 'rejected')) setErrorSoportes('No se pudieron consultar los soportes de algunos cortes. Actualiza la página.');
    })()
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : 'No se pudieron cargar los cortes.'); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [habilitado, proyecto, version]);

  const reemplazar = useCallback((corte: Corte) => {
    setCortes(lista => [corte, ...lista.filter(c => c.id !== corte.id)].sort((a, b) => Number(b.id) - Number(a.id)));
  }, []);

  const cargarHistorial = useCallback(async (id: string) => {
    const versiones = (await api<RevisionApi[]>(`/cortes/${id}/versiones/`)).map(versionDesdeApi).sort((a, b) => b.version - a.version);
    setCortes(lista => lista.map(c => (c.id === id && versiones.length ? { ...c, versiones, historialCargado: true } : c)));
  }, []);

  const guardar = useCallback(async ({ anterior, datos, solicitud, motivo, versionEsperada }: SolicitudCorte) => {
    if (!proyecto) throw new Error('No hay un proyecto activo.');
    const respuesta = anterior
      ? await api<CorteApi>(`/cortes/${anterior.id}/versiones/`, { method: 'POST', cuerpo: cuerpoCorte(datos, { version_esperada: versionEsperada, motivo: motivo.trim() }) })
      : await api<CorteApi>(`/proyectos/${proyecto.id}/cortes/`, { method: 'POST', cuerpo: cuerpoCorte(datos, { id_solicitud: solicitud }) });
    const corte = corteDesdeApi(respuesta);
    reemplazar(corte);
    await cargarHistorial(corte.id).catch(() => undefined);
    return corte;
  }, [proyecto, reemplazar, cargarHistorial]);

  const revisar = useCallback(async ({ corte, decision, observacion, versionEsperada }: RevisionCorte) => {
    await api(`/cortes/${corte.id}/revisiones/`, { method: 'POST', cuerpo: {
      decision: decision === 'Visado' ? 'visar' : 'devolver', observacion: observacion.trim(), version_esperada: versionEsperada,
    } });
    const actualizado = corteDesdeApi(await api<CorteApi>(`/cortes/${corte.id}/`));
    reemplazar(actualizado);
    await cargarHistorial(actualizado.id).catch(() => undefined);
    return actualizado;
  }, [reemplazar, cargarHistorial]);

  const agregarSoporte = useCallback(async (corte: Corte, archivo: File, clave: string) => {
    const invalido = validarSoporte(archivo);
    if (invalido) throw new Error(invalido);
    const cuerpo = new FormData();
    cuerpo.append('archivo', archivo, archivo.name);
    // La misma clave en un reintento evita que el servidor guarde el archivo dos veces.
    const datos = await api<SoporteApi>(`/cortes/${corte.id}/soportes/`, { method: 'POST', cuerpo, headers: { 'Idempotency-Key': clave } });
    const soporte = soporteDesdeApi(datos, corte);
    setSoportes(lista => [...lista.filter(s => s.id !== soporte.id), soporte]);
    return soporte;
  }, []);

  const retirarSoporte = useCallback(async (corte: Corte, soporteId: string) => {
    await api(`/cortes/${corte.id}/soportes/${soporteId}/`, { method: 'DELETE' });
    setSoportes(lista => lista.filter(s => s.id !== soporteId));
  }, []);

  const recargar = useCallback(() => setVersion(v => v + 1), []);

  const valor = useMemo<CortesApi>(() => ({
    cortes, cargando, error, recargar, cargarHistorial, guardar, revisar, soportes, errorSoportes, agregarSoporte, retirarSoporte,
  }), [cortes, cargando, error, recargar, cargarHistorial, guardar, revisar, soportes, errorSoportes, agregarSoporte, retirarSoporte]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useCortes() {
  const value = useContext(Contexto);
  if (!value) throw new Error('CortesProvider es obligatorio.');
  return value;
}
