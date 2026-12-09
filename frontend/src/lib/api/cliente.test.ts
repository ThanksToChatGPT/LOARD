import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, EVENTO_SESION_VENCIDA, haySesion, iniciarSesion, textoDeError } from './cliente';

/** sessionStorage y window mínimos para el entorno de Node. */
function navegador() {
  const datos = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v), removeItem: (k: string) => void datos.delete(k),
  });
  const eventos: string[] = [];
  vi.stubGlobal('window', { dispatchEvent: (e: Event) => { eventos.push(e.type); return true; } });
  return { datos, eventos };
}
const respuesta = (estado: number, cuerpo: unknown) =>
  new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json' } });

describe('mensajes de error del servidor', () => {
  it('nombra el campo en español y une los mensajes', () => {
    expect(textoDeError({ archivo: ['El certificado debe ser PDF, PNG o JPG.'], detail: 'Revisa el formulario.' }))
      .toBe('Archivo: El certificado debe ser PDF, PNG o JPG. Revisa el formulario.');
  });
  it('conserva los errores del código de un documento del SIG', () => {
    expect(textoDeError({ code: ['Este campo es requerido.'] })).toBe('Código: Este campo es requerido.');
  });
  it('omite el detalle técnico de los trabajadores bloqueados', () => {
    expect(textoDeError({ labor: ['No se puede enviar el corte con personal no habilitado.'], blocked_workers: [{ worker: 1 }] }))
      .toBe('Personal: No se puede enviar el corte con personal no habilitado.');
  });
});

describe('solicitudes a la API', () => {
  beforeEach(() => navegador());
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('sin señal explica que lo escrito se conserva', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(api('/proyectos/')).rejects.toMatchObject({ estado: 0, message: expect.stringContaining('No hay conexión') });
  });
  it('un 403 sin explicación usa el mensaje de permisos', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta(403, null)));
    await expect(api('/proyectos/1/tablero/')).rejects.toMatchObject({ estado: 403, message: 'Tu perfil no tiene permiso para esta operación.' });
  });
  it('un rechazo por campo llega con el campo traducido', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta(400, { expedicion: ['La fecha de expedición no puede ser futura.'] })));
    const error = await api('/trabajadores/1/cursos/', { method: 'POST', cuerpo: {} }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe('Expedición: La fecha de expedición no puede ser futura.');
    expect((error as ApiError).campos).toEqual({ expedicion: 'La fecha de expedición no puede ser futura.' });
  });
  it('el login con datos errados no revela cuál falló y no guarda sesión', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta(401, { detail: 'No active account found with the given credentials' })));
    await expect(iniciarSesion('a@obra.co', 'mala')).rejects.toThrow('El correo o la contraseña no coinciden');
    expect(haySesion()).toBe(false);
  });
  it('renueva el acceso vencido una vez y repite la solicitud', async () => {
    sessionStorage.setItem('loard_sesion', JSON.stringify({ access: 'viejo', refresh: 'r1' }));
    const fetch = vi.fn()
      .mockResolvedValueOnce(respuesta(401, { detail: 'Token is invalid or expired' }))
      .mockResolvedValueOnce(respuesta(200, { access: 'nuevo', refresh: 'r2' }))
      .mockResolvedValueOnce(respuesta(200, [{ id: 1 }]));
    vi.stubGlobal('fetch', fetch);
    await expect(api('/proyectos/')).resolves.toEqual([{ id: 1 }]);
    expect(fetch.mock.calls[2][1].headers.Authorization).toBe('Bearer nuevo');
    expect(JSON.parse(sessionStorage.getItem('loard_sesion')!)).toEqual({ access: 'nuevo', refresh: 'r2' });
  });
  it('si no se puede renovar, cierra la sesión y avisa a la aplicación', async () => {
    const { eventos } = navegador();
    sessionStorage.setItem('loard_sesion', JSON.stringify({ access: 'viejo', refresh: 'r1' }));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(respuesta(401, {})).mockResolvedValueOnce(respuesta(401, {})));
    await expect(api('/proyectos/')).rejects.toMatchObject({ estado: 401, message: 'Tu sesión terminó. Vuelve a iniciar sesión.' });
    expect(haySesion()).toBe(false);
    expect(eventos).toContain(EVENTO_SESION_VENCIDA);
  });
});
