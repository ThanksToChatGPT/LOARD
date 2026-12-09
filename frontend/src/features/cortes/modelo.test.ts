import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/cliente';
import type { Catalogos } from '@/lib/api/Proyecto';
import { mensajeGuardado } from './CortesContext';
import { corteDesdeApi, cuerpoCorte, esEditable, validarCorte, versionDesdeApi, type CorteApi, type DatosCorte } from './modelo';

const API: CorteApi = {
  id: 4, front: 1, front_name: 'Estación compresora', author_name: 'Mauricio Palacios', period_start: '2026-11-01', period_end: '2026-11-07',
  notes: 'Sin novedades', status: 'observed', version: 3, updated_at: '2026-11-08T14:00:00Z', can_edit: true,
  data: {
    activities: [{ activity: 10, name: 'Soldadura de tubería', unit: 'junta', quantity: '12.000' }],
    labor: [{ worker: 21, name: 'Luis Mosquera', hours: '40.00' }],
    supplies: [{ supply: 31, name: 'Electrodo E6010', unit: 'kg', quantity: '3.500' }],
  },
};

const CATALOGOS: Catalogos = {
  frentes: [{ id: '1', nombre: 'Estación compresora', unidad: '' }],
  actividades: [{ id: '10', nombre: 'Soldadura de tubería', unidad: 'junta' }],
  insumos: [{ id: '31', nombre: 'Electrodo E6010', unidad: 'kg' }],
};

describe('corte desde la API', () => {
  it('traduce estado, número, autor y cantidades sin ceros sobrantes', () => {
    const corte = corteDesdeApi(API);
    expect(corte.numero).toBe('04');
    expect(corte.puedeEditar).toBe(true);
    expect(corte.historialCargado).toBe(false);
    const [actual] = corte.versiones;
    expect(actual.estado).toBe('Devuelto con Observaciones');
    expect(actual.datos.frente).toBe('1');
    expect(actual.datos.frenteNombre).toBe('Estación compresora');
    expect(actual.datos.actividades).toEqual([{ id: '10', cantidad: '12', nombre: 'Soldadura de tubería', unidad: 'junta' }]);
    expect(actual.datos.personal).toEqual([{ id: '21', cantidad: '40', nombre: 'Luis Mosquera', unidad: 'HH' }]);
    expect(actual.datos.insumos[0].cantidad).toBe('3.5');
  });
  it('un corte visado ya no se edita', () => {
    expect(esEditable(corteDesdeApi({ ...API, status: 'approved' }))).toBe(false);
    expect(esEditable(corteDesdeApi({ ...API, status: 'review' }))).toBe(true);
  });
  it('cada versión del historial conserva autor, rol, motivo y estado', () => {
    const version = versionDesdeApi({ version: 2, editor_name: 'Carlos Rojas', editor_role: 'Director de Proyectos', reason: 'Faltan soportes',
      created_at: '2026-11-08T10:00:00Z', snapshot: { status: 'observed', front: 1, period_start: '2026-11-01', period_end: '2026-11-07' } });
    expect(version).toMatchObject({ version: 2, autor: 'Carlos Rojas', rol: 'Director de Proyectos', motivo: 'Faltan soportes', estado: 'Devuelto con Observaciones' });
  });
});

describe('cuerpo de la solicitud', () => {
  it('usa los nombres de campo de la API en español', () => {
    const datos = corteDesdeApi(API).versiones[0].datos;
    expect(cuerpoCorte(datos, { id_solicitud: 'abc' })).toEqual({
      frente: 1, fecha_inicio: '2026-11-01', fecha_fin: '2026-11-07', observaciones: 'Sin novedades',
      actividades: [{ actividad: 10, cantidad: '12' }], personal: [{ trabajador: 21, horas: '40' }], insumos: [{ insumo: 31, cantidad: '3.5' }],
      id_solicitud: 'abc',
    });
  });
});

describe('validación antes de enviar', () => {
  const base: DatosCorte = { frente: '1', inicio: '2026-11-01', fin: '2026-11-07', observaciones: '',
    actividades: [{ id: '10', cantidad: '5' }], personal: [{ id: '21', cantidad: '40' }], insumos: [] };
  it('acepta un corte completo', () => expect(validarCorte(base, CATALOGOS)).toBeNull());
  it('exige frente del proyecto, fechas en orden y personal', () => {
    expect(validarCorte({ ...base, frente: '99' }, CATALOGOS)).toBe('Selecciona un frente del proyecto.');
    expect(validarCorte({ ...base, fin: '2026-10-31' }, CATALOGOS)).toBe('El fin del periodo debe ser igual o posterior al inicio.');
    expect(validarCorte({ ...base, personal: [] }, CATALOGOS)).toBe('Agrega al menos un trabajador habilitado.');
  });
  it('rechaza cantidades negativas, demasiados decimales y horas imposibles', () => {
    expect(validarCorte({ ...base, actividades: [{ id: '10', cantidad: '-1' }] }, CATALOGOS)).toBe('Las cantidades y las horas deben ser números positivos.');
    expect(validarCorte({ ...base, actividades: [{ id: '10', cantidad: '1.2345' }] }, CATALOGOS)).toBe('Las cantidades admiten hasta tres decimales.');
    expect(validarCorte({ ...base, personal: [{ id: '21', cantidad: '170' }] }, CATALOGOS)).toBe('Las horas por trabajador superan las horas disponibles en el periodo.');
    expect(validarCorte({ ...base, actividades: [{ id: '77', cantidad: '1' }] }, CATALOGOS)).toBe('Selecciona actividades e insumos del catálogo del proyecto.');
  });
});

describe('rechazo del servidor por personal no habilitado', () => {
  it('nombra a cada trabajador bloqueado y su motivo', () => {
    const error = new ApiError(400, 'Personal: No se puede enviar el corte con personal no habilitado.', {}, {
      labor: ['No se puede enviar el corte con personal no habilitado.'],
      blocked_workers: [{ worker: 21, status: 'Vencido', reason: 'Bloqueado: Trabajo en alturas vencido hace 4 días' }],
    });
    expect(mensajeGuardado(error, id => (id === '21' ? 'Luis Mosquera' : undefined)))
      .toBe('El servidor bloqueó el corte porque hay personal no habilitado por SST: Luis Mosquera (Trabajo en alturas vencido hace 4 días). Quítalo de la lista y vuelve a guardar.');
  });
  it('lee la respuesta real del servidor (id como texto, motivo con punto final)', () => {
    const error = new ApiError(400, 'Personal: No se puede enviar el corte con personal no habilitado.', {}, {
      labor: ['No se puede enviar el corte con personal no habilitado.'],
      blocked_workers: [{ worker: '2', status: 'Vencido', reason: 'Bloqueado: Aptitud médica venció hace 1 día(s).' }],
    });
    expect(mensajeGuardado(error, id => (id === '2' ? 'Laura Torres' : undefined)))
      .toBe('El servidor bloqueó el corte porque hay personal no habilitado por SST: Laura Torres (Aptitud médica venció hace 1 día(s)). Quítalo de la lista y vuelve a guardar.');
  });
  it('los demás errores conservan el mensaje del servidor', () => {
    expect(mensajeGuardado(new ApiError(409, 'El registro cambió mientras trabajabas.'), () => undefined)).toBe('El registro cambió mientras trabajabas.');
  });
});
