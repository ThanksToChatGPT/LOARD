import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { evaluacionDesdeResumen } from '@/lib/sst/SstContext';
import { ListaPersonal } from './ListaPersonal';

// Lista fija con el formato de la API: el contexto real la pide al servidor.
vi.mock('@/lib/sst/SstContext', async (original) => {
  const real = await original<typeof import('@/lib/sst/SstContext')>();
  const fila = (id: number, nombre: string, estado: string, asignable: boolean, motivo: string) => ({
    trabajador: { id: String(id), nombre, cedula: String(1000 + id), cargo: '', frente: '', cursosRequeridos: [] },
    evaluacion: real.evaluacionDesdeResumen({ id, nombre, cedula: String(1000 + id), estado, asignable, motivo, dias_restantes: null, vencimiento: null }),
  });
  const filas = [
    fila(1, 'Fredy Cuero', 'Habilitado', true, ''),
    fila(2, 'Jhon Angulo', 'Vencido', false, 'Bloqueado: Trabajo en alturas vencido hace 4 días.'),
    fila(3, 'Paola Hurtado', 'Próximo a Vencer (15d)', true, ''),
  ];
  return { ...real, useSst: () => ({ filas, enLinea: true, cargando: false, error: '' }) };
});

describe('filtro de estado en la URL', () => {
  it.each(['toString', 'constructor', '__proto__', 'desconocido'])(
    'ignora el estado inválido %s y conserva la lista de personal',
    (estado) => {
      const html = renderToString(
        <MemoryRouter initialEntries={[`/sst?estado=${estado}`]}><ListaPersonal /></MemoryRouter>,
      );
      expect(html).toContain('3 trabajadores');
      expect(html).toContain('Fredy Cuero');
    },
  );
});

describe('estado que entrega el servidor al residente', () => {
  it('conserva el estado oficial y limpia el prefijo del motivo', () => {
    const e = evaluacionDesdeResumen({ id: 2, nombre: 'Jhon Angulo', cedula: '1', estado: 'Vencido', asignable: false,
      motivo: 'Bloqueado: Trabajo en alturas vencido hace 4 días.', dias_restantes: -4, vencimiento: '2026-11-13' });
    expect(e.estado).toBe('Vencido');
    expect(e.motivo).toBe('Bloqueado: Trabajo en alturas vencido hace 4 días');
    expect(e.principal.causa).toBe('Trabajo en alturas vencido hace 4 días.');
  });
  it('un estado desconocido se decide con «asignable»', () => {
    const base = { id: 1, nombre: 'A', cedula: '1', motivo: '', dias_restantes: null, vencimiento: null };
    expect(evaluacionDesdeResumen({ ...base, estado: 'raro', asignable: true }).estado).toBe('Habilitado');
    expect(evaluacionDesdeResumen({ ...base, estado: 'raro', asignable: false }).estado).toBe('No Habilitado');
  });
});
