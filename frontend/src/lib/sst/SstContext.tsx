import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useAuth } from '@/features/acceso/Auth';
import { api } from '@/lib/api/cliente';
import { useProyecto } from '@/lib/api/Proyecto';
import { ESTADOS_SST, type EstadoSST } from '@/lib/estados';
import { pluralDias } from '@/lib/formato';
import { evaluar, type EvaluacionSST } from './evaluacion';
import { HOY_SST } from './fechas';
import { TIPOS_CURSO, type Aptitud, type Certificado, type Curso, type TipoCurso, type Trabajador } from './tipos';

export interface NuevoCurso {
  trabajadorId: string;
  tipo: TipoCurso;
  entidad: string;
  expedicion: string;
  vencimiento: string;
  certificado: Certificado;
  /** Archivo del certificado que se envía al servidor. */
  archivo?: File;
  reemplazaA?: string;
}

export type NuevaAptitud = Pick<Aptitud, 'trabajadorId' | 'concepto' | 'expedicion' | 'vencimiento'>;

export interface FilaPersonal {
  trabajador: Trabajador;
  evaluacion: EvaluacionSST;
}

interface SstApi {
  puedeGestionar: boolean;
  trabajadores: Trabajador[];
  cursos: Curso[];
  aptitudes: Aptitud[];
  /** Trabajador con su estado calculado a la fecha de hoy. */
  filas: FilaPersonal[];
  cargando: boolean;
  error: string;
  recargar: () => void;
  registrarCurso: (nuevo: NuevoCurso) => Promise<Curso>;
  registrarAptitud: (nueva: NuevaAptitud) => Promise<Aptitud>;
  /** Conexión del navegador. */
  enLinea: boolean;
}

const SstContext = createContext<SstApi | null>(null);

export function useSst(): SstApi {
  const api = useContext(SstContext);
  if (!api) throw new Error('useSst debe usarse dentro de <SstProvider>.');
  return api;
}

/* ───────────── Respuestas de la API (rutas en español del Módulo IV) ───────────── */

interface ResumenApi {
  id: number; nombre: string; cedula: string; estado: string; asignable: boolean; motivo: string;
  dias_restantes: number | null; vencimiento: string | null;
}
interface CursoApi {
  id: number; tipo: string; entidad: string; expedicion: string; vencimiento: string; reemplaza_a: number | null;
  certificado: string | null; registrado_por: number; registrado_en: string;
}
interface AptitudApi { id: number; concepto: string; expedicion: string; vencimiento: string; registrado_por: number; registrado_en: string }
interface DetalleApi extends ResumenApi { cursos_requeridos: string[]; cursos: CursoApi[]; aptitudes: AptitudApi[] }

const esTipo = (valor: string): valor is TipoCurso => (TIPOS_CURSO as readonly string[]).includes(valor);
const esEstado = (valor: string): valor is EstadoSST => (ESTADOS_SST as readonly string[]).includes(valor);

function trabajadorDesdeApi(datos: ResumenApi, requeridos: string[] = []): Trabajador {
  return { id: String(datos.id), nombre: datos.nombre, cedula: datos.cedula, cargo: '', frente: '', cursosRequeridos: requeridos.filter(esTipo) };
}

export function cursoDesdeApi(datos: CursoApi, trabajadorId: string, autor: (id: number) => string): Curso {
  return {
    id: String(datos.id), trabajadorId, tipo: esTipo(datos.tipo) ? datos.tipo : 'Inducción', entidad: datos.entidad,
    expedicion: datos.expedicion, vencimiento: datos.vencimiento,
    // La API entrega la ruta con el prefijo /api; el cliente lo agrega por su cuenta.
    certificado: { nombre: datos.certificado ? 'Certificado del curso' : 'Sin certificado adjunto', bytes: 0, ruta: datos.certificado?.replace(/^\/api/, '') },
    registradoPor: autor(datos.registrado_por), registradoEn: new Date(datos.registrado_en),
    reemplazaA: datos.reemplaza_a ? String(datos.reemplaza_a) : undefined,
  };
}

export function aptitudDesdeApi(datos: AptitudApi, trabajadorId: string, autor: (id: number) => string): Aptitud {
  return {
    id: String(datos.id), trabajadorId, concepto: datos.concepto === 'Habilitado' ? 'Habilitado' : 'No Habilitado',
    expedicion: datos.expedicion, vencimiento: datos.vencimiento, registradoPor: autor(datos.registrado_por), registradoEn: new Date(datos.registrado_en),
  };
}

/**
 * Evaluación que entrega el servidor para el selector del residente: solo el estado y el motivo,
 * sin los registros de cursos ni de aptitud (que son exclusivos de SST).
 */
export function evaluacionDesdeResumen(datos: ResumenApi): EvaluacionSST {
  const estado: EstadoSST = esEstado(datos.estado) ? datos.estado : datos.asignable ? 'Habilitado' : 'No Habilitado';
  const motivo = pluralDias(datos.motivo);
  const principal = {
    clave: 'servidor', etiqueta: 'Habilitación SST', estado, dias: datos.dias_restantes ?? undefined,
    vencimiento: datos.vencimiento ?? undefined, causa: motivo.replace(/^Bloqueado:\s*/, ''),
  };
  return { estado, principal, otrosEnAlerta: [], motivo: motivo.replace(/\.$/, ''), items: [principal] };
}

/**
 * Datos SST del proyecto activo.
 * - Coordinación SST carga el detalle de cada trabajador (cursos y aptitud) y puede registrar.
 * - El residente solo recibe el estado de cada trabajador, para el selector del corte.
 * - Los demás perfiles no consultan datos de salud (Ley 1581): el servidor no los entrega.
 */
export function SstProvider({ children }: { children: ReactNode }) {
  const enLinea = useOnlineStatus();
  const { usuario } = useAuth();
  const { proyecto } = useProyecto();
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [cursos, setCursos] = useState<Curso[]>([]);
  const [aptitudes, setAptitudes] = useState<Aptitud[]>([]);
  const [resumenes, setResumenes] = useState<Map<string, EvaluacionSST>>(new Map());
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const rol = usuario?.rol;
  const puedeGestionar = rol === 'sst';
  const nombrePropio = usuario?.nombre;
  const idPropio = usuario?.id;
  const autor = useCallback((id: number) => (id === idPropio && nombrePropio ? nombrePropio : 'Coordinación SST'), [idPropio, nombrePropio]);

  useEffect(() => {
    setTrabajadores([]); setCursos([]); setAptitudes([]); setResumenes(new Map()); setError('');
    if (!proyecto || (rol !== 'sst' && rol !== 'residente')) return;
    let vigente = true;
    setCargando(true);
    (async () => {
      const lista = await api<ResumenApi[]>(`/proyectos/${proyecto.id}/trabajadores/`);
      if (rol === 'residente') {
        if (!vigente) return;
        setTrabajadores(lista.map(t => trabajadorDesdeApi(t)));
        setResumenes(new Map(lista.map(t => [String(t.id), evaluacionDesdeResumen(t)])));
        return;
      }
      const detalles = await Promise.all(lista.map(t => api<DetalleApi>(`/trabajadores/${t.id}/`)));
      if (!vigente) return;
      setTrabajadores(detalles.map(d => trabajadorDesdeApi(d, d.cursos_requeridos)));
      setCursos(detalles.flatMap(d => d.cursos.map(c => cursoDesdeApi(c, String(d.id), autor))));
      setAptitudes(detalles.flatMap(d => d.aptitudes.map(a => aptitudDesdeApi(a, String(d.id), autor))));
    })()
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : 'No se pudo cargar el personal.'); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [proyecto, rol, version, autor]);

  const filas = useMemo(
    () => trabajadores.map((trabajador) => ({
      trabajador,
      evaluacion: resumenes.get(trabajador.id) ?? evaluar(
        trabajador,
        cursos.filter((c) => c.trabajadorId === trabajador.id),
        aptitudes.filter((a) => a.trabajadorId === trabajador.id),
        HOY_SST,
      ),
    })),
    [trabajadores, cursos, aptitudes, resumenes],
  );

  // Solo se agregan registros: nunca se editan ni se borran (HU-M09). Un curso nuevo reemplaza al último del mismo tipo.
  const registrarCurso = useCallback(async (nuevo: NuevoCurso) => {
    const cuerpo = new FormData();
    cuerpo.append('tipo', nuevo.tipo);
    cuerpo.append('entidad', nuevo.entidad.trim());
    cuerpo.append('expedicion', nuevo.expedicion);
    cuerpo.append('vencimiento', nuevo.vencimiento);
    if (nuevo.archivo) cuerpo.append('certificado', nuevo.archivo, nuevo.archivo.name);
    if (nuevo.reemplazaA) cuerpo.append('reemplaza_a', nuevo.reemplazaA);
    const datos = await api<CursoApi>(`/trabajadores/${nuevo.trabajadorId}/cursos/`, { method: 'POST', cuerpo });
    const curso = cursoDesdeApi(datos, nuevo.trabajadorId, autor);
    if (nuevo.archivo) curso.certificado = { ...curso.certificado, nombre: nuevo.archivo.name, bytes: nuevo.archivo.size, tipoMime: nuevo.archivo.type };
    setCursos((lista) => [...lista, curso]);
    return curso;
  }, [autor]);

  const registrarAptitud = useCallback(async (nueva: NuevaAptitud) => {
    const datos = await api<AptitudApi>(`/trabajadores/${nueva.trabajadorId}/aptitudes/`, {
      method: 'POST', cuerpo: { concepto: nueva.concepto, expedicion: nueva.expedicion, vencimiento: nueva.vencimiento },
    });
    const aptitud = aptitudDesdeApi(datos, nueva.trabajadorId, autor);
    setAptitudes((lista) => [...lista, aptitud]);
    return aptitud;
  }, [autor]);

  const recargar = useCallback(() => setVersion(v => v + 1), []);

  const valor = useMemo<SstApi>(
    () => ({ puedeGestionar, trabajadores, cursos, aptitudes, filas, cargando, error, recargar, registrarCurso, registrarAptitud, enLinea }),
    [puedeGestionar, trabajadores, cursos, aptitudes, filas, cargando, error, recargar, registrarCurso, registrarAptitud, enLinea],
  );

  return <SstContext.Provider value={valor}>{children}</SstContext.Provider>;
}

/** Datos de un trabajador, o `null` si el id no existe. */
export function useTrabajador(id: string | undefined) {
  const { trabajadores, cursos, aptitudes, filas } = useSst();
  return useMemo(() => {
    const trabajador = trabajadores.find((t) => t.id === id);
    if (!trabajador) return null;
    return {
      trabajador,
      cursos: cursos.filter((c) => c.trabajadorId === trabajador.id),
      aptitudes: aptitudes.filter((a) => a.trabajadorId === trabajador.id),
      evaluacion: filas.find((f) => f.trabajador.id === trabajador.id)!.evaluacion,
    };
  }, [id, trabajadores, cursos, aptitudes, filas]);
}
