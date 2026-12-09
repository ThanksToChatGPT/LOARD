import { describe, expect, it } from 'vitest';
import type { EventoAuditoriaApi } from '@/features/dossier/api';
import { entradaDeEvento, historialDeEventos } from './bitacora';

const evento = (id: number, action: string, entity_type: string, details: Record<string, unknown>, created_at = '2026-11-12T15:00:00Z'): EventoAuditoriaApi =>
  ({ id, project: 1, actor: 3, actor_name: 'Carlos Rojas', action, entity_type, entity_id: '4', details, created_at });

describe('HU-M11 · bitácora del servidor', () => {
  it('traduce la devolución de un corte con su observación y el rol del director', () => {
    expect(entradaDeEvento(evento(1, 'cut.status_changed', 'cuts.cut', { from: 'review', to: 'observed', observation: 'Faltan soportes' })))
      .toMatchObject({ usuario: 'Carlos Rojas', rol: 'Director de Proyectos', estadoAnterior: 'En Revisión (Enviado)', estadoNuevo: 'Devuelto con Observaciones', motivo: 'Faltan soportes' });
  });
  it('el registro inicial del corte parte de «Sin registro»', () => {
    expect(entradaDeEvento(evento(2, 'cut.created', 'cuts.cut', { from: null, to: 'review' })))
      .toMatchObject({ rol: 'Ingeniero Residente', estadoAnterior: 'Sin registro', estadoNuevo: 'En Revisión (Enviado)', motivo: 'Registro inicial del corte.' });
  });
  it('traduce la revisión de un requisito con el rol guardado en el evento', () => {
    expect(entradaDeEvento(evento(3, 'dossier.item_review', 'dossier.dossieritem', { role: 'quality', previous_status: 'uploaded', status: 'observed', reason: 'Ilegible' })))
      .toMatchObject({ rol: 'Coordinación SIG / Calidad', estadoAnterior: 'Archivo Cargado', estadoNuevo: 'Observado', motivo: 'Ilegible' });
  });
  it('omite eventos sin cambio de estado (soportes, ediciones)', () => {
    expect(entradaDeEvento(evento(4, 'cut.support_added', 'cuts.cut', { support: 1 }))).toBeNull();
    expect(entradaDeEvento(evento(5, 'dossier.item_edit', 'dossier.dossieritem', { role: 'quality', folder: 2 }))).toBeNull();
  });
  it('ordena de la más reciente a la más antigua', () => {
    const lista = historialDeEventos([
      evento(1, 'cut.created', 'cuts.cut', { to: 'review' }, '2026-11-10T10:00:00Z'),
      evento(2, 'cut.status_changed', 'cuts.cut', { from: 'review', to: 'approved' }, '2026-11-12T10:00:00Z'),
      evento(3, 'cut.support_added', 'cuts.cut', {}, '2026-11-11T10:00:00Z'),
    ]);
    expect(lista.map(e => e.id)).toEqual(['2', '1']);
  });
});
