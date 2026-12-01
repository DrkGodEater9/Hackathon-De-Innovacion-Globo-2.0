import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { GloboMark } from '../../components/Chrome';
import { Icon } from '../../components/Icon';
import { useStore } from '../../state/store';

export default function Ingresar() {
  const { usuario, ingresar } = useStore();
  const [tipo, setTipo] = useState('');
  const [doc, setDoc] = useState('');
  const [clave, setClave] = useState('');
  const completo = !!(tipo && doc.trim() && clave);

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
          <span>Prototipo sin validación de credenciales: escriba datos ficticios, nunca su contraseña real.</span>
        </div>

        <form className="stack" onSubmit={(e) => { e.preventDefault(); if (completo) ingresar(); }}>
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
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={!completo}>
            <Icon name="login" /> Entrar
          </button>
        </form>
      </div>
    </div>
  );
}
