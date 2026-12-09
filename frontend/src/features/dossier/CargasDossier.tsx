import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useToast } from '@/components';
import { useAuth } from '@/features/acceso/Auth';
import { useSst } from '@/lib/sst/SstContext';
import { useDossier } from './DossierContext';
import { useCargas } from './useCargas';

type CargasApi = ReturnType<typeof useCargas>;
const Contexto = createContext<CargasApi | null>(null);

/**
 * HU-M06 · Cola de soportes en carga, una por requisito (la clave es el id del requisito).
 * Vive por encima de las pantallas: el archivo sigue subiendo, o esperando la señal,
 * aunque se cierre el panel del requisito o se cambie de módulo (#8.3).
 */
export function CargasDossierProvider({ children }: { children: ReactNode }) {
  const { usuario } = useAuth();
  const { cargar } = useDossier();
  const { enLinea } = useSst();
  const toast = useToast();
  const api = useCargas({
    enLinea,
    alConfirmar: async ({ clave, archivo }) => {
      const item = await cargar(clave, archivo);
      toast.show({ message: `Soporte cargado. «${item.nombre}» quedó en estado ${item.estado}.` });
    },
  });

  // Las cargas pertenecen a quien las inició: al cambiar de sesión se descartan.
  const { cancelar } = api;
  const cuenta = usuario?.id;
  useEffect(() => cancelar(), [cuenta, cancelar]);

  return <Contexto.Provider value={api}>{children}</Contexto.Provider>;
}

export function useCargasDossier() {
  const value = useContext(Contexto);
  if (!value) throw new Error('CargasDossierProvider es obligatorio.');
  return value;
}
