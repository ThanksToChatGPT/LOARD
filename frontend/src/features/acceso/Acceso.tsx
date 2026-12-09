import { Building2, ArrowRight, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Banner, Button, TextField } from '@/components';
import { rutaInicial, useAuth } from './Auth';

/** HU-M01: inicio de sesión contra la API. Las credenciales solo viajan al servidor; no se guardan en el código. */
export function Acceso() {
  const { usuario, ingresar } = useAuth();
  const navigate = useNavigate();
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  if (usuario) return <Navigate to={rutaInicial(usuario)} replace />;

  async function entrar(event: FormEvent) {
    event.preventDefault();
    if (cargando) return;
    setError('');
    setCargando(true);
    try {
      const cuenta = await ingresar(correo, clave);
      navigate(rutaInicial(cuenta), { replace: true });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No fue posible iniciar sesión.');
      setClave('');
    } finally { setCargando(false); }
  }

  return <main className="demo-login">
    <section className="demo-login-brand sf-nav">
      <div className="flex items-center gap-gutter-sm text-title-lg"><Building2 className="h-7 w-7" />LOARD CONSTRUCCIONES S.A.S.</div>
      <div className="flex flex-col gap-gutter-lg"><p className="text-label-sm uppercase tracking-widest">Operaciones y calidad</p>
        <h1 className="text-display-lg-mobile tablet:text-display-lg">Cada avance de obra,<br />con trazabilidad.</h1>
        <p className="max-w-sm text-body-lg">Registra cantidades, horas e insumos, controla el personal SST y arma el dossier de calidad.</p>
      </div>
      <p className="flex items-center gap-gutter-sm text-body-sm"><ShieldCheck className="h-5 w-5" />Acceso por perfil · Sesión protegida</p>
    </section>
    <section className="demo-login-form"><form className="flex w-full max-w-md flex-col gap-gutter-lg" onSubmit={entrar}>
      <div><h2 className="text-headline-lg">Iniciar sesión</h2><p className="mt-gutter-sm text-body-md text-on-surface-muted">Ingresa con el correo y la contraseña de tu cuenta. Cada perfil ve solo los módulos de su rol.</p></div>
      <TextField label="Correo electrónico" type="email" autoComplete="username" required value={correo} onChange={event => setCorreo(event.target.value)} />
      <TextField label="Contraseña" type="password" autoComplete="current-password" required value={clave} onChange={event => setClave(event.target.value)} />
      {error && <Banner tone="error" title="No se pudo iniciar sesión">{error}</Banner>}
      <Button type="submit" size="field" fullWidth loading={cargando} loadingText="Ingresando…" icon={<ArrowRight className="h-4 w-4" />}>Ingresar</Button>
    </form></section>
  </main>;
}
