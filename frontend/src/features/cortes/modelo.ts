/**
 * Modelo de los cortes de obra (HU-M02, HU-M03, HU-M04, HU-M10) y su traducción desde y hacia la API.
 * La pantalla trabaja con ids de texto; la API usa números y nombres de campo propios.
 */

import type { EstadoCorte } from '@/lib/estados';
import type { Catalogos, ItemCatalogo } from '@/lib/api/Proyecto';
import { HOY_SST } from '@/lib/sst/fechas';

export interface Recurso {
  id: string;
  cantidad: string;
  /** Nombre y unidad guardados en la versión del corte (se muestran aunque el catálogo cambie). */
  nombre?: string;
  unidad?: string;
}

export interface DatosCorte {
  /** Id del frente en el catálogo del proyecto. */
  frente: string;
  frenteNombre?: string;
  inicio: string;
  fin: string;
  observaciones: string;
  actividades: Recurso[];
  personal: Recurso[];
  insumos: Recurso[];
}

export interface VersionCorte {
  version: number; fecha: string; autor: string; rol: string; motivo: string;
  estado: EstadoCorte; datos: DatosCorte;
}

export interface Corte {
  id: string;
  numero: string;
  autorNombre: string;
  /** El servidor indica si la cuenta actual es el residente autor. */
  puedeEditar: boolean;
  /** Versión más reciente primero. Sin el historial cargado, solo trae la versión actual. */
  versiones: VersionCorte[];
  historialCargado: boolean;
}

/** HU-M04: un corte visado queda aprobado y ya no se modifica. */
export const MOTIVO_CORTE_VISADO = 'El corte está visado y ya no se puede modificar. Registra un corte nuevo para el siguiente periodo.';
export function esEditable(corte: Corte): boolean {
  return corte.versiones[0].estado !== 'Visado';
}

/** Nombre y unidad de un recurso: los guardados en la versión, o los del catálogo. */
export function describirRecurso(row: Recurso, catalogo: { id: string; nombre: string; unidad: string }[]): { nombre: string; unidad: string } {
  const item = catalogo.find(opcion => opcion.id === row.id);
  return { nombre: row.nombre?.trim() || item?.nombre || row.id, unidad: row.unidad ?? item?.unidad ?? '' };
}

export function nombreFrente(datos: DatosCorte, frentes: ItemCatalogo[] = []): string {
  return datos.frenteNombre || frentes.find(f => f.id === datos.frente)?.nombre || 'Frente sin nombre';
}

/** Mismas reglas que valida el servidor, para avisar antes de enviar. */
export function validarCorte(form: DatosCorte, catalogos: Catalogos): string | null {
  if (!catalogos.frentes.some(f => f.id === form.frente)) return 'Selecciona un frente del proyecto.';
  if (!form.inicio || !form.fin || !Number.isFinite(Date.parse(form.inicio)) || !Number.isFinite(Date.parse(form.fin))) return 'Completa las fechas del periodo.';
  if (form.fin < form.inicio) return 'El fin del periodo debe ser igual o posterior al inicio.';
  if (!form.actividades.length) return 'Agrega al menos una actividad ejecutada.';
  if (!form.personal.length) return 'Agrega al menos un trabajador habilitado.';
  for (const rows of [form.actividades, form.personal, form.insumos]) {
    if (new Set(rows.map(row => row.id)).size !== rows.length) return 'Cada recurso se puede registrar una vez por corte.';
    if (rows.some(row => !row.id || !Number.isFinite(Number(row.cantidad)) || Number(row.cantidad) <= 0)) return 'Las cantidades y las horas deben ser números positivos.';
  }
  if ([...form.actividades, ...form.insumos].some(row => !/^\d+(\.\d{1,3})?$/.test(row.cantidad.trim()))) return 'Las cantidades admiten hasta tres decimales.';
  if (form.personal.some(row => !/^\d+(\.\d{1,2})?$/.test(row.cantidad.trim()))) return 'Las horas admiten hasta dos decimales.';
  if (form.actividades.some(row => !catalogos.actividades.some(item => item.id === row.id)) ||
      form.insumos.some(row => !catalogos.insumos.some(item => item.id === row.id))) return 'Selecciona actividades e insumos del catálogo del proyecto.';
  const dias = (Date.parse(form.fin) - Date.parse(form.inicio)) / 86_400_000 + 1;
  if (form.personal.some(row => Number(row.cantidad) > dias * 24)) return 'Las horas por trabajador superan las horas disponibles en el periodo.';
  if (form.observaciones.length > 5000) return 'Las observaciones admiten hasta 5.000 caracteres.';
  return null;
}

export function formularioVacio(catalogos: Catalogos): DatosCorte {
  return { frente: catalogos.frentes[0]?.id ?? '', inicio: HOY_SST, fin: HOY_SST, observaciones: '',
    actividades: catalogos.actividades[0] ? [{ id: catalogos.actividades[0].id, cantidad: '' }] : [], personal: [], insumos: [] };
}

/* ───────────── HU-M04 · Visado o devolución del director ───────────── */

export type DecisionCorte = Extract<EstadoCorte, 'Visado' | 'Devuelto con Observaciones'>;
export const OBSERVACION_VISADO = 'Revisión técnica conforme.';
export const CAUSAS_DEVOLUCION = [
  'Desfase en horas-hombre',
  'Falta soporte fotográfico',
  'Soporte PDF ilegible',
  'Cantidades no coinciden con el avance',
  'Falta firma del residente',
];

export function horasTotales(form: DatosCorte): number {
  return form.personal.reduce((sum, row) => sum + Number(row.cantidad), 0);
}

/* ───────────── Traducción API ↔ pantalla ───────────── */

const ESTADOS_API: Record<string, EstadoCorte> = {
  review: 'En Revisión (Enviado)', approved: 'Visado', observed: 'Devuelto con Observaciones',
};

/** Copia de una versión del corte, tal como la guarda el servidor (`snapshot`). */
export interface SnapshotApi {
  front?: number; front_name?: string; period_start?: string; period_end?: string; notes?: string; status?: string;
  activities?: { activity: number; name?: string; unit?: string; quantity: string }[];
  labor?: { worker: number; name?: string; hours: string }[];
  supplies?: { supply: number; name?: string; unit?: string; quantity: string }[];
}
export interface CorteApi {
  id: number; front: number; front_name: string; author_name: string; period_start: string; period_end: string;
  notes: string; status: string; status_label?: string; version: number; updated_at: string; can_edit: boolean; data: SnapshotApi;
}
export interface RevisionApi { version: number; editor_name: string; editor_role: string; reason: string; created_at: string; snapshot: SnapshotApi }

/** Quita ceros sobrantes de un decimal del servidor: «92.000» → «92». */
const numero = (valor: string) => String(Number(valor));

export function estadoDesdeApi(estado: string | undefined): EstadoCorte {
  return ESTADOS_API[estado ?? ''] ?? 'En Revisión (Enviado)';
}

export function datosDesdeSnapshot(s: SnapshotApi, respaldo?: Partial<CorteApi>): DatosCorte {
  return {
    frente: String(s.front ?? respaldo?.front ?? ''), frenteNombre: s.front_name ?? respaldo?.front_name,
    inicio: s.period_start ?? respaldo?.period_start ?? '', fin: s.period_end ?? respaldo?.period_end ?? '',
    observaciones: s.notes ?? respaldo?.notes ?? '',
    actividades: (s.activities ?? []).map(a => ({ id: String(a.activity), cantidad: numero(a.quantity), nombre: a.name, unidad: a.unit })),
    personal: (s.labor ?? []).map(l => ({ id: String(l.worker), cantidad: numero(l.hours), nombre: l.name, unidad: 'HH' })),
    insumos: (s.supplies ?? []).map(i => ({ id: String(i.supply), cantidad: numero(i.quantity), nombre: i.name, unidad: i.unit })),
  };
}

export function corteDesdeApi(c: CorteApi): Corte {
  const actual: VersionCorte = {
    version: c.version, fecha: c.updated_at, autor: c.author_name, rol: '', motivo: '',
    estado: estadoDesdeApi(c.status), datos: datosDesdeSnapshot(c.data ?? {}, c),
  };
  return { id: String(c.id), numero: String(c.id).padStart(2, '0'), autorNombre: c.author_name, puedeEditar: c.can_edit, versiones: [actual], historialCargado: false };
}

export function versionDesdeApi(r: RevisionApi): VersionCorte {
  return { version: r.version, fecha: r.created_at, autor: r.editor_name, rol: r.editor_role, motivo: r.reason,
    estado: estadoDesdeApi(r.snapshot?.status), datos: datosDesdeSnapshot(r.snapshot ?? {}) };
}

/** Cuerpo de la solicitud de registro o corrección (rutas en español del Módulo IV). */
export function cuerpoCorte(datos: DatosCorte, extra: Record<string, unknown> = {}) {
  return {
    frente: Number(datos.frente), fecha_inicio: datos.inicio, fecha_fin: datos.fin, observaciones: datos.observaciones,
    actividades: datos.actividades.map(a => ({ actividad: Number(a.id), cantidad: a.cantidad.trim() })),
    personal: datos.personal.map(p => ({ trabajador: Number(p.id), horas: p.cantidad.trim() })),
    insumos: datos.insumos.map(i => ({ insumo: Number(i.id), cantidad: i.cantidad.trim() })),
    ...extra,
  };
}

function esRecurso(value: unknown): value is Recurso {
  return typeof value === 'object' && value !== null && 'id' in value && typeof value.id === 'string' &&
    'cantidad' in value && typeof value.cantidad === 'string';
}
/** Comprueba un borrador guardado en el navegador antes de recuperarlo. */
export function esFormulario(value: unknown): value is DatosCorte {
  if (!value || typeof value !== 'object') return false;
  const form = value as Partial<DatosCorte>;
  return typeof form.frente === 'string' && typeof form.inicio === 'string' && typeof form.fin === 'string' &&
    typeof form.observaciones === 'string' && [form.actividades, form.personal, form.insumos].every(rows => Array.isArray(rows) && rows.every(esRecurso));
}
