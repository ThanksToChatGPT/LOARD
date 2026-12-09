import { describe, expect, it } from 'vitest';
import { CARPETAS_DOSSIER } from '@/lib/constantes';
import { bloqueoEntrega, plazoDossier } from './entrega';
import { dossierDePrueba, requisito } from './fixtures';

describe('HU-M08 · plazo de 10 días calendario', () => {
  it('el día de aceptación es el día cero y vence al terminar el día diez', () => {
    expect(plazoDossier('2026-11-10', '2026-11-10')).toEqual({ limite: '2026-11-20', dias: 10, vencido: false });
    expect(plazoDossier('2026-11-10', '2026-11-20')).toEqual({ limite: '2026-11-20', dias: 0, vencido: false });
    expect(plazoDossier('2026-11-10', '2026-11-22')).toEqual({ limite: '2026-11-20', dias: -2, vencido: true });
  });
  it('sin acta no hay plazo', () => {
    expect(plazoDossier(undefined)).toBeNull();
    expect(plazoDossier('no es fecha', '2026-11-10')).toBeNull();
  });
});

describe('HU-M08 · cierre del dossier', () => {
  const completo = () => ({ ...dossierDePrueba(), acta: { numero: 'ACTA-07', aceptada: '2026-11-10' },
    items: CARPETAS_DOSSIER.map(c => requisito(String(c.numero), c.numero, `Requisito ${c.numero}`, 'Validado')) });
  it('exige el acta, las seis carpetas y todo validado con soporte', () => {
    expect(bloqueoEntrega({ ...completo(), acta: undefined })).toBe('Registra la aceptación del acta de facturación.');
    expect(bloqueoEntrega({ ...completo(), items: completo().items.slice(1) })).toBe('Las seis carpetas deben tener al menos un requisito.');
    const items = completo().items;
    items[2] = requisito('3', 3, 'Requisito 3', 'Observado');
    expect(bloqueoEntrega({ ...completo(), items })).toBe('Faltan 1 requisitos con soporte validado para habilitar el cierre.');
    expect(bloqueoEntrega(completo())).toBeNull();
  });
});
