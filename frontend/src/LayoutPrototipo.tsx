import { ClipboardList, FolderCheck, HardHat, History, LayoutDashboard, Moon, Power, Sun } from 'lucide-react';
import { useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { AppShell, Banner, ConnectionIndicator, IconButton, OfflineQueueBanner } from '@/components';
import { useTheme } from '@/hooks/useTheme';
import { useSst } from '@/lib/sst/SstContext';
import { useAuth } from '@/features/acceso/Auth';
import { useProyecto } from '@/lib/api/Proyecto';

export interface UsuarioPrototipo {
  nombre: string;
  rol: string;
}

export interface LayoutPrototipoProps {
  /** Respaldo del pie del menú si aún no hay sesión. */
  usuario?: UsuarioPrototipo;
  /** Texto de la franja sin conexión: qué se puede y qué no en este módulo. */
  mensajeSinSenal: string;
}

const NAV = [
  { id: 'cortes', ruta: '/cortes', label: 'Cortes de obra', icon: <ClipboardList aria-hidden="true" className="h-5 w-5" /> },
  { id: 'dossier', ruta: '/dossier', label: 'Dossier de calidad', icon: <FolderCheck aria-hidden="true" className="h-5 w-5" /> },
  { id: 'bitacora', ruta: '/dossier/bitacora', label: 'Bitácora del registro', icon: <History aria-hidden="true" className="h-5 w-5" /> },
  { id: 'tablero', ruta: '/dashboard', label: 'Tablero del proyecto', icon: <LayoutDashboard aria-hidden="true" className="h-5 w-5" /> },
  { id: 'sst', ruta: '/sst', label: 'Personal SST', icon: <HardHat aria-hidden="true" className="h-5 w-5" /> },
];
const VISIBLE: Record<string, string[]> = {
  cortes: ['residente', 'director', 'calidad', 'gerencia'],
  dossier: ['residente', 'calidad', 'gerencia'],
  bitacora: ['calidad'],
  tablero: ['director', 'gerencia'],
  sst: ['sst'],
};

/**
 * Estructura de la aplicación: menú por rol, topbar con proyecto, conexión y tema, y franja sin conexión.
 */
export function LayoutPrototipo({ usuario, mensajeSinSenal }: LayoutPrototipoProps) {
  const { usuario: cuenta, salir } = useAuth();
  const nombre = cuenta?.nombre ?? usuario?.nombre ?? '';
  const rol = cuenta?.etiqueta ?? usuario?.rol ?? '';
  // Mismos permisos que el servidor. Bitácora (HU-M11): Calidad. Tablero (HU-M12): Director y Gerencia.
  // Cortes: todos menos SST. Dossier: Residente, Calidad y Gerencia. Personal SST: solo Coordinación SST (Ley 1581).
  const nav = NAV.filter(item => (VISIBLE[item.id] ?? []).includes(cuenta?.rol ?? ''));
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // La ruta más específica gana: /dossier/bitacora marca «Bitácora», no «Dossier».
  const activo = NAV.filter((n) => pathname.startsWith(n.ruta)).sort((a, b) => b.ruta.length - a.ruta.length)[0]?.id;
  const { tema, alternar } = useTheme();
  const { enLinea } = useSst();
  const { proyecto, error: errorProyecto } = useProyecto();

  // Cada pantalla arranca arriba, como una página nueva.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <AppShell
      nav={{
        brand: (
          <span className="flex items-center gap-gutter-sm">
            <HardHat aria-hidden="true" className="h-5 w-5" /> Loard · Obra
          </span>
        ),
        items: nav.map(({ id, label, icon }) => ({ id, label, icon })),
        activeId: activo,
        onNavigate: (id) => navigate(NAV.find((n) => n.id === id)?.ruta ?? '/'),
        footer: (
          <p className="px-3 py-gutter-xs text-body-sm text-on-nav-muted">
            {nombre}
            <span className="block">{rol}</span>
          </p>
        ),
      }}
      topbar={{
        project: proyecto ? `${proyecto.codigo} · ${proyecto.nombre}` : 'Sin proyecto asignado',
        connection: <ConnectionIndicator state={enLinea ? 'online' : 'offline'} />,
        role: rol,
        actions: (
          <>
            <IconButton label={tema === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'} onClick={alternar}>
              {tema === 'dark' ? <Sun aria-hidden="true" className="h-5 w-5" /> : <Moon aria-hidden="true" className="h-5 w-5" />}
            </IconButton>
            <IconButton label="Cerrar sesión" onClick={() => { void salir().then(() => navigate('/acceso', { replace: true })); }}><Power aria-hidden="true" className="h-5 w-5" /></IconButton>
          </>
        ),
      }}
      banner={<>{errorProyecto && <Banner tone="error" title="No se pudo cargar el proyecto">{errorProyecto}</Banner>}{!enLinea && <OfflineQueueBanner state="offline" message={mensajeSinSenal} />}</>}
    >
      <Outlet />
    </AppShell>
  );
}
