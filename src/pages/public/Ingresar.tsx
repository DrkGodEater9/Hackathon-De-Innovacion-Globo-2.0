import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { GloboMark } from '../../components/Chrome';
import { Icon } from '../../components/Icon';
import { apiRemota, llamarApi } from '../../lib/apiCliente';
import { CUENTAS, verificarCredenciales } from '../../lib/autenticacion';
import { ROLES, type Usuario } from '../../data/types';
import { USUARIOS_DEMO } from '../../data/seed';
import { useStore } from '../../state/store';

export default function Ingresar() {
  const { usuario, ingresar } = useStore();
  const [tipo, setTipo] = useState('');
  const [doc, setDoc] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [verificando, setVerificando] = useState(false);
  const [ventana, setVentana] = useState(true);
  const completo = !!(tipo && doc.trim() && clave);

  const enviar = async () => {
    if (!completo || verificando) return;
    setVerificando(true);
    setError('');
    const invalido = 'Los datos no coinciden con ninguna cuenta activa. Revisa el tipo y número de documento y la contraseña.';
    try {
      if (apiRemota) {
        // Con backend, la validación la hace el servidor y devuelve un token firmado que se adjunta a cada petición.
        const { estado, datos } = await llamarApi({ accion: 'login', tipoDocumento: tipo, documento: doc.trim(), clave }, 20_000);
        if (estado === 200 && typeof datos.token === 'string' && datos.usuario) ingresar(datos.usuario as Usuario, datos.token, Number(datos.exp));
        else setError(estado === 429 && typeof datos.mensaje === 'string' ? datos.mensaje : estado >= 500 ? 'El servidor no pudo atender el ingreso. Inténtalo de nuevo en un momento.' : invalido);
      } else {
        const u = await verificarCredenciales(tipo, doc, clave);
        if (u) ingresar(u);
        else setError(invalido);
      }
    } catch {
      setError('No pude conectarme con el servidor. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setVerificando(false);
    }
  };

  // Al iniciar sesión se vuelve al mismo dashboard
  if (usuario) return <Navigate to="/" replace />;

  return (
    <div className="container" style={{ paddingTop: 40, maxWidth: 480 }}>
      <div className="card card-pad">
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <GloboMark size={56} />
          <h1 style={{ fontSize: '1.6rem', marginTop: 8 }}>Iniciar sesión</h1>
        </div>

        <div className="notice notice-info" style={{ marginBottom: 20 }}>
          <Icon name="info" />
          <span>Prototipo con dos cuentas de demostración (abajo). No escriba nunca su contraseña real.</span>
        </div>

        <form className="stack" onSubmit={(e) => { e.preventDefault(); void enviar(); }} noValidate>
          <div className="field">
            <label htmlFor="tipo-doc">Tipo de documento *</label>
            <select id="tipo-doc" className="select" required value={tipo} onChange={(e) => setTipo(e.target.value)}>
              <option value="">Seleccione</option>
              <option>Cédula de ciudadanía</option>
              <option>Cédula de extranjería</option>
              <option>Pasaporte</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="num-doc">No. de documento *</label>
            <input id="num-doc" className="input" required autoComplete="off" value={doc} onChange={(e) => setDoc(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="clave">Contraseña *</label>
            <input id="clave" className="input" type="password" required autoComplete="off" value={clave} onChange={(e) => setClave(e.target.value)} />
          </div>
          <p className="small muted">Los campos marcados con (*) son obligatorios.</p>
          {error && <div className="notice notice-err" role="alert"><Icon name="alert" /><span>{error}</span></div>}
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={!completo || verificando}>
            <Icon name="login" /> {verificando ? 'Verificando…' : 'Entrar'}
          </button>
        </form>

      </div>
      <aside className="card card-pad demo-cuentas" aria-label="Cuentas de demostración">
        <div className="demo-cuentas-head">
          <h2>Cuentas de demostración</h2>
          <button type="button" className="btn btn-ghost btn-sm" aria-expanded={ventana} onClick={() => setVentana(!ventana)}>{ventana ? 'Ocultar' : 'Mostrar'}</button>
        </div>
        {ventana && (
          <ul>
            {CUENTAS.map((c) => {
              const u = USUARIOS_DEMO.find((x) => x.id === c.usuarioId)!;
              return (
                <li key={c.usuarioId}>
                  <strong>{ROLES[u.rol].nombre}</strong>
                  <div className="muted">{ROLES[u.rol].descripcion}</div>
                  <div style={{ marginTop: 6 }}>Documento: <code>{c.documento}</code></div>
                  <div>Contraseña: <code>{c.claveDemo}</code></div>
                  <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={() => { setTipo(c.tipoDocumento); setDoc(c.documento); setClave(c.claveDemo); setError(''); }}>Rellenar el formulario</button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>
    </div>
  );
}
