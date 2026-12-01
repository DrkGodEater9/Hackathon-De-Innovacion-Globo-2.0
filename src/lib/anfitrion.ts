// Anfitrión de una URL sin usar la clase `URL`: Google Apps Script (V8) no la tiene, y el agente corre allí.
// Estricto a propósito: una URL con usuario (https://c40.org@sitio-malo.com) NO se reconoce, así no se puede engañar
// a la lista blanca de dominios del Vigía ni al filtro de enlaces del asistente.

/** Anfitrión en minúsculas y sin «www.», o null si no es una URL http(s) simple. */
export function anfitrion(url: string): string | null {
  const m = /^https?:\/\/([^/?#:@\s]+)(?::\d+)?(?:[/?#]|$)/i.exec(url.trim());
  return m ? m[1].toLowerCase().replace(/^www\./, '') : null;
}

export const esHttps = (url: string) => /^https:\/\//i.test(url.trim());
