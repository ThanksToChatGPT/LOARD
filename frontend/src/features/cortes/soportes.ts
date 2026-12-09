/**
 * HU-M03 · Soportes del corte (fotografías y PDF).
 * Los archivos se guardan en el servidor, en almacenamiento privado; se ven y descargan con la sesión.
 */

import type { Usuario } from '@/features/acceso/Auth';
import { formatoMB, plural } from '@/lib/formato';
import { esEditable, type Corte } from './modelo';

export interface Soporte {
  id: string;
  corteId: string;
  nombre: string;
  bytes: number;
  tipoMime: string;
  /** Ruta autenticada de la API para ver o descargar el archivo. */
  ruta: string;
  subidoPor: string;
  rol: string;
  fecha: string;
  /** Versión del corte en la que se adjuntó. */
  version?: number;
}

export interface SoporteApi { id: number; file_name: string; content_type: string; size: number; uploader: number; created_at: string; version: number }

export type TipoSoporte = 'foto' | 'pdf';

/** Mismas reglas del servidor: PDF, JPG o PNG de máximo 15 MB. */
export const MAX_BYTES_SOPORTE = 15 * 1024 * 1024;

export function validarSoporte(archivo: { name: string; size: number }): string | null {
  if (!/\.(pdf|jpe?g|png)$/i.test(archivo.name)) return `«${archivo.name}» no es PDF, JPG ni PNG. Solo se aceptan esos formatos.`;
  if (archivo.size > MAX_BYTES_SOPORTE) return `«${archivo.name}» pesa más de 15 MB. Reduce la foto o divide el PDF.`;
  if (archivo.size === 0) return `«${archivo.name}» está vacío. Elige el archivo de nuevo.`;
  return null;
}

export function soporteDesdeApi(s: SoporteApi, corte: Pick<Corte, 'id' | 'autorNombre'>): Soporte {
  // Solo el residente autor adjunta soportes: el autor del archivo es el autor del corte.
  return { id: String(s.id), corteId: corte.id, nombre: s.file_name, bytes: s.size, tipoMime: s.content_type,
    ruta: `/soportes/${s.id}/archivo/`, subidoPor: corte.autorNombre, rol: 'Ingeniero Residente', fecha: s.created_at, version: s.version };
}

export function tipoSoporte(soporte: { nombre: string; tipoMime: string }): TipoSoporte {
  return soporte.tipoMime.startsWith('image/') || /\.(jpe?g|png)$/i.test(soporte.nombre) ? 'foto' : 'pdf';
}

/** «58 KB» para archivos pequeños y «2,4 MB» desde 1 MB. */
export function formatoTamano(bytes: number): string {
  return bytes < 1_048_576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : formatoMB(bytes);
}

/** Soportes vigentes de un corte, en el orden en que se cargaron. */
export function soportesActivos(todos: Soporte[], corteId: string): Soporte[] {
  return todos.filter(s => s.corteId === corteId);
}

/** Motivo por el que el usuario no puede agregar ni retirar soportes, o `null` si puede. */
export function motivoSinPermisoSoportes(corte: Corte, usuario: Usuario | null): string | null {
  if (!usuario || usuario.rol !== 'residente' || !corte.puedeEditar) return 'Solo el residente autor del corte agrega o retira soportes.';
  if (!esEditable(corte)) return 'El corte está visado. Sus soportes ya no se pueden modificar.';
  return null;
}

export function esDuplicado(soportes: { nombre: string; bytes: number }[], archivo: { name: string; size: number }): boolean {
  return soportes.some(s => s.nombre === archivo.name && s.bytes === archivo.size);
}

/** «3 soportes · 2 fotografías, 1 PDF» */
export function resumenSoportes(soportes: { nombre: string; tipoMime: string }[]): string {
  if (!soportes.length) return 'Sin soportes';
  const fotos = soportes.filter(s => tipoSoporte(s) === 'foto').length;
  const pdfs = soportes.length - fotos;
  const partes = [fotos && plural(fotos, 'fotografía', 'fotografías'), pdfs && plural(pdfs, 'PDF', 'PDF')].filter(Boolean);
  return `${plural(soportes.length, 'soporte', 'soportes')} · ${partes.join(', ')}`;
}
