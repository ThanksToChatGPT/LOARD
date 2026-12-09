/**
 * Reloj del sistema. Las fechas calendario se calculan en la zona de Bogotá,
 * la misma que usa el servidor (`TIME_ZONE = America/Bogota`), para que el semáforo
 * de la pantalla coincida con el bloqueo que aplica la API.
 */

import type { FechaCalendario } from '@/lib/formato';

const MS_DIA = 86_400_000;
const DESFASE_BOGOTA_MS = 5 * 3_600_000;

/** Fecha calendario de hoy en Bogotá ('AAAA-MM-DD'). */
export function hoyBogota(instante = Date.now()): FechaCalendario {
  return new Date(instante - DESFASE_BOGOTA_MS).toISOString().slice(0, 10);
}

/** Día de hoy al abrir la aplicación. Se usa para el semáforo y como fecha máxima de los formularios. */
export const HOY_SST: FechaCalendario = hoyBogota();

const [ANIO, MES, DIA] = HOY_SST.split('-').map(Number);
const MEDIANOCHE_BOGOTA = Date.UTC(ANIO, MES - 1, DIA) + DESFASE_BOGOTA_MS;

/** Fecha calendario a `n` días de hoy (negativo: en el pasado). */
export function enDias(n: number): FechaCalendario {
  return new Date(Date.UTC(ANIO, MES - 1, DIA + n)).toISOString().slice(0, 10);
}

/** Fecha y hora en Bogotá, `n` días antes o después de hoy. */
export function momento(n: number, hora: string): Date {
  const [h, m] = hora.split(':').map(Number);
  return new Date(MEDIANOCHE_BOGOTA + n * MS_DIA + (h * 60 + m) * 60_000);
}

export function ahora(): Date {
  return new Date();
}
