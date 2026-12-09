import { describe, expect, it } from 'vitest';
import { SIN_FILTROS, buscaEnTodosLosEstados, filtrarCortes } from './filtros';
import { corteDesdeApi, type Corte, type CorteApi } from './modelo';

/** Corte como lo entrega `/api/proyectos/:id/cortes/`. */
function corteApi(id: number, status: string, frente: [number, string], autor: string, inicio: string, fin: string): CorteApi {
  return { id, front: frente[0], front_name: frente[1], author_name: autor, period_start: inicio, period_end: fin, notes: '',
    status, version: 1, updated_at: `${fin}T15:00:00Z`, can_edit: false, data: {} };
}
const cortes = [
  corteApi(6, 'approved', [1, 'Estación compresora'], 'Mauricio Palacios', '2026-11-01', '2026-11-07'),
  corteApi(7, 'observed', [2, 'Patio de válvulas'], 'Mauricio Palacios', '2026-11-08', '2026-11-14'),
  corteApi(8, 'review', [1, 'Estación compresora'], 'Ana Ruiz', '2026-11-15', '2026-11-21'),
].map(corteDesdeApi);
const EN_REVISION = 'En Revisión (Enviado)';
const numeros = (lista: Corte[]) => lista.map(corte => corte.numero);

describe('búsqueda y filtros de cortes', () => {
  it('sin texto, el estado elegido limita la lista', () => {
    expect(numeros(filtrarCortes(cortes, { ...SIN_FILTROS, estado: EN_REVISION }))).toEqual(['08']);
    expect(filtrarCortes(cortes, SIN_FILTROS)).toHaveLength(3);
  });
  it('al escribir en el buscador mira todos los estados', () => {
    const filtros = { ...SIN_FILTROS, estado: EN_REVISION, busqueda: '06' };
    expect(numeros(filtrarCortes(cortes, filtros))).toEqual(['06']);
    expect(buscaEnTodosLosEstados(filtros)).toBe(true);
    expect(buscaEnTodosLosEstados({ ...filtros, busqueda: '  ' })).toBe(false);
    expect(numeros(filtrarCortes(cortes, { ...filtros, busqueda: '  ' }))).toEqual(['08']);
  });
  it('busca por residente y frente sin importar tildes ni mayúsculas', () => {
    expect(numeros(filtrarCortes(cortes, { ...SIN_FILTROS, busqueda: 'mauricio' }))).toEqual(['06', '07']);
    expect(filtrarCortes(cortes, { ...SIN_FILTROS, busqueda: 'ESTACION' })).toHaveLength(2);
    expect(numeros(filtrarCortes(cortes, { ...SIN_FILTROS, busqueda: 'valvulas' }))).toEqual(['07']);
    expect(filtrarCortes(cortes, { ...SIN_FILTROS, busqueda: 'no existe' })).toHaveLength(0);
  });
  it('filtra por frente, también junto con la búsqueda', () => {
    expect(numeros(filtrarCortes(cortes, { ...SIN_FILTROS, frente: '2' }))).toEqual(['07']);
    expect(numeros(filtrarCortes(cortes, { ...SIN_FILTROS, frente: '1' }))).toEqual(['06', '08']);
    expect(filtrarCortes(cortes, { ...SIN_FILTROS, frente: '2', busqueda: 'ana' })).toHaveLength(0);
  });
  it('filtra por fechas según el periodo del corte', () => {
    expect(numeros(filtrarCortes(cortes, { ...SIN_FILTROS, desde: '2026-11-08' }))).toEqual(['07', '08']);
    expect(numeros(filtrarCortes(cortes, { ...SIN_FILTROS, hasta: '2026-11-07' }))).toEqual(['06']);
    expect(numeros(filtrarCortes(cortes, { ...SIN_FILTROS, desde: '2026-11-07', hasta: '2026-11-15' }))).toEqual(['06', '07', '08']);
  });
});
