/**
 * Respuestas de la API del dossier (rutas en español del Módulo IV) y su traducción a la interfaz.
 * La API entrega ids de autor; los nombres se resuelven con la bitácora del proyecto cuando el rol la puede leer.
 */

import { etiquetaRolApi } from '@/features/acceso/Auth';
import type { EstadoRequisito } from '@/lib/estados';
import type { DocumentoSig, EnsayoNdt, EventoItem, ItemChecklist, Junta } from './modelo';

export interface DocumentoApi {
  /** El servidor guarda la versión como texto («1», «2»). */
  id: number; proyecto_id: number; codigo: string; nombre: string; version: number | string; carpeta: number;
  nota: string; vigente: boolean; fecha: string; autor_id: number;
}
/** Historial de versiones: ruta del Módulo IV en inglés, sin traducir. */
export interface DocumentoHistorialApi {
  id: number; project: number; code: string; name: string; version: number | string; folder: number;
  note: string; current: boolean; created_at: string; author: number;
}
export interface SoporteRequisitoApi { id: number; requisito_id: number; autor_id: number; fecha: string }
export interface RequisitoApi {
  id: number; carpeta: number; nombre: string; descripcion: string; documento_sig_id: number | null;
  estado: string; observacion: string; activo: boolean; soporte_actual: SoporteRequisitoApi | null;
}
export interface EventoRequisitoApi {
  id: number; autor_id: number; rol: string; accion: string; fecha: string;
  estado_anterior: string | null; estado_nuevo: string | null; motivo: string;
}
export interface JuntaApi { id: number; codigo: string; descripcion: string }
export interface EnsayoApi {
  id: number; junta_id: number; requisito_id: number; metodo: string; numero_informe: string;
  fecha_ensayo: string; laboratorio: string; resultado: string; autor_id: number; fecha: string;
}
export interface CarpetaAvanceApi { carpeta: number; nombre: string; total: number; validados: number; porcentaje: number }
export interface AvanceApi {
  total: number; validados: number; porcentaje: number; carpetas: CarpetaAvanceApi[];
  fecha_aceptacion: string | null; referencia: string | null; fecha_limite: string | null;
  dias_restantes: number | null; alerta_plazo: string | null; puede_exportar_final: boolean;
}
export interface EventoAuditoriaApi {
  id: number; project: number | null; actor: number; actor_name: string; action: string;
  entity_type: string; entity_id: string; details: Record<string, unknown>; created_at: string;
}

/** Nombres conocidos por id de usuario. */
export type Nombres = Map<number, string>;
const nombre = (nombres: Nombres, id: number, respaldo: string) => nombres.get(id) || respaldo;

const ESTADOS: Record<string, EstadoRequisito> = {
  pendiente: 'Pendiente', archivo_cargado: 'Archivo Cargado', validado: 'Validado', observado: 'Observado',
  pending: 'Pendiente', uploaded: 'Archivo Cargado', validated: 'Validado', observed: 'Observado',
};
export const estadoRequisito = (estado: string | null | undefined): EstadoRequisito => ESTADOS[estado ?? ''] ?? 'Pendiente';

export const rutaArchivo = (proyecto: number, tipo: 'sig' | 'supports' | 'ndt', id: number | string) => `/projects/${proyecto}/dossier/files/${tipo}/${id}/`;

export function documentoDesdeApi(d: DocumentoApi, proyecto: number, nombres: Nombres): DocumentoSig {
  return {
    id: String(d.id), codigo: d.codigo, nombre: d.nombre, version: Number(d.version) || 0, carpeta: d.carpeta, vigente: d.vigente,
    nota: d.nota || 'Versión inicial del documento.', archivo: { nombre: `${d.codigo}-v${d.version}.pdf` }, ruta: rutaArchivo(proyecto, 'sig', d.id),
    publicadoPor: nombre(nombres, d.autor_id, 'Coordinación SIG / Calidad'), rol: 'Coordinación SIG / Calidad', fecha: d.fecha,
  };
}

export function versionDesdeApi(d: DocumentoHistorialApi, nombres: Nombres): DocumentoSig {
  return documentoDesdeApi({ id: d.id, proyecto_id: d.project, codigo: d.code, nombre: d.name, version: d.version, carpeta: d.folder,
    nota: d.note, vigente: d.current, fecha: d.created_at, autor_id: d.author }, d.project, nombres);
}

export function requisitoDesdeApi(r: RequisitoApi, proyecto: number, documentos: DocumentoSig[], nombres: Nombres, usuarioId?: number): ItemChecklist {
  const documento = r.documento_sig_id != null ? documentos.find(d => d.id === String(r.documento_sig_id)) : undefined;
  const s = r.soporte_actual;
  return {
    id: String(r.id), carpeta: r.carpeta, nombre: r.nombre, detalle: r.descripcion ?? '',
    documentoId: r.documento_sig_id != null ? String(r.documento_sig_id) : undefined, documentoCodigo: documento?.codigo,
    estado: estadoRequisito(r.estado), observacion: r.observacion || undefined,
    soporte: s ? {
      id: String(s.id), nombre: `Soporte ${s.id} · ${r.nombre}.pdf`, ruta: rutaArchivo(proyecto, 'supports', s.id), fecha: s.fecha,
      subidoPor: s.autor_id === usuarioId ? 'Tú' : nombre(nombres, s.autor_id, 'Integrante del proyecto'), rol: '',
    } : undefined,
    historial: [],
  };
}

export function eventoDesdeApi(e: EventoRequisitoApi, nombres: Nombres): EventoItem | null {
  // Solo los cambios de estado entran al historial; crear o editar el requisito no cambia su estado.
  if (!e.estado_nuevo) return null;
  return {
    fecha: e.fecha, usuario: nombre(nombres, e.autor_id, etiquetaRolApi(e.rol)), rol: etiquetaRolApi(e.rol),
    anterior: e.estado_anterior ? estadoRequisito(e.estado_anterior) : 'Sin registro', nuevo: estadoRequisito(e.estado_nuevo),
    motivo: e.motivo || undefined,
  };
}

export const juntaDesdeApi = (j: JuntaApi): Junta => ({ id: String(j.id), codigo: j.codigo, descripcion: j.descripcion ?? '' });

export function ensayoDesdeApi(e: EnsayoApi, proyecto: number, juntas: Junta[], nombres: Nombres): EnsayoNdt {
  return {
    id: String(e.id), itemId: String(e.requisito_id), juntaId: String(e.junta_id),
    junta: juntas.find(j => j.id === String(e.junta_id))?.codigo ?? `Junta ${e.junta_id}`,
    laboratorio: e.laboratorio, informe: e.numero_informe, tipo: e.metodo, fechaEnsayo: e.fecha_ensayo,
    resultado: e.resultado === 'rechazado' ? 'No conforme' : 'Conforme',
    registradoPor: nombre(nombres, e.autor_id, 'Coordinación SIG / Calidad'), fechaRegistro: e.fecha, ruta: rutaArchivo(proyecto, 'ndt', e.id),
  };
}

/** Nombres de las personas que aparecen en la bitácora del proyecto. */
export function nombresDesdeAuditoria(eventos: EventoAuditoriaApi[], base: Nombres = new Map()): Nombres {
  const nombres = new Map(base);
  for (const e of eventos) if (e.actor_name?.trim()) nombres.set(e.actor, e.actor_name.trim());
  return nombres;
}
