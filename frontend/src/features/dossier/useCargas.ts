import { useCallback, useEffect, useRef, useState } from 'react';
import type { UploadStatus } from '@/components';

export interface Carga {
  /** Identifica a qué registro pertenece el archivo. Solo hay una carga por clave. */
  clave: string;
  archivo: File;
  estado: UploadStatus;
  error?: string;
}

interface Opciones {
  enLinea: boolean;
  /** Envía el archivo al servidor. Si falla, la carga queda en «error» con el mensaje del servidor. */
  alConfirmar?: (carga: Carga) => Promise<void>;
  /**
   * Formularios: el archivo solo se elige y queda «listo»; se envía junto con el formulario.
   * Sin esto, el archivo se envía al servidor y sale de la lista al terminar.
   */
  conservar?: boolean;
}

/**
 * Cargas de archivos (#7.2). Sin señal, los archivos esperan en cola y se envían solos al
 * recuperar la conexión (#8.3). Se envía un archivo a la vez.
 */
export function useCargas({ enLinea, alConfirmar, conservar = false }: Opciones) {
  const [cargas, setCargas] = useState<Carga[]>([]);
  const confirmar = useRef(alConfirmar);
  confirmar.current = alConfirmar;
  const enCurso = useRef<string | null>(null);
  // Avanza al terminar cada envío para que el siguiente archivo en cola salga aunque la lista no cambie.
  const [turno, setTurno] = useState(0);
  const cambiar = (clave: string, cambio: Partial<Carga>) =>
    setCargas(lista => lista.map((carga): Carga => (carga.clave === clave ? { ...carga, ...cambio } : carga)));

  const siguiente = conservar || !enLinea ? undefined : cargas.find(carga => carga.estado === 'queued');
  useEffect(() => {
    if (!siguiente || enCurso.current) return;
    const { clave } = siguiente;
    enCurso.current = clave;
    cambiar(clave, { estado: 'uploading' });
    Promise.resolve(confirmar.current?.(siguiente))
      .then(() => setCargas(lista => lista.filter(carga => carga.clave !== clave)))
      .catch((fallo: unknown) => cambiar(clave, { estado: 'error', error: fallo instanceof Error ? fallo.message : 'No se pudo cargar el archivo. Oprime «Reintentar».' }))
      .finally(() => { enCurso.current = null; setTurno(t => t + 1); });
  }, [siguiente, turno]);

  const iniciar = useCallback((clave: string, archivo: File) =>
    setCargas(lista => [...lista.filter(carga => carga.clave !== clave), { clave, archivo, estado: conservar ? 'done' : 'queued' }]), [conservar]);
  // Una carga en curso no se puede detener en el servidor: solo se quitan las que esperan o fallaron.
  const cancelar = useCallback((clave?: string) => setCargas(lista => (clave === undefined
    ? lista.filter(carga => carga.clave === enCurso.current)
    : lista.filter(carga => carga.clave !== clave || carga.clave === enCurso.current))), []);
  const reintentar = useCallback((clave: string) => cambiar(clave, { estado: 'queued', error: undefined }), []);

  return { cargas, iniciar, cancelar, reintentar };
}
