import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ConFiltros, FiltrosActivos, PanelFiltros } from '../../components/Filtros';
import { Icon } from '../../components/Icon';
import { NoticiaCard } from '../../components/radar';
import { Kpi } from '../../components/ui';
import { entidadPorId, paisPorIso, SECTORES } from '../../data/catalogos';
import { AMBITOS, PROYECTOS, SENALES, type Noticia, type Senal } from '../../data/radar';
import { useRastrearBusqueda } from '../../lib/analitica/react';
import { facetar, useFiltrosURL, type DefFaceta } from '../../lib/facetas';
import { fecha, norm, num } from '../../lib/format';
import { useNoticiasRadar } from '../../lib/noticiasRadar';
import { useStore } from '../../state/store';

const CAT_EVENTOS = 'Eventos y producciones internacionales en Bogotá';
const diasEntre = (desde: string, hasta: string) => Math.round((new Date(hasta).getTime() - new Date(desde).getTime()) / 864e5);
const proyectoPorId = new Map(PROYECTOS.map((p) => [p.id, p]));

/** Facetas; la de fecha depende de qué día es «hoy» (el del servidor con noticias reales, o el corte del prototipo). */
const defs = (hoy: string): DefFaceta<Noticia>[] => [
  { id: 'fecha', label: 'Fecha', get: (n) => { const d = diasEntre(n.fecha, hoy); return d <= 0 ? 'Hoy' : d <= 3 ? 'Últimos 3 días' : d <= 7 ? 'Última semana' : 'Anteriores'; }, orden: ['Hoy', 'Últimos 3 días', 'Última semana', 'Anteriores'], abierta: true },
  { id: 'senal', label: 'Señal', get: (n) => n.senal, etiqueta: (v) => SENALES[v as Senal]?.label ?? v, orden: ['oportunidad', 'riesgo', 'seguimiento'], abierta: true },
  { id: 'ambito', label: 'Ámbito', get: (n) => n.ambito, orden: AMBITOS, abierta: true },
  { id: 'proyecto', label: 'Proyecto de Bogotá', get: (n) => n.proyecto, etiqueta: (v) => proyectoPorId.get(v)?.nombre ?? v, abierta: true },
  { id: 'sector', label: 'Sector distrital', get: (n) => (n.proyecto ? proyectoPorId.get(n.proyecto)?.sector : undefined), orden: [...SECTORES], limite: 15 },
  { id: 'pais', label: 'País', get: (n) => n.paises, etiqueta: (v) => paisPorIso.get(v)?.nombre ?? v, buscable: true },
  { id: 'aliado', label: 'Aliado mencionado', get: (n) => n.aliados, buscable: true },
];
const IDS_FACETAS = defs('').map((d) => d.id);

export default function Actualidad() {
  const { interacciones } = useStore();
  const radar = useNoticiasRadar();
  const { noticias, hoy: fechaHoy } = radar;
  const f = useFiltrosURL(IDS_FACETAS);
  const DEFS = useMemo(() => defs(fechaHoy), [fechaHoy]);
  const { resultado, facetas } = useMemo(
    () => facetar(noticias, DEFS, f.sel, (n) => !f.texto || norm(`${n.titular} ${n.resumen} ${n.lectura} ${n.aliados.join(' ')}`).includes(norm(f.texto))),
    [noticias, DEFS, f.sel, f.texto],
  );
  useRastrearBusqueda(f.texto, resultado.length);
  const hoy = noticias.filter((n) => n.fecha === fechaHoy).length;

  // Bogotá como base: cada proyecto con sus noticias y sus interacciones en GLOBO
  const proyectos = useMemo(() => PROYECTOS.map((p) => {
    const notas = noticias.filter((n) => n.proyecto === p.id);
    const its = interacciones.filter((i) => p.claves.some((k) => norm(i.nombre + ' ' + i.descripcion).includes(norm(k))));
    return { ...p, notas, its: its.length };
  }).sort((a, b) => b.notas.length - a.notas.length), [noticias, interacciones]);

  // Agenda: eventos, rodajes, visitas y anuncios próximos en Bogotá (de las interacciones registradas)
  const agenda = useMemo(() => interacciones
    .filter((i) => i.fechaInicio >= fechaHoy && (i.tipoAccion === CAT_EVENTOS || i.tipoColaboracion === 'Visita oficial recibida' || i.tipoAccion === 'Inversión, comercio y turismo'))
    .sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio))
    .slice(0, 6), [fechaHoy, interacciones]);

  return (
    <div className="container" style={{ paddingTop: 24 }}>
      <div className="page-head">
        <div>
          <span className="eyebrow">Radar internacional</span>
          <h1>Actualidad para Bogotá</h1>
          <p className="muted mt-0" style={{ maxWidth: '70ch' }}>
            Noticias, anuncios, eventos y contexto internacional que importan a la ciudad, cruzados con lo que ya está registrado en GLOBO.
            {radar.reales
              ? <> Se actualiza cada día hacia las 6:00 a. m. y la 1:00 p. m. con fuentes verificadas por la Consejería; cada nota enlaza a su fuente original.</>
              : <> Actualizado el {fecha(fechaHoy)} a las 6:00 a. m.</>}
          </p>
        </div>
      </div>

      {!radar.reales && !radar.cargando && (
        <div className="notice notice-warn" style={{ marginBottom: 20 }}>
          <Icon name="alert" />
          <span>
            <strong>Contenido simulado.</strong> Los titulares de este prototipo son de ejemplo y no son noticias reales. En producción el radar se
            alimenta cada día de fuentes definidas por la Consejería y cada nota enlaza a su fuente original.
          </span>
        </div>
      )}

      <div className="kpis kpis-4" style={{ marginBottom: 20 }}>
        <button type="button" className="kpi kpi-btn" onClick={() => f.fijar('fecha', ['Hoy'])}><span className="kpi-label"><Icon name="clock" size={16} />Noticias de hoy</span><span className="kpi-value">{hoy}</span></button>
        <button type="button" className="kpi kpi-btn" onClick={() => f.fijar('senal', ['oportunidad'])}><span className="kpi-bar" style={{ background: 'var(--st-ok-fg)' }} aria-hidden="true" /><span className="kpi-label"><Icon name="star" size={16} />Oportunidades detectadas</span><span className="kpi-value">{noticias.filter((n) => n.senal === 'oportunidad').length}</span></button>
        <button type="button" className="kpi kpi-btn" onClick={() => f.fijar('senal', ['riesgo'])}><span className="kpi-bar" style={{ background: 'var(--st-back-fg)' }} aria-hidden="true" /><span className="kpi-label"><Icon name="alert" size={16} />Riesgos a revisar</span><span className="kpi-value">{noticias.filter((n) => n.senal === 'riesgo').length}</span></button>
        <Kpi label="Próximos eventos en Bogotá" value={agenda.length} icon="map" />
      </div>

      <section aria-labelledby="proy-title" style={{ marginBottom: 24 }}>
        <h2 id="proy-title" style={{ fontSize: '1.2rem', margin: 0 }}>Proyectos de Bogotá en la agenda internacional</h2>
        <p className="small muted">Bogotá como punto de partida: qué proyectos de la ciudad tienen noticias de interés. Selecciona uno para filtrar.</p>
        <div className="grid grid-3">
          {proyectos.map((p) => (
            <button key={p.id} type="button" className="card card-pad project-card" aria-pressed={f.sel.proyecto.includes(p.id)} onClick={() => f.alternar('proyecto', p.id)}>
              <span className="small muted">{p.sector}</span>
              <span className="project-name">{p.nombre}</span>
              <span className="row small" style={{ gap: 16 }}>
                <span><strong>{p.notas.length}</strong> noticias</span>
                <span><strong>{num(p.its)}</strong> interacciones en GLOBO</span>
              </span>
              {p.notas[0] && <span className="small" style={{ display: 'block', marginTop: 8 }}>Lo último: {p.notas[0].titular}</span>}
            </button>
          ))}
        </div>
      </section>

      <section className="card card-pad" aria-labelledby="agenda-title" style={{ marginBottom: 24 }}>
        <div className="card-head" style={{ marginBottom: 8 }}>
          <div>
            <h2 id="agenda-title" style={{ fontSize: '1.1rem' }}>Agenda internacional en Bogotá</h2>
            <p className="small muted mt-0">Eventos, rodajes, visitas y anuncios registrados en GLOBO con fecha próxima.</p>
          </div>
          <Link to="/oportunidades" className="btn btn-secondary btn-sm"><Icon name="star" size={16} /> Convocatorias abiertas</Link>
        </div>
        <ul className="agenda agenda-grid">
          {agenda.map((i) => (
            <li key={i.id}>
              <span className="agenda-date">{fecha(i.fechaInicio)}</span>
              <span>
                <Link to={`/interacciones/${i.id}`} className="row-link small" style={{ display: 'block', fontWeight: 700 }}>{i.nombre}</Link>
                <span className="small muted">{i.tipoColaboracion} · {entidadPorId.get(i.entidadId)?.sigla}</span>
              </span>
            </li>
          ))}
          {agenda.length === 0 && <li className="small muted">Sin eventos próximos registrados.</li>}
        </ul>
      </section>

      <ConFiltros panel={
        <PanelFiltros facetas={facetas} onToggle={f.alternar} onClear={f.quitarFaceta} onClearAll={f.limpiar} activos={f.activos}
          total={resultado.length} unidad="noticias" texto={{ valor: f.texto, set: f.setTexto, placeholder: 'Tema, aliado o palabra' }}
          pie={(
            <div className="facet-help" style={{ padding: '12px 16px 0' }}>
              <strong>Señales:</strong> oportunidad (algo que Bogotá puede aprovechar), riesgo (puede afectar una relación o un proyecto) y seguimiento (contexto).
            </div>
          )} />
      }>
        <div className="results-bar">
          <span className="count" aria-live="polite"><strong>{resultado.length}</strong> noticias</span>
        </div>
        <FiltrosActivos facetas={facetas} texto={f.texto} onToggle={f.alternar} onTexto={() => f.setTexto('')} onClearAll={f.limpiar} />
        <div className="stack">
          {resultado.map((n) => <NoticiaCard key={n.id} n={n} its={interacciones} />)}
          {radar.cargando && <div className="card empty" role="status">Cargando las noticias del radar…</div>}
          {!radar.cargando && resultado.length === 0 && <div className="card empty">No hay noticias con esos filtros.</div>}
        </div>
      </ConFiltros>
    </div>
  );
}
