import { CELDAS, type MapaCalor as Datos } from '../lib/analitica/agregar';
import { num } from '../lib/format';

/** Descripción para lector de pantalla: total y las zonas con más clics. */
export function descripcionMapa(m: Datos): string {
  if (!m.total) return `Mapa de calor de clics en ${m.ruta}: sin clics en el periodo.`;
  const celdas = m.celdas.flatMap((fila, y) => fila.map((n, x) => ({ n, x, y }))).filter((c) => c.n > 0).sort((a, b) => b.n - a.n).slice(0, 3);
  return `Mapa de calor de clics en ${m.ruta}: ${num(m.total)} clics. Zonas con más clics: ${celdas.map((c) => `fila ${c.y + 1}, columna ${c.x + 1} (${num(c.n)})`).join('; ')}.`;
}

/**
 * Cuadrícula 10 × 10 sobre la página. El número de cada celda es el dato; el sombreado y el borde lo refuerzan (se entiende sin color).
 * La tabla equivalente va en un <details> justo debajo.
 */
export function MapaCalor({ datos }: { datos: Datos }) {
  const nivel = (n: number) => (n === 0 ? 0 : Math.ceil((n / Math.max(1, datos.max)) * 4));
  return (
    <>
      <div className="mapa-calor" role="img" aria-label={descripcionMapa(datos)}>
        {datos.celdas.flatMap((fila, y) => fila.map((n, x) => <span key={`${x}-${y}`} className={`heat heat-${nivel(n)}`} aria-hidden="true">{n || ''}</span>))}
      </div>
      <p className="small muted" style={{ margin: '6px 0' }}>Cada cuadro es una zona de la página: de izquierda a derecha (columnas 1 a {CELDAS}) y de arriba hacia abajo (filas 1 a {CELDAS}). El número es la cantidad de clics.</p>
      <details className="alt">
        <summary>Ver el mapa de calor como tabla</summary>
        <div className="table-wrap" tabIndex={0} role="region" aria-label={`Clics por zona en ${datos.ruta}`}>
          <table className="table heat-table">
            <caption className="sr-only">Clics por zona de la pantalla {datos.ruta}: filas de arriba hacia abajo y columnas de izquierda a derecha</caption>
            <thead><tr><th scope="col">Fila</th>{Array.from({ length: CELDAS }, (_, x) => <th key={x} scope="col" className="num">Col. {x + 1}</th>)}</tr></thead>
            <tbody>{datos.celdas.map((fila, y) => <tr key={y}><th scope="row">Fila {y + 1}</th>{fila.map((n, x) => <td key={x} className={`num heat heat-${nivel(n)}`}>{n}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </>
  );
}
