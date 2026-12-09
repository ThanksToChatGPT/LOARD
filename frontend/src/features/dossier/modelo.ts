/**
 * HU-M05 a HU-M08 · Reglas del dossier de calidad y su traducción desde la API.
 * Documentos del SIG con sus versiones, checklist de las 6 carpetas contractuales,
 * ensayos NDT y acta de facturación. Los datos vienen del servidor; aquí solo hay reglas puras.
 */

import type { Usuario } from '@/features/acceso/Auth';
import { ARCHIVO_MAX_BYTES } from '@/lib/archivos';
import { CARPETAS_DOSSIER, OBSERVACION_MIN_CARACTERES } from '@/lib/constantes';
import { ESTADOS_REQUISITO, type EstadoRequisito } from '@/lib/estados';
import { formatoMB, sinTildes } from '@/lib/formato';
import { HOY_SST } from '@/lib/sst/fechas';

/* ───────────────── Tipos ───────────────── */

/** Archivo guardado en el servidor. El tamaño solo se conoce para los archivos elegidos en esta sesión. */
export interface Archivo { nombre: string; bytes?: number }

/** Una versión publicada de un documento del SIG. */
export interface DocumentoSig {
  id: string;
  codigo: string;
  nombre: string;
  version: number;
  /** Carpeta del dossier donde se usa el documento. */
  carpeta: number;
  /** Solo una versión por código es vigente. Las demás quedan en el historial. */
  vigente: boolean;
  /** Qué cambió frente a la versión anterior. */
  nota: string;
  archivo: Archivo;
  /** Ruta autenticada de la API para descargar el PDF. */
  ruta: string;
  publicadoPor: string;
  rol: string;
  fecha: string;
}

export interface SoporteItem extends Archivo { id: string; subidoPor: string; rol: string; fecha: string; ruta: string }

/** Cambio de estado de un requisito. Alimenta la bitácora (HU-M11). */
export interface EventoItem {
  fecha: string;
  usuario: string;
  rol: string;
  anterior: EstadoRequisito | 'Sin registro';
  nuevo: EstadoRequisito;
  motivo?: string;
}

/** Requisito de la checklist dentro de una de las 6 carpetas. */
export interface ItemChecklist {
  id: string;
  carpeta: number;
  nombre: string;
  /** Qué soporte se espera en este requisito. */
  detalle: string;
  /** Documento del SIG enlazado (id de la versión) y su código, si aplica. */
  documentoId?: string;
  documentoCodigo?: string;
  estado: EstadoRequisito;
  soporte?: SoporteItem;
  /** Motivo vigente mientras el estado es Observado. */
  observacion?: string;
  /** Un requisito retirado no se borra: se conserva para la bitácora (HU-M11). */
  retirado?: { por: string; fecha: string };
  /** Cambios de estado, del más reciente al más antiguo. Se consulta al abrir el requisito. */
  historial: EventoItem[];
  historialCargado?: boolean;
}

/** Métodos de ensayo no destructivo que registra Calidad. */
export const TIPOS_NDT = ['RT · Radiografía', 'UT · Ultrasonido', 'PT · Líquidos penetrantes', 'MT · Partículas magnéticas'] as const;
export interface Junta { id: string; codigo: string; descripcion: string }
export interface EnsayoNdt {
  id: string; itemId: string; juntaId: string; junta: string; laboratorio: string; informe: string;
  tipo: string; fechaEnsayo: string; resultado: 'Conforme' | 'No conforme';
  registradoPor: string; fechaRegistro: string; ruta: string;
}
export interface ActaDossier { numero: string; aceptada: string; registradoPor?: string; fechaRegistro?: string }
export interface Dossier { documentos: DocumentoSig[]; items: ItemChecklist[]; ensayos: EnsayoNdt[]; juntas: Junta[]; acta?: ActaDossier }

type UsuarioActual = Usuario | null | undefined;
type ArchivoElegido = { name: string; size: number };

const esCarpeta = (v: unknown): v is number => CARPETAS_DOSSIER.some(carpeta => carpeta.numero === v);

/* ───────────────── Permisos por rol (mismos del servidor) ───────────────── */

/** Publicar documentos y cambiar la estructura de la checklist (HU-M05, criterio 6). */
export const puedeEstructurar = (usuario: UsuarioActual): usuario is Usuario => usuario?.rol === 'calidad';
/** Validar u observar un requisito (HU-M06, criterio 2). */
export const puedeRevisar = (usuario: UsuarioActual): usuario is Usuario => usuario?.rol === 'calidad';
/** Cargar o reemplazar el soporte de un requisito (HU-M06, criterio 1). */
export const puedeCargar = (usuario: UsuarioActual): usuario is Usuario => usuario?.rol === 'residente' || usuario?.rol === 'calidad';
/** Avance, acta, exportación e historial: Calidad y Gerencia (HU-M08, HU-M11). */
export const puedeMonitorear = (usuario: UsuarioActual): usuario is Usuario => usuario?.rol === 'calidad' || usuario?.rol === 'gerencia';

/* ───────────────── Archivos ───────────────── */

export const PDF_AYUDA = 'Selecciona un archivo PDF (máx. 15 MB)';
export const CAUSAS_OBSERVACION = ['Soporte PDF ilegible', 'Falta la firma del residente', 'Formato en versión obsoleta', 'El documento no corresponde al requisito'];

/** Devuelve el motivo del rechazo, o `null` si el PDF se puede cargar. */
export function validarPdf(archivo: ArchivoElegido): string | null {
  if (!archivo.name.toLowerCase().endsWith('.pdf')) return `«${archivo.name}» no es un PDF. En el dossier solo se cargan archivos PDF.`;
  if (archivo.size === 0) return `«${archivo.name}» está vacío. Selecciona un PDF con contenido.`;
  if (archivo.size > ARCHIVO_MAX_BYTES) return `«${archivo.name}» pesa ${formatoMB(archivo.size)} y el máximo es 15 MB. Reduce el archivo y vuelve a seleccionarlo.`;
  return null;
}

/** «58 KB» para archivos pequeños y «2,4 MB» desde 1 MB. Sin tamaño conocido: «PDF». */
export function formatoTamano(bytes?: number): string {
  if (bytes == null) return 'PDF';
  return bytes < 1_048_576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : formatoMB(bytes);
}

/* ───────────────── HU-M07 · Ensayos NDT y HU-M08 · Acta ───────────────── */

export type DatosEnsayo = Pick<EnsayoNdt, 'juntaId' | 'laboratorio' | 'informe' | 'tipo' | 'fechaEnsayo' | 'resultado'>;
export function validarEnsayo(datos: DatosEnsayo, archivo: ArchivoElegido | null, dossier: Pick<Dossier, 'ensayos' | 'juntas'>) {
  if (!dossier.juntas.some(j => j.id === datos.juntaId)) return 'Selecciona una junta soldada del proyecto.';
  if (datos.laboratorio.trim().length < 3) return 'Escribe el laboratorio responsable (mínimo 3 caracteres).';
  if (!TIPOS_NDT.some(t => t === datos.tipo)) return 'Selecciona el tipo de ensayo.';
  if (!esFechaValida(datos.fechaEnsayo) || datos.fechaEnsayo > HOY_SST) return 'Indica una fecha de ensayo válida, hasta hoy.';
  if (!['Conforme', 'No conforme'].includes(datos.resultado)) return 'Selecciona el resultado del laboratorio.';
  if (!datos.informe.trim()) return 'Escribe el número de informe del laboratorio.';
  if (dossier.ensayos.some(e => sinTildes(e.informe.trim()) === sinTildes(datos.informe.trim()))) return 'Ese número de informe ya está registrado en el proyecto.';
  return archivo ? validarPdf(archivo) : 'Adjunta el reporte PDF del laboratorio.';
}

function esFechaValida(fecha: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(fecha) && Number.isFinite(Date.parse(fecha)) && new Date(`${fecha}T00:00:00Z`).toISOString().slice(0, 10) === fecha;
}

export function validarActa(numero: string, aceptada: string): string | null {
  if (!numero.trim()) return 'Indica la referencia del acta aceptada.';
  if (!esFechaValida(aceptada) || aceptada > HOY_SST) return 'Selecciona una fecha de aceptación válida, hasta hoy.';
  return null;
}

/* ───────────────── HU-M05 · Documentos del SIG ───────────────── */

export const normalizarCodigo = (codigo: string) => codigo.trim().toUpperCase();
export const documentosVigentes = (documentos: DocumentoSig[]) => documentos.filter(documento => documento.vigente);
/** Todas las versiones de un código, de la más reciente a la más antigua. */
export const versionesDe = (documentos: DocumentoSig[], codigo: string) =>
  documentos.filter(documento => documento.codigo === codigo).sort((a, b) => b.version - a.version);

export interface DatosDocumento { codigo: string; nombre: string; version: number; carpeta: number; nota: string; archivo: ArchivoElegido | null }
export type ErroresDocumento = Partial<Record<keyof DatosDocumento, string>>;

/** Un mensaje por campo con problema. Sin llaves, el documento se puede publicar. */
export function validarDocumento(documentos: DocumentoSig[], datos: DatosDocumento): ErroresDocumento {
  const errores: ErroresDocumento = {};
  const codigo = normalizarCodigo(datos.codigo);
  const vigente = documentos.find(documento => documento.vigente && documento.codigo === codigo);
  if (!/^[A-Z0-9]+(-[A-Z0-9]+)+$/.test(codigo)) errores.codigo = 'Escribe el código con letras, números y guiones, por ejemplo GT-FR64.';
  if (datos.nombre.trim().length < 5) errores.nombre = 'Escribe el nombre del documento (mínimo 5 caracteres).';
  if (!Number.isInteger(datos.version) || datos.version < 1) errores.version = 'La versión es un número entero desde 1.';
  else if (vigente && datos.version <= vigente.version) errores.version = `La versión debe ser mayor que la vigente (v${vigente.version}).`;
  if (!esCarpeta(datos.carpeta)) errores.carpeta = 'Selecciona una de las 6 carpetas del dossier.';
  if (vigente && datos.nota.trim().length < OBSERVACION_MIN_CARACTERES) {
    errores.nota = `Explica qué cambió frente a la versión ${vigente.version} (mínimo ${OBSERVACION_MIN_CARACTERES} caracteres).`;
  }
  const rechazo = datos.archivo ? validarPdf(datos.archivo) : 'Adjunta el PDF del documento.';
  if (rechazo) errores.archivo = rechazo;
  return errores;
}

/* ───────────────── HU-M05 · Estructura de la checklist ───────────────── */

/** Requisitos vigentes (no retirados), de todo el dossier o de una carpeta. */
export const itemsActivos = (items: ItemChecklist[], carpeta?: number) =>
  items.filter(item => !item.retirado && (carpeta === undefined || item.carpeta === carpeta));

/** Conteo por estado y porcentaje validado, de todo el dossier o de una carpeta. */
export function avanceCarpeta(items: ItemChecklist[], carpeta?: number) {
  const activos = itemsActivos(items, carpeta);
  const conteo = Object.fromEntries(ESTADOS_REQUISITO.map(estado => [estado, activos.filter(item => item.estado === estado).length])) as Record<EstadoRequisito, number>;
  return { total: activos.length, conteo, porcentaje: activos.length ? Math.round((conteo.Validado / activos.length) * 100) : 0 };
}

export interface DatosItem { carpeta: number; nombre: string; detalle: string; documentoCodigo?: string }

/** Devuelve el motivo por el que no se puede guardar el requisito, o `null`. */
export function validarItem(dossier: Pick<Dossier, 'items' | 'documentos'>, datos: DatosItem, itemId?: string): string | null {
  const nombre = sinTildes(datos.nombre.trim());
  if (!esCarpeta(datos.carpeta)) return 'Selecciona una de las 6 carpetas del dossier.';
  if (nombre.length < 5) return 'Escribe el nombre del requisito (mínimo 5 caracteres).';
  if (itemsActivos(dossier.items, datos.carpeta).some(item => item.id !== itemId && sinTildes(item.nombre.trim()) === nombre)) {
    return `La Carpeta ${datos.carpeta} ya tiene un requisito con ese nombre.`;
  }
  if (datos.documentoCodigo && !dossier.documentos.some(documento => documento.vigente && documento.codigo === datos.documentoCodigo)) {
    return 'El documento elegido ya no está vigente. Selecciona otro.';
  }
  return null;
}

/* ───────────────── HU-M06 · Revisión ───────────────── */

export type DecisionItem = Extract<EstadoRequisito, 'Validado' | 'Observado'>;

/** El servidor solo admite validar u observar un requisito con archivo cargado y sin revisar. */
/** Reportes NDT asociados a un requisito de la Carpeta 4: también sirven de evidencia (HU-M07). */
export const ensayosDe = (ensayos: EnsayoNdt[], itemId: string) => ensayos.filter(e => e.itemId === itemId);
/** El requisito tiene algo que revisar: su soporte PDF o un reporte NDT asociado. */
export const tieneEvidencia = (item: ItemChecklist, ensayos: EnsayoNdt[] = []) => item.soporte != null || ensayosDe(ensayos, item.id).length > 0;
/** Se decide sobre un requisito con evidencia cargada y sin revisar: soporte PDF o reporte NDT (HU-M06). */
export const puedeDecidir = (item: ItemChecklist, ensayos: EnsayoNdt[] = []) =>
  item.estado === 'Archivo Cargado' && tieneEvidencia(item, ensayos);

/* ───────────────── HU-M06 · Búsqueda de documentos vigentes ───────────────── */

export interface FiltroDocumentos { texto?: string; carpeta?: number | null; estado?: EstadoRequisito | null }
export interface FilaDocumento {
  documento: DocumentoSig;
  /** Estado del documento en la checklist, o `null` si ningún requisito lo usa. */
  estado: EstadoRequisito | null;
  /** Cuántos requisitos vigentes usan este documento. */
  requisitos: number;
}

// Del que más atención pide al que menos: un documento solo está Validado si todos sus requisitos lo están.
const ORDEN_ATENCION: EstadoRequisito[] = ['Observado', 'Pendiente', 'Archivo Cargado', 'Validado'];

/** Estado en la checklist: el más atrasado entre los requisitos que usan el documento. */
export function estadoEnChecklist(items: ItemChecklist[], codigo: string): Pick<FilaDocumento, 'estado' | 'requisitos'> {
  const estados = itemsActivos(items).filter(item => item.documentoCodigo === codigo).map(item => item.estado);
  return { estado: ORDEN_ATENCION.find(estado => estados.includes(estado)) ?? null, requisitos: estados.length };
}

/** Solo versiones vigentes, filtradas por nombre o código, carpeta y estado (HU-M06, criterios 4 y 5). */
export function buscarDocumentos({ documentos, items }: Pick<Dossier, 'documentos' | 'items'>, { texto = '', carpeta = null, estado = null }: FiltroDocumentos = {}): FilaDocumento[] {
  const consulta = sinTildes(texto.trim());
  return documentosVigentes(documentos)
    .map(documento => ({ documento, ...estadoEnChecklist(items, documento.codigo) }))
    .filter(fila => (!consulta || sinTildes(`${fila.documento.codigo} ${fila.documento.nombre}`).includes(consulta)) &&
      (carpeta === null || fila.documento.carpeta === carpeta) && (estado === null || fila.estado === estado))
    .sort((a, b) => a.documento.carpeta - b.documento.carpeta || a.documento.codigo.localeCompare(b.documento.codigo, 'es'));
}
