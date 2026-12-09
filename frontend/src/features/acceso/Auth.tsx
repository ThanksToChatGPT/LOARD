import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, borrarSesion, cerrarSesion, EVENTO_SESION_VENCIDA, haySesion, iniciarSesion, ApiError } from '@/lib/api/cliente';

/** Perfiles del sistema. Los nombres internos de la API se traducen aquí. */
export type Rol = 'residente' | 'director' | 'calidad' | 'sst' | 'gerencia';

export interface Usuario {
  id: number;
  nombre: string;
  correo: string;
  rol: Rol;
  /** Nombre del cargo que se muestra en el menú y en la bitácora. */
  etiqueta: string;
}

const ROLES_API: Record<string, Rol> = {
  resident: 'residente', director: 'director', quality: 'calidad', sst: 'sst', management: 'gerencia',
};
export const ETIQUETAS_ROL: Record<Rol, string> = {
  residente: 'Ingeniero Residente', director: 'Director de Proyectos', calidad: 'Coordinación SIG / Calidad',
  sst: 'Coordinación SST', gerencia: 'Gerencia',
};
/** Cargo que corresponde a un rol tal como lo nombra la API («quality», «resident»…). */
export function etiquetaRolApi(rol: string | null | undefined): string {
  const interno = ROLES_API[rol ?? ''];
  return interno ? ETIQUETAS_ROL[interno] : 'Sin rol registrado';
}

interface UsuarioApi { id: number; email: string; name: string; role: string; role_label?: string }

/** Convierte la respuesta de `/api/sesiones/actual/` al usuario de la interfaz. */
export function usuarioDesdeApi(datos: UsuarioApi): Usuario {
  const rol = ROLES_API[datos.role];
  if (!rol) throw new ApiError(403, 'Tu cuenta no tiene un perfil de obra asignado. Pide al administrador que te asigne un rol.');
  return { id: datos.id, nombre: datos.name || datos.email, correo: datos.email, rol, etiqueta: ETIQUETAS_ROL[rol] };
}

interface AuthApi {
  usuario: Usuario | null;
  /** true mientras se comprueba la sesión guardada al abrir la aplicación. */
  cargando: boolean;
  ingresar: (correo: string, clave: string) => Promise<Usuario>;
  salir: () => Promise<void>;
}
const Contexto = createContext<AuthApi | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [cargando, setCargando] = useState(haySesion);

  useEffect(() => {
    let vigente = true;
    if (haySesion()) {
      api<UsuarioApi>('/sesiones/actual/')
        .then(datos => { if (vigente) setUsuario(usuarioDesdeApi(datos)); })
        .catch(() => { borrarSesion(); if (vigente) setUsuario(null); })
        .finally(() => { if (vigente) setCargando(false); });
    }
    const vencida = () => setUsuario(null);
    window.addEventListener(EVENTO_SESION_VENCIDA, vencida);
    return () => { vigente = false; window.removeEventListener(EVENTO_SESION_VENCIDA, vencida); };
  }, []);

  const ingresar = useCallback(async (correo: string, clave: string) => {
    await iniciarSesion(correo, clave);
    try {
      const cuenta = usuarioDesdeApi(await api<UsuarioApi>('/sesiones/actual/'));
      setUsuario(cuenta);
      return cuenta;
    } catch (error) { await cerrarSesion(); throw error; }
  }, []);

  const salir = useCallback(async () => {
    await cerrarSesion();
    setUsuario(null);
  }, []);

  return <Contexto.Provider value={{ usuario, cargando, ingresar, salir }}>{children}</Contexto.Provider>;
}

export function useAuth() {
  const value = useContext(Contexto);
  if (!value) throw new Error('AuthProvider es obligatorio.');
  return value;
}

/** Módulo principal de cada perfil: lo que abre al iniciar sesión. */
const INICIO: Record<Rol, string> = { residente: '/cortes', director: '/cortes', calidad: '/dossier', sst: '/sst', gerencia: '/dashboard' };
export function rutaInicial(usuario: Usuario) { return INICIO[usuario.rol]; }
