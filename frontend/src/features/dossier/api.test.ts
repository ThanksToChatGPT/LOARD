import { describe, expect, it } from 'vitest';
import {
  documentoDesdeApi, ensayoDesdeApi, estadoRequisito, eventoDesdeApi, nombresDesdeAuditoria, requisitoDesdeApi, versionDesdeApi,
} from './api';
import { documento } from './fixtures';

const nombres = new Map([[5, 'Dilan Castro'], [8, 'Mauricio Palacios']]);

describe('estados del requisito', () => {
  it('acepta los nombres en español de la API y los internos del tablero', () => {
    expect(['pendiente', 'archivo_cargado', 'validado', 'observado', 'uploaded', 'validated'].map(estadoRequisito))
      .toEqual(['Pendiente', 'Archivo Cargado', 'Validado', 'Observado', 'Archivo Cargado', 'Validado']);
    expect(estadoRequisito(null)).toBe('Pendiente');
  });
});

describe('documentos del SIG', () => {
  it('arma la ruta autenticada del PDF y el nombre de quien publicó', () => {
    const doc = documentoDesdeApi({ id: 3, proyecto_id: 1, codigo: 'GT-FR64', nombre: 'Libro de tubería', version: 3, carpeta: 4,
      nota: '', vigente: true, fecha: '2026-11-10T15:00:00Z', autor_id: 5 }, 1, nombres);
    expect(doc).toMatchObject({ id: '3', ruta: '/projects/1/dossier/files/sig/3/', publicadoPor: 'Dilan Castro', nota: 'Versión inicial del documento.',
      archivo: { nombre: 'GT-FR64-v3.pdf' } });
  });
  it('las versiones del historial llegan con nombres internos y se traducen igual', () => {
    const v = versionDesdeApi({ id: 2, project: 1, code: 'GT-FR64', name: 'Libro de tubería', version: '2', folder: 4, note: 'Cambio de formato',
      current: false, created_at: '2026-10-01T10:00:00Z', author: 99 }, nombres);
    expect(v).toMatchObject({ vigente: false, version: 2, carpeta: 4, publicadoPor: 'Coordinación SIG / Calidad' });
  });
});

describe('requisitos de la checklist', () => {
  it('enlaza el documento por id y describe el soporte actual', () => {
    const item = requisitoDesdeApi({ id: 12, carpeta: 4, nombre: 'Libro de tubería', descripcion: 'PDF firmado', documento_sig_id: 2,
      estado: 'archivo_cargado', observacion: '', activo: true, soporte_actual: { id: 40, requisito_id: 12, autor_id: 8, fecha: '2026-11-12T15:00:00Z' } },
    1, [documento('2', 'GT-FR64', 3, 4)], nombres, 5);
    expect(item).toMatchObject({ id: '12', documentoCodigo: 'GT-FR64', estado: 'Archivo Cargado', observacion: undefined,
      soporte: { id: '40', ruta: '/projects/1/dossier/files/supports/40/', subidoPor: 'Mauricio Palacios' } });
  });
  it('quien cargó el soporte se reconoce a sí mismo', () => {
    const item = requisitoDesdeApi({ id: 1, carpeta: 1, nombre: 'Contrato', descripcion: '', documento_sig_id: null, estado: 'observado',
      observacion: 'Falta la firma', activo: true, soporte_actual: { id: 2, requisito_id: 1, autor_id: 5, fecha: '2026-11-12T15:00:00Z' } }, 1, [], nombres, 5);
    expect(item.soporte?.subidoPor).toBe('Tú');
    expect(item.observacion).toBe('Falta la firma');
  });
});

describe('historial y ensayos', () => {
  it('solo los cambios de estado entran al historial', () => {
    expect(eventoDesdeApi({ id: 1, autor_id: 5, rol: 'quality', accion: 'dossier.item_edit', fecha: '2026-11-12T15:00:00Z',
      estado_anterior: null, estado_nuevo: null, motivo: '' }, nombres)).toBeNull();
    expect(eventoDesdeApi({ id: 2, autor_id: 5, rol: 'quality', accion: 'dossier.item_review', fecha: '2026-11-12T15:00:00Z',
      estado_anterior: 'archivo_cargado', estado_nuevo: 'observado', motivo: 'Soporte ilegible' }, nombres))
      .toEqual({ fecha: '2026-11-12T15:00:00Z', usuario: 'Dilan Castro', rol: 'Coordinación SIG / Calidad', anterior: 'Archivo Cargado', nuevo: 'Observado', motivo: 'Soporte ilegible' });
  });
  it('un ensayo rechazado se muestra como No conforme con su junta', () => {
    const e = ensayoDesdeApi({ id: 9, junta_id: 7, requisito_id: 13, metodo: 'RT · Radiografía', numero_informe: 'RT-009', fecha_ensayo: '2026-11-01',
      laboratorio: 'Lab Andino', resultado: 'rechazado', autor_id: 5, fecha: '2026-11-02T10:00:00Z' }, 1, [{ id: '7', codigo: 'JW-16-042', descripcion: '' }], nombres);
    expect(e).toMatchObject({ junta: 'JW-16-042', resultado: 'No conforme', itemId: '13', ruta: '/projects/1/dossier/files/ndt/9/' });
  });
  it('toma los nombres de la bitácora sin perder los conocidos', () => {
    const mapa = nombresDesdeAuditoria([{ id: 1, project: 1, actor: 9, actor_name: ' Carlos Rojas ', action: 'cut.status_changed', entity_type: 'cuts.cut',
      entity_id: '4', details: {}, created_at: '2026-11-12T15:00:00Z' }], nombres);
    expect(mapa.get(9)).toBe('Carlos Rojas');
    expect(mapa.get(5)).toBe('Dilan Castro');
  });
});
