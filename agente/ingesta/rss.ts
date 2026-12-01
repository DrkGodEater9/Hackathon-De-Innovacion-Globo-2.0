// Lector mínimo de RSS 2.0 y Atom, sin dependencias (funciona en Node y Deno).

export interface ItemRss {
  titulo: string;
  enlace: string;
  resumen: string;
  fecha: string; // AAAA-MM-DD
  hora: string; // HH:MM
  imagen?: string;
}

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decodificar = (s: string) =>
  s.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e: string) =>
    e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTIDADES[e.toLowerCase()] ?? m);

export function textoPlano(s: string) {
  // Dos pasadas: algunos feeds codifican dos veces (&amp;nbsp;). Las etiquetas HTML se quitan después de decodificar.
  return decodificar(decodificar(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const etiqueta = (xml: string, nombre: string) => xml.match(new RegExp(`<${nombre}(?:\\s[^>]*)?>([\\s\\S]*?)</${nombre}>`, 'i'))?.[1];
const atributo = (xml: string, nombre: string, attr: string) => xml.match(new RegExp(`<${nombre}\\b[^>]*\\b${attr}=["']([^"']+)["']`, 'i'))?.[1];

function fechaHora(s: string | undefined): [string, string] {
  const d = s ? new Date(textoPlano(s)) : new Date();
  const v = Number.isNaN(d.getTime()) ? new Date() : d;
  // Hora de Bogotá (UTC-5, sin horario de verano).
  const b = new Date(v.getTime() - 5 * 3600_000);
  return [b.toISOString().slice(0, 10), b.toISOString().slice(11, 16)];
}

export function leerRss(xml: string): ItemRss[] {
  const bloques = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? xml.match(/<entry\b[\s\S]*?<\/entry>/gi) ?? [];
  return bloques.flatMap((b) => {
    const titulo = textoPlano(etiqueta(b, 'title') ?? '');
    const enlace = textoPlano(etiqueta(b, 'link') ?? '') || atributo(b, 'link', 'href') || '';
    if (!titulo || !/^https?:\/\//.test(enlace)) return [];
    const [fecha, hora] = fechaHora(etiqueta(b, 'pubDate') ?? etiqueta(b, 'published') ?? etiqueta(b, 'updated') ?? etiqueta(b, 'dc:date'));
    const imagen = atributo(b, 'media:content', 'url') ?? atributo(b, 'media:thumbnail', 'url') ?? atributo(b, 'enclosure', 'url');
    return [{
      titulo,
      enlace,
      resumen: textoPlano(etiqueta(b, 'description') ?? etiqueta(b, 'summary') ?? etiqueta(b, 'content') ?? '').slice(0, 600),
      fecha,
      hora,
      imagen: imagen && /^https:\/\//.test(imagen) ? imagen : undefined,
    }];
  });
}

/** Busca la imagen principal (og:image) en el HTML de la nota. */
export function imagenDeHtml(html: string): string | undefined {
  const m = html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*content=["']([^"']+)["']/i)
    ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image|twitter:image)["']/i);
  const url = m?.[1]?.replace(/&amp;/g, '&');
  return url && /^https:\/\//.test(url) ? url : undefined;
}
