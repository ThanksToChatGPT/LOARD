import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/features/acceso/Auth';
import { api, guardarDescarga } from '@/lib/api/cliente';
import { useProyecto } from '@/lib/api/Proyecto';
import {
  documentoDesdeApi, ensayoDesdeApi, eventoDesdeApi, juntaDesdeApi, nombresDesdeAuditoria, requisitoDesdeApi, versionDesdeApi,
  type AvanceApi, type DocumentoApi, type DocumentoHistorialApi, type EnsayoApi, type EventoAuditoriaApi, type EventoRequisitoApi,
  type JuntaApi, type Nombres, type RequisitoApi, type SoporteRequisitoApi,
} from './api';
import {
  puedeMonitorear, type DatosEnsayo, type DatosItem, type DecisionItem, type DocumentoSig, type Dossier, type EnsayoNdt, type EventoItem, type ItemChecklist,
} from './modelo';

export interface NuevoDocumento { codigo: string; nombre: string; version: number; carpeta: number; nota: string; archivo: File }

interface DossierApi {
  /** Documentos y checklist. Un requisito en plazo de «Deshacer» ya se muestra como Validado. */
  dossier: Dossier;
  /** Lo que el servidor confirmó, sin validaciones por deshacer. */
  confirmado: Dossier;
  /** Avance calculado por el servidor (Calidad y Gerencia). */
  avance: AvanceApi | null;
  cargando: boolean;
  error: string;
  recargar: () => void;
  /** Requisitos cuya validación aún se puede deshacer (#6.2B): todavía no se envía al servidor. */
  porValidar: string[];
  iniciarValidacion: (itemId: string) => void;
  terminarValidacion: (itemId: string) => void;
  publicar: (datos: NuevoDocumento) => Promise<DocumentoSig>;
  /** Trae las versiones anteriores de un documento (solo Calidad). */
  cargarVersiones: (documentoId: string) => Promise<void>;
  agregar: (datos: DatosItem) => Promise<ItemChecklist>;
  editar: (itemId: string, datos: Omit<DatosItem, 'carpeta'>) => Promise<ItemChecklist>;
  retirar: (itemId: string) => Promise<void>;
  cargar: (itemId: string, archivo: File) => Promise<ItemChecklist>;
  revisar: (itemId: string, decision: DecisionItem, observacion?: string) => Promise<ItemChecklist>;
  cargarHistorial: (itemId: string) => Promise<void>;
  registrarNdt: (datos: DatosEnsayo, archivo: File) => Promise<EnsayoNdt>;
  aceptarActa: (numero: string, aceptada: string) => Promise<void>;
  exportar: (definitivo: boolean) => Promise<void>;
}

const Contexto = createContext<DossierApi | null>(null);
const VACIO: Dossier = { documentos: [], items: [], ensayos: [], juntas: [] };
const ROLES_DOSSIER = new Set(['residente', 'calidad', 'gerencia']);

interface Pagina<T> { results: T[] }

/** Datos del dossier compartidos por la checklist, los documentos, los ensayos y el avance. */
export function DossierProvider({ children }: { children: ReactNode }) {
  const { usuario } = useAuth();
  const { proyecto } = useProyecto();
  const [dossier, setDossier] = useState<Dossier>(VACIO);
  const [avance, setAvance] = useState<AvanceApi | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [porValidar, setPorValidar] = useState<string[]>([]);
  const [version, setVersion] = useState(0);
  const nombres = useRef<Nombres>(new Map());
  // Último estado confirmado, para leerlo dentro de las acciones asíncronas.
  const actual = useRef(dossier);
  actual.current = dossier;
  const proyectoId = proyecto?.id;
  const habilitado = Boolean(proyectoId && usuario && ROLES_DOSSIER.has(usuario.rol));
  const monitor = puedeMonitorear(usuario);
  const usuarioId = usuario?.id;

  useEffect(() => {
    setDossier(VACIO); setAvance(null); setError(''); setPorValidar([]);
    if (!habilitado || !proyectoId) return;
    let vigente = true;
    setCargando(true);
    (async () => {
      const base: Nombres = new Map(usuario ? [[usuario.id, usuario.nombre]] : []);
      // Calidad y Gerencia leen la bitácora: de ahí salen los nombres de quienes publicaron o cargaron.
      const auditoria = monitor
        ? await api<Pagina<EventoAuditoriaApi>>(`/audit/?project=${proyectoId}&limit=200`).then(p => p.results).catch(() => [])
        : [];
      nombres.current = nombresDesdeAuditoria(auditoria, base);
      const [docs, requisitos, juntasApi, ensayosApi, avanceApi] = await Promise.all([
        api<{ resultados: DocumentoApi[] }>(`/documentos-sig/?proyecto_id=${proyectoId}`),
        api<RequisitoApi[]>(`/proyectos/${proyectoId}/dossier/requisitos/`),
        api<JuntaApi[]>(`/proyectos/${proyectoId}/juntas/`),
        api<EnsayoApi[]>(`/proyectos/${proyectoId}/ensayos/`),
        monitor ? api<AvanceApi>(`/proyectos/${proyectoId}/dossier/avance/`) : Promise.resolve(null),
      ]);
      if (!vigente) return;
      const documentos = docs.resultados.map(d => documentoDesdeApi(d, proyectoId, nombres.current));
      const juntas = juntasApi.map(juntaDesdeApi);
      setDossier({
        documentos, juntas,
        items: requisitos.filter(r => r.activo !== false).map(r => requisitoDesdeApi(r, proyectoId, documentos, nombres.current, usuarioId)),
        ensayos: ensayosApi.map(e => ensayoDesdeApi(e, proyectoId, juntas, nombres.current)),
        acta: avanceApi?.fecha_aceptacion ? { numero: avanceApi.referencia ?? '', aceptada: avanceApi.fecha_aceptacion } : undefined,
      });
      setAvance(avanceApi);
    })()
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : 'No se pudo cargar el dossier.'); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
    // `usuario` se lee solo para el nombre propio; cambia junto con `usuarioId`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [habilitado, proyectoId, monitor, usuarioId, version]);

  const recargar = useCallback(() => setVersion(v => v + 1), []);

  /** Vuelve a pedir el avance del servidor tras un cambio de estado (solo roles que lo consultan). */
  const refrescarAvance = useCallback(async () => {
    if (!monitor || !proyectoId) return;
    const datos = await api<AvanceApi>(`/proyectos/${proyectoId}/dossier/avance/`).catch(() => null);
    if (!datos) return;
    setAvance(datos);
    setDossier(d => ({ ...d, acta: datos.fecha_aceptacion ? { numero: datos.referencia ?? '', aceptada: datos.fecha_aceptacion } : undefined }));
  }, [monitor, proyectoId]);

  const requisito = useCallback((r: RequisitoApi, documentos: DocumentoSig[]) =>
    requisitoDesdeApi(r, proyectoId!, documentos, nombres.current, usuarioId), [proyectoId, usuarioId]);

  /** Reemplaza un requisito conservando su historial ya consultado. */
  const ponerItem = useCallback((item: ItemChecklist) => {
    setDossier(d => ({ ...d, items: d.items.some(i => i.id === item.id)
      ? d.items.map(i => (i.id === item.id ? { ...item, historial: i.historial, historialCargado: false } : i))
      : [...d.items, item] }));
  }, []);

  const leerItem = useCallback(async (itemId: string) => {
    const r = await api<RequisitoApi>(`/proyectos/${proyectoId}/dossier/requisitos/${itemId}/`);
    const item = requisito(r, actual.current.documentos);
    ponerItem(item);
    return item;
  }, [proyectoId, requisito, ponerItem]);

  const publicar = useCallback(async (datos: NuevoDocumento) => {
    const cuerpo = new FormData();
    cuerpo.append('proyecto_id', String(proyectoId));
    cuerpo.append('codigo', datos.codigo.trim().toUpperCase());
    cuerpo.append('nombre', datos.nombre.trim());
    cuerpo.append('version', String(datos.version));
    cuerpo.append('carpeta', String(datos.carpeta));
    cuerpo.append('nota', datos.nota.trim());
    cuerpo.append('archivo', datos.archivo, datos.archivo.name);
    const respuesta = await api<DocumentoApi>('/documentos-sig/', { method: 'POST', cuerpo });
    const nuevo = documentoDesdeApi(respuesta, proyectoId!, nombres.current);
    nuevo.archivo = { nombre: datos.archivo.name, bytes: datos.archivo.size };
    setDossier(d => ({ ...d, documentos: [nuevo, ...d.documentos.map(doc => (doc.codigo === nuevo.codigo ? { ...doc, vigente: false } : doc))] }));
    return nuevo;
  }, [proyectoId]);

  const cargarVersiones = useCallback(async (documentoId: string) => {
    const versiones = (await api<DocumentoHistorialApi[]>(`/projects/${proyectoId}/dossier/documents/${documentoId}/history/`))
      .map(v => versionDesdeApi(v, nombres.current));
    setDossier(d => ({ ...d, documentos: [...d.documentos.filter(doc => !versiones.some(v => v.id === doc.id)), ...versiones] }));
  }, [proyectoId]);

  const agregar = useCallback(async (datos: DatosItem) => {
    const documentoId = actual.current.documentos.find(doc => doc.vigente && doc.codigo === datos.documentoCodigo)?.id;
    const r = await api<RequisitoApi>(`/proyectos/${proyectoId}/dossier/requisitos/`, { method: 'POST', cuerpo: {
      carpeta: datos.carpeta, nombre: datos.nombre.trim(), descripcion: datos.detalle.trim(), documento_sig_id: documentoId ? Number(documentoId) : null,
    } });
    // La respuesta de creación no trae el soporte; se lee el requisito completo.
    return leerItem(String(r.id));
  }, [proyectoId, leerItem]);

  const editar = useCallback(async (itemId: string, datos: Omit<DatosItem, 'carpeta'>) => {
    const documentoId = actual.current.documentos.find(doc => doc.vigente && doc.codigo === datos.documentoCodigo)?.id;
    await api(`/proyectos/${proyectoId}/dossier/requisitos/${itemId}/`, { method: 'PATCH', cuerpo: {
      nombre: datos.nombre.trim(), descripcion: datos.detalle.trim(), documento_sig_id: documentoId ? Number(documentoId) : null,
    } });
    return leerItem(itemId);
  }, [proyectoId, leerItem]);

  const retirar = useCallback(async (itemId: string) => {
    await api(`/proyectos/${proyectoId}/dossier/requisitos/${itemId}/`, { method: 'DELETE' });
    setDossier(d => ({ ...d, items: d.items.filter(i => i.id !== itemId) }));
    await refrescarAvance();
  }, [proyectoId, refrescarAvance]);

  const cargar = useCallback(async (itemId: string, archivo: File) => {
    const cuerpo = new FormData();
    cuerpo.append('archivo', archivo, archivo.name);
    await api<SoporteRequisitoApi>(`/requisitos/${itemId}/soportes/`, { method: 'POST', cuerpo });
    const item = await leerItem(itemId);
    if (item.soporte) item.soporte = { ...item.soporte, nombre: archivo.name, bytes: archivo.size };
    ponerItem(item);
    await refrescarAvance();
    return item;
  }, [leerItem, ponerItem, refrescarAvance]);

  const revisar = useCallback(async (itemId: string, decision: DecisionItem, observacion = '') => {
    await api(`/requisitos/${itemId}/revisiones/`, { method: 'POST', cuerpo: {
      decision: decision === 'Validado' ? 'validado' : 'observado', observacion: observacion.trim(),
    } });
    const item = await leerItem(itemId);
    await refrescarAvance();
    return item;
  }, [leerItem, refrescarAvance]);

  const cargarHistorial = useCallback(async (itemId: string) => {
    if (!monitor) return;
    const eventos = (await api<EventoRequisitoApi[]>(`/requisitos/${itemId}/historial/`))
      .map(e => eventoDesdeApi(e, nombres.current)).filter((e): e is EventoItem => e !== null);
    setDossier(d => ({ ...d, items: d.items.map(i => (i.id === itemId ? { ...i, historial: eventos, historialCargado: true } : i)) }));
  }, [monitor]);

  const registrarNdt = useCallback(async (datos: DatosEnsayo, archivo: File) => {
    const cuerpo = new FormData();
    cuerpo.append('junta', datos.juntaId);
    cuerpo.append('metodo', datos.tipo);
    cuerpo.append('numero_informe', datos.informe.trim());
    cuerpo.append('fecha', datos.fechaEnsayo);
    cuerpo.append('laboratorio', datos.laboratorio.trim());
    cuerpo.append('resultado', datos.resultado === 'Conforme' ? 'conforme' : 'rechazado');
    cuerpo.append('archivo', archivo, archivo.name);
    const e = await api<EnsayoApi>(`/proyectos/${proyectoId}/ensayos/`, { method: 'POST', cuerpo });
    const ensayo = ensayoDesdeApi(e, proyectoId!, actual.current.juntas, nombres.current);
    setDossier(d => ({ ...d, ensayos: [ensayo, ...d.ensayos] }));
    // El servidor crea o actualiza el requisito de la carpeta 4 asociado al informe.
    await leerItem(String(e.requisito_id)).catch(() => undefined);
    await refrescarAvance();
    return ensayo;
  }, [proyectoId, leerItem, refrescarAvance]);

  const aceptarActa = useCallback(async (numero: string, aceptada: string) => {
    const datos = await api<AvanceApi>(`/dossiers/${proyectoId}/actas-aceptadas/`, { method: 'POST', cuerpo: { referencia: numero.trim(), fecha_aceptacion: aceptada } });
    setAvance(datos);
    setDossier(d => ({ ...d, acta: datos.fecha_aceptacion ? { numero: datos.referencia ?? numero.trim(), aceptada: datos.fecha_aceptacion } : d.acta }));
  }, [proyectoId]);

  const exportar = useCallback(async (definitivo: boolean) => {
    const { url_descarga } = await api<{ url_descarga: string }>(`/dossiers/${proyectoId}/exportaciones/`, { method: 'POST', cuerpo: { modo: definitivo ? 'final' : 'borrador' } });
    // La ruta llega con el prefijo /api; el cliente lo agrega por su cuenta.
    await guardarDescarga(url_descarga.replace(/^\/api/, ''), `dossier-${definitivo ? 'final' : 'borrador'}.zip`);
  }, [proyectoId]);

  const iniciarValidacion = useCallback((itemId: string) => setPorValidar(ids => [...ids, itemId]), []);
  const terminarValidacion = useCallback((itemId: string) => setPorValidar(ids => ids.filter(id => id !== itemId)), []);

  const valor = useMemo<DossierApi>(() => ({
    confirmado: dossier, avance, cargando, error, recargar, porValidar, iniciarValidacion, terminarValidacion,
    publicar, cargarVersiones, agregar, editar, retirar, cargar, revisar, cargarHistorial, registrarNdt, aceptarActa, exportar,
    dossier: { ...dossier, items: dossier.items.map(item => (porValidar.includes(item.id) && item.estado === 'Archivo Cargado' ? { ...item, estado: 'Validado' } : item)) },
  }), [dossier, avance, cargando, error, recargar, porValidar, iniciarValidacion, terminarValidacion,
    publicar, cargarVersiones, agregar, editar, retirar, cargar, revisar, cargarHistorial, registrarNdt, aceptarActa, exportar]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useDossier() {
  const value = useContext(Contexto);
  if (!value) throw new Error('DossierProvider es obligatorio.');
  return value;
}
