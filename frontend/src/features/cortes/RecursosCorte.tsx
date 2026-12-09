import { Plus, Trash2 } from 'lucide-react';
import { Button, Select, TextField } from '@/components';
import { describirRecurso, type Recurso } from './modelo';

interface CatalogoRecurso { id: string; nombre: string; unidad: string }
interface Props {
  titulo: string; etiqueta: string; valorLabel: string; opciones: CatalogoRecurso[];
  filas: Recurso[]; onChange: (filas: Recurso[]) => void;
}

/** Filas de actividades o insumos del corte, elegidas del catálogo del proyecto. */
export function RecursosCorte({ titulo, etiqueta, valorLabel, opciones, filas, onChange }: Props) {
  function actualizar(index: number, patch: Partial<Recurso>) {
    onChange(filas.map((fila, position) => position === index ? { ...fila, ...patch } : fila));
  }
  function elegir(index: number, valor: string) {
    const item = opciones.find(opcion => opcion.id === valor);
    onChange(filas.map((fila, position) => position !== index ? fila : { id: valor, cantidad: fila.cantidad, nombre: item?.nombre, unidad: item?.unidad }));
  }
  function agregar() {
    const libre = opciones.find(opcion => !filas.some(fila => fila.id === opcion.id));
    if (libre) onChange([...filas, { id: libre.id, cantidad: '', nombre: libre.nombre, unidad: libre.unidad }]);
  }
  const nombre = etiqueta.toLowerCase();
  return <section className="card flex flex-col gap-gutter-md p-gutter-md">
    <div className="flex items-center justify-between gap-gutter-sm"><h2 className="text-headline-sm">{titulo}</h2>
      <Button variant="secondary" blocked={filas.length >= opciones.length} blockedReason={`Ya agregaste todas las opciones del catálogo de ${nombre}s.`}
        onClick={agregar} icon={<Plus className="h-4 w-4" />}>Agregar</Button></div>
    {!filas.length && <p className="text-body-md text-on-surface-muted">Sin registros en esta sección.</p>}
    {filas.map((fila, index) => {
      const unidad = describirRecurso(fila, opciones).unidad;
      const sufijo = unidad ? ` (${unidad})` : '';
      return <div className="flex flex-col gap-gutter-sm" key={index}>
        {/* Sin textos de ayuda bajo los campos: los tres controles comparten base y alto (48 px). */}
        <div className="demo-resource-row">
          <Select label={`${etiqueta} ${index + 1}`} value={fila.id} required
            options={opciones.filter(opcion => opcion.id === fila.id || !filas.some(otra => otra.id === opcion.id)).map(opcion => ({ value: opcion.id, label: `${opcion.nombre} (${opcion.unidad})` }))}
            onChange={event => elegir(index, event.target.value)} />
          <TextField aria-label={`${valorLabel} ${index + 1}${unidad ? `, en ${unidad}` : ''}`}
            label={<><span className="hidden tablet:inline">{valorLabel} {index + 1}{sufijo}</span><span className="tablet:hidden">Cantidad{sufijo}</span></>}
            type="number" required value={fila.cantidad} inputClassName="tabular-nums" inputMode="decimal" min="0.001" step="0.001"
            onChange={event => actualizar(index, { cantidad: event.target.value })} />
          <Button variant="ghost" aria-label={`Quitar ${nombre} ${index + 1}`} onClick={() => onChange(filas.filter((_, position) => index !== position))}><Trash2 className="h-4 w-4" /></Button>
        </div>
      </div>;
    })}
  </section>;
}
