import type { ReactNode } from 'react';
import { aCsv, type FilaCsv } from '../lib/tendencias';
import { Icon } from './Icon';

/** Bloque de una vista interna: título, contenido y un pie con la fuente y la fecha de corte (cada vista pone el suyo). */
export function Bloque({ id, titulo, pie, children }: { id: string; titulo: string; pie: ReactNode; children: ReactNode }) {
  return (
    <section className="card card-pad tendencia-bloque" aria-labelledby={id}>
      <h2 id={id} style={{ fontSize: '1.15rem', marginTop: 0 }}>{titulo}</h2>
      {children}
      <p className="small muted" style={{ marginBottom: 0 }}>{pie}</p>
    </section>
  );
}

export interface Col<T> { titulo: string; valor: (f: T) => ReactNode; csv: (f: T) => string | number; num?: boolean; /** ancho mínimo en px (para repartir mejor el espacio) */ ancho?: number }

export function Tabla<T>({ titulo, filas, cols, onCopiar, vacio = 'Sin datos con estos filtros.' }: { titulo: string; filas: T[]; cols: Col<T>[]; onCopiar: (csv: string) => void; vacio?: string }) {
  if (!filas.length) return <><h3 style={{ fontSize: '1rem' }}>{titulo}</h3><p className="muted">{vacio}</p></>;
  const csv = () => onCopiar(aCsv(filas.map((f) => Object.fromEntries(cols.map((c) => [c.titulo, c.csv(f)])) as FilaCsv)));
  return (
    <div style={{ marginBottom: 16 }}>
      <h3 style={{ fontSize: '1rem' }}>{titulo}</h3>
      <div className="table-wrap" tabIndex={0} role="region" aria-label={titulo}>
        <table className="table">
          <caption className="sr-only">{titulo}</caption>
          <thead><tr>{cols.map((c) => <th key={c.titulo} scope="col" className={c.num ? 'num' : undefined} style={c.ancho ? { minWidth: c.ancho } : undefined}>{c.titulo}</th>)}</tr></thead>
          <tbody>{filas.map((f, i) => <tr key={i}>{cols.map((c, j) => (j === 0 ? <th key={c.titulo} scope="row">{c.valor(f)}</th> : <td key={c.titulo} className={c.num ? 'num' : undefined} style={c.ancho ? { minWidth: c.ancho } : undefined}>{c.valor(f)}</td>))}</tr>)}</tbody>
        </table>
      </div>
      <button className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={csv}><Icon name="doc" size={16} /> Copiar CSV de esta tabla</button>
    </div>
  );
}

