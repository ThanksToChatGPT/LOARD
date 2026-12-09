import { LayoutPrototipo } from '@/LayoutPrototipo';

/** Pantallas de HU-M09, vistas por Coordinación SST. */
export function SstLayout() {
  return (
    <LayoutPrototipo
      mensajeSinSenal="Sin conexión. Ves los últimos datos SST cargados; registrar cursos o aptitudes requiere señal."
    />
  );
}
