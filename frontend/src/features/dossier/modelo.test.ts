import { describe, expect, it } from 'vitest';
import { HOY_SST, enDias } from '@/lib/sst/fechas';
import { dossierDePrueba, requisito } from './fixtures';
import {
  avanceCarpeta, buscarDocumentos, estadoEnChecklist, formatoTamano, puedeCargar, puedeDecidir, puedeEstructurar, puedeMonitorear,
  validarActa, validarDocumento, validarEnsayo, validarItem, validarPdf, versionesDe, type DatosEnsayo,
} from './modelo';
import type { Usuario } from '@/features/acceso/Auth';

const cuenta = (rol: Usuario['rol']): Usuario => ({ id: 1, nombre: 'Prueba', correo: 'prueba@obra.co', rol, etiqueta: '' });

describe('permisos por rol (iguales a los del servidor)', () => {
  it('solo Calidad estructura y revisa; Residente y Calidad cargan; Calidad y Gerencia monitorean', () => {
    expect(['residente', 'director', 'calidad', 'sst', 'gerencia'].filter(r => puedeEstructurar(cuenta(r as Usuario['rol'])))).toEqual(['calidad']);
    expect(['residente', 'director', 'calidad', 'sst', 'gerencia'].filter(r => puedeCargar(cuenta(r as Usuario['rol'])))).toEqual(['residente', 'calidad']);
    expect(['residente', 'director', 'calidad', 'sst', 'gerencia'].filter(r => puedeMonitorear(cuenta(r as Usuario['rol'])))).toEqual(['calidad', 'gerencia']);
    expect(puedeCargar(null)).toBe(false);
  });
});

describe('archivos PDF', () => {
  it('acepta PDF de hasta 15 MB y explica cada rechazo', () => {
    expect(validarPdf({ name: 'acta.PDF', size: 2048 })).toBeNull();
    expect(validarPdf({ name: 'foto.jpg', size: 2048 })).toBe('«foto.jpg» no es un PDF. En el dossier solo se cargan archivos PDF.');
    expect(validarPdf({ name: 'vacio.pdf', size: 0 })).toContain('está vacío');
    expect(validarPdf({ name: 'grande.pdf', size: 16 * 1_048_576 })).toContain('el máximo es 15 MB');
  });
  it('sin tamaño conocido muestra solo el tipo', () => {
    expect(formatoTamano(undefined)).toBe('PDF');
    expect(formatoTamano(58 * 1024)).toBe('58 KB');
  });
});

describe('HU-M05 · documentos del SIG', () => {
  const { documentos } = dossierDePrueba();
  const datos = { codigo: 'gt-fr64', nombre: 'Libro de tubería', version: 4, carpeta: 4, nota: 'Se agregó la columna de espesores.', archivo: { name: 'gt.pdf', size: 1000 } };
  it('publica una versión mayor que la vigente con su nota', () => expect(validarDocumento(documentos, datos)).toEqual({}));
  it('rechaza versiones repetidas o menores y exige explicar el cambio', () => {
    expect(validarDocumento(documentos, { ...datos, version: 3 }).version).toBe('La versión debe ser mayor que la vigente (v3).');
    expect(validarDocumento(documentos, { ...datos, nota: 'corto' }).nota).toContain('Explica qué cambió frente a la versión 3');
  });
  it('valida código, nombre, carpeta y archivo', () => {
    const errores = validarDocumento(documentos, { codigo: 'sin guion', nombre: 'abc', version: 1, carpeta: 9, nota: '', archivo: null });
    expect(Object.keys(errores).sort()).toEqual(['archivo', 'carpeta', 'codigo', 'nombre']);
  });
  it('el historial ordena las versiones de la más reciente a la más antigua', () => {
    expect(versionesDe(documentos, 'GT-FR64').map(d => d.version)).toEqual([3, 2]);
  });
});

describe('HU-M05 · estructura de la checklist', () => {
  const dossier = dossierDePrueba();
  it('no repite nombres en la misma carpeta, sin importar tildes', () => {
    expect(validarItem(dossier, { carpeta: 3, nombre: 'Plano mecanico', detalle: '' })).toBe('La Carpeta 3 ya tiene un requisito con ese nombre.');
    expect(validarItem(dossier, { carpeta: 5, nombre: 'Plano mecánico', detalle: '' })).toBeNull();
    expect(validarItem(dossier, { carpeta: 3, nombre: 'Plano mecánico', detalle: '' }, '11')).toBeNull();
  });
  it('solo enlaza documentos vigentes', () => {
    expect(validarItem(dossier, { carpeta: 2, nombre: 'Acta de avance', detalle: '', documentoCodigo: 'GX-FR99' })).toBe('El documento elegido ya no está vigente. Selecciona otro.');
  });
  it('calcula el avance con los requisitos vigentes', () => {
    expect(avanceCarpeta(dossier.items)).toMatchObject({ total: 4, porcentaje: 25 });
    expect(avanceCarpeta(dossier.items, 4).conteo).toMatchObject({ 'Archivo Cargado': 1, Observado: 1, Validado: 0 });
    expect(avanceCarpeta(dossier.items, 6)).toMatchObject({ total: 0, porcentaje: 0 });
  });
});

describe('HU-M06 · revisión y búsqueda', () => {
  const dossier = dossierDePrueba();
  it('solo se decide sobre un soporte cargado y sin revisar', () => {
    expect(dossier.items.filter(i => puedeDecidir(i)).map(i => i.id)).toEqual(['12']);
  });
  it('el estado de un documento es el más atrasado de sus requisitos', () => {
    expect(estadoEnChecklist(dossier.items, 'GT-FR64')).toEqual({ estado: 'Observado', requisitos: 2 });
    expect(estadoEnChecklist(dossier.items, 'GC-FR30')).toEqual({ estado: null, requisitos: 0 });
  });
  it('busca solo versiones vigentes por texto, carpeta y estado', () => {
    expect(buscarDocumentos(dossier).map(f => f.documento.id)).toEqual(['3', '4', '5', '2']);
    expect(buscarDocumentos(dossier, { texto: 'gt-fr', carpeta: 4 }).map(f => f.documento.codigo)).toEqual(['GT-FR64']);
    expect(buscarDocumentos(dossier, { estado: 'Pendiente' }).map(f => f.documento.codigo)).toEqual(['GT-FR08']);
    expect(buscarDocumentos(dossier, { texto: 'inexistente' })).toEqual([]);
  });
});

describe('HU-M07 y HU-M08 · ensayos y acta', () => {
  const dossier = { ...dossierDePrueba(), ensayos: [{ id: '1', itemId: '13', juntaId: '7', junta: 'JW-16-042', laboratorio: 'Lab Andino', informe: 'RT-001',
    tipo: 'RT · Radiografía', fechaEnsayo: '2026-11-01', resultado: 'Conforme' as const, registradoPor: 'Calidad', fechaRegistro: '2026-11-02T10:00:00Z', ruta: '' }] };
  const datos: DatosEnsayo = { juntaId: '7', laboratorio: 'Lab Andino', informe: 'RT-002', tipo: 'RT · Radiografía', fechaEnsayo: enDias(-1), resultado: 'Conforme' };
  const pdf = { name: 'rt-002.pdf', size: 5000 };
  it('acepta un informe nuevo de una junta del proyecto', () => expect(validarEnsayo(datos, pdf, dossier)).toBeNull());
  it('rechaza informes repetidos, juntas ajenas, fechas futuras y falta de PDF', () => {
    expect(validarEnsayo({ ...datos, informe: 'rt-001' }, pdf, dossier)).toBe('Ese número de informe ya está registrado en el proyecto.');
    expect(validarEnsayo({ ...datos, juntaId: '99' }, pdf, dossier)).toBe('Selecciona una junta soldada del proyecto.');
    expect(validarEnsayo({ ...datos, fechaEnsayo: enDias(1) }, pdf, dossier)).toBe('Indica una fecha de ensayo válida, hasta hoy.');
    expect(validarEnsayo(datos, null, dossier)).toBe('Adjunta el reporte PDF del laboratorio.');
  });
  it('el acta exige referencia y una fecha real hasta hoy', () => {
    expect(validarActa('ACTA-07', HOY_SST)).toBeNull();
    expect(validarActa('  ', HOY_SST)).toBe('Indica la referencia del acta aceptada.');
    expect(validarActa('ACTA-07', '2026-02-30')).toBe('Selecciona una fecha de aceptación válida, hasta hoy.');
    expect(validarActa('ACTA-07', enDias(2))).toBe('Selecciona una fecha de aceptación válida, hasta hoy.');
  });
  it('un requisito pendiente no tiene soporte que revisar', () => expect(puedeDecidir(requisito('99', 2, 'Acta', 'Pendiente'))).toBe(false));
  it('en la Carpeta 4 el reporte NDT asociado sirve de evidencia para revisar', () => {
    const sinSoporte = { ...requisito('14', 4, 'Radiografía de junta', 'Archivo Cargado'), soporte: undefined };
    expect(puedeDecidir(sinSoporte)).toBe(false);
    expect(puedeDecidir(sinSoporte, [{ ...dossier.ensayos[0], itemId: '14' }])).toBe(true);
  });
});
