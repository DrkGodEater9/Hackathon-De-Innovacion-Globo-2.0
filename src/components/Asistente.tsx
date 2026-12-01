import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { responder, type Respuesta } from '../lib/asistente';
import { useStore } from '../state/store';
import { Icon } from './Icon';

type Mensaje = { de: 'yo'; texto: string } | { de: 'globo'; r: Respuesta };

const INICIO: Respuesta = responder('hola', { interacciones: [], conSesion: false });

function leerEnVozAlta(r: Respuesta) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const texto = [...r.texto, ...(r.datos ?? []).map(([k, v]) => `${k}: ${v}`)].join('. ');
  const u = new SpeechSynthesisUtterance(texto);
  u.lang = 'es-CO';
  window.speechSynthesis.speak(u);
}

function Burbuja({ r, onSugerencia, onEnlace }: { r: Respuesta; onSugerencia: (s: string) => void; onEnlace: () => void }) {
  return (
    <div className="bot-msg">
      {r.texto.map((t) => <p key={t}>{t}</p>)}
      {r.datos && r.datos.length > 0 && (
        <dl className="bot-data">
          {r.datos.map(([k, v]) => <div key={k + v}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      )}
      {r.filtros && r.filtros.length > 0 && (
        <div className="bot-filters" aria-label="Filtros que entendí">
          <span className="small muted">Filtros que entendí:</span>
          {r.filtros.map((f) => <span key={f} className="tag">{f}</span>)}
        </div>
      )}
      {r.enlaces && r.enlaces.length > 0 && (
        <div className="bot-links">
          {r.enlaces.map((e, k) => <Link key={e.to + k} to={e.to} className={`btn btn-sm ${k === 0 ? 'btn-primary' : 'btn-secondary'}`} style={k === 0 ? { color: '#fff' } : undefined} onClick={onEnlace}>{e.label}</Link>)}
        </div>
      )}
      {r.sugerencias && (
        <div className="bot-suggest">
          {r.sugerencias.map((s) => <button key={s} type="button" onClick={() => onSugerencia(s)}>{s}</button>)}
        </div>
      )}
      <div className="bot-foot">
        {r.fuente && <span className="small muted">Fuente: {r.fuente}</span>}
        {'speechSynthesis' in window && (
          <button type="button" className="facet-link" onClick={() => leerEnVozAlta(r)} aria-label="Escuchar la respuesta">Escuchar</button>
        )}
      </div>
    </div>
  );
}

/** Asistente de GLOBO: botón flotante disponible en todas las páginas. */
export function Asistente() {
  const { interacciones, usuario } = useStore();
  const [abierto, setAbierto] = useState(false);
  const [msgs, setMsgs] = useState<Mensaje[]>([{ de: 'globo', r: INICIO }]);
  const [texto, setTexto] = useState('');
  const fin = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => { fin.current?.scrollIntoView({ block: 'end' }); }, [msgs, abierto]);
  useEffect(() => {
    if (!abierto) return;
    input.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAbierto(false); boton.current?.focus(); } };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [abierto]);

  const enviar = (t: string) => {
    const p = t.trim();
    if (!p) return;
    const r = responder(p, { interacciones, conSesion: !!usuario });
    setMsgs((m) => [...m, { de: 'yo', texto: p }, { de: 'globo', r }]);
    setTexto('');
  };
  const alEnlace = () => { if (window.innerWidth < 640) setAbierto(false); };

  return (
    <>
      {!abierto && (
        <button ref={boton} type="button" className="bot-fab" onClick={() => setAbierto(true)} aria-haspopup="dialog">
          <Icon name="chat" size={20} /> <span>Pregúntale a GLOBO</span>
        </button>
      )}
      {abierto && (
        <section className="bot-panel" role="dialog" aria-modal="false" aria-labelledby="bot-title">
          <header className="bot-head">
            <div>
              <strong id="bot-title">Asistente GLOBO</strong>
              <span className="small">Responde con los datos del sistema</span>
            </div>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => { setMsgs([{ de: 'globo', r: INICIO }]); }} aria-label="Nueva conversación" title="Nueva conversación"><Icon name="refresh" size={18} /></button>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => { setAbierto(false); setTimeout(() => boton.current?.focus()); }} aria-label="Cerrar asistente"><Icon name="x" size={18} /></button>
          </header>
          <div className="bot-log" role="log" aria-live="polite">
            {msgs.map((m, i) => (m.de === 'yo'
              ? <div key={i} className="user-msg">{m.texto}</div>
              : <Burbuja key={i} r={m.r} onSugerencia={enviar} onEnlace={alEnlace} />))}
            <div ref={fin} />
          </div>
          <form className="bot-form" onSubmit={(e) => { e.preventDefault(); enviar(texto); }}>
            <label htmlFor="bot-q" className="sr-only">Escribe tu pregunta</label>
            <input ref={input} id="bot-q" className="input" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: interacciones con Japón en 2025" autoComplete="off" />
            <button type="submit" className="btn btn-primary btn-icon" aria-label="Enviar" disabled={!texto.trim()}><Icon name="send" size={18} /></button>
          </form>
          <p className="bot-note">Asistente simulado con reglas para el prototipo. No guarda la conversación ni datos personales.</p>
        </section>
      )}
    </>
  );
}
