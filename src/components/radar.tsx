import { Link } from 'react-router-dom';
import { aliadoPorId, ALIADOS, paisPorIso } from '../data/catalogos';
import { PROYECTOS, SENALES, type Noticia, type Senal } from '../data/radar';
import type { Interaccion } from '../data/types';
import { fecha, num } from '../lib/format';
import { NIVELES, type Nivel } from '../lib/relacionamiento';
import { etiquetaPrograma, objetivoPorCodigo, programaPorCodigo, type ProgramaPDD } from '../data/pdd';
import { hallazgoDeNoticia, interesDeNoticia } from '../lib/vigia';
import { Icon } from './Icon';
import { MeInteresa } from './MeInteresa';

const aliadoPorNombre = new Map(ALIADOS.map((a) => [a.nombre, a]));

export function SenalChip({ senal }: { senal: Senal }) {
  const s = SENALES[senal];
  return <span className={`chip ${s.cls}`}><Icon name={s.icon} size={14} />{s.label}</span>;
}

export function NivelChip({ nivel }: { nivel: Nivel }) {
  const s = NIVELES[nivel];
  return <span className={`chip ${s.cls}`} title={s.ayuda}><Icon name={s.icon} size={14} />{s.label}</span>;
}

export function Simulado() {
  return <span className="tag tag-sim" title="Contenido simulado para el prototipo">Simulada</span>;
}

/** Cuántas interacciones de GLOBO tienen alguno de estos aliados o países. */
export function relacionadas(n: Noticia, its: Interaccion[]) {
  const ids = new Set(n.aliados.map((a) => aliadoPorNombre.get(a)?.id).filter(Boolean));
  const paises = new Set(n.paises);
  return its.filter((i) => i.aliados.some((a) => ids.has(a.aliadoId) || paises.has(aliadoPorId.get(a.aliadoId)?.pais ?? ''))).length;
}

/** Con qué objetivo y programas del Plan Distrital de Desarrollo se relaciona la noticia (por su proyecto y por palabras). */
function planDeNoticia(n: Noticia) {
  // Lo que clasificó la IA al ingerirla; si la noticia no lo trae (simuladas, antiguas), se calcula por palabras.
  const codigos = n.pdd?.programas.length ? n.pdd.programas : hallazgoDeNoticia(n).pdd.programas;
  const programas = codigos.map((c) => programaPorCodigo.get(c)).filter((p): p is ProgramaPDD => !!p);
  const objetivo = programas.length ? objetivoPorCodigo.get(programas[0].objetivo) : undefined;
  return objetivo ? { objetivo, programas, motivo: n.pdd?.programas.length ? n.pdd.motivo : undefined } : null;
}

/** Tarjeta de una noticia del radar con su cruce con GLOBO. */
export function NoticiaCard({ n, its, compacta = false }: { n: Noticia; its: Interaccion[]; compacta?: boolean }) {
  const proyecto = PROYECTOS.find((p) => p.id === n.proyecto);
  const rel = relacionadas(n, its);
  // Siempre hay a dónde ir: la nota original o, si no la hay (simuladas), el sitio oficial de la fuente.
  const destino = n.url && !n.simulada ? n.url : n.fuente.url;
  const pdd = planDeNoticia(n);
  return (
    <article className={`news ${compacta ? 'news-compact' : ''}`}>
      <div className="row" style={{ gap: 8 }}>
        <SenalChip senal={n.senal} />
        <span className="small muted">{n.ambito} · {fecha(n.fecha)} {n.hora}</span>
        {n.simulada && <Simulado />}
      </div>
      <h3 className="news-title">
        <a href={destino} target="_blank" rel="noopener noreferrer" className="news-link">
          {n.titular}<span className="sr-only"> (se abre en otra pestaña)</span>
        </a>
      </h3>
      {!compacta && <p className="small" style={{ margin: '4px 0 8px' }}>{n.resumen}</p>}
      <p className="news-reading small"><Icon name="info" size={14} /> <span><strong>Lectura para Bogotá:</strong> {n.lectura}</span></p>
      {pdd && (
        <p className="news-reading news-pdd small">
          <Icon name="building" size={14} />
          <span>
            <strong>Plan de Desarrollo «Bogotá camina segura»:</strong>{' '}
            Objetivo {pdd.objetivo.codigo}, {pdd.objetivo.nombre}.{' '}
            {pdd.programas.length === 1 ? 'Programa' : 'Programas'}: {pdd.programas.map((p) => etiquetaPrograma(p)).join('; ')}.
            {pdd.motivo && <> {pdd.motivo}</>}
          </span>
        </p>
      )}
      {!compacta && (
        <div className="row small" style={{ gap: 6, marginTop: 8 }}>
          {proyecto && <span className="tag"><Icon name="building" size={12} /> {proyecto.nombre}</span>}
          {n.paises.map((p) => <Link key={p} className="tag tag-link" to={`/pais/${p}`}>{paisPorIso.get(p)?.nombre}</Link>)}
          {n.aliados.map((a) => <span key={a} className="tag">{a}</span>)}
          {rel > 0 && <span className="tag tag-globo"><Icon name="globe" size={12} /> {num(rel)} interacciones relacionadas en GLOBO</span>}
          {n.origen === 'vigia' && <span className="tag"><Icon name="eye" size={12} /> Vigía internacional</span>}
          {n.origen === 'radar' && !n.simulada && <span className="tag"><Icon name="clock" size={12} /> Radar automático</span>}
        </div>
      )}
      {!compacta && (
        <p className="small" style={{ margin: '8px 0 0' }}>
          <a href={destino} target="_blank" rel="noopener noreferrer">
            {n.url && !n.simulada ? `Leer la nota en ${n.fuente.nombre}` : `Ver la fuente oficial: ${n.fuente.nombre.replace(/^Sitio oficial: /, '')}`}
            <span className="sr-only"> (se abre en otra pestaña)</span>
          </a>
        </p>
      )}
      {!compacta && (() => { const i = interesDeNoticia(n); return <MeInteresa clave={i.clave} esAliado={i.esAliado} titulo={n.titular} tipo="noticia" />; })()}
    </article>
  );
}

/** Línea de tendencia pequeña. `inverso`: un valor menor es peor (se invierte el eje para que arriba sea mejor). */
export function Sparkline({ serie, inverso = false, w = 120, h = 36 }: { serie: [string, number][]; inverso?: boolean; w?: number; h?: number }) {
  const v = serie.map((s) => s[1]);
  const min = Math.min(...v), max = Math.max(...v);
  const y = (x: number) => {
    const t = max === min ? 0.5 : (x - min) / (max - min);
    // en un ranking, puesto 1 es mejor → arriba; en índices inversos, puesto 1 es peor → abajo
    return 4 + (inverso ? 1 - t : t) * (h - 8);
  };
  const pts = v.map((x, i) => `${(i / Math.max(1, v.length - 1)) * (w - 8) + 4},${y(x)}`).join(' ');
  const last = pts.split(' ').pop()!.split(',');
  return (
    <svg width={w} height={h} aria-hidden="true" className="spark">
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="3" fill="currentColor" />
    </svg>
  );
}
