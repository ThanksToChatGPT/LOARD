/** Búsqueda y filtros de la lista de cortes. */

import { sinTildes } from '@/lib/formato';
import type { Corte } from './modelo';

export interface FiltrosCortes {
  /** Texto libre: número, residente o frente. */
  busqueda: string;
  /** Estado del corte. Vacío: todos. No se aplica mientras hay texto en el buscador. */
  estado: string;
  /** Rango de fechas 'AAAA-MM-DD'. Entra todo corte cuyo periodo toque el rango. */
  desde: string;
  hasta: string;
  /** Id del frente. Vacío: todos. */
  frente: string;
}

export const SIN_FILTROS: FiltrosCortes = { busqueda: '', estado: '', desde: '', hasta: '', frente: '' };

/** Cuando se escribe en el buscador, la búsqueda mira los cortes de todos los estados. */
export function buscaEnTodosLosEstados(filtros: FiltrosCortes): boolean {
  return filtros.busqueda.trim() !== '' && filtros.estado !== '';
}

/** Cortes que cumplen la búsqueda y los filtros. */
export function filtrarCortes(cortes: Corte[], filtros: FiltrosCortes): Corte[] {
  const texto = sinTildes(filtros.busqueda.trim());
  return cortes.filter(corte => {
    const { estado, datos } = corte.versiones[0];
    if (!texto && filtros.estado && estado !== filtros.estado) return false;
    if (filtros.desde && datos.fin < filtros.desde) return false;
    if (filtros.hasta && datos.inicio > filtros.hasta) return false;
    if (filtros.frente && datos.frente !== filtros.frente) return false;
    return !texto || sinTildes(`${corte.numero} corte #${corte.numero} ${corte.autorNombre} ${datos.frenteNombre ?? ''}`).includes(texto);
  });
}
