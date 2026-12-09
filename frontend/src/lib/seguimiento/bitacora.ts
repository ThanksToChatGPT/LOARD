/**
 * HU-M11 · Eventos de la bitácora del servidor convertidos en entradas de la línea de tiempo.
 * Solo se muestran cambios de estado confirmados (formato fijo de la HU-M11); las cargas de soporte no cambian el estado.
 */

import type { TimelineEntry } from '@/components';
import { etiquetaRolApi } from '@/features/acceso/Auth';
import { estadoDesdeApi } from '@/features/cortes/modelo';
import { estadoRequisito, type EventoAuditoriaApi } from '@/features/dossier/api';

const texto = (valor: unknown) => (typeof valor === 'string' ? valor : '');

/** Cortes: crear y corregir los hace el residente; visar o devolver, el director. */
const ROL_CORTE: Record<string, string> = {
  'cut.created': 'Ingeniero Residente', 'cut.revised': 'Ingeniero Residente', 'cut.status_changed': 'Director de Proyectos',
};

export function entradaDeEvento(e: EventoAuditoriaApi): TimelineEntry | null {
  const d = e.details ?? {};
  const base = { id: String(e.id), fecha: new Date(e.created_at), usuario: e.actor_name || 'Usuario del proyecto' };
  if (e.entity_type === 'cuts.cut') {
    const rol = ROL_CORTE[e.action];
    if (!rol) return null;
    return { ...base, rol, estadoAnterior: d.from ? estadoDesdeApi(texto(d.from)) : 'Sin registro', estadoNuevo: estadoDesdeApi(texto(d.to)),
      motivo: texto(d.observation) || (e.action === 'cut.created' ? 'Registro inicial del corte.' : undefined) };
  }
  if (e.entity_type === 'dossier.dossieritem') {
    if (!d.status) return null;
    return { ...base, rol: etiquetaRolApi(texto(d.role)), estadoAnterior: d.previous_status ? estadoRequisito(texto(d.previous_status)) : 'Sin registro',
      estadoNuevo: estadoRequisito(texto(d.status)), motivo: texto(d.reason) || undefined };
  }
  return null;
}

/** De la más reciente a la más antigua. */
export function historialDeEventos(eventos: EventoAuditoriaApi[]): TimelineEntry[] {
  return eventos.map(entradaDeEvento).filter((e): e is TimelineEntry => e !== null)
    .sort((a, b) => b.fecha.getTime() - a.fecha.getTime() || Number(b.id) - Number(a.id));
}
