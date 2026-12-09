import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './cliente';

/** Elemento de un catálogo del proyecto: los ids de la API se usan como texto en los formularios. */
export interface ItemCatalogo { id: string; nombre: string; unidad: string; prevista?: number; codigo?: string }

export interface Proyecto {
  id: number;
  codigo: string;
  nombre: string;
  inicioContrato: string | null;
  finContrato: string | null;
}

export interface Catalogos {
  frentes: ItemCatalogo[];
  actividades: ItemCatalogo[];
  insumos: ItemCatalogo[];
}

interface ProyectoApi {
  /** Proyecto activo. `null` mientras carga o si la cuenta no tiene proyectos. */
  proyecto: Proyecto | null;
  proyectos: Proyecto[];
  catalogos: Catalogos;
  cargando: boolean;
  error: string;
  elegir: (id: number) => void;
  recargar: () => void;
}

interface ProyectoRespuesta { id: number; codigo: string; nombre: string; fecha_inicio_contrato: string | null; fecha_fin_contrato: string | null }
interface CatalogosRespuesta {
  fronts: { id: number; name: string }[];
  activities: { id: number; code: string; name: string; unit: string; planned_quantity: string }[];
  supplies: { id: number; name: string; unit: string }[];
}

const VACIO: Catalogos = { frentes: [], actividades: [], insumos: [] };
const CLAVE_PROYECTO = 'loard_proyecto_activo';
const Contexto = createContext<ProyectoApi | null>(null);

export function catalogosDesdeApi(datos: CatalogosRespuesta): Catalogos {
  return {
    frentes: datos.fronts.map(f => ({ id: String(f.id), nombre: f.name, unidad: '' })),
    actividades: datos.activities.map(a => ({ id: String(a.id), codigo: a.code, nombre: a.name, unidad: a.unit, prevista: Number(a.planned_quantity) })),
    insumos: datos.supplies.map(s => ({ id: String(s.id), nombre: s.name, unidad: s.unit })),
  };
}

/** Carga los proyectos de la cuenta y los catálogos (frentes, actividades, insumos) del proyecto activo. */
export function ProyectoProvider({ children, activo }: { children: ReactNode; activo: boolean }) {
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [elegido, setElegido] = useState<number | null>(() => Number(sessionStorage.getItem(CLAVE_PROYECTO)) || null);
  const [catalogos, setCatalogos] = useState<Catalogos>(VACIO);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!activo) { setProyectos([]); setCatalogos(VACIO); return; }
    let vigente = true;
    setCargando(true);
    setError('');
    api<ProyectoRespuesta[]>('/proyectos/')
      .then(lista => {
        if (!vigente) return;
        setProyectos(lista.map(p => ({ id: p.id, codigo: p.codigo, nombre: p.nombre, inicioContrato: p.fecha_inicio_contrato, finContrato: p.fecha_fin_contrato })));
        if (!lista.length) setError('Tu cuenta todavía no está asignada a un proyecto activo. Pide al administrador que te agregue.');
      })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : 'No se pudieron cargar los proyectos.'); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [activo, version]);

  const proyecto = proyectos.find(p => p.id === elegido) ?? proyectos[0] ?? null;
  const proyectoId = proyecto?.id;

  useEffect(() => {
    if (!proyectoId) return;
    let vigente = true;
    api<CatalogosRespuesta>(`/projects/${proyectoId}/catalogs/`)
      .then(datos => { if (vigente) setCatalogos(catalogosDesdeApi(datos)); })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : 'No se pudieron cargar los catálogos del proyecto.'); });
    return () => { vigente = false; };
  }, [proyectoId, version]);

  const elegir = useCallback((id: number) => { sessionStorage.setItem(CLAVE_PROYECTO, String(id)); setElegido(id); }, []);
  const recargar = useCallback(() => setVersion(v => v + 1), []);

  return <Contexto.Provider value={{ proyecto, proyectos, catalogos, cargando, error, elegir, recargar }}>{children}</Contexto.Provider>;
}

export function useProyecto() {
  const value = useContext(Contexto);
  if (!value) throw new Error('ProyectoProvider es obligatorio.');
  return value;
}
