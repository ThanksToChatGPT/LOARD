/** Datos de prueba del dossier (solo para las pruebas automáticas). */
import type { DocumentoSig, Dossier, ItemChecklist } from './modelo';

export function documento(id: string, codigo: string, version: number, carpeta: number, vigente = true): DocumentoSig {
  return { id, codigo, nombre: `Formato ${codigo}`, version, carpeta, vigente, nota: 'Versión inicial del documento.',
    archivo: { nombre: `${codigo}-v${version}.pdf` }, ruta: `/projects/1/dossier/files/sig/${id}/`, publicadoPor: 'Dilan Castro',
    rol: 'Coordinación SIG / Calidad', fecha: '2026-11-10T15:00:00Z' };
}

export function requisito(id: string, carpeta: number, nombre: string, estado: ItemChecklist['estado'], documentoCodigo?: string): ItemChecklist {
  return { id, carpeta, nombre, detalle: '', documentoCodigo, estado, historial: [],
    soporte: estado === 'Pendiente' ? undefined : { id: `s${id}`, nombre: 'soporte.pdf', ruta: `/projects/1/dossier/files/supports/s${id}/`,
      subidoPor: 'Mauricio Palacios', rol: '', fecha: '2026-11-12T15:00:00Z' } };
}

export function dossierDePrueba(): Dossier {
  return {
    documentos: [
      documento('1', 'GT-FR64', 2, 4, false), documento('2', 'GT-FR64', 3, 4), documento('3', 'GC-FR40', 1, 1),
      documento('4', 'GT-FR08', 1, 3), documento('5', 'GC-FR30', 1, 4),
    ],
    items: [
      requisito('10', 1, 'Contrato y orden de servicio', 'Validado', 'GC-FR40'),
      requisito('11', 3, 'Plano mecánico', 'Pendiente', 'GT-FR08'),
      requisito('12', 4, 'Libro de tubería', 'Archivo Cargado', 'GT-FR64'),
      requisito('13', 4, 'Reporte NDT de junta J-04', 'Observado', 'GT-FR64'),
    ],
    ensayos: [], juntas: [{ id: '7', codigo: 'JW-16-042', descripcion: 'Frente B' }],
  };
}
