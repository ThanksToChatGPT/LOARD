import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/cliente';
import { etiquetaRolApi, rutaInicial, usuarioDesdeApi } from './Auth';

describe('usuario de la sesión', () => {
  it('traduce el rol interno de la API al perfil de la interfaz', () => {
    expect(usuarioDesdeApi({ id: 3, email: 'calidad@obra.co', name: 'Dilan Castro', role: 'quality' }))
      .toEqual({ id: 3, nombre: 'Dilan Castro', correo: 'calidad@obra.co', rol: 'calidad', etiqueta: 'Coordinación SIG / Calidad' });
  });
  it('sin nombre usa el correo', () => {
    expect(usuarioDesdeApi({ id: 1, email: 'gerencia@obra.co', name: '', role: 'management' }).nombre).toBe('gerencia@obra.co');
  });
  it('una cuenta sin perfil de obra no entra', () => {
    expect(() => usuarioDesdeApi({ id: 1, email: 'admin@obra.co', name: 'Admin', role: '' })).toThrow(ApiError);
  });
  it('cada perfil abre su módulo', () => {
    expect(rutaInicial(usuarioDesdeApi({ id: 1, email: 'a', name: 'a', role: 'sst' }))).toBe('/sst');
    expect(rutaInicial(usuarioDesdeApi({ id: 1, email: 'a', name: 'a', role: 'resident' }))).toBe('/cortes');
    expect(rutaInicial(usuarioDesdeApi({ id: 1, email: 'a', name: 'a', role: 'quality' }))).toBe('/dossier');
    expect(rutaInicial(usuarioDesdeApi({ id: 1, email: 'a', name: 'a', role: 'management' }))).toBe('/dashboard');
  });
  it('nombra el cargo de los roles internos', () => {
    expect(['resident', 'director', 'quality', 'sst', 'management', 'otro'].map(etiquetaRolApi)).toEqual([
      'Ingeniero Residente', 'Director de Proyectos', 'Coordinación SIG / Calidad', 'Coordinación SST', 'Gerencia', 'Sin rol registrado',
    ]);
  });
});
