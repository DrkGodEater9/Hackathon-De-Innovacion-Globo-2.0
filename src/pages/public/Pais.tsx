import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { NivelChip, NoticiaCard } from '../../components/radar';
import { BarList, ColumnChart, Kpi } from '../../components/ui';
import { ALIADOS, paisPorIso } from '../../data/catalogos';
import { countBy, num } from '../../lib/format';
import { useNoticiasRadar } from '../../lib/noticiasRadar';
import { evaluarAliado } from '../../lib/relacionamiento';
import { anio, paisesDe, porAnio, porColaboracion, porTipoAccion } from '../../lib/stats';
import { useStore } from '../../state/store';

export default function Pais() {
  const { iso = '' } = useParams();
  const { interacciones, usuario } = useStore();
  const p = paisPorIso.get(iso);

  const its = useMemo(() => interacciones.filter((i) => paisesDe(i).includes(iso)), [interacciones, iso]);
  const aliados = useMemo(() => ALIADOS.filter((a) => a.pais === iso).map((a) => evaluarAliado(a, interacciones)).sort((a, b) => b.interacciones - a.interacciones), [iso, interacciones]);
  const radar = useNoticiasRadar();
  const noticias = radar.noticias.filter((n) => n.paises.includes(iso));
  const temas = useMemo(() => countBy(its, (i) => i.politica).filter(([t]) => t !== 'No aplica'), [its]);
  const ultimoAnio = its.filter((i) => anio(i) === '2026').length;
  const anterior = its.filter((i) => anio(i) === '2025').length;

  if (!p) return <div className="container empty" style={{ paddingTop: 64 }}><h1>País no encontrado</h1><Link to="/?vista=mapa">Volver al mapa</Link></div>;

  // Lectura estratégica generada a partir de los datos (no es una opinión editorial)
  const lectura: string[] = [];
  if (its.length) {
    const cat = porTipoAccion(its)[0];
    lectura.push(`La relación con ${p.nombre} se concentra en «${cat[0]}» (${Math.round((cat[1] / its.length) * 100)} % de las interacciones).`);
    if (temas[0]) lectura.push(`El tema de política pública más frecuente es ${temas[0][0].toLowerCase()}.`);
    lectura.push(ultimoAnio >= anterior
      ? `La actividad de 2026 (${num(ultimoAnio)}) iguala o supera la de 2025 (${num(anterior)}).`
      : `La actividad bajó de ${num(anterior)} en 2025 a ${num(ultimoAnio)} en 2026: conviene revisar la agenda.`);
  } else lectura.push(`Bogotá no tiene interacciones registradas con aliados de ${p.nombre}.`);
  const op = noticias.filter((n) => n.senal === 'oportunidad').length;
  const rg = noticias.filter((n) => n.senal === 'riesgo').length;
  if (noticias.length) lectura.push(`El radar registra ${noticias.length} noticias recientes: ${op} oportunidades y ${rg} riesgos.`);

  return (
    <div className="container" style={{ paddingTop: 24 }}>
      <nav className="breadcrumb" aria-label="Ruta"><Link to="/?vista=mapa">Mapa por país</Link> / {p.nombre}</nav>
      <div className="page-head">
        <div>
          <span className="eyebrow">{p.region}</span>
          <h1>{p.nombre}</h1>
          <p className="muted mt-0">Ficha de relacionamiento de Bogotá con {p.nombre}: historial en GLOBO, aliados y contexto actual.</p>
        </div>
      </div>

      <div className="kpis kpis-4" style={{ marginBottom: 20 }}>
        <Kpi label="Interacciones" value={its.length} icon="list" />
        <Kpi label="Aliados" value={aliados.filter((a) => a.interacciones > 0).length} icon="users" />
        <Kpi label="Vigentes" value={its.filter((i) => i.estado === 'Vigente').length} icon="checkCircle" />
        <Kpi label="Noticias en el radar" value={noticias.length} icon="clock" />
      </div>

      <section className="card card-pad strategic" aria-labelledby="lec-title" style={{ marginBottom: 20 }}>
        <h2 id="lec-title" style={{ fontSize: '1.1rem' }}><Icon name="info" size={18} /> Lectura estratégica</h2>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {lectura.map((l) => <li key={l}>{l}</li>)}
        </ul>
        <p className="small muted" style={{ marginBottom: 0 }}>Generada automáticamente a partir del historial de GLOBO y del radar. No es una posición oficial.</p>
      </section>

      <div className="grid grid-2">
        <div className="card card-pad">
          <h2 style={{ fontSize: '1.1rem' }}>Interacciones por año</h2>
          <ColumnChart data={porAnio(its)} label={`Interacciones con ${p.nombre} por año`} />
        </div>
        <div className="card card-pad">
          <h2 style={{ fontSize: '1.1rem' }}>Tipo de interacción</h2>
          <BarList data={porColaboracion(its)} limit={8} />
        </div>
      </div>

      <div className="grid detail-grid" style={{ marginTop: 20 }}>
        <section className="stack" aria-labelledby="ctx-title" style={{ minWidth: 0 }}>
          <h2 id="ctx-title" style={{ fontSize: '1.2rem', margin: 0 }}>Contexto actual</h2>
          {noticias.map((n) => <NoticiaCard key={n.id} n={n} its={interacciones} />)}
          {noticias.length === 0 && <div className="card empty">El radar no tiene noticias recientes de {p.nombre}.</div>}
        </section>
        <aside className="card card-pad" aria-labelledby="al-title">
          <h2 id="al-title" style={{ fontSize: '1.1rem' }}>Aliados en {p.nombre}</h2>
          {!usuario && <p className="small muted mt-0">Inicia sesión para ver la recomendación de relacionamiento.</p>}
          <ul className="ally-list">
            {aliados.map((a) => (
              <li key={a.nombre}>
                <span style={{ minWidth: 0 }}>
                  <strong className="small" style={{ display: 'block' }}>{a.nombre}</strong>
                  <span className="small muted">{a.naturaleza} · {num(a.interacciones)} interacciones</span>
                </span>
                {usuario && <NivelChip nivel={a.nivel} />}
              </li>
            ))}
          </ul>
          {usuario && <Link to="/app/relacionamiento" className="btn btn-secondary btn-sm" style={{ marginTop: 12 }}>Ver semáforo completo</Link>}
        </aside>
      </div>
    </div>
  );
}
