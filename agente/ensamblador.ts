// Ensamblador: limpia el texto del modelo y junta tarjetas y enlaces de las herramientas.
// Cualquier URL que no venga de los datos (tarjetas) o de un dominio oficial permitido se elimina.

import { DOMINIOS_PERMITIDOS } from '../src/data/fuentes.ts';
import type { EnlaceChat, Tarjeta } from '../src/lib/chatTipos.ts';

const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

export function dominiosDe(tarjetas: Tarjeta[]) {
  const s = new Set(DOMINIOS_PERMITIDOS);
  for (const t of tarjetas) {
    if (t.tipo === 'oportunidad' || t.tipo === 'indice') s.add(host(t.url));
    if (t.tipo === 'noticia') s.add(host(t.fuente.url));
  }
  s.delete('');
  return s;
}

const permitida = (url: string, dominios: Set<string>) => {
  const h = host(url);
  return !!h && [...dominios].some((d) => h === d || h.endsWith(`.${d}`));
};

/** Texto del modelo → líneas limpias (párrafos o viñetas "- "). */
export function limpiarTexto(texto: string, dominios: Set<string>, maxLineas = 14): string[] {
  let s = texto
    .replace(/<\/?(function|tool_call|tools?)[^>]*>/gi, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_m, label: string, url: string) => (permitida(url, dominios) ? `${label} (${url})` : label))
    .replace(/https?:\/\/[^\s)\]]+/g, (url) => (permitida(url, dominios) ? url : QUITADA))
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/^\s*[*•]\s+/gm, '- ')
    .replace(/^\s*\|.*\|\s*$/gm, '');
  s = s.replace(/\(\s*\)/g, '');
  return s
    .split('\n')
    .map((l) => {
      if (!l.includes(QUITADA)) return l;
      // Donde había una URL no permitida quedan frases como "Más información en": se quita el conector.
      const sin = l.split(QUITADA).join(' ').replace(/\s*\b(m[aá]s (informaci[oó]n )?)?(en|aqu[ií]|ver|visita|consulta|enlace|link)\s*[:.]?\s*$/i, '').trim();
      return sin.split(/\s+/).length < 3 ? '' : sin.replace(/[:\s]+$/, '');
    })
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l && l !== '-')
    .slice(0, maxLineas);
}

const QUITADA = '\u0000';

export function unirTarjetas(listas: Tarjeta[][], max = 8): Tarjeta[] {
  const vistos = new Set<string>();
  const out: Tarjeta[] = [];
  for (const t of listas.flat()) {
    const k = `${t.tipo}:${t.id}`;
    if (vistos.has(k)) continue;
    vistos.add(k);
    out.push(t);
  }
  return out.slice(0, max);
}

export function unirEnlaces(listas: EnlaceChat[][], max = 3): EnlaceChat[] {
  const vistos = new Set<string>();
  return listas.flat().filter((e) => !vistos.has(e.to) && (vistos.add(e.to), true)).slice(0, max);
}
