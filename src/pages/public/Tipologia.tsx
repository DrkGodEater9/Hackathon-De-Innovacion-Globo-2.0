import { useMemo } from 'react';
import { Icon } from '../../components/Icon';
import { EQUIVALENCIAS, TIPOLOGIA } from '../../data/catalogos';
import { countBy, norm, num } from '../../lib/format';
import { useStore } from '../../state/store';

/** Un id HTML no puede tener espacios ni tildes: se arma desde el nombre («Cooperación Col-Col» → «cooperacion-col-col»). */
const idSeguro = (nombre: string) => norm(nombre).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function Tipologia() {
  const { interacciones } = useStore();
  const conteo = useMemo(() => new Map(countBy(interacciones, (i) => i.tipoColaboracion)), [interacciones]);
  const porCat = useMemo(() => new Map(countBy(interacciones, (i) => i.tipoAccion)), [interacciones]);

  return (
    <div className="container" style={{ paddingTop: 24 }}>
      <div className="page-head">
        <div>
          <span className="eyebrow">Estándar de registro</span>
          <h1>Tipología de interacciones</h1>
          <p className="muted mt-0" style={{ maxWidth: '72ch' }}>
            GLOBO 2.0 registra toda la actividad internacional de Bogotá, no solo la cooperación: también eventos y rodajes en la ciudad,
            anuncios de inversión, conectividad aérea y presencia en redes e índices. Cada tipo tiene una definición para que las 61
            entidades registren con el mismo criterio.
          </p>
        </div>
      </div>

      <div className="grid grid-2" style={{ marginBottom: 24 }}>
        {TIPOLOGIA.map((c) => (
          <section key={c.nombre} className="card card-pad typo-card" style={{ borderTopColor: c.color }} aria-labelledby={`cat-${idSeguro(c.nombre)}`}>
            <div className="card-head" style={{ marginBottom: 8 }}>
              <div>
                <h2 id={`cat-${idSeguro(c.nombre)}`} style={{ fontSize: '1.1rem' }}>{c.nombre}</h2>
                <p className="small muted mt-0">{c.descripcion}</p>
              </div>
              <span className="tag">{num(porCat.get(c.nombre) ?? 0)} registros</span>
            </div>
            <dl className="typo-list">
              {c.tipos.map((t) => (
                <div key={t.nombre}>
                  <dt>
                    <span>{t.nombre}</span>
                    <span className="small muted">{num(conteo.get(t.nombre) ?? 0)}</span>
                  </dt>
                  <dd className="small">{t.definicion} <span className="muted">Ej.: {t.ejemplo}</span></dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <section className="card card-pad" aria-labelledby="eq-title">
        <h2 id="eq-title" style={{ fontSize: '1.2rem' }}>Equivalencias con GLOBO 1.0</h2>
        <p className="small muted mt-0">Cómo se migra el histórico. La revisión responde a la recomendación de los expertos de revisar la tipología.</p>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Tipo en GLOBO 1.0</th><th>En GLOBO 2.0</th><th>Por qué</th></tr></thead>
            <tbody>
              {EQUIVALENCIAS.map((e) => (
                <tr key={e.anterior + e.nuevo}><td>{e.anterior}</td><td>{e.nuevo}</td><td className="small">{e.nota}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="notice notice-info" style={{ marginTop: 16 }}>
          <Icon name="info" />
          <span>El tipo de instrumento (memorando, convenio, hermanamiento…) se registra aparte. Así una alianza o un convenio no se confunden con lo que la interacción produce.</span>
        </div>
      </section>
    </div>
  );
}
