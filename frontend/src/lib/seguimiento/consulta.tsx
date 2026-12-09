import { Button, Select } from '@/components';
import { LayoutPrototipo } from '@/LayoutPrototipo';
import { useProyecto } from '@/lib/api/Proyecto';
import { useSst } from '@/lib/sst/SstContext';

/** Bitácora (HU-M11) y tablero (HU-M12): consultas de solo lectura sobre el proyecto activo. */
export function SeguimientoLayout() {
  return <LayoutPrototipo mensajeSinSenal="Sin conexión. Ves la última consulta cargada; no se consultan datos nuevos." />;
}

/** Proyecto de la consulta y botón para volver a pedir los datos al servidor. */
export function ControlesConsulta({ cargando, onActualizar }: { cargando: boolean; onActualizar: () => void }) {
  const { proyecto, proyectos, elegir } = useProyecto();
  const { enLinea } = useSst();
  return (
    <div className="flex flex-col gap-gutter-md tablet:flex-row tablet:items-end">
      <Select label="Proyecto" className="min-w-0 flex-1" value={proyecto ? String(proyecto.id) : ''} placeholder={proyectos.length ? undefined : 'Sin proyectos asignados'}
        options={proyectos.map(p => ({ value: String(p.id), label: `${p.codigo} · ${p.nombre}` }))} onChange={e => elegir(Number(e.target.value))} />
      <Button variant="secondary" onClick={onActualizar} loading={cargando} loadingText="Consultando…" blocked={!enLinea} blockedReason="Necesitas conexión para actualizar.">Actualizar consulta</Button>
    </div>
  );
}
