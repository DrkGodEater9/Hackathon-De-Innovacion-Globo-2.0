import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { Icon } from './Icon';

/**
 * Campo con etiqueta visible. Asocia el control con su etiqueta (for/id) y, si el control es hijo directo, le agrega por sí mismo
 * aria-describedby (el mensaje de error si lo hay; si no, la ayuda, y solo si existe) y aria-required cuando es obligatorio.
 */
export function Campo({ id, label, req, error, hint, children }: { id: string; label: string; req?: boolean; error?: string; hint?: ReactNode; children: ReactNode }) {
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  const control = isValidElement(children) && (children.type === 'input' || children.type === 'select' || children.type === 'textarea')
    ? cloneElement(children as ReactElement<Record<string, unknown>>, { id, 'aria-describedby': describedBy, ...(req ? { 'aria-required': true } : {}) })
    : children;
  return (
    <div className="field">
      <label htmlFor={id}>{label}{req && <span className="req" aria-hidden="true">*</span>}</label>
      {control}
      {hint && !error && <span className="hint" id={`${id}-hint`}>{hint}</span>}
      {error && <span className="error" id={`${id}-err`}><Icon name="alert" size={14} />{error}</span>}
    </div>
  );
}
