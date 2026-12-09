/**
 * Cliente HTTP de la API de Loard (Django REST Framework).
 *
 * - La sesión usa JWT: el token de acceso dura 10 minutos y se renueva solo con el de actualización.
 *   Los tokens viven en sessionStorage: se borran al cerrar la pestaña y no se escriben en el código.
 * - Todo error del servidor llega como `ApiError` con un mensaje en español listo para mostrar.
 */

interface Tokens { access: string; refresh: string }

const CLAVE_TOKENS = 'loard_sesion';
/** Origen de la API. Vacío: el mismo dominio del frontend (Nginx en Docker, Django en Railway, proxy de Vite en desarrollo). */
const BASE = `${(import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')}/api`;
export const EVENTO_SESION_VENCIDA = 'loard-sesion-vencida';

let renovando: Promise<boolean> | null = null;

function leerTokens(): Tokens | null {
  try {
    const valor: unknown = JSON.parse(sessionStorage.getItem(CLAVE_TOKENS) ?? 'null');
    if (valor && typeof valor === 'object' && 'access' in valor && 'refresh' in valor &&
        typeof valor.access === 'string' && typeof valor.refresh === 'string') return { access: valor.access, refresh: valor.refresh };
  } catch { /* sesión ilegible: se trata como cerrada */ }
  return null;
}
function guardarTokens(tokens: Tokens) { sessionStorage.setItem(CLAVE_TOKENS, JSON.stringify(tokens)); }
export function borrarSesion() { sessionStorage.removeItem(CLAVE_TOKENS); }
export function haySesion() { return leerTokens() !== null; }

export class ApiError extends Error {
  constructor(
    /** Código HTTP; 0 si no hubo respuesta del servidor. */
    public estado: number,
    message: string,
    /** Errores por campo que devolvió el servidor, ya traducidos. */
    public campos: Record<string, string> = {},
    /** Cuerpo original de la respuesta, para casos que necesitan más detalle (p. ej. trabajadores bloqueados). */
    public datos: unknown = null,
  ) { super(message); this.name = 'ApiError'; }
}

/** Nombre visible de los campos que devuelve la API en sus errores. */
const CAMPOS: Record<string, string> = {
  email: 'Correo', password: 'Contraseña', project: 'Proyecto', proyecto: 'Proyecto', front: 'Frente', frente: 'Frente',
  period_start: 'Inicio del periodo', period_end: 'Fin del periodo', activities: 'Actividades', activity: 'Actividad',
  quantity: 'Cantidad', labor: 'Personal', worker: 'Trabajador', hours: 'Horas', supplies: 'Insumos', supply: 'Insumo',
  notes: 'Observaciones', reason: 'Motivo', version: 'Versión', version_esperada: 'Versión', observacion: 'Observación',
  decision: 'Decisión', file: 'Archivo', archivo: 'Archivo', tipo: 'Curso', kind: 'Curso', entidad: 'Entidad', issuer: 'Entidad',
  expedicion: 'Expedición', issued_on: 'Expedición', vencimiento: 'Vencimiento', expires_on: 'Vencimiento',
  certificado: 'Certificado', certificate: 'Certificado', concepto: 'Concepto', concept: 'Concepto', codigo: 'Código',
  nombre: 'Nombre', carpeta: 'Carpeta', junta_id: 'Junta', metodo: 'Método', resultado: 'Resultado', laboratorio: 'Laboratorio',
  numero_informe: 'Número de informe', fecha_ensayo: 'Fecha del ensayo', referencia: 'Referencia', fecha_aceptacion: 'Fecha de aceptación',
  reemplaza_a: 'Curso reemplazado', replaces: 'Curso reemplazado',
  // El dossier responde los errores con los nombres internos del Módulo IV.
  code: 'Código', name: 'Nombre', folder: 'Carpeta', note: 'Nota', description: 'Descripción', sig_document: 'Documento del SIG',
  joint: 'Junta', item: 'Requisito', test_type: 'Método', report_number: 'Número de informe', date: 'Fecha del ensayo',
  laboratory: 'Laboratorio', result: 'Resultado', accepted_on: 'Fecha de aceptación', status: 'Estado', modo: 'Modo', mode: 'Modo',
};

/** Convierte el cuerpo de error de DRF (texto, lista u objeto anidado) en frases legibles. */
export function textoDeError(valor: unknown): string {
  if (typeof valor === 'string') return valor;
  if (Array.isArray(valor)) return valor.map(textoDeError).filter(Boolean).join(' ');
  if (valor && typeof valor === 'object') {
    // `blocked_workers` trae el detalle técnico del bloqueo SST: cada pantalla lo explica con nombres.
    return Object.entries(valor).filter(([clave]) => clave !== 'blocked_workers').map(([clave, mensaje]) => {
      const texto = textoDeError(mensaje);
      if (clave === 'detail' || clave === 'non_field_errors' || clave === 'mensaje' || /^\d+$/.test(clave)) return texto;
      return CAMPOS[clave] ? `${CAMPOS[clave]}: ${texto}` : texto;
    }).filter(Boolean).join(' ');
  }
  return '';
}

function camposDeError(valor: unknown): Record<string, string> {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return {};
  return Object.fromEntries(Object.entries(valor).filter(([clave]) => !['detail', 'non_field_errors', 'blocked_workers'].includes(clave))
    .map(([clave, mensaje]) => [clave, textoDeError(mensaje)]));
}

/** Mensaje claro según el código HTTP, cuando el servidor no explica el rechazo. */
function mensajePorEstado(estado: number): string {
  if (estado === 401) return 'Tu sesión terminó. Vuelve a iniciar sesión.';
  if (estado === 403) return 'Tu perfil no tiene permiso para esta operación.';
  if (estado === 404) return 'El registro ya no existe o no pertenece a tus proyectos.';
  if (estado === 409) return 'El registro cambió mientras trabajabas. Recarga la pantalla para ver la versión actual.';
  if (estado === 413) return 'El archivo supera el tamaño permitido.';
  if (estado === 429) return 'Hiciste demasiados intentos seguidos. Espera un minuto y vuelve a intentarlo.';
  if (estado >= 500) return 'El servidor tuvo un problema. Tus datos no se perdieron: intenta de nuevo en unos minutos.';
  return 'El servidor rechazó la solicitud. Revisa los datos e intenta de nuevo.';
}

async function renovarSesion(): Promise<boolean> {
  const tokens = leerTokens();
  if (!tokens) return false;
  try {
    const respuesta = await fetch(`${BASE}/auth/refresh/`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh: tokens.refresh }),
    });
    if (!respuesta.ok) return false;
    const nuevos = await respuesta.json() as Partial<Tokens>;
    if (typeof nuevos.access !== 'string') return false;
    guardarTokens({ access: nuevos.access, refresh: nuevos.refresh ?? tokens.refresh });
    return true;
  } catch { return false; }
}

interface Opciones extends Omit<RequestInit, 'body'> {
  /** Objeto que se envía como JSON, o FormData para archivos. */
  cuerpo?: unknown;
  /** Sin token: solo para iniciar sesión. */
  anonimo?: boolean;
}

async function solicitar(ruta: string, { cuerpo, anonimo, headers, ...opciones }: Opciones = {}, reintento = true): Promise<Response> {
  const tokens = anonimo ? null : leerTokens();
  const esArchivo = cuerpo instanceof FormData;
  let respuesta: Response;
  try {
    respuesta = await fetch(`${BASE}${ruta}`, {
      ...opciones,
      headers: {
        Accept: 'application/json',
        ...(cuerpo !== undefined && !esArchivo ? { 'Content-Type': 'application/json' } : {}),
        ...(tokens ? { Authorization: `Bearer ${tokens.access}` } : {}),
        ...headers,
      },
      body: cuerpo === undefined ? undefined : esArchivo ? cuerpo : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ApiError(0, 'No hay conexión con el servidor. Revisa tu señal: lo que escribiste se conserva en pantalla.');
  }
  if (respuesta.status === 401 && tokens && reintento) {
    renovando ??= renovarSesion().finally(() => { renovando = null; });
    if (await renovando) return solicitar(ruta, { cuerpo, anonimo, headers, ...opciones }, false);
    borrarSesion();
    window.dispatchEvent(new Event(EVENTO_SESION_VENCIDA));
  }
  if (!respuesta.ok) {
    const datos: unknown = await respuesta.json().catch(() => null);
    const texto = textoDeError(datos);
    // Un 401 genérico de DRF no le dice nada al usuario: se usa el mensaje propio.
    const generico = respuesta.status === 401 || respuesta.status === 429 || respuesta.status >= 500 ||
      /token|authentication credentials|credenciales de autenticaci/i.test(texto);
    throw new ApiError(respuesta.status, (!generico && texto) || mensajePorEstado(respuesta.status), camposDeError(datos), datos);
  }
  return respuesta;
}

/** Llamada JSON autenticada. Devuelve `undefined` en respuestas 204. */
export async function api<T>(ruta: string, opciones: Opciones = {}): Promise<T> {
  const respuesta = await solicitar(ruta, opciones);
  if (respuesta.status === 204) return undefined as T;
  return await respuesta.json() as T;
}

/** Descarga autenticada: devuelve el archivo y su nombre (Content-Disposition). */
export async function descargar(ruta: string): Promise<{ blob: Blob; nombre: string }> {
  const respuesta = await solicitar(ruta, { headers: { Accept: '*/*' } });
  const disposicion = respuesta.headers.get('Content-Disposition') ?? '';
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposicion)?.[1];
  const simple = /filename="?([^";]+)"?/i.exec(disposicion)?.[1];
  return { blob: await respuesta.blob(), nombre: utf8 ? decodeURIComponent(utf8) : simple ?? 'archivo' };
}

/** Descarga un archivo y lo entrega al navegador para guardarlo. */
export async function guardarDescarga(ruta: string, nombrePorDefecto?: string): Promise<void> {
  const { blob, nombre } = await descargar(ruta);
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre === 'archivo' && nombrePorDefecto ? nombrePorDefecto : nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function iniciarSesion(correo: string, clave: string): Promise<void> {
  const respuesta = await solicitar('/sesiones/', { method: 'POST', anonimo: true, cuerpo: { email: correo.trim().toLowerCase(), password: clave } })
    .catch((error: unknown) => {
      if (error instanceof ApiError && (error.estado === 401 || error.estado === 400)) {
        throw new ApiError(error.estado, 'El correo o la contraseña no coinciden. Revisa los datos e intenta de nuevo.');
      }
      throw error;
    });
  guardarTokens(await respuesta.json() as Tokens);
}

export async function cerrarSesion(): Promise<void> {
  const tokens = leerTokens();
  try {
    if (tokens) await api('/sesiones/actual/', { method: 'DELETE', cuerpo: { refresh: tokens.refresh } });
  } catch { /* La sesión local se cierra aunque el servidor no responda. */ }
  finally { borrarSesion(); }
}
