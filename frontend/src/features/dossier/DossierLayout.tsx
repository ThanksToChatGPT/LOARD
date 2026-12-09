import { NavLink } from 'react-router';
import { useAuth } from '@/features/acceso/Auth';
import { LayoutPrototipo } from '@/LayoutPrototipo';
import { cn } from '@/lib/cn';
import { puedeMonitorear } from './modelo';

/** Pantallas de HU-M05 y HU-M06: checklist del dossier y documentos del SIG. */
export function DossierLayout() {
  return (
    <LayoutPrototipo
      mensajeSinSenal="Sin conexión. Puedes consultar la checklist y los documentos vigentes. Los archivos que selecciones esperan la señal. Validar, observar, publicar y cambiar la checklist requieren conexión."
    />
  );
}

const PESTANAS = [
  { to: '/dossier', label: 'Checklist', end: true },
  { to: '/dossier/documentos', label: 'Documentos del SIG', end: false },
  { to: '/dossier/ensayos', label: 'Ensayos NDT', end: false },
  { to: '/dossier/avance', label: 'Avance y entrega', end: false, monitor: true },
];

/** Cambia entre las vistas del dossier. La activa se anuncia con `aria-current`. Avance: Calidad y Gerencia. */
export function PestanasDossier() {
  const { usuario } = useAuth();
  const visibles = PESTANAS.filter(pestana => !pestana.monitor || puedeMonitorear(usuario));
  return (
    <nav aria-label="Secciones del dossier" className="col-span-full flex flex-wrap gap-gutter-sm border-b border-outline-variant">
      {visibles.map(pestana => (
        <NavLink key={pestana.to} to={pestana.to} end={pestana.end}
          className={({ isActive }) => cn(
            '-mb-px inline-flex min-h-touch items-center rounded-t border-b-2 px-gutter-md text-label-lg transition-colors duration-state ease-out',
            isActive ? 'border-primary text-primary' : 'border-transparent text-on-surface-muted hover:text-on-surface',
          )}>
          {pestana.label}
        </NavLink>
      ))}
    </nav>
  );
}
