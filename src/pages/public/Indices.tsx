import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConFiltros, FiltrosActivos, PanelFiltros } from '../../components/Filtros';
import { Icon } from '../../components/Icon';
import { Sparkline } from '../../components/radar';
import { entidadPorId, SECTORES } from '../../data/catalogos';
import { DIMENSIONES, INDICES, PARES, tendencia, type Indice } from '../../data/indices';
import { HOY } from '../../data/radar';
import { facetar, useFiltrosURL, type DefFaceta } from '../../lib/facetas';
import { norm, num } from '../../lib/format';
import { useStore } from '../../state/store';

const PAIS_DE: Record<string, string> = { Bogotá: 'Colombia', 'Ciudad de México': 'México', 'São Paulo': 'Brasil', Santiago: 'Chile', 'Buenos Aires': 'Argentina', Lima: 'Perú', Medellín: 'Colombia' };
const estadoTendencia = (ix: Indice) => { const m = tendencia(ix).mejora; return m > 0 ? 'Mejora' : m < 0 ? 'Empeora' : 'Sin cambio'; };
const hace12 = `${Number(HOY.slice(0, 4)) - 1}${HOY.slice(4)}`;

const DEFS: DefFaceta<Indice>[] = [
  { id: 'sector', label: 'Sector del Distrito', get: (i) => i.sectores, orden: [...SECTORES], limite: 15, abierta: true, buscable: false },
  { id: 'dimension', label: 'Dimensión', get: (i) => i.dimension, orden: DIMENSIONES, abierta: true, limite: 7 },
  { id: 'tendencia', label: 'Tendencia de Bogotá', get: estadoTendencia, orden: ['Mejora', 'Sin cambio', 'Empeora'], abierta: true },
  { id: 'alcance', label: 'Alcance', get: (i) => i.alcance, orden: ['Ciudad', 'País'], ayuda: 'Los índices nacionales miden a Colombia.' },
  { id: 'org', label: 'Organización', get: (i) => i.organizacion, orden: 'alfa' },
];

function Comparacion({ ix }: { ix: Indice }) {
  const { ult } = tendencia(ix);
  const vistos = new Set<string>();
  const filas = PARES.map((c) => [ix.alcance === 'País' ? PAIS_DE[c] : c, c === 'Bogotá' ? ult : ix.pares[c] ?? null, c === 'Bogotá'] as const)
    .filter((f): f is readonly [string, number, boolean] => f[1] !== null && !vistos.has(f[0]) && !!vistos.add(f[0]))
    .sort((a, b) => (ix.inverso ? b[1] - a[1] : a[1] - b[1]));
  const max = Math.max(...filas.map((f) => f[1]));
  return (
    <table className="table table-compact">
      <caption className="sr-only">Comparación con {ix.alcance === 'País' ? 'países' : 'ciudades'} pares en {ix.nombre}</caption>
      <thead><tr><th>{ix.alcance === 'País' ? 'País' : 'Ciudad'}</th><th className="num">Puesto</th><th aria-hidden="true" style={{ width: '45%' }} /></tr></thead>
      <tbody>
        {filas.map(([c, v, propio]) => (
          <tr key={c} className={propio ? 'row-hl' : ''}>
            <td>{c}</td>
            <td className="num">{num(v)}</td>
            <td aria-hidden="true"><span className="rank-bar" style={{ width: `${ix.inverso ? (v / max) * 100 : (1 - (v - 1) / max) * 100}%` }} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Indices() {
  const { interacciones } = useStore();
  const f = useFiltrosURL(DEFS.map((d) => d.id));
  const [abierto, setAbierto] = useState<string | null>(null);
  const [orden, setOrden] = useState<'relevancia' | 'mejora' | 'puesto'>('relevancia');

  const { resultado, facetas } = useMemo(
    () => facetar(INDICES, DEFS, f.sel, (ix) => !f.texto || norm(`${ix.nombre} ${ix.organizacion} ${ix.mide}`).includes(norm(f.texto))),
    [f.sel, f.texto],
  );
  const sectoresSel = f.sel.sector;
  const delAnio = useMemo(() => interacciones.filter((i) => i.fechaRegistro >= hace12), [interacciones]);
  const porSector = useMemo(() => new Map(SECTORES.map((s) => [s, delAnio.filter((i) => entidadPorId.get(i.entidadId)?.sector === s).length])), [delAnio]);
  const aportes = (ix: Indice) => delAnio.filter((i) => ix.aportan.includes(i.tipoColaboracion) && (!sectoresSel.length || sectoresSel.includes(entidadPorId.get(i.entidadId)?.sector ?? ''))).length;

  const lista = [...resultado].sort((a, b) =>
    orden === 'mejora' ? tendencia(b).mejora - tendencia(a).mejora
      : orden === 'puesto' ? tendencia(a).ult / a.ciudades - tendencia(b).ult / b.ciudades
        : 0);
  const mejoran = resultado.filter((ix) => tendencia(ix).mejora > 0).length;

  return (
    <div className="container" style={{ paddingTop: 24 }}>
      <div className="page-head">
        <div>
          <span className="eyebrow">Posicionamiento</span>
          <h1>Bogotá en los índices internacionales</h1>
          <p className="muted mt-0" style={{ maxWidth: '76ch' }}>
            Cómo aparece Bogotá en las mediciones que consultan inversionistas, organizadores de eventos, redes de ciudades y medios.
            Cada índice está asociado a los sectores del Distrito que pueden moverlo y a las interacciones de GLOBO que aportan.
          </p>
        </div>
      </div>

      <div className="notice notice-warn" style={{ marginBottom: 20 }}>
        <Icon name="alert" />
        <span><strong>Posiciones ilustrativas.</strong> Los índices y sus organizaciones son reales, pero los puestos de este prototipo son de ejemplo. En producción se cargan de cada publicación oficial con su fecha y enlace.</span>
      </div>

      <section aria-labelledby="sec-title" style={{ marginBottom: 24 }}>
        <h2 id="sec-title" style={{ fontSize: '1.15rem', marginBottom: 4 }}>Los 15 sectores del Distrito</h2>
        <p className="small muted mt-0">Selecciona un sector para ver los índices que le corresponden. Entre paréntesis, sus interacciones del último año en GLOBO.</p>
        <div className="sector-grid" role="group" aria-label="Filtrar por sector">
          {SECTORES.map((s) => {
            const ixs = INDICES.filter((ix) => ix.sectores.includes(s));
            const up = ixs.filter((ix) => tendencia(ix).mejora > 0).length;
            return (
              <button key={s} type="button" className="sector-tile" aria-pressed={sectoresSel.includes(s)} onClick={() => f.alternar('sector', s)}>
                <span className="sector-name">{s}</span>
                <span className="small muted">{ixs.length} {ixs.length === 1 ? 'índice' : 'índices'} · {up} {up === 1 ? 'mejora' : 'mejoran'}</span>
                <span className="small muted">({num(porSector.get(s) ?? 0)} interacciones)</span>
              </button>
            );
          })}
        </div>
      </section>

      <ConFiltros panel={
        <PanelFiltros facetas={facetas} onToggle={f.alternar} onClear={f.quitarFaceta} onClearAll={f.limpiar} activos={f.activos}
          total={resultado.length} unidad="índices" texto={{ valor: f.texto, set: f.setTexto, placeholder: 'Buscar índice u organización' }} />
      }>
        <div className="results-bar">
          <span className="count"><strong>{resultado.length}</strong> {resultado.length === 1 ? 'índice' : 'índices'} · {mejoran} {mejoran === 1 ? 'mejora' : 'mejoran'} frente a la edición anterior</span>
          <label className="sort-select">Ordenar por
            <select className="select" value={orden} onChange={(e) => setOrden(e.target.value as typeof orden)}>
              <option value="relevancia">Relevancia</option>
              <option value="mejora">Mayor mejora</option>
              <option value="puesto">Mejor posición relativa</option>
            </select>
          </label>
        </div>
        <FiltrosActivos facetas={facetas} texto={f.texto} onToggle={f.alternar} onTexto={() => f.setTexto('')} onClearAll={f.limpiar} />

        <div className="stack">
          {lista.map((ix) => {
            const t = tendencia(ix);
            const open = abierto === ix.id;
            return (
              <section key={ix.id} className="card index-card" aria-labelledby={`ix-${ix.id}`}>
                <button type="button" className="index-head" aria-expanded={open} aria-controls={`ixp-${ix.id}`} onClick={() => setAbierto(open ? null : ix.id)}>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span className="small muted">{ix.dimension} · {ix.organizacion}{ix.alcance === 'País' && ' · medición nacional'}</span>
                    <span id={`ix-${ix.id}`} className="index-name">{ix.nombre}</span>
                    <span className="index-sectors">{ix.sectores.map((s) => <span key={s} className={`tag ${sectoresSel.includes(s) ? 'tag-globo' : ''}`}>{s}</span>)}</span>
                  </span>
                  <span className={`index-trend ${t.mejora > 0 ? 'up' : t.mejora < 0 ? 'down' : ''}`}><Sparkline serie={ix.serie} inverso={ix.inverso} /></span>
                  <span className="index-rank">
                    <span className="small muted">Puesto {t.anio}</span>
                    <strong>{num(t.ult)}</strong>
                    <span className="small muted">de {num(ix.ciudades)}</span>
                  </span>
                  <span className={`chip ${t.mejora > 0 ? 'chip-ok' : t.mejora < 0 ? 'chip-back' : 'chip-neutral'}`}>
                    {t.mejora > 0 ? `Mejora ${num(Math.abs(t.ult - t.prev))}` : t.mejora < 0 ? `Empeora ${num(Math.abs(t.ult - t.prev))}` : 'Sin cambio'}
                  </span>
                  <Icon name="chevronDown" className={`index-caret ${open ? 'open' : ''}`} />
                </button>
                {open && (
                  <div id={`ixp-${ix.id}`} className="index-body grid grid-2">
                    <div>
                      <h3 className="h-sm">Qué mide</h3>
                      <p className="small mt-0">{ix.mide}{ix.inverso && ' En este índice, un puesto más lejos de 1 es mejor para Bogotá.'}</p>
                      <h3 className="h-sm">Comparación</h3>
                      <Comparacion ix={ix} />
                      <a className="small" href={ix.url} target="_blank" rel="noreferrer">Fuente: {ix.organizacion} <Icon name="external" size={12} /><span className="sr-only">(abre en una pestaña nueva)</span></a>
                    </div>
                    <div>
                      <h3 className="h-sm">Cómo aporta GLOBO</h3>
                      <p className="small mt-0"><strong>{num(aportes(ix))}</strong> interacciones del último año{sectoresSel.length ? ` de ${sectoresSel.join(', ')}` : ''} son de tipos que influyen en este índice:</p>
                      <div className="row" style={{ gap: 6, marginBottom: 12 }}>{ix.aportan.map((a) => <span key={a} className="tag">{a}</span>)}</div>
                      <h3 className="h-sm">Sectores responsables</h3>
                      <p className="small mt-0">{ix.sectores.join(' · ')}</p>
                      <h3 className="h-sm">Palancas para mejorar</h3>
                      <ul className="small" style={{ paddingLeft: 18, marginTop: 0 }}>{ix.palancas.map((p) => <li key={p}>{p}</li>)}</ul>
                      <h3 className="h-sm">Evolución</h3>
                      <p className="small mt-0">{ix.serie.map(([a, v]) => `${a}: ${num(v)}`).join(' · ')}</p>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
          {lista.length === 0 && <div className="card empty">Ningún índice cumple esos filtros.</div>}
        </div>
        <p className="small muted" style={{ marginTop: 16 }}>¿Cómo se registran estas acciones? Revisa la <Link to="/tipologia">tipología de interacciones</Link>.</p>
      </ConFiltros>
    </div>
  );
}
