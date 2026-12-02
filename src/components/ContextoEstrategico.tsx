import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { aliadoPorId, paisPorIso } from '../data/catalogos';
import { INDICES, tendencia } from '../data/indices';
import type { Interaccion } from '../data/types';
import { num } from '../lib/format';
import { useNoticiasRadar } from '../lib/noticiasRadar';
import { evaluarAliado } from '../lib/relacionamiento';
import { paisesDe } from '../lib/stats';
import { Icon } from './Icon';
import { NivelChip, NoticiaCard } from './radar';

/** Contexto estratégico de una interacción: semáforo de sus aliados, novedades de sus países e índices a los que aporta. */
export function ContextoEstrategico({ i, todas, interno = true }: { i: Interaccion; todas: Interaccion[]; interno?: boolean }) {
  const evals = useMemo(() => (!interno ? [] : i.aliados.map((a) => evaluarAliado(aliadoPorId.get(a.aliadoId)!, todas))), [i, todas, interno]);
  const paises = paisesDe(i).filter((p): p is string => !!p);
  const nombres = new Set(i.aliados.map((a) => aliadoPorId.get(a.aliadoId)?.nombre));
  const radar = useNoticiasRadar();
  const noticias = radar.noticias.filter((n) => n.paises.some((p) => paises.includes(p)) || n.aliados.some((a) => nombres.has(a))).slice(0, 3);
  const indices = INDICES.filter((ix) => ix.aportan.includes(i.tipoColaboracion));

  return (
    <section className="card card-pad strategic" aria-labelledby="ctx-int">
      <div className="card-head" style={{ marginBottom: 8 }}>
        <h2 id="ctx-int" style={{ fontSize: '1.1rem' }}><Icon name="info" size={18} /> Contexto estratégico</h2>
        {interno && <span className="tag">Uso interno</span>}
      </div>

      {interno && <h3 className="h-sm">Recomendación por aliado</h3>}
      {interno && <ul className="ally-list">
        {evals.map((e) => (
          <li key={e.nombre}>
            <span style={{ minWidth: 0 }}>
              <strong className="small" style={{ display: 'block' }}>{e.nombre}</strong>
              <span className="small muted">{e.razones[0]}</span>
            </span>
            <NivelChip nivel={e.nivel} />
          </li>
        ))}
      </ul>}

      {paises.length > 0 && (
        <p className="small" style={{ margin: '12px 0' }}>
          Fichas de país: {paises.map((p, k) => <span key={p}>{k > 0 && ' · '}<Link to={`/pais/${p}`}>{paisPorIso.get(p)?.nombre}</Link></span>)}
        </p>
      )}

      <h3 className="h-sm">Novedades relacionadas</h3>
      {noticias.length ? (
        <div className="stack" style={{ marginBottom: 12 }}>
          {noticias.map((n) => <NoticiaCard key={n.id} n={n} its={todas} compacta />)}
        </div>
      ) : <p className="small muted mt-0">El radar no tiene novedades de estos países o aliados.</p>}

      {indices.length > 0 && (
        <>
          <h3 className="h-sm">Aporta a los índices</h3>
          <div className="row" style={{ gap: 6 }}>
            {indices.map((ix) => <Link key={ix.id} to="/indices" className="tag tag-link">{ix.nombre} ({ix.organizacion}) · puesto {num(tendencia(ix).ult)}</Link>)}
          </div>
        </>
      )}
    </section>
  );
}
