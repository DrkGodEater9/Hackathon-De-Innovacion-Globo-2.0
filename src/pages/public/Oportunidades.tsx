import { useEffect, useMemo, useState } from 'react';
import { ConFiltros, FiltrosActivos, PanelFiltros } from '../../components/Filtros';
import { Icon } from '../../components/Icon';
import { Pager } from '../../components/ui';
import { paisPorIso } from '../../data/catalogos';
import { facetar, useFiltrosURL, type DefFaceta } from '../../lib/facetas';
import { fecha, norm, num } from '../../lib/format';
import { ELEGIBILIDADES, NIVELES_EDUCATIVOS, OFERTAS, TEMAS_RE, TOTAL_HISTORICO, type Oferta } from '../../lib/oferta';
import { interesDeOferta } from '../../lib/vigia';
import { MeInteresa } from '../../components/MeInteresa';
import { useStore } from '../../state/store';

const ESTADO_UI: Record<Oferta['estado'], string> = { Abierta: 'chip-ok', 'Por cerrar': 'chip-draft', Cerrada: 'chip-neutral' };
const CLAVES_GLOBO: Record<string, string[]> = {
  'Clima y ambiente': ['acción climática', 'calidad del aire', 'biodiversidad'], Movilidad: ['movilidad', 'buses eléctricos', 'transporte'],
  'Cultura y creatividad': ['economía creativa', 'festival', 'cultural', 'rodaje'], Género: ['género', 'cuidado'],
  'Innovación y tecnología': ['innovación', 'transformación digital', 'ciudad inteligente'], Turismo: ['turismo', 'destino'],
  Educación: ['bilingüismo', 'académica', 'educación'], Salud: ['salud'], Migración: ['migrantes'], 'Gobierno y democracia': ['gobierno abierto', 'innovación pública', 'participación'],
};

const DEFS: DefFaceta<Oferta>[] = [
  { id: 'estado', label: 'Estado', get: (o) => o.estado, orden: ['Abierta', 'Por cerrar', 'Cerrada'], abierta: true },
  { id: 'cierre', label: 'Fecha de cierre', get: (o) => o.cierre, orden: ['En los próximos 7 días', 'En los próximos 30 días', 'En 1 a 3 meses', 'En más de 3 meses', 'Ya cerró'], abierta: true },
  { id: 'tipo', label: 'Tipo de oferta', get: (o) => o.t, orden: ['Educación y becas', 'Subvenciones', 'Convocatorias', 'Premios'], abierta: true },
  { id: 'relacion', label: 'Relación con Bogotá', get: (o) => o.relacion, orden: ['Oferente ya es aliado de Bogotá', 'Oferente aún no es aliado', 'Oferente sin identificar'], abierta: true, ayuda: 'Según si el oferente ya aparece como aliado en GLOBO.' },
  { id: 'oferente', label: 'Oferente', get: (o) => o.oferentes, buscable: true },
  { id: 'pais', label: 'País', get: (o) => (o.paises.length ? o.paises : 'GLOBAL'), etiqueta: (v) => (v === 'GLOBAL' ? 'Global o sin país' : paisPorIso.get(v)?.nombre ?? v), buscable: true },
  { id: 'tema', label: 'Tema', get: (o) => o.temas, orden: TEMAS_RE.map(([t]) => t), limite: 10 },
  { id: 'nivel', label: 'Nivel educativo', get: (o) => o.nivel.filter((n) => n !== 'No aplica'), orden: NIVELES_EDUCATIVOS.filter((n) => n !== 'No aplica'), ayuda: 'Inferido del texto de la oferta: confirma el nivel en la fuente oficial.' },
  { id: 'elegibilidad', label: '¿Quién puede aplicar?', get: (o) => o.elegibilidad, orden: [...ELEGIBILIDADES], ayuda: 'Según lo que menciona el texto. Verifica los requisitos en la fuente oficial.' },
  { id: 'publico', label: 'Dirigida a', get: (o) => o.publico },
  { id: 'financiacion', label: 'Financiación', get: (o) => o.financiacion, orden: ['Con financiación o premio', 'Sin financiación o gratuita', 'No informa'] },
  { id: 'modalidad', label: 'Modalidad', get: (o) => o.modalidad, orden: ['Virtual', 'Presencial', 'No indica'] },
];

type Orden = 'cierre' | 'recientes' | 'nombre';

export default function Oportunidades() {
  const { interacciones } = useStore();
  const f = useFiltrosURL(DEFS.map((d) => d.id));
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [orden, setOrden] = useState<Orden>('cierre');

  const { resultado, facetas } = useMemo(() => facetar(OFERTAS, DEFS, f.sel, (o) => !f.texto || norm(o.n + ' ' + o.d).includes(norm(f.texto))), [f.sel, f.texto]);
  const lista = useMemo(() => [...resultado].sort((a, b) => {
    if (orden === 'nombre') return a.n.localeCompare(b.n, 'es');
    if (orden === 'recientes') return b.f.localeCompare(a.f);
    // Por cierre: primero las vigentes que cierran antes, luego las cerradas más recientes
    const ca = a.dias < 0, cb = b.dias < 0;
    if (ca !== cb) return ca ? 1 : -1;
    return ca ? b.f.localeCompare(a.f) : a.f.localeCompare(b.f);
  }), [resultado, orden]);
  useEffect(() => setPage(0), [f.sel, f.texto, orden, size]);

  const enGlobo = useMemo(() => new Map(Object.entries(CLAVES_GLOBO).map(([t, ks]) => [t, interacciones.filter((i) => ks.some((k) => norm(i.nombre).includes(norm(k)))).length])), [interacciones]);
  const vigentes = OFERTAS.filter((o) => o.estado !== 'Cerrada').length;
  const porCerrar = OFERTAS.filter((o) => o.estado === 'Por cerrar').length;
  const conAliado = OFERTAS.filter((o) => o.estado !== 'Cerrada' && o.aliadoIds.length).length;
  const pagina = lista.slice(page * size, (page + 1) * size);

  return (
    <div className="container" style={{ paddingTop: 24 }}>
      <div className="page-head">
        <div>
          <span className="eyebrow">Oferta internacional</span>
          <h1>Oportunidades</h1>
          <p className="muted mt-0" style={{ maxWidth: '72ch' }}>
            Convocatorias, becas, subvenciones y premios del Boletín de Oferta Internacional para Bogotá, cruzados con los aliados y los temas
            en los que la ciudad ya tiene experiencia registrada en GLOBO.
          </p>
        </div>
      </div>

      <div className="kpis kpis-4" style={{ marginBottom: 20 }}>
        <button type="button" className="kpi kpi-btn" onClick={() => f.reemplazar({ estado: ['Abierta', 'Por cerrar'] })}>
          <span className="kpi-label"><Icon name="star" size={16} />Vigentes</span><span className="kpi-value">{num(vigentes)}</span>
        </button>
        <button type="button" className="kpi kpi-btn" onClick={() => f.reemplazar({ estado: ['Por cerrar'] })}>
          <span className="kpi-label"><Icon name="hourglass" size={16} />Cierran en 15 días</span><span className="kpi-value">{num(porCerrar)}</span>
        </button>
        <button type="button" className="kpi kpi-btn" onClick={() => f.reemplazar({ relacion: ['Oferente ya es aliado de Bogotá'], estado: ['Abierta', 'Por cerrar'] })}>
          <span className="kpi-label"><Icon name="handshake" size={16} />Vigentes de aliados actuales</span><span className="kpi-value">{num(conAliado)}</span>
        </button>
        <div className="kpi"><span className="kpi-label"><Icon name="clock" size={16} />Histórico del boletín</span><span className="kpi-value">{num(TOTAL_HISTORICO)}</span><span className="kpi-foot">{num(OFERTAS.length)} de 2026 en esta vista</span></div>
      </div>

      <ConFiltros panel={
        <PanelFiltros facetas={facetas} onToggle={f.alternar} onClear={f.quitarFaceta} onClearAll={f.limpiar} activos={f.activos}
          total={resultado.length} unidad="oportunidades" texto={{ valor: f.texto, set: f.setTexto, placeholder: 'Palabra clave' }}
          pie={<p className="facet-help" style={{ padding: '12px 16px 0' }}>País, oferente, público y modalidad se infieren del texto del boletín. La fecha del boletín se toma como fecha de cierre.</p>} />
      }>
        <div className="results-bar">
          <span className="count" aria-live="polite"><strong>{num(resultado.length)}</strong> oportunidades</span>
          <label className="sort-select">Ordenar por
            <select className="select" value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>
              <option value="cierre">Próximas a cerrar</option>
              <option value="recientes">Fecha más lejana</option>
              <option value="nombre">Nombre (A–Z)</option>
            </select>
          </label>
        </div>
        <FiltrosActivos facetas={facetas} texto={f.texto} onToggle={f.alternar} onTexto={() => f.setTexto('')} onClearAll={f.limpiar} />

        <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {pagina.map((o) => (
            <li key={o.u + o.n} className="card card-pad offer">
              <div className="row" style={{ gap: 8, marginBottom: 4 }}>
                <span className={`chip ${ESTADO_UI[o.estado]}`}>{o.estado}</span>
                <span className="tag">{o.t}</span>
                <span className="small muted">Cierre: {fecha(o.f)}{o.dias >= 0 && (o.dias === 0 ? " · cierra hoy" : ` · ${o.dias === 1 ? "falta 1 día" : `faltan ${o.dias} días`}`)}</span>
              </div>
              <h2 style={{ fontSize: '1.02rem', margin: '4px 0' }}>{o.n}</h2>
              <p className="small" style={{ margin: '0 0 8px' }}>{o.d}</p>
              <div className="row small" style={{ gap: 6 }}>
                {o.origen === 'vigia' && <span className="tag"><Icon name="eye" size={12} /> Vigía internacional · simulado</span>}
                {o.origen === 'vigia' && <span className="tag"><Icon name="eye" size={12} /> Vigía internacional · simulado</span>}
                {o.aliadoIds.length > 0 && <span className="tag tag-ok"><Icon name="handshake" size={12} /> Aliado: {o.oferentes[0]}</span>}
                {!o.aliadoIds.length && o.oferentes[0] && <span className="tag">Oferente: {o.oferentes[0]}</span>}
                {o.paises.map((p) => <span key={p} className="tag">{paisPorIso.get(p)?.nombre}</span>)}
                {o.modalidad !== 'No indica' && <span className="tag">{o.modalidad}</span>}
                {o.temas.slice(0, 3).map((t) => <span key={t} className="tag tag-globo" title="Interacciones de GLOBO en este tema">{t} · {num(enGlobo.get(t) ?? 0)} en GLOBO</span>)}
                <span className="spacer" />
                <a href={o.u} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">Ver convocatoria <Icon name="external" size={14} /><span className="sr-only">(abre en una pestaña nueva)</span></a>
              </div>
              {(() => { const i = interesDeOferta(o); return <MeInteresa clave={i.clave} esAliado={i.esAliado} titulo={o.n} tipo="oferta" />; })()}
            </li>
          ))}
        </ul>
        {lista.length === 0 && <div className="card empty">No hay oportunidades con esos filtros.</div>}
        {lista.length > size && <Pager page={page} total={lista.length} size={size} onPage={setPage} onSize={setSize} />}
      </ConFiltros>
    </div>
  );
}
