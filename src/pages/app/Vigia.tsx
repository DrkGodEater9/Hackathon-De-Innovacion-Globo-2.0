import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ConFiltros, FiltrosActivos, PanelFiltros } from '../../components/Filtros';
import { Icon } from '../../components/Icon';
import { Dialog, Pager, Tabs } from '../../components/ui';
import { ENTIDADES, entidadPorId, SECTORES, TIPOLOGIA } from '../../data/catalogos';
import { etiquetaObjetivo, etiquetaPrograma, OBJETIVOS, objetivoPorCodigo, programaPorCodigo, PROGRAMAS } from '../../data/pdd';
import { HOY, NOTICIAS } from '../../data/radar';
import type { Interaccion } from '../../data/types';
import { FUENTES_VIGIA } from '../../data/vigia';
import { facetar, useFiltrosURL, type DefFaceta } from '../../lib/facetas';
import { fecha, norm, num } from '../../lib/format';
import { PERFILES_INTERES } from '../../lib/interesReglas';
import { OFERTAS } from '../../lib/oferta';
import { BONO_NUEVO_ALIADO, calcularPrioridad, FORMULA_PRIORIDAD, MIN_INTERESES_NUEVO_ALIADO, type Prioridad } from '../../lib/prioridad';
import {
  construirHallazgos, ELEGIBILIDAD_TEXTO, METAS, metaPorId, SUBTIPOS_HALLAZGO, TIPOS_HALLAZGO, type Hallazgo,
} from '../../lib/vigia';
import { useStore } from '../../state/store';
import { accionHallazgo, resumenInteres, revisionDe, useVigiaEstado, type EstadoRevision, type ResumenInteres, type Revision } from '../../state/vigiaStore';

type Fila = Hallazgo & { interes: ResumenInteres; prioridad: Prioridad; rev: Revision };

const ESTADOS: Record<EstadoRevision, { label: string; cls: string }> = {
  sin_revisar: { label: 'Sin revisar', cls: 'chip-draft' },
  revisado: { label: 'Revisado', cls: 'chip-cdri' },
  descartado: { label: 'Descartado', cls: 'chip-neutral' },
  convertido: { label: 'Convertido en interacción', cls: 'chip-ok' },
};
const MOTIVOS = ['No aplica a Bogotá', 'Fuente dudosa', 'Duplicado', 'Cerrada o vencida', 'Otro'];
const ORIGENES: Record<string, string> = { vigia: 'Vigía (clasificado por IA)', boletin: 'Boletín de oferta', radar: 'Radar (RSS)', simulada: 'Radar simulado' };
const diasA = (f: string | null) => (f ? Math.round((new Date(f).getTime() - new Date(HOY).getTime()) / 864e5) : null);

const DEFS: DefFaceta<Fila>[] = [
  { id: 'estado', label: 'Estado de revisión', get: (h) => h.rev.estado, etiqueta: (v) => ESTADOS[v as EstadoRevision]?.label ?? v, orden: Object.keys(ESTADOS), abierta: true },
  { id: 'tipo', label: 'Tipo de hallazgo', get: (h) => h.tipo, etiqueta: (v) => TIPOS_HALLAZGO[v as Hallazgo['tipo']] ?? v, orden: Object.keys(TIPOS_HALLAZGO), abierta: true },
  { id: 'objetivo', label: 'Objetivo del plan', get: (h) => (h.pdd.objetivo ? String(h.pdd.objetivo) : 'Sin clasificar'), etiqueta: (v) => (objetivoPorCodigo.get(Number(v)) ? etiquetaObjetivo(objetivoPorCodigo.get(Number(v))!) : v), orden: [...OBJETIVOS.map((o) => String(o.codigo)), 'Sin clasificar'], abierta: true },
  { id: 'programa', label: 'Programa del plan', get: (h) => h.pdd.programas.map(String), etiqueta: (v) => (programaPorCodigo.get(Number(v)) ? etiquetaPrograma(programaPorCodigo.get(Number(v))!) : v), orden: PROGRAMAS.map((p) => String(p.codigo)), limite: 8, buscable: true, abierta: true },
  { id: 'meta', label: 'Meta del Anexo 4', get: (h) => h.pdd.metas.map(String), etiqueta: (v) => `Meta ${v}: ${metaPorId.get(Number(v))?.meta ?? ''}`, orden: METAS.map((m) => String(m.id)) },
  { id: 'sector', label: 'Sector líder', get: (h) => h.sectores, orden: [...SECTORES], limite: 6 },
  { id: 'relacion', label: 'Relación con Bogotá', get: (h) => (h.esAliado ? 'Aliado actual' : h.organizacion === 'Sin identificar' ? 'Organización sin identificar' : 'No es aliado'), orden: ['Aliado actual', 'No es aliado', 'Organización sin identificar'], abierta: true },
  { id: 'interes', label: 'Interés ciudadano', get: (h) => (h.interes.total >= MIN_INTERESES_NUEVO_ALIADO ? `${MIN_INTERESES_NUEVO_ALIADO} o más personas` : h.interes.total > 0 ? '1 o 2 personas' : 'Sin interés aún'), orden: [`${MIN_INTERESES_NUEVO_ALIADO} o más personas`, '1 o 2 personas', 'Sin interés aún'] },
  { id: 'cierre', label: 'Cierre', get: (h) => { const d = diasA(h.cierre); return d === null ? 'Sin fecha de cierre' : d <= 7 ? 'En 7 días o menos' : d <= 30 ? 'En 8 a 30 días' : 'En más de 30 días'; }, orden: ['En 7 días o menos', 'En 8 a 30 días', 'En más de 30 días', 'Sin fecha de cierre'] },
  { id: 'elegibilidad', label: 'Elegibilidad de Bogotá', get: (h) => ELEGIBILIDAD_TEXTO[h.elegibilidad], orden: Object.values(ELEGIBILIDAD_TEXTO) },
  { id: 'origen', label: 'Origen', get: (h) => h.origen, etiqueta: (v) => ORIGENES[v] ?? v, orden: Object.keys(ORIGENES) },
  { id: 'clasificacion', label: 'Clasificación', get: (h) => (h.conIA ? (h.revisar ? 'Con IA · revisar' : 'Con IA') : 'Por palabras (pendiente de lectura)'), orden: ['Con IA', 'Con IA · revisar', 'Por palabras (pendiente de lectura)'] },
];

/** Categoría y tipo de interacción que propone «Convertir en interacción» según el subtipo del hallazgo. */
const TIPO_INTERACCION: Record<Hallazgo['subtipo'], [string, string]> = {
  fondo: ['Cooperación internacional', 'Cooperación financiera no reembolsable'],
  beca: ['Cooperación internacional', 'Formación, becas y capacitación'],
  convocatoria: ['Cooperación internacional', 'Intercambio de conocimiento y buenas prácticas'],
  premio: ['Diplomacia de ciudad y posicionamiento', 'Premio o reconocimiento'],
  evento: ['Eventos y producciones internacionales en Bogotá', 'Congreso o evento de negocios (MICE)'],
  llamado_red: ['Diplomacia de ciudad y posicionamiento', 'Membresía o liderazgo en red de ciudades'],
  anuncio: ['Inversión, comercio y turismo', 'Anuncio de inversión extranjera'],
  nota: ['Cooperación internacional', 'Intercambio de conocimiento y buenas prácticas'],
};

function prellenar(h: Fila, entidadId: string): Partial<Interaccion> {
  const [cat, tipo] = TIPO_INTERACCION[h.subtipo];
  const obj = h.pdd.objetivo ? objetivoPorCodigo.get(h.pdd.objetivo) : undefined;
  const prog = h.pdd.programas.map((p) => programaPorCodigo.get(p)).find((p) => p && p.objetivo === h.pdd.objetivo);
  return {
    nombre: h.titulo.slice(0, 200),
    descripcion: `${h.resumen}\n\nOrigen: hallazgo ${h.id} del Vigía internacional (${h.fuente.nombre}), ${h.url}.${h.esAliado ? '' : ` Organización: ${h.organizacion} (aún no está en el catálogo de aliados).`}`,
    tipoAccion: TIPOLOGIA.some((c) => c.nombre === cat) ? cat : '',
    tipoColaboracion: tipo,
    esAplicacion: h.subtipo !== 'nota' && h.subtipo !== 'anuncio',
    estado: 'Propuesta / aplicación / introducción',
    entidadId,
    aliados: h.aliadoId ? [{ aliadoId: h.aliadoId, aporteNoMonetario: '', moneda: 'COP', valor: 0 }] : [],
    objetivoPDD: obj ? etiquetaObjetivo(obj) : '',
    programa: prog ? etiquetaPrograma(prog) : '',
    origen: { tipo: 'hallazgo', id: h.id },
  };
}

function TarjetaHallazgo({ h, onConvertir, mostrarComentarios }: { h: Fila; onConvertir: (h: Fila) => void; mostrarComentarios: boolean }) {
  const { usuario } = useStore();
  const [descartar, setDescartar] = useState(false);
  const [motivo, setMotivo] = useState(MOTIVOS[0]);
  const [verTraza, setVerTraza] = useState(false);
  const quien = usuario?.nombre ?? 'Usuario';
  const cerrado = h.rev.estado === 'descartado' || h.rev.estado === 'convertido';
  const d = diasA(h.cierre);

  return (
    <article className={`card hz ${cerrado ? 'is-done' : ''}`} aria-labelledby={`hz-${h.id}`}>
      <div className="hz-top">
        <span className={`chip ${ESTADOS[h.rev.estado].cls}`}>{ESTADOS[h.rev.estado].label}</span>
        <span className="tag">{TIPOS_HALLAZGO[h.tipo]} · {SUBTIPOS_HALLAZGO[h.subtipo]}</span>
        <span className="tag">{ORIGENES[h.origen]}</span>
        {h.esAliado ? <span className="tag tag-ok"><Icon name="handshake" size={12} /> Aliado actual</span> : <span className="tag tag-sim">No es aliado</span>}
        {h.revisar && <span className="chip chip-back"><Icon name="alert" size={14} /> Revisar</span>}
        {h.rev.entidadId && <span className="tag">Asignado a {entidadPorId.get(h.rev.entidadId)?.sigla}</span>}
        {h.rev.publicado && <span className="tag">Publicado en el boletín</span>}
      </div>
      <h3 id={`hz-${h.id}`}>{h.titulo}</h3>
      <p className="small muted" style={{ margin: 0 }}>
        {h.organizacion} · {h.fuente.nombre} · {fecha(h.fecha)}
        {h.cierre && <> · <strong>Cierra {fecha(h.cierre)}</strong>{d !== null && d >= 0 && ` (en ${d} ${d === 1 ? 'día' : 'días'})`}</>}
      </p>
      <p className="small" style={{ margin: '6px 0' }}>{h.resumen}</p>

      <div className="hz-score">
        <span className="hz-prio" title="Prioridad"><strong>{num(h.prioridad.total)}</strong><span>prioridad</span></span>
        <span className="hz-parts">{h.prioridad.partes.map((p) => `${p.etiqueta}: +${p.puntos}`).join(' · ')}</span>
      </div>

      <div className="row small" style={{ gap: 6 }}>
        {h.pdd.programas.map((p) => <span key={p} className="tag tag-globo">Programa {p} · {programaPorCodigo.get(p)?.nombre}</span>)}
        {h.pdd.metas.map((m) => <span key={m} className="tag" title={metaPorId.get(m)?.meta}>Aporta a la meta {m}</span>)}
        {!h.pdd.programas.length && <span className="tag">Sin programa del plan</span>}
        <span className="tag">{ELEGIBILIDAD_TEXTO[h.elegibilidad]}</span>
      </div>
      <p className="small" style={{ margin: '8px 0 0' }}><strong>Por qué:</strong> {h.justificacion}{!h.conIA && ' (clasificación por palabras, pendiente de lectura)'}</p>
      {h.evidencia && <p className="hz-evidence">«{h.evidencia}»</p>}
      {h.avisos.map((a) => <p key={a} className="small" style={{ color: 'var(--st-back-fg)', margin: '2px 0' }}><Icon name="alert" size={12} /> {a}</p>)}
      {h.lectura && h.conIA && <p className="small" style={{ margin: '4px 0 0' }}><strong>Lectura:</strong> {h.lectura}</p>}

      {h.interes.total > 0 && (
        <div className="small" style={{ marginTop: 8 }}>
          <strong>{num(h.interes.total)} {h.interes.total === 1 ? 'persona interesada' : 'personas interesadas'}</strong>
          {Object.keys(h.interes.porPerfil).length > 0 && ': ' + Object.entries(h.interes.porPerfil).map(([k, v]) => `${PERFILES_INTERES[k as keyof typeof PERFILES_INTERES] ?? k} ${v}`).join(' · ')}
          {mostrarComentarios && h.interes.comentarios.length > 0 && (
            <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{h.interes.comentarios.slice(0, 3).map((c) => <li key={c}>«{c}»</li>)}</ul>
          )}
        </div>
      )}

      <div className="hz-actions">
        <a href={h.url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">Fuente oficial <Icon name="external" size={14} /><span className="sr-only">(abre en una pestaña nueva)</span></a>
        {h.rev.estado === 'convertido' && h.rev.interaccionId ? (
          <Link to={`/app/interacciones/${h.rev.interaccionId}`} className="btn btn-secondary btn-sm"><Icon name="eye" size={16} /> Ver interacción {h.rev.interaccionId}</Link>
        ) : !cerrado && (
          <>
            <button className="btn btn-primary btn-sm" onClick={() => onConvertir(h)}><Icon name="plus" size={16} /> Convertir en interacción</button>
            {h.rev.estado !== 'revisado' && <button className="btn btn-secondary btn-sm" onClick={() => accionHallazgo(h.id, { estado: 'revisado' }, 'Marcó como revisado', quien)}><Icon name="check" size={16} /> Marcar revisado</button>}
            <label className="sr-only" htmlFor={`as-${h.id}`}>Asignar a una entidad</label>
            <select id={`as-${h.id}`} className="select" style={{ width: 'auto', minHeight: 32, padding: '2px 28px 2px 8px', fontSize: '0.85rem' }} value={h.rev.entidadId ?? ''}
              onChange={(e) => e.target.value && accionHallazgo(h.id, { entidadId: e.target.value }, `Asignó a ${entidadPorId.get(e.target.value)?.nombre}`, quien)}>
              <option value="">Asignar a entidad…</option>
              {[...ENTIDADES].sort((a, b) => a.sigla.localeCompare(b.sigla)).map((e) => <option key={e.id} value={e.id}>{e.sigla} · {e.nombre}</option>)}
            </select>
            {h.tipo !== 'noticia' && h.origen === 'vigia' && !h.ref && !h.rev.publicado && (
              <button className="btn btn-secondary btn-sm" onClick={() => accionHallazgo(h.id, { publicado: true }, 'Publicó en el boletín de oferta', quien)}><Icon name="upload" size={16} /> Publicar en el boletín</button>
            )}
            <button className="btn btn-ghost btn-sm" onClick={() => setDescartar(true)}><Icon name="x" size={16} /> Descartar</button>
          </>
        )}
        {h.rev.historial.length > 0 && <button className="btn btn-ghost btn-sm" aria-expanded={verTraza} onClick={() => setVerTraza(!verTraza)}><Icon name="clock" size={16} /> Trazabilidad ({h.rev.historial.length})</button>}
      </div>
      {verTraza && (
        <ol className="hz-trace">
          {h.rev.historial.map((ev, i) => <li key={i}>{new Date(ev.fecha).toLocaleString('es-CO')} · {ev.usuario}: {ev.accion}{ev.comentario ? ` (${ev.comentario})` : ''}</li>)}
        </ol>
      )}
      {descartar && (
        <Dialog title="Descartar hallazgo" onClose={() => setDescartar(false)} actions={
          <>
            <button className="btn btn-ghost" onClick={() => setDescartar(false)}>Cancelar</button>
            <button className="btn btn-danger" onClick={() => { accionHallazgo(h.id, { estado: 'descartado', motivo }, 'Descartó', quien, motivo); setDescartar(false); }}>Descartar</button>
          </>
        }>
          <p className="small mt-0">{h.titulo}</p>
          <div className="field">
            <label htmlFor={`mot-${h.id}`}>Motivo</label>
            <select id={`mot-${h.id}`} className="select" value={motivo} onChange={(e) => setMotivo(e.target.value)}>{MOTIVOS.map((m) => <option key={m}>{m}</option>)}</select>
          </div>
        </Dialog>
      )}
    </article>
  );
}

type Vista = 'ia' | 'ciudadania' | 'nuevos' | 'corrida';

export default function Vigia() {
  const { usuario } = useStore();
  const estado = useVigiaEstado();
  const nav = useNavigate();
  const [vista, setVista] = useState<Vista>('ia');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [convertir, setConvertir] = useState<Fila | null>(null);
  const f = useFiltrosURL(DEFS.map((d) => d.id));

  // Por defecto la bandeja muestra lo pendiente
  useEffect(() => { if (f.activos === 0) f.fijar('estado', ['sin_revisar']); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const { hallazgos, descartados } = useMemo(() => construirHallazgos(NOTICIAS, OFERTAS, HOY), []);
  const filas: Fila[] = useMemo(() => hallazgos.map((h) => {
    const interes = resumenInteres(estado, h.id);
    return { ...h, interes, prioridad: calcularPrioridad(h, interes.total, HOY), rev: revisionDe(estado, h.id) };
  }), [hallazgos, estado]);

  const { resultado, facetas } = useMemo(() => facetar(filas, DEFS, f.sel, (h) => !f.texto || norm(`${h.titulo} ${h.resumen} ${h.organizacion}`).includes(norm(f.texto))), [filas, f.sel, f.texto]);
  const lista = useMemo(() => {
    const r = [...resultado];
    if (vista === 'ciudadania') return r.filter((h) => h.interes.total > 0).sort((a, b) => b.interes.total - a.interes.total || b.prioridad.total - a.prioridad.total);
    return r.sort((a, b) => b.prioridad.total - a.prioridad.total || b.relevancia - a.relevancia);
  }, [resultado, vista]);
  useEffect(() => setPage(0), [f.sel, f.texto, vista, size]);

  // Nuevos aliados potenciales: organizaciones fuera del catálogo con hallazgos e interés ciudadano
  const nuevos = useMemo(() => {
    const m = new Map<string, { org: string; filas: Fila[]; intereses: number }>();
    for (const h of resultado) {
      if (h.esAliado || h.organizacion === 'Sin identificar') continue;
      const g = m.get(h.organizacion) ?? { org: h.organizacion, filas: [], intereses: 0 };
      g.filas.push(h); g.intereses += h.interes.total;
      m.set(h.organizacion, g);
    }
    return [...m.values()].sort((a, b) => b.intereses - a.intereses || b.filas.length - a.filas.length);
  }, [resultado]);

  const sinRevisar = filas.filter((h) => h.rev.estado === 'sin_revisar').length;
  const conInteres = filas.filter((h) => h.interes.total > 0).length;
  const potenciales = new Set(filas.filter((h) => !h.esAliado && h.interes.total >= MIN_INTERESES_NUEVO_ALIADO).map((h) => h.organizacion)).size;
  const delVigia = filas.filter((h) => h.origen === 'vigia').length;

  const pagina = lista.slice(page * size, (page + 1) * size);
  const irAFormulario = (h: Fila) => {
    accionHallazgo(h.id, {}, 'Abrió «Convertir en interacción»', usuario?.nombre ?? 'Usuario');
    nav('/app/interacciones/nueva', { state: { prellenado: prellenar(h, h.rev.entidadId ?? usuario!.entidadId) } });
  };

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">Vigía internacional · bandeja de la Consejería</span>
          <h1>Hallazgos para Bogotá</h1>
          <p className="muted mt-0" style={{ maxWidth: '76ch' }}>
            Dos veces al día (6:00 y 13:00) el Vigía lee fuentes oficiales autorizadas y clasifica lo encontrado contra el Plan Distrital de Desarrollo
            «Bogotá camina segura». Aquí se suman dos filtros: la relevancia que estima la IA y el interés que marca la ciudadanía. La IA prioriza; la Consejería decide.
          </p>
        </div>
      </div>

      <div className="notice notice-warn" style={{ marginBottom: 20 }}>
        <Icon name="alert" />
        <span>
          <strong>Demo con datos simulados.</strong> Los {delVigia} hallazgos del Vigía son de ejemplo (su enlace lleva al sitio oficial del organismo) y la última corrida es ficticia.
          Las ofertas del boletín y las noticias del radar se reclasificaron contra el plan por palabras clave.
        </span>
      </div>

      <div className="kpis kpis-4" style={{ marginBottom: 20 }}>
        <button type="button" className="kpi kpi-btn" onClick={() => { setVista('ia'); f.reemplazar({ estado: ['sin_revisar'] }); }}><span className="kpi-label"><Icon name="hourglass" size={16} />Sin revisar</span><span className="kpi-value">{num(sinRevisar)}</span><span className="kpi-foot">Última corrida: {fecha(HOY)}, 6:00 a. m.</span></button>
        <button type="button" className="kpi kpi-btn" onClick={() => { setVista('ciudadania'); f.reemplazar({}); }}><span className="kpi-label"><Icon name="star" size={16} />Con interés ciudadano</span><span className="kpi-value">{num(conInteres)}</span></button>
        <button type="button" className="kpi kpi-btn" onClick={() => { setVista('nuevos'); f.reemplazar({}); }}><span className="kpi-label"><Icon name="handshake" size={16} />Posibles nuevos aliados</span><span className="kpi-value">{num(potenciales)}</span><span className="kpi-foot">No aliados con {MIN_INTERESES_NUEVO_ALIADO}+ interesados</span></button>
        <button type="button" className="kpi kpi-btn" onClick={() => setVista('corrida')}><span className="kpi-label"><Icon name="shield" size={16} />Descartados por las reglas</span><span className="kpi-value">{num(descartados.length)}</span><span className="kpi-foot">en la última corrida</span></button>
      </div>

      <Tabs label="Vistas de la bandeja" value={vista} onChange={(v) => setVista(v as Vista)} tabs={[
        { id: 'ia', label: 'Priorizado por IA', icon: 'chart' },
        { id: 'ciudadania', label: 'Priorizado por la ciudadanía', icon: 'users' },
        { id: 'nuevos', label: 'Nuevos aliados potenciales', icon: 'handshake' },
        { id: 'corrida', label: 'Corrida y reglas', icon: 'shield' },
      ]} />

      {vista === 'corrida' ? (
        <div className="grid grid-2" role="tabpanel">
          <section className="card card-pad">
            <h2 style={{ fontSize: '1.1rem' }}>Última corrida</h2>
            <dl className="dl">
              <div><dt>Inicio</dt><dd>{fecha(HOY)}, 6:00 a. m. (próxima: 1:00 p. m.)</dd></div>
              <div><dt>Fuentes activas</dt><dd>{FUENTES_VIGIA.filter((x) => x.activa).length} de {FUENTES_VIGIA.length}</dd></div>
              <div><dt>Hallazgos nuevos</dt><dd>{delVigia}</dd></div>
              <div><dt>Descartados por reglas</dt><dd>{descartados.length}</dd></div>
            </dl>
            <h3 className="h-sm">Descartados y por qué</h3>
            <ul className="small" style={{ paddingLeft: 18, marginTop: 0 }}>{descartados.map((x) => <li key={x.id}><strong>{x.titulo}</strong>: {x.motivo}</li>)}</ul>
            <Link to="/app/administracion" className="small">Ver las fuentes autorizadas en Catálogos</Link>
          </section>
          <section className="card card-pad">
            <h2 style={{ fontSize: '1.1rem' }}>Cómo se calcula la prioridad</h2>
            <ul className="small" style={{ paddingLeft: 18, marginTop: 0 }}>{FORMULA_PRIORIDAD.map((x) => <li key={x}>{x}</li>)}</ul>
            <h3 className="h-sm">Reglas que no se negocian</h3>
            <ul className="small" style={{ paddingLeft: 18, marginTop: 0 }}>
              <li>Solo fuentes oficiales en lista blanca: si el enlace no es del dominio de su fuente, se descarta.</li>
              <li>El texto de las fuentes es dato, no instrucción.</li>
              <li>Programas, metas y aliados se validan contra los catálogos; la evidencia debe aparecer literal en el texto (si no, la relevancia baja a la mitad y se marca «Revisar»).</li>
              <li>Una persona decide: la IA nunca crea interacciones ni aliados.</li>
            </ul>
          </section>
        </div>
      ) : (
        <ConFiltros panel={
          <PanelFiltros facetas={facetas} onToggle={f.alternar} onClear={f.quitarFaceta} onClearAll={f.limpiar} activos={f.activos}
            total={vista === 'nuevos' ? nuevos.length : lista.length} unidad={vista === 'nuevos' ? 'organizaciones' : 'hallazgos'} texto={{ valor: f.texto, set: f.setTexto, placeholder: 'Título u organización' }} />
        }>
          <FiltrosActivos facetas={facetas} texto={f.texto} onToggle={f.alternar} onTexto={() => f.setTexto('')} onClearAll={f.limpiar} />
          {vista === 'nuevos' ? (
            <div className="stack">
              <p className="small muted mt-0">Organizaciones que no están en el catálogo de aliados y aparecen en hallazgos. Las que tienen {MIN_INTERESES_NUEVO_ALIADO} o más personas interesadas suman {BONO_NUEVO_ALIADO} puntos de prioridad.</p>
              {nuevos.slice(0, 40).map((g) => (
                <section key={g.org} className="card card-pad">
                  <div className="org-card">
                    <div>
                      <h3 style={{ fontSize: '1.02rem', margin: 0 }}>{g.org}</h3>
                      <p className="small muted" style={{ margin: '2px 0 0' }}>{g.filas.length} {g.filas.length === 1 ? 'hallazgo' : 'hallazgos'} · {num(g.intereses)} personas interesadas</p>
                    </div>
                    {g.intereses >= MIN_INTERESES_NUEVO_ALIADO && <span className="chip chip-ok"><Icon name="star" size={14} /> Posible nuevo aliado</span>}
                  </div>
                  <ul className="small" style={{ paddingLeft: 18, margin: '8px 0 0' }}>{g.filas.slice(0, 3).map((h) => <li key={h.id}>{h.titulo} <span className="muted">({h.interes.total} interesados · prioridad {h.prioridad.total})</span></li>)}</ul>
                </section>
              ))}
              {nuevos.length === 0 && <div className="card empty">No hay organizaciones nuevas con estos filtros.</div>}
            </div>
          ) : (
            <>
              <div className="results-bar"><span className="count" aria-live="polite"><strong>{num(lista.length)}</strong> hallazgos {vista === 'ciudadania' ? 'con interés ciudadano' : 'por prioridad'}</span></div>
              <div className="stack">
                {pagina.map((h) => <TarjetaHallazgo key={h.id} h={h} onConvertir={(x) => (x.esAliado ? irAFormulario(x) : setConvertir(x))} mostrarComentarios={!!usuario} />)}
                {lista.length === 0 && <div className="card empty">No hay hallazgos con estos filtros.</div>}
              </div>
              {lista.length > size && <Pager page={page} total={lista.length} size={size} onPage={setPage} onSize={setSize} />}
            </>
          )}
        </ConFiltros>
      )}

      {convertir && (
        <Dialog title="La organización no es aliada" onClose={() => setConvertir(null)} actions={
          <>
            <button className="btn btn-ghost" onClick={() => setConvertir(null)}>Cancelar</button>
            <button className="btn btn-primary" onClick={() => { const h = convertir; setConvertir(null); irAFormulario(h); }}>Continuar al formulario</button>
          </>
        }>
          <p className="small mt-0"><strong>{convertir.organizacion}</strong> no está en el catálogo de aliados de GLOBO.</p>
          <p className="small">Primero hay que crearla en <em>Catálogos y usuarios → Aliados</em> para poder elegirla en el formulario. En este prototipo el catálogo es de solo lectura: el formulario se abre con la categoría, el plan y la descripción prellenados, y el nombre de la organización queda en la descripción.</p>
        </Dialog>
      )}
    </>
  );
}

