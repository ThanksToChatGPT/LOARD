import { LayoutPrototipo } from '@/LayoutPrototipo';

/** Pantallas de cortes de obra: registro del residente, visado del director y consulta de calidad y gerencia. */
export function CortesLayout() {
  return (
    <LayoutPrototipo
      mensajeSinSenal="Sin conexión. Ves los últimos cortes cargados; guardar, visar o adjuntar soportes requiere señal. El borrador del formulario queda en este navegador."
    />
  );
}
