import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Campo } from '../../components/Campo';
import { Icon } from '../../components/Icon';
import { useToast } from '../../components/ui';
import { registroUsuario } from '../../lib/analitica/rastreador';
import { armarAlerta, INTERESES, listarAlertasSimuladas, PAISES_REGISTRO, registrar, simularEnvio, TIPOS_ORGANIZACION, validarRegistro, type Alerta, type ErroresRegistro, type Registro as RegistroT } from '../../lib/registro';

const ORDEN: (keyof ErroresRegistro)[] = ['nombre', 'tipo', 'pais', 'intereses', 'correo', 'acepta'];
const ID: Record<string, string> = { nombre: 'rg-nombre', tipo: 'rg-tipo', pais: 'rg-pais', intereses: 'rg-intereses', correo: 'rg-correo', acepta: 'rg-acepta' };

export default function Registro() {
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState('');
  const [pais, setPais] = useState('');
  const [intereses, setIntereses] = useState<string[]>([]);
  const [correo, setCorreo] = useState('');
  const [acepta, setAcepta] = useState(false);
  const [intento, setIntento] = useState(false);
  const [hecho, setHecho] = useState<{ registro: RegistroT; alerta: Alerta } | null>(null);
  const [enviadas, setEnviadas] = useState(0);
  const titulo = useRef<HTMLHeadingElement>(null);
  const { toast, node } = useToast();

  const errores = validarRegistro({ nombre, tipo, pais, intereses, correo, acepta });
  const err = (k: keyof ErroresRegistro) => (intento ? errores[k] : undefined);
  useEffect(() => { if (hecho) titulo.current?.focus(); }, [hecho]);

  const alternar = (t: string) => setIntereses((l) => (l.includes(t) ? l.filter((x) => x !== t) : [...l, t]));

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setIntento(true);
    const r = registrar({ nombre, tipo, pais, intereses, correo, acepta });
    if (!r.ok) {
      const primero = ORDEN.find((k) => r.errores[k]);
      if (primero) setTimeout(() => { const el = document.getElementById(ID[primero]); (primero === 'intereses' ? el?.querySelector('input') : el)?.focus(); }, 30);
      return;
    }
    registroUsuario(r.registro.tipo); // la analítica cuenta el registro y su tipo, nunca el nombre ni el correo
    setHecho({ registro: r.registro, alerta: armarAlerta(r.registro) });
    setEnviadas(listarAlertasSimuladas().length);
  };

  if (hecho) {
    const { registro, alerta } = hecho;
    return (
      <div className="container" style={{ paddingTop: 24, maxWidth: 760 }}>
        <section className="card card-pad" aria-labelledby="rg-gracias" aria-live="polite">
          <h1 id="rg-gracias" tabIndex={-1} ref={titulo} style={{ fontSize: '1.6rem', marginTop: 0 }}>Quedaste registrado</h1>
          <p>Gracias, {registro.nombre}. Tu registro es <strong>{registro.id}</strong>. Registrarte es opcional: sin hacerlo puedes consultar todo.</p>
          <div className="notice notice-warn" role="note"><Icon name="info" /><span><strong>Simulación:</strong> en este prototipo no se envía ningún correo. Abajo ves cómo sería tu alerta.</span></div>
          <h2 style={{ fontSize: '1.1rem' }}>Así se vería tu alerta de oportunidades</h2>
          <div className="card card-pad" style={{ background: 'var(--surface-2)' }} aria-label="Vista previa de la alerta">
            <p className="small muted" style={{ margin: 0 }}>Para: {alerta.para}</p>
            <p style={{ margin: '4px 0 8px' }}><strong>Asunto:</strong> {alerta.asunto}</p>
            {alerta.cuerpo.map((l) => <p key={l} style={{ margin: '4px 0' }}>{l}</p>)}
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <button type="button" className="btn btn-primary" onClick={() => { simularEnvio(alerta); setEnviadas(listarAlertasSimuladas().length); toast('Alerta simulada: no se envió ningún correo.'); }}>Simular el envío de la alerta</button>
            <Link to="/oportunidades" className="btn btn-secondary">Ver las oportunidades</Link>
          </div>
          <p className="small muted" aria-live="polite">Alertas simuladas en este navegador: {enviadas}.</p>
        </section>
        {node}
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingTop: 24, maxWidth: 760 }}>
      <nav className="breadcrumb" aria-label="Ruta de navegación"><Link to="/">Inicio</Link> / Registro de interesados</nav>
      <h1>Registro de organizaciones y personas interesadas</h1>
      <p className="muted">Es opcional: sin registrarte puedes consultar toda la información. Si te registras, podrás recibir alertas cuando se abran oportunidades en los temas que elijas.</p>

      <form onSubmit={enviar} noValidate className="card card-pad stack" aria-label="Registro de interesados">
        <div className="form-grid">
          <div className="span-2"><Campo id="rg-nombre" label="Nombre de la organización o tu nombre" req error={err('nombre')}>
            <input className="input" autoComplete="organization" value={nombre} aria-invalid={!!err('nombre')} onChange={(e) => setNombre(e.target.value)} />
          </Campo></div>
          <Campo id="rg-tipo" label="Tipo de organización" req error={err('tipo')}>
            <select className="select" value={tipo} aria-invalid={!!err('tipo')} onChange={(e) => setTipo(e.target.value)}>
              <option value="">Selecciona…</option>
              {TIPOS_ORGANIZACION.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Campo>
          <Campo id="rg-pais" label="País" req error={err('pais')}>
            <select className="select" value={pais} aria-invalid={!!err('pais')} onChange={(e) => setPais(e.target.value)}>
              <option value="">Selecciona…</option>
              {PAISES_REGISTRO.map((p) => <option key={p.iso}>{p.nombre}</option>)}
            </select>
          </Campo>
        </div>

        <fieldset id="rg-intereses" className="field" style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }} aria-required="true" aria-invalid={!!err('intereses')} aria-describedby={err('intereses') ? 'rg-intereses-err' : 'rg-intereses-hint'}>
          <legend className="label" style={{ padding: 0 }}>Temas de interés <span className="req" aria-hidden="true">*</span></legend>
          <div className="row" style={{ gap: '4px 20px', flexWrap: 'wrap' }}>
            {INTERESES.map((t) => <label key={t} className="check"><input type="checkbox" checked={intereses.includes(t)} onChange={() => alternar(t)} />{t}</label>)}
          </div>
          {!err('intereses') && <span className="hint" id="rg-intereses-hint">Elige uno o varios: son los temas de las alertas.</span>}
          {err('intereses') && <span className="error" id="rg-intereses-err"><Icon name="alert" size={14} />{err('intereses')}</span>}
        </fieldset>

        <Campo id="rg-correo" label="Correo electrónico" req error={err('correo')} hint="Aquí recibirías las alertas. No lo compartimos con nadie.">
          <input type="email" className="input" autoComplete="email" value={correo} aria-invalid={!!err('correo')} onChange={(e) => setCorreo(e.target.value)} />
        </Campo>

        <div className="field">
          <label className="check">
            <input id="rg-acepta" type="checkbox" checked={acepta} aria-required="true" aria-invalid={!!err('acepta')} aria-describedby={err('acepta') ? 'rg-acepta-err' : 'rg-aviso'} onChange={(e) => setAcepta(e.target.checked)} />
            <span>Autorizo el tratamiento de mis datos para recibir alertas *</span>
          </label>
          <p className="small muted" id="rg-aviso" style={{ margin: '4px 0 0 28px' }}>
            Usaremos tu nombre, país, temas y correo solo para enviarte alertas de oportunidades y contar cuántas personas se registran (Ley 1581 de 2012). Puedes pedir la baja cuando quieras.
            <Link to="/acerca#datos"> Leer la política de tratamiento de datos</Link>.
          </p>
          {err('acepta') && <span className="error" id="rg-acepta-err" style={{ marginLeft: 28 }}><Icon name="alert" size={14} />{err('acepta')}</span>}
        </div>
        <div><button type="submit" className="btn btn-primary"><Icon name="check" size={18} /> Registrarme</button></div>
      </form>
      {node}
    </div>
  );
}
