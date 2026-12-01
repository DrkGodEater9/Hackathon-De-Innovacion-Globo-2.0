import { useMemo } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { FeatureCollection, Geometry } from 'geojson';
import world from 'world-atlas/countries-110m.json';
import { paisPorIso } from '../data/catalogos';
import { num } from '../lib/format';
import { useTooltip } from './ui';

const W = 960;
const H = 470;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const topo = world as any;
const paises = (feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>).features.filter(
  (f) => f.id !== '010', // sin Antártida
);
const projection = geoNaturalEarth1().fitExtent([[8, 8], [W - 8, H - 8]], { type: 'FeatureCollection', features: paises });
const path = geoPath(projection);
const bogota = projection([-74.07, 4.71])!;

// Punto donde se ancla el número: centro del polígono más grande (evita que Alaska o ultramar lo desplacen)
const centros = new Map<string, [number, number]>(
  paises.map((f) => {
    const g = f.geometry;
    const partes: Geometry[] = g.type === 'MultiPolygon' ? g.coordinates.map((c) => ({ type: 'Polygon', coordinates: c })) : [g];
    const mayor = partes.reduce((a, b) => (path.area(b) > path.area(a) ? b : a));
    return [String(f.id).padStart(3, '0'), path.centroid(mayor)];
  }),
);

interface Burbuja { iso: string; v: number; r: number; x: number; y: number; ox: number; oy: number }

/** Separa las burbujas que se enciman (p. ej. Europa) para que todos los números se puedan leer. */
function ubicar(valores: Map<string, number>): Burbuja[] {
  const bs: Burbuja[] = [...valores]
    .filter(([iso, v]) => v > 0 && centros.has(iso))
    .map(([iso, v]) => {
      const [x, y] = centros.get(iso)!;
      return { iso, v, r: Math.max(8, num(v).length * 3 + 3), x, y, ox: x, oy: y };
    });
  for (let paso = 0; paso < 300; paso++) {
    const atraccion = paso < 200 ? 0.02 : 0; // las últimas pasadas solo separan
    for (const b of bs) {
      b.x += (b.ox - b.x) * atraccion;
      b.y += (b.oy - b.y) * atraccion;
    }
    for (let i = 0; i < bs.length; i++) {
      for (let j = i + 1; j < bs.length; j++) {
        const a = bs[i];
        const b = bs[j];
        const dx = b.x - a.x || 0.1;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const falta = a.r + b.r + 1 - d;
        if (falta <= 0) continue;
        const ux = (dx / d) * (falta / 2);
        const uy = (dy / d) * (falta / 2);
        a.x -= ux; a.y -= uy; b.x += ux; b.y += uy;
      }
    }
    // La estrella de Bogotá es un obstáculo fijo: ningún número queda debajo de ella
    for (const b of bs) {
      const dx = b.x - bogota[0] || -0.1;
      const dy = b.y - bogota[1];
      const d = Math.hypot(dx, dy);
      const falta = b.r + 8 - d;
      if (falta > 0) {
        b.x += (dx / d) * falta;
        b.y += (dy / d) * falta;
      }
    }
    for (const b of bs) {
      b.x = Math.min(W - b.r, Math.max(b.r, b.x));
      b.y = Math.min(H - b.r, Math.max(b.r, b.y));
    }
  }
  return bs;
}

const SEQ = ['var(--seq-1)', 'var(--seq-2)', 'var(--seq-3)', 'var(--seq-4)', 'var(--seq-5)'];

/** Cortes legibles para 5 clases (escala aproximadamente logarítmica). */
function cortes(max: number) {
  const nice = [1, 2, 5, 10, 20, 25, 50, 100, 150, 200, 250, 500, 1000, 2000];
  const raw = [0.04, 0.1, 0.25, 0.5].map((f) => max * f);
  const out: number[] = [];
  for (const v of raw) {
    const n = nice.find((x) => x >= v) ?? Math.round(v);
    if (!out.length || n > out[out.length - 1]) out.push(n);
  }
  return out;
}

export function WorldMap({ valores, seleccionado, onSelect, unit = 'interacciones' }: {
  valores: Map<string, number>; // iso → valor
  seleccionado?: string | null;
  onSelect?: (iso: string) => void;
  unit?: string;
}) {
  const max = Math.max(1, ...valores.values());
  const th = useMemo(() => cortes(max), [max]);
  const clase = (v: number) => {
    let i = 0;
    while (i < th.length && v > th[i]) i++;
    return SEQ[Math.min(i, SEQ.length - 1)];
  };
  const t = useTooltip();
  const burbujas = useMemo(() => ubicar(valores), [valores]);
  const rangos = th.map((c, i) => `${i === 0 ? 1 : th[i - 1] + 1}–${c}`).concat(`más de ${th[th.length - 1]}`);

  return (
    <div>
      <div className="map-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Mapa mundial de ${unit} por país. Use la tabla para consultar los valores.`}>
          {paises.map((f) => {
            const iso = String(f.id).padStart(3, '0');
            const v = valores.get(iso) ?? 0;
            const pais = paisPorIso.get(iso);
            return (
              <path
                key={iso + (f.properties?.name ?? '')}
                d={path(f) ?? ''}
                className={`country ${v ? 'has-data' : ''} ${seleccionado === iso ? 'active' : ''}`}
                fill={v ? clase(v) : 'var(--seq-none)'}
                onMouseMove={(e) => v && t.show(e, <><strong>{pais?.nombre ?? f.properties?.name}</strong>{num(v)} {unit}</>)}
                onMouseLeave={t.hide}
                onClick={() => v && onSelect?.(iso)}
              />
            );
          })}
          {/* Número de cada país */}
          {burbujas.map((b) => (
            <g
              key={b.iso}
              className="map-count"
              onMouseMove={(e) => t.show(e, <><strong>{paisPorIso.get(b.iso)?.nombre}</strong>{num(b.v)} {unit}</>)}
              onMouseLeave={t.hide}
              onClick={() => onSelect?.(b.iso)}
            >
              {Math.hypot(b.x - b.ox, b.y - b.oy) > b.r && (
                <>
                  <line x1={b.ox} y1={b.oy} x2={b.x} y2={b.y} />
                  <circle className="ancla" cx={b.ox} cy={b.oy} r="1.6" />
                </>
              )}
              <circle cx={b.x} cy={b.y} r={b.r} className={seleccionado === b.iso ? 'active' : ''} />
              <text x={b.x} y={b.y} dy="0.35em">{num(b.v)}</text>
            </g>
          ))}
          {/* Bogotá */}
          <g transform={`translate(${bogota[0]},${bogota[1]})`} aria-hidden="true">
            <circle r="9" fill="var(--yellow-400)" opacity="0.35" />
            <path d="M0-6 1.8-1.9 6.2-1.6 2.8 1.2 3.9 5.6 0 3.2-3.9 5.6-2.8 1.2-6.2-1.6-1.8-1.9Z" fill="var(--yellow-400)" stroke="#7a4d00" strokeWidth="0.8" />
          </g>
        </svg>
      </div>
      <div className="legend" style={{ marginTop: 10 }} aria-label="Leyenda del mapa">
        <span style={{ fontWeight: 600 }}>{unit[0].toUpperCase() + unit.slice(1)} por país:</span>
        {rangos.map((r, i) => (
          <span key={r}><span className="sw" style={{ background: SEQ[i] }} />{r}</span>
        ))}
        <span><span className="sw" style={{ background: 'var(--seq-none)' }} />Sin registros</span>
        <span>
          <svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: 4 }}>
            <path d="M0-6 1.8-1.9 6.2-1.6 2.8 1.2 3.9 5.6 0 3.2-3.9 5.6-2.8 1.2-6.2-1.6-1.8-1.9Z" fill="var(--yellow-400)" stroke="#7a4d00" strokeWidth="0.8" />
          </svg>
          Bogotá
        </span>
      </div>
      {t.node}
    </div>
  );
}
