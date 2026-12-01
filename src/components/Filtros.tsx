import { useEffect, useId, useState, type ReactNode } from 'react';
import type { Faceta } from '../lib/facetas';
import { norm, num } from '../lib/format';
import { Icon } from './Icon';

function GrupoFaceta({ f, onToggle, onClear }: { f: Faceta; onToggle: (id: string, v: string) => void; onClear: (id: string) => void }) {
  const [abierta, setAbierta] = useState(f.abierta || f.seleccionados > 0);
  const [todas, setTodas] = useState(false);
  const [q, setQ] = useState('');
  const uid = useId();
  useEffect(() => { if (f.seleccionados > 0) setAbierta(true); }, [f.seleccionados]);

  const filtradas = q ? f.opciones.filter((o) => norm(o.label).includes(norm(q))) : f.opciones;
  // Las seleccionadas siempre visibles
  const visibles = todas || q ? filtradas : [...filtradas.slice(0, f.limite), ...filtradas.slice(f.limite).filter((o) => o.sel)];
  const ocultas = filtradas.length - visibles.length;
  if (f.opciones.length === 0) return null;

  return (
    <div className="facet">
      <button type="button" className="facet-head" aria-expanded={abierta} aria-controls={`${uid}-p`} onClick={() => setAbierta(!abierta)}>
        <span>{f.label}{f.seleccionados > 0 && <span className="facet-badge">{f.seleccionados}</span>}</span>
        <Icon name="chevronDown" size={18} className={`facet-caret ${abierta ? 'open' : ''}`} />
      </button>
      {abierta && (
        <div id={`${uid}-p`} className="facet-body">
          {f.ayuda && <p className="facet-help">{f.ayuda}</p>}
          {f.buscable && (
            <div className="facet-search">
              <Icon name="search" size={14} />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Buscar en ${f.label.toLowerCase()}`} aria-label={`Buscar en ${f.label}`} />
            </div>
          )}
          <ul role="group" aria-label={f.label}>
            {visibles.map((o) => (
              <li key={o.valor}>
                <label className={`facet-opt ${o.n === 0 && !o.sel ? 'is-empty' : ''}`}>
                  <input type="checkbox" checked={o.sel} onChange={() => onToggle(f.id, o.valor)} />
                  <span className="facet-label">{o.label}</span>
                  <span className="facet-count">{num(o.n)}</span>
                </label>
              </li>
            ))}
            {visibles.length === 0 && <li className="facet-help">Sin coincidencias.</li>}
          </ul>
          <div className="facet-foot">
            {(ocultas > 0 || todas) && !q && (
              <button type="button" className="facet-link" onClick={() => setTodas(!todas)}>
                {todas ? 'Ver menos' : `Ver todas (${num(f.opciones.length)})`}
              </button>
            )}
            {f.seleccionados > 0 && <button type="button" className="facet-link" onClick={() => onClear(f.id)}>Quitar</button>}
          </div>
        </div>
      )}
    </div>
  );
}

export interface PanelProps {
  facetas: Faceta[];
  onToggle: (id: string, v: string) => void;
  onClear: (id: string) => void;
  onClearAll: () => void;
  activos: number;
  total: number;
  unidad?: string;
  /** Búsqueda por palabras al comienzo del panel. */
  texto?: { valor: string; set: (v: string) => void; placeholder: string };
  /** Contenido extra al final del panel (p. ej. ayuda). */
  pie?: ReactNode;
  /** Contenido al comienzo del panel (p. ej. rango de fechas). */
  encabezado?: ReactNode;
}

/** Panel lateral de filtros. En pantallas pequeñas se abre como cajón desde un botón. */
export function PanelFiltros({ facetas, onToggle, onClear, onClearAll, activos, total, unidad = 'resultados', texto, pie, encabezado }: PanelProps) {
  const [abierto, setAbierto] = useState(false);
  const [borrador, setBorrador] = useState(texto?.valor ?? '');
  useEffect(() => setBorrador(texto?.valor ?? ''), [texto?.valor]);
  // Búsqueda con pequeña espera para no recalcular en cada tecla
  useEffect(() => {
    if (!texto || borrador === texto.valor) return;
    const t = setTimeout(() => texto.set(borrador), 250);
    return () => clearTimeout(t);
  }, [borrador]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!abierto) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('keydown', k);
    document.body.classList.add('no-scroll');
    return () => { document.removeEventListener('keydown', k); document.body.classList.remove('no-scroll'); };
  }, [abierto]);

  return (
    <>
      <button type="button" className="btn btn-secondary filters-toggle" onClick={() => setAbierto(true)} aria-expanded={abierto}>
        <Icon name="menu" size={18} /> Filtros{activos > 0 && <span className="facet-badge">{activos}</span>}
      </button>
      {abierto && <div className="filters-backdrop" onClick={() => setAbierto(false)} aria-hidden="true" />}
      <aside className={`filters-panel ${abierto ? 'open' : ''}`} aria-label="Filtros">
        <div className="filters-top">
          <h2>Filtros</h2>
          {activos > 0 && <button type="button" className="facet-link" onClick={onClearAll}>Limpiar todo</button>}
          <button type="button" className="btn btn-ghost btn-icon btn-sm filters-close" onClick={() => setAbierto(false)} aria-label="Cerrar filtros"><Icon name="x" size={18} /></button>
        </div>
        {encabezado && <div className="facet facet-text">{encabezado}</div>}
        {texto && (
          <div className="facet facet-text">
            <label className="sr-only" htmlFor="panel-q">Buscar</label>
            <div className="facet-search big">
              <Icon name="search" size={16} />
              <input id="panel-q" type="search" value={borrador} onChange={(e) => setBorrador(e.target.value)} placeholder={texto.placeholder} />
            </div>
          </div>
        )}
        {facetas.map((f) => <GrupoFaceta key={f.id} f={f} onToggle={onToggle} onClear={onClear} />)}
        {pie}
        <div className="filters-apply">
          <button type="button" className="btn btn-primary" style={{ width: '100%' }} onClick={() => setAbierto(false)}>Ver {num(total)} {unidad}</button>
        </div>
      </aside>
    </>
  );
}

/** Filtros aplicados como chips removibles, encima de los resultados. */
export function FiltrosActivos({ facetas, texto, onToggle, onTexto, onClearAll }: {
  facetas: Faceta[]; texto?: string; onToggle: (id: string, v: string) => void; onTexto?: () => void; onClearAll: () => void;
}) {
  const chips = facetas.flatMap((f) => f.opciones.filter((o) => o.sel).map((o) => ({ f, o })));
  if (!chips.length && !texto) return null;
  return (
    <div className="active-filters" aria-label="Filtros aplicados">
      {texto && (
        <button type="button" className="af-chip" onClick={onTexto} aria-label={`Quitar búsqueda ${texto}`}>
          <span className="af-k">Búsqueda:</span> «{texto}» <Icon name="x" size={14} />
        </button>
      )}
      {chips.map(({ f, o }) => (
        <button key={f.id + o.valor} type="button" className="af-chip" onClick={() => onToggle(f.id, o.valor)} aria-label={`Quitar filtro ${f.label}: ${o.label}`}>
          <span className="af-k">{f.label}:</span> {o.label} <Icon name="x" size={14} />
        </button>
      ))}
      <button type="button" className="facet-link" onClick={onClearAll}>Limpiar todo</button>
    </div>
  );
}

/** Diseño de dos columnas: filtros a la izquierda, resultados a la derecha. */
export function ConFiltros({ panel, children }: { panel: ReactNode; children: ReactNode }) {
  return (
    <div className="shop-layout">
      {panel}
      <div className="shop-results">{children}</div>
    </div>
  );
}
