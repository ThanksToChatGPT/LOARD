import { CARPETAS_DOSSIER } from '@/lib/constantes';
import { HOY_SST } from '@/lib/sst/fechas';
import { itemsActivos, type Dossier } from './modelo';

const DIA = 86_400_000;
/** Días calendario: el día de aceptación es el día cero; vence al finalizar el día diez. */
export function plazoDossier(aceptada?: string, hoy = HOY_SST) {
  if (!aceptada) return null;
  const inicio = Date.parse(`${aceptada}T00:00:00Z`);
  const actual = Date.parse(`${hoy}T00:00:00Z`);
  if (!Number.isFinite(inicio) || !Number.isFinite(actual)) return null;
  const limite = new Date(inicio + 10 * DIA).toISOString().slice(0, 10);
  const dias = Math.round((inicio + 10 * DIA - actual) / DIA);
  return { limite, dias, vencido: dias < 0 };
}

/** Motivo por el que aún no se puede emitir el dossier final, o `null` (HU-M08). */
export function bloqueoEntrega(dossier: Dossier): string | null {
  if (!dossier.acta || !plazoDossier(dossier.acta.aceptada)) return 'Registra la aceptación del acta de facturación.';
  if (CARPETAS_DOSSIER.some(c => !itemsActivos(dossier.items, c.numero).length)) return 'Las seis carpetas deben tener al menos un requisito.';
  // Igual que el servidor: un requisito validado ya tuvo su evidencia revisada (soporte PDF o reporte NDT).
  const faltan = itemsActivos(dossier.items).filter(i => i.estado !== 'Validado').length;
  return faltan ? `${faltan === 1 ? 'Falta 1 requisito' : `Faltan ${faltan} requisitos`} por validar para habilitar el cierre.` : null;
}
