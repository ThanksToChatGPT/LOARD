import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router';
import { Banner, ToastProvider } from '@/components';
import { CortesLayout } from '@/features/cortes';
import { ActualizarAptitud, FichaTrabajador, ListaPersonal, RegistrarCurso, SstLayout } from '@/features/sst';
import { SstProvider } from '@/lib/sst/SstContext';
import { Muestra } from '@/muestra/Muestra';
import { AuthProvider, rutaInicial, useAuth } from '@/features/acceso/Auth';
import type { Rol } from '@/features/acceso/Auth';
import { Acceso } from '@/features/acceso/Acceso';
import { CortesProvider } from '@/features/cortes/CortesContext';
import { ListaCortes } from '@/features/cortes/ListaCortes';
import { DetalleCorte } from '@/features/cortes/DetalleCorte';
import { FormularioCorte } from '@/features/cortes/FormularioCorte';
import { CargasDossierProvider, ChecklistDossier, DocumentosSig, DossierLayout, DossierProvider, PublicarDocumento } from '@/features/dossier';
import { Bitacora } from '@/features/dossier/Bitacora';
import { SeguimientoLayout } from '@/lib/seguimiento/consulta';
import { lazy, Suspense } from 'react';
import { ProyectoProvider } from '@/lib/api/Proyecto';

const EnsayosNdt = lazy(() => import('@/features/dossier/EnsayosNdt').then(m => ({ default: m.EnsayosNdt })));
const RegistrarEnsayoNdt = lazy(() => import('@/features/dossier/EnsayosNdt').then(m => ({ default: m.RegistrarEnsayoNdt })));
const AvanceDossier = lazy(() => import('@/features/dossier/AvanceDossier').then(m => ({ default: m.AvanceDossier })));
const Tablero = lazy(() => import('@/features/tablero/Tablero').then(m => ({ default: m.Tablero })));

/** Rutas de la aplicación. Cada módulo de `src/features` conecta aquí sus pantallas. */
export function App() {
  return <AuthProvider><Contenido /></AuthProvider>;
}

function Contenido() {
  const { usuario, cargando } = useAuth();
  if (cargando) return <main className="p-gutter-lg" role="status">Comprobando la sesión…</main>;
  return (
    <ProyectoProvider activo={Boolean(usuario)}>
    <ToastProvider>
      {/* Datos SST compartidos: lo que registra Coordinación SST se refleja en el selector del corte. */}
      <SstProvider>
        <CortesProvider>
        <DossierProvider>
        <CargasDossierProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <Suspense fallback={<main className="p-gutter-lg" role="status">Abriendo módulo de calidad…</main>}>
          <Routes>
            <Route path="acceso" element={<Acceso />} />
            <Route element={<Sesion />}>
            <Route index element={<Inicio />} />

            {/* HU-M09 · Personal SST */}
            <Route element={<Permiso roles={['sst']} />}>
            <Route path="sst" element={<SstLayout />}>
              <Route index element={<ListaPersonal />} />
              <Route path=":id" element={<FichaTrabajador />} />
              <Route element={<Permiso roles={['sst']} />}>
                <Route path=":id/cursos/nuevo" element={<RegistrarCurso />} />
                <Route path=":id/aptitud" element={<ActualizarAptitud />} />
              </Route>
            </Route>
            </Route>

            {/* HU-M10 · Personal del corte con bloqueo SST */}
            <Route element={<Permiso roles={['residente', 'director', 'calidad', 'gerencia']} />}>
            <Route path="cortes" element={<CortesLayout />}>
              <Route index element={<ListaCortes />} />
              <Route path=":id" element={<DetalleCorte />} />
              <Route element={<Permiso roles={['residente']} />}>
                <Route path="nuevo" element={<FormularioCorte />} />
                <Route path=":id/editar" element={<FormularioCorte />} />
              </Route>
            </Route>
            </Route>

            {/* HU-M05 y HU-M06 · Dossier de calidad: checklist y documentos del SIG */}
            <Route element={<Permiso roles={['residente', 'calidad', 'gerencia']} />}>
            <Route path="dossier" element={<DossierLayout />}>
              <Route index element={<ChecklistDossier />} />
              <Route path="ensayos" element={<EnsayosNdt />} />
              <Route path="documentos" element={<DocumentosSig />} />
              <Route element={<Permiso roles={['calidad', 'gerencia']} />}>
                <Route path="avance" element={<AvanceDossier />} />
              </Route>
              <Route element={<Permiso roles={['calidad']} />}>
                <Route path="ensayos/nuevo" element={<RegistrarEnsayoNdt />} />
                <Route path="documentos/publicar" element={<PublicarDocumento />} />
              </Route>
            </Route>
            </Route>

            {/* HU-M11 · Bitácora del registro y HU-M12 · Tablero del proyecto */}
            <Route element={<Permiso roles={['calidad']} />}>
              <Route element={<SeguimientoLayout />}><Route path="dossier/bitacora" element={<Bitacora />} /></Route>
            </Route>
            <Route element={<Permiso roles={['director', 'gerencia']} />}>
              <Route element={<SeguimientoLayout />}><Route path="dashboard" element={<Tablero />} /></Route>
            </Route>

            <Route path="muestra" element={<Muestra />} />
            <Route path="*" element={<Inicio />} />
            </Route>
          </Routes>
          </Suspense>
        </BrowserRouter>
        </CargasDossierProvider>
        </DossierProvider>
        </CortesProvider>
      </SstProvider>
    </ToastProvider>
    </ProyectoProvider>
  );
}

function Sesion() {
  const { usuario } = useAuth();
  return usuario ? <Outlet /> : <Navigate to="/acceso" replace />;
}
function Inicio() {
  const { usuario } = useAuth();
  return <Navigate to={usuario ? rutaInicial(usuario) : '/acceso'} replace />;
}
function Permiso({ roles }: { roles: Rol[] }) {
  const { usuario } = useAuth();
  return usuario && roles.includes(usuario.rol) ? <Outlet /> : <main className="p-gutter-lg"><Banner tone="warning" title="Este módulo no corresponde a tu perfil">
    Tu rol no tiene acceso a esta pantalla. <a className="underline" href={import.meta.env.BASE_URL}>Volver al inicio</a>
  </Banner></main>;
}
