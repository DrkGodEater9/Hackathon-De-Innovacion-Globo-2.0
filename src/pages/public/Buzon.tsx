import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Campo } from '../../components/Campo';
import { Icon } from '../../components/Icon';
import { sugerencia as medirSugerencia } from '../../lib/analitica/rastreador';
import { enviarSugerencia, ErroresSugerencia, MAX_ENVIOS_SESION, MAX_MENSAJE, MIN_MENSAJE, TIPOS_SUGERENCIA, validarSugerencia, type Sugerencia } from '../../lib/buzon';

const ORDEN: (keyof ErroresSugerencia)[] = ['tipo', 'mensaje', 'correo', 'acepta'];
const ID: Record<string, string> = { tipo: 'bz-tipo', mensaje: 'bz-mensaje', correo: 'bz-correo', acepta: 'bz-acepta' };

export default function Buzon() {
  const [tipo, setTipo] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [correo, setCorreo] = useState('');
  const [acepta, setAcepta] = useState(false);
  const [trampa, setTrampa] = useState('');
  const [intento, setIntento] = useState(false);
  const [limite, setLimite] = useState(false);
  const [enviada, setEnviada] = useState<Sugerencia | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);

  const errores = validarSugerencia({ tipo, mensaje, correo, acepta });
  const err = (k: keyof ErroresSugerencia) => (intento ? errores[k] : undefined);

  useEffect(() => { if (enviada) titulo.current?.focus(); }, [enviada]);

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setIntento(true);
    setLimite(false);
    const r = enviarSugerencia({ tipo, mensaje, correo, acepta, trampa });
    if (!r.ok && r.motivo === 'invalido') {
      const primero = ORDEN.find((k) => r.errores[k]);
      if (primero) setTimeout(() => document.getElementById(ID[primero])?.focus(), 30);
      return;
    }
    if (!r.ok) { setLimite(true); return; }
    // La analítica solo cuenta que llegó un mensaje y de qué tipo: nunca su texto ni el correo.
    if (!('descartada' in r && r.descartada)) medirSugerencia(r.sugerencia.tipo);
    setEnviada(r.sugerencia);
  };

  const otro = () => { setEnviada(null); setTipo(''); setMensaje(''); setCorreo(''); setAcepta(false); setIntento(false); };

  if (enviada) {
    return (
      <div className="container" style={{ paddingTop: 24, maxWidth: 760 }}>
        <section className="card card-pad" role="status" aria-live="polite" aria-labelledby="bz-gracias">
          <h1 id="bz-gracias" tabIndex={-1} ref={titulo} style={{ fontSize: '1.6rem', marginTop: 0 }}>Recibimos tu mensaje</h1>
          <p>Gracias por escribirnos. Tu número de radicado es <strong style={{ fontSize: '1.2rem' }}>{enviada.radicado}</strong>.</p>
          <p className="small muted">Es un número de radicado de demostración: en este prototipo el mensaje se guarda solo en tu navegador y no llega a ninguna persona de la Consejería. En producción recibirías una respuesta por el canal que indiques.</p>
          <dl className="dl">
            <div><dt>Tipo</dt><dd>{enviada.tipo}</dd></div>
            <div><dt>Correo de respuesta</dt><dd>{enviada.correo ?? 'No indicaste uno'}</dd></div>
          </dl>
          <button type="button" className="btn btn-secondary" onClick={otro}>Enviar otro mensaje</button>
        </section>
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingTop: 24, maxWidth: 760 }}>
      <nav className="breadcrumb" aria-label="Ruta de navegación"><Link to="/">Inicio</Link> / Buzón de sugerencias</nav>
      <h1>Buzón de sugerencias</h1>
      <p className="muted">Cuéntanos cómo mejorar GLOBO, avísanos de un dato que parezca incorrecto o pide información. No necesitas iniciar sesión ni dar tu correo.</p>

      <form onSubmit={enviar} noValidate className="card card-pad stack" aria-label="Enviar un mensaje al buzón">
        {limite && <div className="notice notice-warn" role="alert"><Icon name="alert" /><span>Ya enviaste {MAX_ENVIOS_SESION} mensajes en la última hora. Para evitar el correo no deseado, espera un rato antes de enviar otro.</span></div>}
        <div className="form-grid">
          <Campo id="bz-tipo" label="Tipo de mensaje" req error={err('tipo')}>
            <select className="select" value={tipo} aria-invalid={!!err('tipo')} onChange={(e) => setTipo(e.target.value)}>
              <option value="">Selecciona…</option>
              {TIPOS_SUGERENCIA.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Campo>
          <div className="span-2">
            <Campo id="bz-mensaje" label="Mensaje" req error={err('mensaje')} hint={`Entre ${MIN_MENSAJE} y ${MAX_MENSAJE} caracteres. No escribas datos sensibles. ${mensaje.length} / ${MAX_MENSAJE}`}>
              <textarea className="textarea" rows={6} maxLength={MAX_MENSAJE + 200} value={mensaje} aria-invalid={!!err('mensaje')} onChange={(e) => setMensaje(e.target.value)} />
            </Campo>
          </div>
          <div className="span-2">
            <Campo id="bz-correo" label="Correo electrónico (opcional)" error={err('correo')} hint="Solo si quieres que te respondamos. Sin correo, el mensaje se recibe igual.">
              <input type="email" className="input" autoComplete="email" value={correo} aria-invalid={!!err('correo')} onChange={(e) => setCorreo(e.target.value)} />
            </Campo>
          </div>
        </div>

        {/* Campo trampa contra el correo no deseado: las personas no lo ven ni lo llenan (los robots sí). */}
        <div className="trampa" aria-hidden="true">
          <label>No llenar este campo<input type="text" name="sitio_web" tabIndex={-1} autoComplete="off" value={trampa} onChange={(e) => setTrampa(e.target.value)} /></label>
        </div>

        <div className="field">
          <label className="check">
            <input id="bz-acepta" type="checkbox" checked={acepta} aria-required="true" aria-invalid={!!err('acepta')} aria-describedby={err('acepta') ? 'bz-acepta-err' : 'bz-aviso'} onChange={(e) => setAcepta(e.target.checked)} />
            <span>He leído y acepto el aviso de privacidad *</span>
          </label>
          <p className="small muted" id="bz-aviso" style={{ margin: '4px 0 0 28px' }}>
            Usaremos tu mensaje (y tu correo, si lo das) solo para responderte y mejorar GLOBO, conforme a la Ley 1581 de 2012. Puedes pedir que lo borremos escribiendo de nuevo por este buzón.
            <Link to="/acerca#datos"> Leer la política de tratamiento de datos</Link>.
          </p>
          {err('acepta') && <span className="error" id="bz-acepta-err" style={{ marginLeft: 28 }}><Icon name="alert" size={14} />{err('acepta')}</span>}
        </div>
        <div><button type="submit" className="btn btn-primary"><Icon name="send" size={18} /> Enviar mensaje</button></div>
      </form>
    </div>
  );
}
