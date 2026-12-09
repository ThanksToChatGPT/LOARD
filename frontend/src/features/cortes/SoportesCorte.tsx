import { CircleAlert, CircleCheck, Download, Eye, FileText, Image as ImageIcon, Trash2 } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Banner, Button, Drawer, FileUpload, UploadItem, useToast, type UploadStatus } from '@/components';
import { useAuth } from '@/features/acceso/Auth';
import { formatoFechaHora } from '@/lib/formato';
import { useSst } from '@/lib/sst/SstContext';
import { useCortes } from './CortesContext';
import { guardarDescarga, descargar } from '@/lib/api/cliente';
import type { Corte } from './modelo';
import {
  esDuplicado, formatoTamano, motivoSinPermisoSoportes, resumenSoportes,
  soportesActivos, tipoSoporte, validarSoporte, type Soporte,
} from './soportes';

interface Subida {
  clave: string;
  archivo: File;
  estado: UploadStatus;
  error?: string;
}

/**
 * HU-M03 · Fotografías y PDF del corte.
 * El residente autor agrega y retira soportes mientras el corte no esté visado.
 * Los demás perfiles los consultan en el mismo lugar (criterio 5).
 * Sin señal, los archivos esperan en cola y se envían solos al volver la conexión.
 */
export function SoportesCorte({ corte }: { corte: Corte }) {
  const { usuario } = useAuth();
  const { soportes, errorSoportes, agregarSoporte, retirarSoporte } = useCortes();
  const { enLinea } = useSst();
  const toast = useToast();
  const tituloId = useId();
  const titulo = useRef<HTMLHeadingElement>(null);
  const [subidas, setSubidas] = useState<Subida[]>([]);
  const [ocultos, setOcultos] = useState<string[]>([]);
  const [recientes, setRecientes] = useState<string[]>([]);
  const [repetidos, setRepetidos] = useState<string[]>([]);
  const [abierto, setAbierto] = useState<Soporte | null>(null);

  const motivo = motivoSinPermisoSoportes(corte, usuario);
  const puedeModificar = motivo === null;
  const esAutor = usuario?.rol === 'residente' && corte.puedeEditar;
  const activos = soportesActivos(soportes, corte.id).filter(s => !ocultos.includes(s.id));

  // Envía al servidor los archivos en espera. La clave de cada archivo evita duplicados si se reintenta.
  const enviando = useRef(new Set<string>());
  useEffect(() => {
    if (!enLinea) {
      setSubidas(lista => lista.map((s): Subida => (s.estado === 'uploading' ? { ...s, estado: 'queued' } : s)));
      return;
    }
    for (const subida of subidas) {
      if (subida.estado !== 'queued' || enviando.current.has(subida.clave)) continue;
      enviando.current.add(subida.clave);
      setSubidas(lista => lista.map((s): Subida => (s.clave === subida.clave ? { ...s, estado: 'uploading' } : s)));
      agregarSoporte(corte, subida.archivo, subida.clave)
        .then(soporte => {
          setRecientes(ids => [...ids, soporte.id]);
          setSubidas(lista => lista.filter(s => s.clave !== subida.clave));
        })
        .catch((fallo: unknown) => {
          const mensaje = fallo instanceof Error ? fallo.message : 'No se pudo cargar el archivo. Oprime «Reintentar».';
          setSubidas(lista => lista.map((s): Subida => (s.clave === subida.clave ? { ...s, estado: 'error', error: mensaje } : s)));
        })
        .finally(() => enviando.current.delete(subida.clave));
    }
  }, [subidas, enLinea, agregarSoporte, corte]);

  // Aviso del navegador si se intenta salir con archivos sin enviar (#8.2).
  const pendientes = subidas.some(s => s.estado !== 'error');
  useEffect(() => {
    if (!pendientes) return;
    const avisar = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [pendientes]);

  function recibir(archivos: File[]) {
    const conocidos = [
      ...activos.map(s => ({ nombre: s.nombre, bytes: s.bytes })),
      ...subidas.map(s => ({ nombre: s.archivo.name, bytes: s.archivo.size })),
    ];
    const nuevos: Subida[] = [];
    const avisos: string[] = [];
    for (const archivo of archivos) {
      const invalido = validarSoporte(archivo);
      if (invalido) { avisos.push(`${invalido} No se cargó.`); continue; }
      if (esDuplicado(conocidos, archivo)) { avisos.push(`«${archivo.name}» ya está adjunto a este corte. No se volvió a cargar.`); continue; }
      conocidos.push({ nombre: archivo.name, bytes: archivo.size });
      nuevos.push({ clave: crypto.randomUUID(), archivo, estado: 'queued' });
    }
    setRepetidos(avisos);
    if (nuevos.length) setSubidas(lista => [...lista, ...nuevos]);
  }

  function cancelar(clave: string) {
    setSubidas(lista => lista.filter(s => s.clave !== clave || s.estado === 'uploading'));
  }

  function reintentar(clave: string) {
    setSubidas(lista => lista.map((s): Subida => (s.clave === clave ? { ...s, estado: 'queued', error: undefined } : s)));
  }

  function quitar(soporte: Soporte) {
    const mostrar = () => setOcultos(ids => ids.filter(id => id !== soporte.id));
    setOcultos(ids => [...ids, soporte.id]);
    titulo.current?.focus();
    toast.showUndo({
      message: `«${soporte.nombre}» se retiró del Corte #${corte.numero}.`,
      onCommit: () => {
        retirarSoporte(corte, soporte.id)
          .catch((fallo: unknown) => toast.show({ message: fallo instanceof Error ? fallo.message : 'No se pudo retirar el soporte. Intenta de nuevo.' }))
          .finally(mostrar);
      },
      onUndo: mostrar,
    });
  }

  const vacio = puedeModificar
    ? 'Este corte aún no tiene soportes. Agrega fotografías o PDF del periodo.'
    : esAutor ? 'Este corte no tiene soportes.' : 'El residente no adjuntó soportes en este corte.';

  return (
    <section aria-labelledby={tituloId} className="card flex flex-col gap-gutter-md p-gutter-md">
      <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
        <h2 id={tituloId} ref={titulo} tabIndex={-1} className="text-headline-sm">Soportes del corte</h2>
        <span className="text-body-md tabular-nums text-on-surface-muted">{resumenSoportes(activos)}</span>
      </div>
      {errorSoportes && <Banner tone="error">{errorSoportes}</Banner>}
      {esAutor && motivo && <Banner tone="info">{motivo}</Banner>}

      {activos.length > 0 ? (
        <ul className="flex flex-col gap-gutter-sm">
          {activos.map(soporte => (
            <ItemSoporte key={soporte.id} soporte={soporte} reciente={recientes.includes(soporte.id)} puedeQuitar={puedeModificar}
              onVer={() => setAbierto(soporte)} onQuitar={() => quitar(soporte)} />
          ))}
        </ul>
      ) : (
        <p className="text-body-md text-on-surface-muted">{vacio}</p>
      )}

      {puedeModificar && (
        <FileUpload label="Agregar fotografías o PDF" onFiles={recibir}>
          {subidas.length > 0 ? subidas.map(s => (
            <UploadItem key={s.clave} name={s.archivo.name} sizeBytes={s.archivo.size} status={s.estado}
              errorMessage={s.error} onCancel={() => cancelar(s.clave)} onRetry={() => reintentar(s.clave)} />
          )) : undefined}
        </FileUpload>
      )}
      {repetidos.length > 0 && (
        <ul role="alert" className="flex flex-col gap-gutter-xs">
          {repetidos.map(aviso => (
            <li key={aviso} className="flex items-start gap-gutter-xs text-body-sm text-warning">
              <CircleAlert aria-hidden="true" className="mt-px h-3.5 w-3.5 shrink-0" />
              <span>{aviso}</span>
            </li>
          ))}
        </ul>
      )}

      <VisorSoporte soporte={abierto} onClose={() => setAbierto(null)} />
    </section>
  );
}

function ItemSoporte({ soporte, reciente, puedeQuitar, onVer, onQuitar }: {
  soporte: Soporte; reciente: boolean; puedeQuitar: boolean; onVer: () => void; onQuitar: () => void;
}) {
  const foto = tipoSoporte(soporte) === 'foto';
  const Icono = foto ? ImageIcon : FileText;
  return (
    <li className="sf-container flex flex-col gap-gutter-sm rounded-md border border-outline-variant p-3 tablet:flex-row tablet:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-gutter-sm">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-outline-variant"><Icono aria-hidden="true" className="h-5 w-5 text-on-surface-muted" /></span>
        <div className="min-w-0">
          <p className="break-words text-title-md">{soporte.nombre}</p>
          <p className="text-body-sm tabular-nums text-on-surface-muted">
            {foto ? 'Fotografía' : 'PDF'} · {formatoTamano(soporte.bytes)} · {soporte.subidoPor} · {formatoFechaHora(new Date(soporte.fecha))}
            {soporte.version != null && ` · versión ${soporte.version}`}
          </p>
          {reciente && (
            <p role="status" className="flex items-center gap-gutter-xs text-body-sm text-success">
              <CircleCheck aria-hidden="true" className="h-4 w-4 shrink-0" />Archivo guardado en el servidor
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-gutter-sm">
        <Button variant="secondary" icon={<Eye className="h-4 w-4" />} aria-label={`Ver ${soporte.nombre}`} onClick={onVer}>Ver</Button>
        {puedeQuitar && <Button variant="ghost" icon={<Trash2 className="h-4 w-4" />} aria-label={`Quitar ${soporte.nombre}`} onClick={onQuitar}>Quitar</Button>}
      </div>
    </li>
  );
}

/**
 * Visor lateral desde 1024 px y de pantalla completa en móvil (#7.2). Al cerrar, el foco vuelve a «Ver».
 * El archivo se descarga con la sesión del usuario: los soportes no tienen enlaces públicos.
 */
function VisorSoporte({ soporte, onClose }: { soporte: Soporte | null; onClose: () => void }) {
  const ultimo = useRef(soporte);
  if (soporte) ultimo.current = soporte;
  const s = soporte ?? ultimo.current;
  const [url, setUrl] = useState<string>();
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (!soporte) return;
    let vigente = true;
    let creada: string | undefined;
    setUrl(undefined);
    setError('');
    descargar(soporte.ruta)
      .then(({ blob }) => { if (!vigente) return; creada = URL.createObjectURL(blob); setUrl(creada); })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : 'No se pudo abrir el archivo.'); });
    return () => { vigente = false; if (creada) URL.revokeObjectURL(creada); };
  }, [soporte]);
  return (
    <Drawer
      open={soporte != null}
      onClose={onClose}
      title={s?.nombre ?? ''}
      meta={s && <span className="tabular-nums">Cargado por {s.subidoPor} ({s.rol}) el {formatoFechaHora(new Date(s.fecha))} · {formatoTamano(s.bytes)}</span>}
      footer={s && <>
        <Button variant="secondary" icon={<Download className="h-4 w-4" />} loading={guardando} loadingText="Descargando…"
          onClick={() => { setGuardando(true); guardarDescarga(s.ruta, s.nombre).catch((e: unknown) => setError(e instanceof Error ? e.message : 'No se pudo descargar.')).finally(() => setGuardando(false)); }}>Descargar</Button>
        <Button onClick={onClose}>Cerrar visor</Button>
      </>}
    >
      {s && (error ? <Banner tone="error" title="No se pudo abrir el archivo">{error}</Banner>
        : !url ? <p role="status" className="text-body-md text-on-surface-muted">Abriendo el archivo…</p>
        : tipoSoporte(s) === 'foto'
          ? <img src={url} alt={`Fotografía del corte: ${s.nombre}`} className="mx-auto max-w-full rounded-md border border-outline-variant" />
          : <iframe title={`Documento del corte: ${s.nombre}`} src={url} className="h-[70vh] w-full rounded-md border border-outline-variant" />)}
    </Drawer>
  );
}
