import { describe, expect, it } from 'vitest';
import type { ConceptoMedico } from '@/lib/semaforo';
import { evaluar } from '@/lib/sst/evaluacion';
import { HOY_SST, enDias } from '@/lib/sst/fechas';
import type { Aptitud, Curso, Trabajador } from '@/lib/sst/tipos';
import { alertasDeVigencia, conteoAlertas, opcionesPersonal, textoAlerta } from './personal';

// Fechas relativas a hoy: las reglas se prueban igual cualquier día.
function persona(id: string, nombre: string, cedula: string, alturas: number, aptitud: number, concepto: ConceptoMedico = 'Habilitado') {
  const trabajador: Trabajador = { id, nombre, cedula, cargo: '', frente: '', cursosRequeridos: ['Trabajo en alturas'] };
  const curso: Curso = { id: `c${id}`, trabajadorId: id, tipo: 'Trabajo en alturas', entidad: 'SENA', expedicion: enDias(-300), vencimiento: enDias(alturas),
    certificado: { nombre: 'certificado.pdf', bytes: 1 }, registradoPor: 'SST', registradoEn: new Date() };
  const apto: Aptitud = { id: `a${id}`, trabajadorId: id, concepto, expedicion: enDias(-300), vencimiento: enDias(aptitud), registradoPor: 'SST', registradoEn: new Date() };
  return { trabajador, evaluacion: evaluar(trabajador, [curso], [apto], HOY_SST) };
}
const filas = [
  persona('1', 'Ana Valencia', '1001', 200, 300),
  persona('2', 'Jhon Angulo', '1144082315', -4, 300),
  persona('3', 'Martha Ríos', '1003', 200, 300, 'No Habilitado'),
  persona('4', 'Paola Hurtado', '1004', 28, 22),
  persona('5', 'Luis Mosquera', '1005', 0, 300),
  persona('6', 'Nelson Quiñónez', '1006', 200, -1),
  persona('7', 'Diego Caicedo', '1007', 10, 300),
];
const fila = (nombre: string) => filas.find(f => f.trabajador.nombre === nombre)!;
const nombres = (lista: typeof filas) => lista.map(f => f.trabajador.nombre);

describe('opcionesPersonal', () => {
  it('muestra a todos, con vencidos y No Habilitado aparte', () => {
    const { asignables, bloqueados } = opcionesPersonal(filas, '');
    expect(asignables.length + bloqueados.length).toBe(filas.length);
    expect(nombres(bloqueados)).toEqual(['Jhon Angulo', 'Martha Ríos', 'Nelson Quiñónez']);
    expect(nombres(asignables)).toContain('Luis Mosquera'); // vence hoy: todavía se puede asignar
  });
  it('busca sin tildes y por cédula con puntos', () => {
    expect(nombres(opcionesPersonal(filas, 'quinonez').bloqueados)).toEqual(['Nelson Quiñónez']);
    expect(nombres(opcionesPersonal(filas, '1.144.082.315').bloqueados)).toEqual(['Jhon Angulo']);
  });
});

describe('motivo del bloqueo', () => {
  it('dice el curso y hace cuántos días venció', () => {
    expect(fila('Jhon Angulo').evaluacion.motivo).toBe('Bloqueado: Trabajo en alturas vencido hace 4 días');
  });
  it('dice cuando el concepto médico es No Habilitado', () => {
    expect(fila('Martha Ríos').evaluacion.motivo).toBe('Bloqueado: Aptitud médica concepto No Habilitado');
  });
});

describe('alertas de 15 y 30 días', () => {
  it('lista cada vencimiento próximo, el más cercano primero', () => {
    expect(alertasDeVigencia(fila('Paola Hurtado').evaluacion).map(textoAlerta)).toEqual([
      'Aptitud médica vence en 22 días',
      'Trabajo en alturas vence en 28 días',
    ]);
  });
  it('cuenta a cada trabajador una vez, por su alerta más urgente', () => {
    expect(conteoAlertas(['Ana Valencia', 'Paola Hurtado', 'Diego Caicedo', 'Luis Mosquera'].map(fila))).toEqual({ d15: 2, d30: 1 });
  });
});
