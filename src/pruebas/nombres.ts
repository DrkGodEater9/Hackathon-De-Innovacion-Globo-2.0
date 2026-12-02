// Revisión automática de nombres accesibles: todo control debe tener un nombre que un lector de pantalla pueda leer.
import { computeAccessibleName } from 'dom-accessibility-api';

const CONTROLES = 'input:not([type=hidden]), select, textarea, button, [role=button], [role=tab], [role=checkbox], [role=switch], [role=combobox], [role=textbox]';

/** Abre todos los <details> para revisar también lo que está plegado (el contenido cerrado no entra al árbol de accesibilidad). */
export function abrirTodo(raiz: ParentNode = document) {
  raiz.querySelectorAll('details').forEach((d) => d.setAttribute('open', ''));
}

export interface SinNombre { control: string; id: string; texto: string }

export function controlesSinNombre(raiz: ParentNode = document): SinNombre[] {
  const out: SinNombre[] = [];
  raiz.querySelectorAll(CONTROLES).forEach((el) => {
    if (el.getAttribute('aria-hidden') === 'true' || (el as HTMLInputElement).type === 'hidden') return;
    const nombre = computeAccessibleName(el).trim();
    if (!nombre) out.push({ control: `${el.tagName.toLowerCase()}${(el as HTMLInputElement).type ? `[${(el as HTMLInputElement).type}]` : ''}`, id: el.id || el.getAttribute('name') || '', texto: (el.textContent ?? '').slice(0, 40) });
  });
  return out;
}

/**
 * aria-describedby / aria-labelledby / aria-controls que apuntan a un id que no existe. Excepción permitida por ARIA (y por axe): un
 * botón con aria-expanded="false" o una pestaña con aria-selected="false" puede apuntar con aria-controls a un panel que aún no se pinta.
 */
export function referenciasRotas(raiz: ParentNode = document): string[] {
  const rotas: string[] = [];
  raiz.querySelectorAll('[aria-describedby], [aria-labelledby], [aria-controls]').forEach((el) => {
    for (const atributo of ['aria-describedby', 'aria-labelledby', 'aria-controls']) {
      if (atributo === 'aria-controls' && (el.getAttribute('aria-expanded') === 'false' || el.getAttribute('aria-selected') === 'false')) continue;
      for (const id of (el.getAttribute(atributo) ?? '').split(/\s+/).filter(Boolean)) {
        if (!document.getElementById(id)) rotas.push(`${el.tagName.toLowerCase()}#${el.id || '?'} ${atributo}="${id}"`);
      }
    }
  });
  return rotas;
}

/** Ids repetidos (rompen label for / aria-*). */
export function idsRepetidos(raiz: ParentNode = document): string[] {
  const vistos = new Map<string, number>();
  raiz.querySelectorAll('[id]').forEach((el) => vistos.set(el.id, (vistos.get(el.id) ?? 0) + 1));
  return [...vistos].filter(([, n]) => n > 1).map(([id]) => id);
}
