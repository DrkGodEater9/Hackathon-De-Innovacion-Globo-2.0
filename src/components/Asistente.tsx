import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { Senal } from '../data/radar';
import { preguntaAsistente } from '../lib/analitica/rastreador';
import { responder, type Respuesta } from '../lib/asistente';
import { iaConfigurada, preguntar } from '../lib/chatCliente';
import type { ContextoPagina, MensajeHistorial, Tarjeta } from '../lib/chatTipos';
import { fecha, num } from '../lib/format';
import { NIVELES } from '../lib/relacionamiento';
import { useStore } from '../state/store';
import { Icon } from './Icon';
import { MeInteresa } from './MeInteresa';
import { SenalChip } from './radar';

type Mensaje = { de: 'yo'; texto: string } | { de: 'globo'; r: Respuesta };

const INICIO: Respuesta = responder('hola', { interacciones: [], conSesion: false });
const CON_IA = iaConfigurada();

function leerEnVozAlta(r: Respuesta) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const texto = [...r.texto.map((t) => t.replace(/^- /, '')), ...(r.datos ?? []).map(([k, v]) => `${k}: ${v}`)].join('. ');
  const u = new SpeechSynthesisUtterance(texto);
  u.lang = 'es-CO';
  window.speechSynthesis.speak(u);
}

/** Párrafos y viñetas ("- ") del texto de la respuesta. */
function Texto({ lineas }: { lineas: string[] }) {
  const bloques: (string | string[])[] = [];
  for (const l of lineas) {
    if (l.startsWith('- ')) {
      const ult = bloques[bloques.length - 1];
      if (Array.isArray(ult)) ult.push(l.slice(2));
      else bloques.push([l.slice(2)]);
    } else bloques.push(l);
  }
  return (
    <>
      {bloques.map((b, i) => (Array.isArray(b)
        ? <ul key={i} className="bot-list">{b.map((x, k) => <li key={k}>{x}</li>)}</ul>
        : <p key={i}>{b}</p>))}
    </>
  );
}

const claseNivel = (label: string) => Object.values(NIVELES).find((n) => n.label === label)?.cls ?? 'chip-neutral';

function TarjetaChat({ t, onEnlace }: { t: Tarjeta; onEnlace: () => void }) {
  switch (t.tipo) {
    case 'oportunidad':
      return (
        <article className="bot-card">
          <div className="bot-card-top">
            <span className={`chip ${t.estado === 'Cerrada' ? 'chip-neutral' : t.estado === 'Por cerrar' ? 'chip-draft' : 'chip-ok'}`}>{t.estado}</span>
            <span className="small muted">{t.tipoOferta}</span>
          </div>
          <h4>{t.titulo}</h4>
          <p className="small muted">
            {t.oferente && <>{t.oferente} · </>}
            {t.dias >= 0 ? `Cierra el ${fecha(t.cierre)} (${t.dias === 0 ? 'hoy' : `en ${num(t.dias)} ${t.dias === 1 ? 'día' : 'días'}`})` : `Cerró el ${fecha(t.cierre)}`}
          </p>
          {(t.nivel.length > 0 || t.financiacion !== 'No informa') && (
            <div className="bot-card-tags">
              {t.nivel.map((n) => <span key={n} className="tag">{n}</span>)}
              {t.financiacion !== 'No informa' && <span className="tag">{t.financiacion}</span>}
              {t.modalidad !== 'No indica' && <span className="tag">{t.modalidad}</span>}
            </div>
          )}
          <a href={t.url} target="_blank" rel="noreferrer" className="bot-card-link">Ver convocatoria oficial <Icon name="external" size={14} /><span className="sr-only">(abre en una pestaña nueva)</span></a>
          {t.interes && <MeInteresa clave={t.interes.clave} esAliado={t.interes.esAliado} titulo={t.titulo} tipo="oferta" />}
        </article>
      );
    case 'hallazgo':
      return (
        <article className="bot-card">
          <div className="bot-card-top">
            <span className="tag">{t.tipoHallazgo}</span>
            <span className="small muted">Relevancia {num(t.relevancia)}{t.intereses > 0 && ` · ${num(t.intereses)} interesados`}</span>
          </div>
          <h4>{t.titulo}</h4>
          <p className="small muted">
            {t.organizacion}{t.esAliado ? ' · aliado de Bogotá' : ''}
            {t.cierre && <> · {t.dias !== null && t.dias >= 0 ? `cierra el ${fecha(t.cierre)}` : `cerró el ${fecha(t.cierre)}`}</>}
          </p>
          {(t.programas.length > 0 || t.metas.length > 0) && (
            <div className="bot-card-tags">
              {t.programas.slice(0, 2).map((p) => <span key={p} className="tag">Programa {p}</span>)}
              {t.metas.map((m) => <span key={m} className="tag">Meta {m}</span>)}
            </div>
          )}
          <a href={t.url} target="_blank" rel="noreferrer" className="bot-card-link">Fuente oficial: {t.fuente} <Icon name="external" size={14} /><span className="sr-only">(abre en una pestaña nueva)</span></a>
          <MeInteresa clave={t.clave} esAliado={t.esAliado} titulo={t.titulo} tipo={t.tipoHallazgo === 'Noticia' ? 'noticia' : 'oferta'} />
          {t.confirmarInteres && <p className="bot-card-note">Confirma tu interés con el botón: el asistente no lo registra por ti.</p>}
        </article>
      );
    case 'noticia':
      return (
        <article className="bot-card bot-card-news">
          {t.imagen && <img src={t.imagen} alt={t.imagenAlt ?? ''} loading="lazy" />}
          <div className="bot-card-body">
            <div className="bot-card-top">
              <SenalChip senal={t.senal as Senal} />
              <span className="small muted">{fecha(t.fecha)}</span>
            </div>
            <h4>{t.titular}</h4>
            <p className="small">{t.resumen}</p>
            <a href={t.fuente.url} target="_blank" rel="noreferrer" className="bot-card-link">
              {t.fuente.tipo === 'nota' ? `Leer en ${t.fuente.nombre}` : t.fuente.nombre} <Icon name="external" size={14} /><span className="sr-only">(abre en una pestaña nueva)</span>
            </a>
            {t.simulada && <p className="bot-card-note">Noticia simulada para el prototipo: el enlace lleva al sitio oficial relacionado.</p>}
            {t.interes && <MeInteresa clave={t.interes.clave} esAliado={t.interes.esAliado} titulo={t.titular} tipo="noticia" />}
          </div>
        </article>
      );
    case 'interaccion':
      return (
        <article className="bot-card">
          <div className="bot-card-top"><span className="tag">{t.id}</span><span className="small muted">{t.entidad}</span></div>
          <h4>{t.nombre}</h4>
          <p className="small muted">{t.flujo} · {t.estado}{t.aliados.length ? ` · ${t.aliados.slice(0, 2).join(', ')}` : ''}</p>
          <Link to={t.enlace} className="bot-card-link" onClick={onEnlace}>Abrir interacción <Icon name="arrowRight" size={14} /></Link>
        </article>
      );
    case 'indice':
      return (
        <article className="bot-card">
          <div className="bot-card-top"><span className="small muted">{t.organizacion}</span><span className={`chip ${t.tendencia === 'mejora' ? 'chip-ok' : t.tendencia === 'empeora' ? 'chip-back' : 'chip-neutral'}`}>{t.tendencia}</span></div>
          <h4>{t.nombre}</h4>
          <p className="small">Bogotá: puesto {num(t.puesto)} de {num(t.de)} <span className="muted">(ilustrativo)</span></p>
          <a href={t.url} target="_blank" rel="noreferrer" className="bot-card-link">Sitio del índice <Icon name="external" size={14} /><span className="sr-only">(abre en una pestaña nueva)</span></a>
        </article>
      );
    case 'aliado':
      return (
        <article className="bot-card">
          <div className="bot-card-top"><span className={`chip ${claseNivel(t.nivel)}`}>{t.nivel}</span>{t.esAliado && <span className="small muted">{num(t.interacciones)} interacciones · {num(t.vigentes)} vigentes</span>}</div>
          <h4>{t.nombre}</h4>
          <ul className="bot-list small">{t.razones.map((r) => <li key={r}>{r}</li>)}</ul>
        </article>
      );
  }
}

function Burbuja({ r, onSugerencia, onEnlace }: { r: Respuesta; onSugerencia: (s: string) => void; onEnlace: () => void }) {
  return (
    <div className="bot-msg">
      <Texto lineas={r.texto} />
      {r.datos && r.datos.length > 0 && (
        <dl className="bot-data">
          {r.datos.map(([k, v]) => <div key={k + v}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      )}
      {r.tarjetas && r.tarjetas.length > 0 && (
        <div className="bot-cards">{r.tarjetas.map((t) => <TarjetaChat key={`${t.tipo}:${t.id}`} t={t} onEnlace={onEnlace} />)}</div>
      )}
      {r.filtros && r.filtros.length > 0 && (
        <div className="bot-filters" aria-label="Filtros que entendí">
          <span className="small muted">Filtros que entendí:</span>
          {r.filtros.map((f) => <span key={f} className="tag">{f}</span>)}
        </div>
      )}
      {r.noAplicado && r.noAplicado.length > 0 && (
        <p className="bot-filters small" role="note" style={{ marginTop: 6 }}>
          <strong>No pude aplicar:</strong> {r.noAplicado.map((x, i) => <span key={x}>{i > 0 ? ', ' : ''}«{x}»</span>)}. Revisa si está bien escrito o prueba con otro término.
        </p>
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
      {r.aviso && <p className="bot-card-note">{r.aviso}</p>}
      <div className="bot-foot">
        <span className="small muted">
          {r.fuente && <>Fuente: {r.fuente}</>}
          {r.origen?.tipo === 'ia' && <>{r.fuente ? ' · ' : ''}IA: {r.origen.proveedor}</>}
        </span>
        {'speechSynthesis' in window && (
          <button type="button" className="facet-link" onClick={() => leerEnVozAlta(r)} aria-label="Escuchar la respuesta">Escuchar</button>
        )}
      </div>
    </div>
  );
}

/** Contexto de la página: así "¿en qué estado está?" se entiende como la interacción abierta. */
function useContextoPagina(): ContextoPagina {
  const { pathname, search } = useLocation();
  const { interacciones } = useStore();
  return useMemo(() => {
    const ruta = pathname + search;
    const i = pathname.match(/^\/(?:app\/)?interacciones\/([^/]+)/);
    if (i && i[1] !== 'nueva') return { ruta, entidad: { tipo: 'interaccion', id: i[1] }, interaccion: interacciones.find((x) => x.id === i[1]) };
    const p = pathname.match(/^\/pais\/([^/]+)/);
    if (p) return { ruta, entidad: { tipo: 'pais', id: p[1] } };
    return { ruta };
  }, [pathname, search, interacciones]);
}

/** Asistente de GLOBO: botón flotante disponible en todas las páginas. */
export function Asistente() {
  const { interacciones, usuario } = useStore();
  const contexto = useContextoPagina();
  const [abierto, setAbierto] = useState(false);
  const [msgs, setMsgs] = useState<Mensaje[]>([{ de: 'globo', r: INICIO }]);
  const [texto, setTexto] = useState('');
  const [cargando, setCargando] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const conversacion = useRef(0);

  useEffect(() => { fin.current?.scrollIntoView({ block: 'end' }); }, [msgs, abierto, cargando]);
  useEffect(() => {
    if (!abierto) return;
    input.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAbierto(false); boton.current?.focus(); } };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [abierto]);

  const enviar = async (t: string) => {
    const p = t.trim();
    if (!p || cargando) return;
    const historial: MensajeHistorial[] = msgs.slice(1).slice(-8).map((m) => (m.de === 'yo' ? { rol: 'usuario', texto: m.texto } : { rol: 'asistente', texto: m.r.texto.join('\n').slice(0, 600) }));
    const id = conversacion.current;
    setMsgs((m) => [...m, { de: 'yo', texto: p }]);
    setTexto('');
    setCargando(true);
    const r = await preguntar(p, historial, contexto, { interacciones, conSesion: !!usuario });
    // Medición propia (solo con consentimiento y sin guardar datos personales): pregunta anonimizada, si se entendió, región y tema pedidos.
    const region = r.filtros?.find((x) => x.startsWith('Región: '))?.slice(8);
    const tema = r.filtros?.find((x) => x.startsWith('Sector '))?.slice(7);
    preguntaAsistente(p, r.entendio !== false, region, tema);
    if (id !== conversacion.current) return; // la persona reinició la conversación mientras esperaba
    setMsgs((m) => [...m, { de: 'globo', r }]);
    setCargando(false);
    input.current?.focus();
  };
  const reiniciar = () => {
    conversacion.current++;
    setCargando(false);
    setMsgs([{ de: 'globo', r: INICIO }]);
  };
  const alEnlace = () => { if (window.innerWidth < 640) setAbierto(false); };

  return (
    <>
      {!abierto && (
        <button ref={boton} type="button" className="bot-fab" data-track="asistente-abrir" onClick={() => setAbierto(true)} aria-haspopup="dialog">
          <Icon name="chat" size={20} /> <span>Pregúntale a GLOBO</span>
        </button>
      )}
      {abierto && (
        <section className="bot-panel" role="dialog" aria-modal="false" aria-labelledby="bot-title">
          <header className="bot-head">
            <div>
              <strong id="bot-title">Asistente GLOBO</strong>
              <span className="small">{CON_IA ? 'Con IA · versión de prueba' : 'Responde con los datos del sistema'}</span>
            </div>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={reiniciar} aria-label="Nueva conversación" title="Nueva conversación"><Icon name="refresh" size={18} /></button>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => { setAbierto(false); setTimeout(() => boton.current?.focus()); }} aria-label="Cerrar asistente"><Icon name="x" size={18} /></button>
          </header>
          <div className="bot-log" role="log" aria-live="polite" aria-busy={cargando}>
            {msgs.map((m, i) => (
              <Fragment key={i}>
                {m.de === 'yo'
                  ? <div className="user-msg">{m.texto}</div>
                  : <Burbuja r={m.r} onSugerencia={enviar} onEnlace={alEnlace} />}
              </Fragment>
            ))}
            {cargando && <div className="bot-msg bot-typing"><span className="sr-only">El asistente está buscando la respuesta</span><i /><i /><i /></div>}
            <div ref={fin} />
          </div>
          <form className="bot-form" onSubmit={(e) => { e.preventDefault(); void enviar(texto); }}>
            <label htmlFor="bot-q" className="sr-only">Escribe tu pregunta</label>
            <input ref={input} id="bot-q" className="input" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: becas de maestría abiertas" autoComplete="off" maxLength={usuario ? 2000 : 800} />
            <button type="submit" className="btn btn-primary btn-icon" aria-label="Enviar" disabled={!texto.trim() || cargando}><Icon name="send" size={18} /></button>
          </form>
          <p className="bot-note">
            {CON_IA
              ? 'Asistente con IA en prueba: puede equivocarse, verifica en los enlaces oficiales. No guarda tus datos personales.'
              : 'Asistente simulado con reglas para el prototipo. No guarda la conversación ni datos personales.'}
          </p>
        </section>
      )}
    </>
  );
}
