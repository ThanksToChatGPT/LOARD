import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Banner, Button, DateField, FileUpload, PageHeader, Select, StatusBadge, TextField, UploadItem } from '@/components';
import { useAuth } from '@/features/acceso/Auth';
import { HOY_SST } from '@/lib/sst/fechas';
import { useSst } from '@/lib/sst/SstContext';
import { formatoFecha, formatoFechaHora } from '@/lib/formato';
import { DetalleItem } from './DetalleItem';
import { useDossier } from './DossierContext';
import { PestanasDossier } from './DossierLayout';
import { TIPOS_NDT, validarEnsayo, validarPdf, type DatosEnsayo } from './modelo';

export function EnsayosNdt() {
  const { dossier, error, cargando } = useDossier();
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [busqueda, setBusqueda] = useState('');
  const [itemId, setItemId] = useState<string | null>(null);
  const ensayos = dossier.ensayos.filter(e => `${e.junta} ${e.informe} ${e.laboratorio}`.toLowerCase().includes(busqueda.toLowerCase()));
  return <div className="grid-page gap-y-gutter-lg">
    <PestanasDossier />
    <PageHeader className="col-span-full" title="Ensayos no destructivos" description="Reportes de laboratorio vinculados a juntas soldadas y a la Carpeta 4."
      actions={usuario?.rol === 'calidad' && <Button onClick={() => navigate('/dossier/ensayos/nuevo')}>Registrar ensayo NDT</Button>} />
    {error && <div className="col-span-full"><Banner tone="error">{error}</Banner></div>}
    {cargando && <p role="status" className="col-span-full text-body-md text-on-surface-muted">Consultando los ensayos del proyecto…</p>}
    {location.state?.ensayoRegistrado && <div className="col-span-full"><Banner tone="success" title="Ensayo registrado">El reporte está vinculado a la Carpeta 4 y disponible para revisión documental.</Banner></div>}
    <TextField className="col-span-full" label="Buscar por junta, informe o laboratorio" type="search" value={busqueda} onChange={e => setBusqueda(e.target.value)} />
    <div className="col-span-full flex flex-col gap-gutter-md">
      {!ensayos.length && <section className="card p-gutter-lg"><h2 className="text-title-lg">{busqueda ? 'Sin coincidencias' : 'Aún no hay ensayos registrados'}</h2><p className="mt-gutter-sm text-body-md">{busqueda ? 'Prueba con otra junta, informe o laboratorio.' : 'Calidad puede registrar el primer reporte PDF. El soporte quedará disponible para revisión en la checklist.'}</p></section>}
      {ensayos.map(ensayo => {
        const item = dossier.items.find(i => i.id === ensayo.itemId);
        return <article key={ensayo.id} className="card flex flex-col gap-gutter-md p-gutter-md tablet:flex-row tablet:items-center">
          <div className="min-w-0 flex-1 break-words"><h2 className="text-title-lg">Junta {ensayo.junta}{ensayo.informe ? ` · ${ensayo.informe}` : ' · Informe sin número'}</h2>
            <p className="text-body-md">{[ensayo.tipo, ensayo.laboratorio].filter(Boolean).join(' · ')}</p>
            <p className="text-body-sm text-on-surface-muted">Ensayado: {ensayo.fechaEnsayo ? formatoFecha(ensayo.fechaEnsayo) : 'sin fecha'} · Registrado por {ensayo.registradoPor} · {formatoFechaHora(new Date(ensayo.fechaRegistro))}</p>
            <p className={`text-body-md ${ensayo.resultado === 'No conforme' ? 'text-error' : 'text-success'}`}>Resultado del laboratorio: {ensayo.resultado}</p>
            {ensayo.resultado === 'No conforme' && <p className="text-body-sm">Requiere tratamiento de la junta. Validar el documento no habilita la soldadura.</p>}
          </div>
          {item && !item.retirado ? <><StatusBadge estado={item.estado} /><Button variant="secondary" onClick={() => setItemId(item.id)}>Ver reporte y requisito</Button></> : <p className="text-warning">Requisito retirado · registro conservado</p>}
        </article>;
      })}
    </div>
    <DetalleItem item={dossier.items.find(i => i.id === itemId && !i.retirado) ?? null} onClose={() => setItemId(null)} />
  </div>;
}

const VACIO: DatosEnsayo = { juntaId: '', laboratorio: '', informe: '', tipo: '', fechaEnsayo: HOY_SST, resultado: 'Conforme' };
function leerBorrador(clave: string): DatosEnsayo | null {
  const raw = localStorage.getItem(clave);
  if (!raw) return null;
  const b: unknown = JSON.parse(raw);
  if (typeof b !== 'object' || !b || !Object.keys(VACIO).every(k => typeof (b as Record<string, unknown>)[k] === 'string')) {
    throw new Error('El borrador NDT no se pudo leer. Descártalo para empezar de nuevo.');
  }
  return b as DatosEnsayo;
}

export function RegistrarEnsayoNdt() {
  const { usuario } = useAuth();
  const { dossier, error: errorDossier, registrarNdt } = useDossier();
  const { enLinea } = useSst();
  const navigate = useNavigate();
  // El borrador queda en este navegador por cuenta: el PDF no se guarda, se elige de nuevo.
  const clave = `loard_borrador_ndt_${usuario?.id ?? 'anonimo'}`;
  const [inicial] = useState(() => {
    try { return { borrador: leerBorrador(clave), error: '' }; }
    catch (e) { return { borrador: null, error: e instanceof Error ? e.message : 'No se pudo recuperar el borrador.' }; }
  });
  const [datos, setDatos] = useState<DatosEnsayo>(inicial.borrador ?? VACIO);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [error, setError] = useState(inicial.error);
  const [estado, setEstado] = useState(inicial.borrador ? 'Borrador recuperado. Vuelve a seleccionar el reporte PDF.' : '');
  const [guardando, setGuardando] = useState(false);
  const [descartado, setDescartado] = useState(false);
  const dañado = Boolean(inicial.error) && !descartado;
  function cambiar(campo: keyof DatosEnsayo, valor: string) {
    const siguientes = { ...datos, [campo]: valor };
    setDatos(siguientes);
    if (dañado) return;
    try { localStorage.setItem(clave, JSON.stringify(siguientes)); setEstado('Borrador guardado en este navegador. El PDF debe seleccionarse de nuevo si sales.'); }
    catch { setEstado('No se pudo guardar el borrador. Conserva esta pantalla abierta.'); }
  }
  async function guardar() {
    if (guardando || !enLinea || errorDossier || dañado) return;
    const rechazo = validarEnsayo(datos, archivo, dossier);
    setError(rechazo ?? '');
    if (rechazo || !archivo) return;
    setGuardando(true);
    try {
      const ensayo = await registrarNdt(datos, archivo);
      try { localStorage.removeItem(clave); } catch { /* El registro ya se guardó. */ }
      navigate('/dossier/ensayos', { state: { ensayoRegistrado: ensayo.id } });
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar. Tus datos se conservan; intenta de nuevo.'); }
    finally { setGuardando(false); }
  }
  function descartar() {
    try { localStorage.removeItem(clave); } catch { /* Sin almacenamiento: igual se limpia la pantalla. */ }
    setDatos(VACIO); setArchivo(null); setDescartado(true); setEstado('Borrador descartado.'); setError('');
  }
  return <div className="grid-page gap-y-gutter-lg">
    <PestanasDossier />
    <PageHeader className="col-span-full" title="Registrar ensayo NDT" description="Cada informe se conserva por separado y crea un requisito de revisión en la Carpeta 4." />
    {!dossier.juntas.length && <div className="col-span-full"><Banner tone="warning" title="Sin juntas soldadas">El proyecto aún no tiene juntas registradas. Pide al administrador que las cargue antes de registrar ensayos.</Banner></div>}
    <form className="card col-span-full flex flex-col gap-gutter-lg p-gutter-md" noValidate onSubmit={e => { e.preventDefault(); void guardar(); }}>
      {(error || errorDossier) && <Banner tone="error" title="Revisa el registro">{error || errorDossier}</Banner>}
      {estado && <p role="status" className="text-body-sm text-on-surface-muted">{estado}</p>}
      <fieldset disabled={guardando} className="grid min-w-0 gap-gutter-md tablet:grid-cols-2">
        <legend className="mb-gutter-md text-title-lg">Informe del laboratorio</legend>
        <Select label="Junta soldada" required value={datos.juntaId} placeholder="Selecciona una junta"
          options={dossier.juntas.map(j => ({ value: j.id, label: j.descripcion ? `${j.codigo} · ${j.descripcion}` : j.codigo }))} onChange={e => cambiar('juntaId', e.target.value)} />
        <Select label="Tipo de ensayo" required value={datos.tipo} placeholder="Selecciona el método" options={TIPOS_NDT.map(t => ({ value: t, label: t }))} onChange={e => cambiar('tipo', e.target.value)} />
        <TextField label="Laboratorio" required maxLength={160} value={datos.laboratorio} onChange={e => cambiar('laboratorio', e.target.value)} />
        <TextField label="Número de informe" required maxLength={80} value={datos.informe} onChange={e => cambiar('informe', e.target.value)} />
        <DateField label="Fecha del ensayo" required max={HOY_SST} value={datos.fechaEnsayo} onChange={e => cambiar('fechaEnsayo', e.target.value)} />
        <Select label="Resultado del laboratorio" required value={datos.resultado} hint="Conforme es el resultado del ensayo. El PDF debe ser revisado por Calidad; este resultado no lo valida automáticamente." options={['Conforme', 'No conforme'].map(r => ({ value: r, label: r }))} onChange={e => cambiar('resultado', e.target.value)} />
        <FileUpload className="tablet:col-span-2" label="Reporte PDF del laboratorio" hint="PDF original, máximo 15 MB. Obligatorio para registrar el ensayo." multiple={false}
          onFiles={([f]) => { const motivo = validarPdf(f); setError(motivo ?? ''); if (!motivo) setArchivo(f); }}>
          {archivo && <ul><UploadItem name={archivo.name} sizeBytes={archivo.size} status={guardando ? 'uploading' : 'done'} onCancel={() => setArchivo(null)} /></ul>}
        </FileUpload>
      </fieldset>
      <div className="flex flex-wrap gap-gutter-md">
        <Button type="submit" loading={guardando} loadingText="Registrando…" blocked={!enLinea || !!errorDossier || dañado}
          blockedReason={!enLinea ? 'Recupera la conexión para registrar. El borrador se conserva.' : dañado ? 'Descarta el borrador dañado antes de registrar.' : 'No se pudo cargar el dossier. Actualiza la página.'}>Registrar y vincular ensayo</Button>
        <Button variant="secondary" onClick={() => navigate('/dossier/ensayos')}>Volver a ensayos</Button>
        <Button variant="ghost" blocked={guardando} onClick={descartar}>Descartar borrador</Button>
      </div>
    </form>
  </div>;
}
