import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { GloboMark } from '../../components/Chrome';
import { Icon, type IconName } from '../../components/Icon';
import { BarList, ColumnChart, flujoUI, Kpi, Tabs } from '../../components/ui';
import { ConFiltros, FiltrosActivos, PanelFiltros } from '../../components/Filtros';
import { NoticiaCard } from '../../components/radar';
import { WorldMap } from '../../components/WorldMap';
import { INDICES, tendencia } from '../../data/indices';
import { aliadoPorId, paisPorIso, type EstadoFlujo } from '../../data/catalogos';
import { facetar, useFiltrosURL } from '../../lib/facetas';
import { FACETAS_DASHBOARD } from '../../lib/filtrosInteracciones';
import { cop, countBy, norm, num } from '../../lib/format';
import { paisesDe, porAliado, porAnio, porColaboracion, porNaturaleza, porODS, porPais, porSector, porTipoAccion, resumen } from '../../lib/stats';
import { LINEA_BASE } from '../../lib/analitica/indicadores';
import { useNoticiasRadar } from '../../lib/noticiasRadar';
import { esAdmin, puedeVerBuzon } from '../../lib/permisos';
import { useStore } from '../../state/store';

/** Tarjetas por estado, como en GLOBO. Las devueltas vuelven a estar en diligenciamiento. */
const GRUPOS: { id: string; label: string; flujos: EstadoFlujo[] | null; icon: IconName; color: string }[] = [
  { id: 'total', label: 'Total interacciones', flujos: null, icon: 'list', color: 'var(--red-600)' },
  { id: 'aprobadas', label: 'Aprobadas', flujos: ['APROBADA'], icon: 'checkCircle', color: flujoUI.APROBADA.color },
  { id: 'diligenciamiento', label: 'En diligenciamiento', flujos: ['BORRADOR', 'DEVUELTA'], icon: 'pencilLine', color: flujoUI.BORRADOR.color },
  { id: 'cdri', label: 'En revisión CDRI', flujos: ['REVISION_CDRI'], icon: 'eye', color: flujoUI.REVISION_CDRI.color },
  { id: 'admin', label: 'En revisión Admin', flujos: ['REVISION_ADMIN'], icon: 'shield', color: flujoUI.REVISION_ADMIN.color },
];

/** Accesos a las funciones de la sesión: lo único que cambia respecto a la vista ciudadana. */
function AccionesSesion() {
  const { interacciones, usuario } = useStore();
  const admin = esAdmin(usuario);
  const contar = (f: EstadoFlujo) => interacciones.filter((i) => i.flujo === f).length;
  return (
    <section className="card card-pad" aria-labelledby="acciones-title" style={{ marginBottom: 20 }}>
      <h2 id="acciones-title" style={{ fontSize: '1.1rem' }}>Gestionar interacciones</h2>
      <div className="row">
        <Link to="/app/interacciones/nueva" className="btn btn-primary"><Icon name="plus" size={18} /> Nueva interacción</Link>
        <Link to="/interacciones" className="btn btn-secondary"><Icon name="list" size={18} /> Ver interacciones</Link>
        {admin && <Link to="/interacciones?flujo=REVISION_CDRI" className="btn btn-secondary"><Icon name="eye" size={18} /> Revisar ({num(contar('REVISION_CDRI'))})</Link>}
        {admin && <Link to="/interacciones?flujo=REVISION_ADMIN" className="btn btn-secondary"><Icon name="checkCircle" size={18} /> Aprobar ({num(contar('REVISION_ADMIN'))})</Link>}
        <Link to="/app/reportes" className="btn btn-secondary"><Icon name="report" size={18} /> Reportes</Link>
        {admin && <Link to="/app/vigia" className="btn btn-secondary"><Icon name="eye" size={18} /> Vigía: hallazgos para Bogotá</Link>}
        {admin && <Link to="/app/tendencias" className="btn btn-secondary"><Icon name="chart" size={18} /> Tendencias y patrones</Link>}
        {admin && <Link to="/app/uso" className="btn btn-secondary"><Icon name="users" size={18} /> Uso de la plataforma</Link>}
        {puedeVerBuzon(usuario) && <Link to="/app/buzon" className="btn btn-secondary"><Icon name="chat" size={18} /> Buzón de sugerencias</Link>}
        <Link to="/app/relacionamiento" className="btn btn-secondary"><Icon name="shield" size={18} /> ¿Con quién conversar?</Link>
        {admin && <Link to="/app/administracion" className="btn btn-secondary"><Icon name="settings" size={18} /> Catálogos y usuarios</Link>}
      </div>
    </section>
  );
}

/** Consulta pública: lo que ve quien no tiene sesión. Para registrar o modificar interacciones hay que iniciar sesión. */
function ConsultaPublicaInicio() {
  const { interacciones } = useStore();
  return (
    <section className="card card-pad" aria-labelledby="consulta-title" style={{ marginBottom: 20 }}>
      <div className="card-head" style={{ marginBottom: 12 }}>
        <div>
          <h2 id="consulta-title" style={{ fontSize: '1.1rem' }}>Consulta las interacciones de Bogotá</h2>
          <p className="small muted mt-0">{num(interacciones.length)} interacciones registradas por las entidades distritales, con su trazabilidad. Cualquier persona puede consultarlas.</p>
        </div>
        <Link to="/interacciones" className="btn btn-primary" style={{ color: '#fff' }}><Icon name="list" size={18} /> Ver interacciones</Link>
      </div>
    </section>
  );
}

/** Franja diaria del radar: lo más reciente que importa a Bogotá. */
function HoyEnRadar() {
  const { interacciones } = useStore();
  const { noticias, hoy, cargando } = useNoticiasRadar();
  const ultimas = noticias.slice(0, 3);
  const mejoran = INDICES.filter((ix) => tendencia(ix).mejora > 0).length;
  return (
    <section className="card card-pad radar-strip" aria-labelledby="radar-title" style={{ marginBottom: 20 }}>
      <div className="card-head" style={{ marginBottom: 12 }}>
        <div>
          <h2 id="radar-title" style={{ fontSize: '1.1rem' }}>Hoy en el radar internacional</h2>
          <p className="small muted mt-0">{cargando ? 'Cargando novedades' : `${noticias.filter((n) => n.fecha === hoy).length} novedades de hoy para Bogotá`} · Bogotá mejora en {mejoran} de {INDICES.length} índices internacionales</p>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <Link to="/actualidad" className="btn btn-primary btn-sm" style={{ color: '#fff' }}>Ver actualidad <Icon name="arrowRight" size={16} /></Link>
          <Link to="/indices" className="btn btn-secondary btn-sm">Índices</Link>
          <Link to="/oportunidades" className="btn btn-secondary btn-sm">Oportunidades</Link>
        </div>
      </div>
      <div className="grid grid-3">
        {ultimas.map((n) => <NoticiaCard key={n.id} n={n} its={interacciones} compacta />)}
      </div>
    </section>
  );
}

export default function Inicio() {
  const { interacciones, usuario } = useStore();
  const [sp, setSp] = useSearchParams();
  const vista = sp.get('vista') === 'mapa' ? 'mapa' : 'resumen';
  const f = useFiltrosURL(FACETAS_DASHBOARD.map((d) => d.id));
  const [fEstado, setFEstado] = useState('total');
  const [pais, setPais] = useState<string | null>(null);
  const [verTabla, setVerTabla] = useState(false);

  const { resultado: filtradas, facetas } = useMemo(() => {
    const t = norm(f.texto.trim());
    return facetar(interacciones, FACETAS_DASHBOARD, f.sel, (i) => !t || norm(i.nombre + ' ' + i.aliados.map((a) => aliadoPorId.get(a.aliadoId)?.nombre).join(' ')).includes(t));
  }, [interacciones, f.sel, f.texto]);
  const porGrupo = useMemo(
    () => new Map(GRUPOS.map((g) => [g.id, g.flujos ? filtradas.filter((i) => g.flujos!.includes(i.flujo)) : filtradas])),
    [filtradas],
  );
  const r = useMemo(() => resumen(filtradas), [filtradas]);
  // El filtro por estado solo afecta al mapa y su detalle
  const delMapa = porGrupo.get(fEstado)!;
  const mapa = useMemo(() => porPais(delMapa), [delMapa]);
  const multilaterales = useMemo(() => delMapa.filter((i) => paisesDe(i).includes(null)).length, [delMapa]);
  const ranking = useMemo(
    () => [...mapa.entries()].map(([iso, v]) => [paisPorIso.get(iso)?.nombre ?? iso, v, iso] as const).sort((a, b) => b[1] - a[1]),
    [mapa],
  );
  const detalle = useMemo(() => {
    if (!pais) return null;
    const its = delMapa.filter((i) => paisesDe(i).includes(pais));
    const aliados = countBy(its, (i) => i.aliados.map((a) => aliadoPorId.get(a.aliadoId)!).filter((a) => a.pais === pais).map((a) => a.nombre));
    return { its, aliados, tipos: porColaboracion(its) };
  }, [pais, delMapa]);

  return (
    <div className="container" style={{ paddingTop: 24 }}>
      <section className="globo-banner dash-banner" aria-labelledby="dash-title">
        <GloboMark size={64} light />
        <div>
          <h1 id="dash-title">Resumen de la actividad internacional de Bogotá</h1>
          <p>Sistema de Información Bogotá Global · Fecha de corte: 30 de noviembre de 2026</p>
        </div>
      </section>

      {usuario ? <AccionesSesion /> : <ConsultaPublicaInicio />}

      <HoyEnRadar />

      <ConFiltros panel={
        <PanelFiltros facetas={facetas} onToggle={f.alternar} onClear={f.quitarFaceta} onClearAll={f.limpiar} activos={f.activos}
          total={filtradas.length} unidad="interacciones" texto={{ valor: f.texto, set: f.setTexto, placeholder: 'Buscar por nombre o aliado' }}
          pie={usuario ? <p className="facet-help" style={{ padding: '12px 16px 0' }}>Con estos filtros puedes <Link to={`/interacciones?${sp.toString()}`}>ver el listado de interacciones</Link>.</p> : undefined} />
      }>
      <FiltrosActivos facetas={facetas} texto={f.texto} onToggle={f.alternar} onTexto={() => f.setTexto('')} onClearAll={f.limpiar} />
      <Tabs
        label="Vistas del resumen"
        value={vista}
        onChange={(v) => setSp((prev) => { const n = new URLSearchParams(prev); if (v === 'mapa') n.set('vista', 'mapa'); else n.delete('vista'); return n; }, { replace: true })}
        tabs={[{ id: 'resumen', label: 'Resumen general', icon: 'chart' }, { id: 'mapa', label: 'Mapa por país', icon: 'globe' }]}
      />

      {vista === 'resumen' ? (
        <div role="tabpanel" className="stack">
          <div className="notice notice-info" role="note" style={{ marginBottom: 16 }}>
            <Icon name="info" size={16} />
            <p className="small" style={{ margin: 0 }}>
              Datos de demostración: las cifras de este prototipo son sintéticas y tienen otra escala. GLOBO real registra {num(LINEA_BASE.relacionamientos)} relacionamientos, {num(LINEA_BASE.aliados)} aliados internacionales, {num(LINEA_BASE.instrumentos)} instrumentos de cooperación y {num(LINEA_BASE.entidades)} entidades distritales (línea base del reto).
            </p>
          </div>
          <div>
            <div className="kpis kpis-5">
              {GRUPOS.map((g) => <Kpi key={g.id} label={g.label} value={porGrupo.get(g.id)!.length} icon={g.icon} color={g.color} />)}
            </div>
            <div className="kpis" style={{ marginTop: 12 }}>
              <Kpi label="Aliados" value={r.aliados} icon="users" />
              <Kpi label="Entidades" value={r.entidades} icon="building" />
              <Kpi label="Países" value={r.paises} icon="globe" />
            </div>
          </div>
          <div className="grid grid-2">
            <div className="card card-pad">
              <h2 style={{ fontSize: '1.1rem' }}>Interacciones por año</h2>
              <ColumnChart data={porAnio(filtradas)} label="Interacciones por año" />
            </div>
            <div className="card card-pad">
              <h2 style={{ fontSize: '1.1rem' }}>Categoría</h2>
              <BarList data={porTipoAccion(filtradas)} />
              <h3 style={{ fontSize: '0.95rem', marginTop: 16 }}>Tipos de interacción más frecuentes</h3>
              <BarList data={porColaboracion(filtradas)} limit={6} />
              <hr className="sep" />
              <p className="small" style={{ margin: 0 }}>Recursos de cooperación movilizados: <strong>{cop(r.recursos, true)}</strong> (millones de pesos)</p>
            </div>
          </div>
          <div className="grid grid-2">
            <div className="card card-pad">
              <h2 style={{ fontSize: '1.1rem' }}>Sector distrital</h2>
              <BarList data={porSector(filtradas)} />
            </div>
            <div className="card card-pad">
              <h2 style={{ fontSize: '1.1rem' }}>Objetivo de Desarrollo Sostenible</h2>
              <BarList data={porODS(filtradas)} />
            </div>
          </div>
          <div className="grid grid-2">
            <div className="card card-pad">
              <h2 style={{ fontSize: '1.1rem' }}>Naturaleza de los aliados</h2>
              <BarList data={porNaturaleza(filtradas)} />
            </div>
            <div className="card card-pad">
              <h2 style={{ fontSize: '1.1rem' }}>Aliados con más interacciones</h2>
              <BarList data={porAliado(filtradas)} limit={10} />
            </div>
          </div>
        </div>
      ) : (
        <div role="tabpanel" className="stack">
          <div className="card card-pad">
            <div className="card-head">
              <div>
                <h2 style={{ fontSize: '1.1rem' }}>Interacciones por país</h2>
                <p className="small muted mt-0">
                  Seleccione un país para ver sus aliados. Además, {num(multilaterales)} interacciones son con organismos multilaterales sin país.
                </p>
              </div>
              <div className="row" style={{ alignItems: 'flex-end' }}>
                <div className="field">
                  <label htmlFor="f-estado">Filtrar por estado</label>
                  <select id="f-estado" className="select" value={fEstado} onChange={(e) => setFEstado(e.target.value)}>
                    {GRUPOS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
                  </select>
                </div>
                <button className="btn btn-secondary" aria-pressed={verTabla} onClick={() => setVerTabla(!verTabla)}>
                  <Icon name={verTabla ? 'map' : 'table'} size={16} /> {verTabla ? 'Ver mapa' : 'Ver como tabla'}
                </button>
              </div>
            </div>
            {verTabla ? (
              <div className="table-wrap" style={{ maxHeight: 480 }}>
                <table className="table">
                  <caption className="sr-only">Interacciones por país</caption>
                  <thead><tr><th>País</th><th>Región</th><th className="num">Interacciones</th><th><span className="sr-only">Acción</span></th></tr></thead>
                  <tbody>
                    {ranking.map(([n, v, iso]) => (
                      <tr key={iso}>
                        <td>{n}</td><td>{paisPorIso.get(iso)?.region}</td><td className="num">{num(v)}</td>
                        <td><button className="btn btn-ghost btn-sm" onClick={() => setPais(iso)}>Ver aliados</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <WorldMap valores={mapa} seleccionado={pais} onSelect={setPais} />
            )}
          </div>

          {detalle && pais && (
            <div className="card card-pad" aria-live="polite">
              <div className="card-head">
                <div>
                  <span className="eyebrow">{paisPorIso.get(pais)?.region}</span>
                  <h2 className="mt-0" style={{ fontSize: '1.3rem' }}>{paisPorIso.get(pais)?.nombre}</h2>
                  <p className="muted small mt-0">{num(detalle.its.length)} interacciones · {num(detalle.aliados.length)} aliados</p>
                </div>
                <div className="row" style={{ gap: 4 }}>
                  <Link to={`/pais/${pais}`} className="btn btn-secondary btn-sm"><Icon name="info" size={16} /> Ficha y contexto del país</Link>
                  <button className="btn btn-ghost btn-sm" onClick={() => setPais(null)}><Icon name="x" size={16} /> Cerrar</button>
                </div>
              </div>
              <div className="grid grid-2">
                <div>
                  <h3 style={{ fontSize: '1rem' }}>Aliados</h3>
                  <BarList data={detalle.aliados} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1rem' }}>Tipo de interacción</h3>
                  <BarList data={detalle.tipos} />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      </ConFiltros>
    </div>
  );
}
