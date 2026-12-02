import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { FLUJO, type EstadoFlujo } from '../data/catalogos';
import { num } from '../lib/format';
import { Icon, type IconName } from './Icon';

/* ---------- Estado del flujo: siempre ícono + texto ---------- */
const FLUJO_UI: Record<EstadoFlujo, { cls: string; icon: IconName; color: string }> = {
  BORRADOR: { cls: 'chip-draft', icon: 'pencilLine', color: 'var(--st-draft-fg)' },
  REVISION_CDRI: { cls: 'chip-cdri', icon: 'eye', color: 'var(--st-cdri-fg)' },
  REVISION_ADMIN: { cls: 'chip-admin', icon: 'shield', color: 'var(--st-admin-fg)' },
  DEVUELTA: { cls: 'chip-back', icon: 'undo', color: 'var(--st-back-fg)' },
  APROBADA: { cls: 'chip-ok', icon: 'checkCircle', color: 'var(--st-ok-fg)' },
};
export const flujoUI = FLUJO_UI;

export function FlujoChip({ flujo }: { flujo: EstadoFlujo }) {
  const u = FLUJO_UI[flujo];
  return (
    <span className={`chip ${u.cls}`}>
      <Icon name={u.icon} size={14} />
      {FLUJO[flujo]}
    </span>
  );
}

/** Indicador del paso actual en el flujo Enlace → CDRI → Admin → Aprobada. */
export function WorkflowSteps({ flujo }: { flujo: EstadoFlujo }) {
  const pasos: { k: EstadoFlujo; t: string }[] = [
    { k: 'BORRADOR', t: 'Registro' },
    { k: 'REVISION_CDRI', t: 'Revisión CDRI' },
    { k: 'REVISION_ADMIN', t: 'Aprobación Admin' },
    { k: 'APROBADA', t: 'Aprobada' },
  ];
  const actual = flujo === 'DEVUELTA' ? 0 : pasos.findIndex((p) => p.k === flujo);
  return (
    <ol className="workflow" aria-label="Flujo de aprobación" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      {pasos.map((p, i) => (
        <li key={p.k} style={{ display: 'contents' }}>
          <span className={`wf-step ${i < actual || flujo === 'APROBADA' ? 'done' : i === actual ? 'current' : ''}`} aria-current={i === actual ? 'step' : undefined}>
            {(i < actual || flujo === 'APROBADA') && <Icon name="check" size={14} />}
            {p.t}
            {i === actual && flujo === 'DEVUELTA' && ' (devuelta)'}
          </span>
          {i < pasos.length - 1 && <span className="wf-sep" aria-hidden="true">›</span>}
        </li>
      ))}
    </ol>
  );
}

/* ---------- Tooltip simple que sigue el puntero ---------- */
export function useTooltip() {
  const [tip, setTip] = useState<{ x: number; y: number; content: ReactNode } | null>(null);
  const node = tip ? (
    <div className="tooltip" style={{ left: Math.min(tip.x + 14, window.innerWidth - 250), top: tip.y + 14 }} role="status">
      {tip.content}
    </div>
  ) : null;
  return {
    node,
    show: (e: { clientX: number; clientY: number }, content: ReactNode) => setTip({ x: e.clientX, y: e.clientY, content }),
    hide: () => setTip(null),
  };
}

/* ---------- Barras horizontales (una serie, valores visibles) ---------- */
export function BarList({ data, max: maxProp, onSelect, unit = 'interacciones', limit, completo = false }: {
  data: [string, number][];
  max?: number;
  onSelect?: (k: string) => void;
  unit?: string;
  limit?: number;
  /** Muestra el nombre completo en varias líneas, en lugar de recortarlo con «…». */
  completo?: boolean;
}) {
  const rows = limit ? data.slice(0, limit) : data;
  const max = maxProp ?? Math.max(1, ...rows.map((d) => d[1]));
  const t = useTooltip();
  return (
    <>
      <ul className={completo ? 'bars bars-completo' : 'bars'} style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {rows.map(([k, v]) => {
          const inner = (
            <>
              <span className="bar-label" title={k}>{k}</span>
              <span className="bar-track" aria-hidden="true">
                <span className="bar-fill" style={{ width: `${(v / max) * 100}%`, display: 'block' }} />
              </span>
              <span className="bar-value">{num(v)}</span>
            </>
          );
          return (
            <li key={k}>
              {onSelect ? (
                <button
                  type="button"
                  className="bar-row"
                  style={{ width: '100%', background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left' }}
                  onClick={() => onSelect(k)}
                  onMouseMove={(e) => t.show(e, <><strong>{k}</strong>{num(v)} {unit}</>)}
                  onMouseLeave={t.hide}
                  aria-label={`${k}: ${num(v)} ${unit}. Ver detalle`}
                >
                  {inner}
                </button>
              ) : (
                <div className="bar-row" onMouseMove={(e) => t.show(e, <><strong>{k}</strong>{num(v)} {unit}</>)} onMouseLeave={t.hide}>
                  {inner}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {t.node}
    </>
  );
}

/* ---------- Columnas (serie temporal corta) ---------- */
export function ColumnChart({ data, unit = 'interacciones', label }: { data: [string, number][]; unit?: string; label: string }) {
  const max = Math.max(1, ...data.map((d) => d[1]));
  const t = useTooltip();
  return (
    <figure style={{ margin: 0 }}>
      <div className="cols" role="img" aria-label={`${label}: ${data.map(([k, v]) => `${k}, ${num(v)}`).join('; ')}`}>
        {data.map(([k, v]) => (
          <div key={k} className="col" onMouseMove={(e) => t.show(e, <><strong>{k}</strong>{num(v)} {unit}</>)} onMouseLeave={t.hide}>
            <span className="col-value">{num(v)}</span>
            <span className="col-fill" style={{ height: `${(v / max) * 82}%` }} />
          </div>
        ))}
      </div>
      <div className="cols-axis" aria-hidden="true">
        {data.map(([k]) => <span key={k}>{k}</span>)}
      </div>
      {t.node}
    </figure>
  );
}

/* ---------- Pestañas accesibles (patrón WAI-ARIA) ---------- */
export function Tabs({ tabs, value, onChange, label }: {
  tabs: { id: string; label: string; icon?: IconName }[];
  value: string;
  onChange: (id: string) => void;
  label: string;
}) {
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    let n = i;
    if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = tabs.length - 1;
    else return;
    e.preventDefault();
    onChange(tabs[n].id);
    refs.current[n]?.focus();
  };
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((t, i) => (
        <button
          key={t.id}
          ref={(el) => { refs.current[i] = el; }}
          role="tab"
          id={`${base}-${t.id}`}
          aria-selected={value === t.id}
          tabIndex={value === t.id ? 0 : -1}
          onClick={() => onChange(t.id)}
          onKeyDown={(e) => onKey(e, i)}
        >
          {t.icon && <Icon name={t.icon} size={18} />}
          {t.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Diálogo modal con foco atrapado ---------- */
export function Dialog({ title, children, onClose, actions }: { title: string; children: ReactNode; onClose: () => void; actions: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current!;
    const focusables = () => [...el.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.hasAttribute('disabled'));
    (el.querySelector<HTMLElement>('textarea, input, select') ?? focusables()[0])?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') {
        const f = focusables();
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus(); };
  }, [onClose]);
  return (
    <div className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby={id} ref={ref}>
        <h2 id={id}>{title}</h2>
        {children}
        <div className="actions">{actions}</div>
      </div>
    </div>
  );
}

/* ---------- Notificación breve ---------- */
export function useToast() {
  const [msg, setMsg] = useState<{ t: string; error: boolean } | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 3500);
    return () => clearTimeout(t);
  }, [msg]);
  return {
    toast: (t: string, error = false) => setMsg({ t, error }),
    node: msg ? (
      <div className="toast" role={msg.error ? 'alert' : 'status'} aria-live={msg.error ? 'assertive' : 'polite'}>
        <Icon name={msg.error ? 'alert' : 'checkCircle'} /> {msg.t}
      </div>
    ) : null,
  };
}

/* ---------- Paginación ---------- */
export function Pager({ page, total, size, onPage, onSize }: { page: number; total: number; size: number; onPage: (p: number) => void; onSize: (s: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size));
  const from = total === 0 ? 0 : page * size + 1;
  const to = Math.min(total, (page + 1) * size);
  return (
    <div className="pager">
      <div className="row" style={{ gap: 8 }}>
        <label htmlFor="pg-size">Registros por página</label>
        <select id="pg-size" className="select" style={{ width: 84, minHeight: 36, padding: '4px 28px 4px 10px' }} value={size} onChange={(e) => onSize(Number(e.target.value))}>
          {[10, 25, 50, 100].map((n) => <option key={n}>{n}</option>)}
        </select>
      </div>
      <span aria-live="polite">{num(from)}–{num(to)} de {num(total)}</span>
      <div className="controls">
        <button className="btn btn-secondary btn-sm btn-icon" onClick={() => onPage(0)} disabled={page === 0} aria-label="Primera página">«</button>
        <button className="btn btn-secondary btn-sm btn-icon" onClick={() => onPage(page - 1)} disabled={page === 0} aria-label="Página anterior"><Icon name="chevronLeft" size={16} /></button>
        <span className="small">Página {page + 1} de {pages}</span>
        <button className="btn btn-secondary btn-sm btn-icon" onClick={() => onPage(page + 1)} disabled={page >= pages - 1} aria-label="Página siguiente"><Icon name="chevronRight" size={16} /></button>
        <button className="btn btn-secondary btn-sm btn-icon" onClick={() => onPage(pages - 1)} disabled={page >= pages - 1} aria-label="Última página">»</button>
      </div>
    </div>
  );
}

export function Kpi({ label, value, foot, icon, color }: { label: string; value: number | string; foot?: ReactNode; icon?: IconName; color?: string }) {
  return (
    <div className="kpi">
      {color && <span className="kpi-bar" style={{ background: color }} aria-hidden="true" />}
      <span className="kpi-label">{icon && <Icon name={icon} size={16} />}{label}</span>
      <span className="kpi-value">{typeof value === 'number' ? num(value) : value}</span>
      {foot && <span className="kpi-foot">{foot}</span>}
    </div>
  );
}
