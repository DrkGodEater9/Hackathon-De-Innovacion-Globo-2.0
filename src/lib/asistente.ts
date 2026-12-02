// Asistente de GLOBO (simulado con reglas). Entiende preguntas en lenguaje natural sobre interacciones,
// oportunidades, índices, noticias, tipología y relacionamiento; responde con datos de GLOBO, dice de dónde salen
// y propone los filtros para que la persona los aplique con un clic.
// En producción se reemplaza por un modelo de IA que use las mismas herramientas de consulta.

import { ALIADOS, ENTIDADES, FLUJO, NATURALEZAS, PAISES, SECTORES, TIPOLOGIA, aliadoPorId, entidadPorId, paisPorIso } from '../data/catalogos';
import { INDICES, tendencia } from '../data/indices';
import { HOY, NOTICIAS, PROYECTOS } from '../data/radar';
import type { Interaccion } from '../data/types';
import type { OrigenRespuesta, Tarjeta } from './chatTipos';
import { facetar, type Seleccion } from './facetas';
import { FACETAS_LISTADO } from './filtrosInteracciones';
import { countBy, norm, num } from './format';
import { OFERTAS, TEMAS_RE } from './oferta';
import { regionesEnTexto } from './regiones';
import { evaluarTodos, NIVELES } from './relacionamiento';

export interface Enlace { label: string; to: string }
export interface Respuesta {
  texto: string[];
  datos?: [string, string][];
  filtros?: string[];
  /** false si el asistente no entendió la pregunta (se usa para medir cuántas preguntas quedan sin respuesta útil). */
  entendio?: boolean;
  /** Partes de la pregunta que no se pudieron traducir a un filtro (se avisan, no se ignoran en silencio). */
  noAplicado?: string[];
  enlaces?: Enlace[];
  sugerencias?: string[];
  fuente?: string;
  /** Tarjetas armadas por el backend de agentes con datos reales (ofertas, noticias, interacciones…). */
  tarjetas?: Tarjeta[];
  /** Quién respondió: IA (proveedor y modelo), guardián o reglas locales. */
  origen?: OrigenRespuesta;
  aviso?: string;
}

export const PERFILES = ['Soy ciudadano o ciudadana', 'Represento una universidad', 'Represento una empresa', 'Trabajo en una entidad del Distrito', 'Represento otra ciudad u organismo'];

const ALIAS_PAIS: [string, string][] = [
  ['eeuu', '840'], ['ee uu', '840'], ['usa', '840'], ['corea', '410'], ['inglaterra', '826'], ['uk', '826'],
  ['holanda', '528'], ['emiratos', '784'], ['dubai', '784'], ['republica checa', '203'],
];
const ALIAS_SECTOR: [RegExp, string][] = [
  [/movilidad|transporte|metro|transmilenio/, 'Movilidad'], [/ambient|clima|aire\b|biodivers/, 'Ambiente'], [/\bsalud/, 'Salud'],
  [/educaci|colegio/, 'Educación'], [/cultura|deporte|recreaci|\bartes?\b/, 'Cultura, Recreación y Deporte'], [/habitat|vivienda/, 'Hábitat'],
  [/\bmujer|genero/, 'Mujer'], [/seguridad|convivencia|justicia/, 'Seguridad, Convivencia y Justicia'], [/hacienda|finanzas/, 'Hacienda'],
  [/planeaci/, 'Planeación'], [/sector gobierno|secretaria de gobierno/, 'Gobierno'], [/integracion social|pobreza|migrant/, 'Integración Social'],
  [/desarrollo economico|economia|turismo|industria/, 'Desarrollo Económico, Industria y Turismo'], [/juridic/, 'Gestión Jurídica'], [/gestion publica/, 'Gestión Pública'],
];
const ALIAS_TIPO: [RegExp, string][] = [
  [/rodaje|pelicula|serie|audiovisual/, 'Producción audiovisual (rodaje)'], [/congreso|convenci|mice/, 'Congreso o evento de negocios (MICE)'],
  [/festival/, 'Evento cultural o festival'], [/deportiv|maraton/, 'Evento deportivo'], [/feria/, 'Feria o exposición'],
  [/visita/, 'Visita oficial recibida'], [/mision/, 'Misión oficial al exterior'], [/premio|reconocimiento/, 'Premio o reconocimiento'],
  [/asistencia tecnica/, 'Asistencia técnica'], [/donaci/, 'Donación en especie'], [/curso|capacitaci|\bformaci/, 'Formación, becas y capacitación'],
  [/buenas practicas|intercambio/, 'Intercambio de conocimiento y buenas prácticas'], [/inversion extranjera|nueva sede/, 'Anuncio de inversión extranjera'],
  [/rueda de negocios|mision comercial/, 'Misión comercial o rueda de negocios'], [/ruta aerea|vuelo|conectividad/, 'Conectividad aérea'], [/sur-sur|sur sur|triangular/, 'Cooperación Sur-Sur y triangular'],
];
const ALIAS_CAT: [RegExp, string][] = [
  [/diplomacia|posicionamiento/, 'Diplomacia de ciudad y posicionamiento'], [/eventos?|producciones/, 'Eventos y producciones internacionales en Bogotá'],
  [/inversion|comercio/, 'Inversión, comercio y turismo'], [/col-col|colcol|col col/, 'Cooperación Col-Col'],
];
const ALIAS_NAT: [RegExp, string][] = [
  [/universidad|academia|academic/, 'Academia'], [/empresa|privad/, 'Empresa'], [/\bong\b|fundaci/, 'ESAL / ONG / fundación'],
  [/multilateral|organismos?\b|redes de ciudades/, 'Red / organismo multilateral'], [/gobiernos? locales?|otras ciudades|alcaldias/, 'Gobierno local'], [/embajada|gobiernos? nacional/, 'Gobierno nacional'],
];

/** Sigla o nombre corto de un aliado para reconocerlo en la pregunta. */
const claveAliado = (nombre: string) => {
  const p = nombre.split(' ')[0];
  return /^[A-ZÁÉÍÓÚ0-9-]{2,7}$/.test(p) ? p : nombre.replace(/ \(.*\)$/, '');
};

interface Entidades {
  sel: Seleccion;
  etiquetas: string[];
  paises: string[];
  sectores: string[];
  aliados: string[];
  temas: string[];
  /** Frases de la pregunta que no se pudieron traducir a un filtro. */
  noAplicado: string[];
}

// Palabras que no son filtros: conectores, verbos de pedir y palabras generales del tema («interacciones», «alianzas»…).
const PARADAS = new Set(('de del la las el los un una unos unas y o e u a al con sin por para en entre sobre desde hasta hacia que cual cuales cuanto cuantos cuantas cuanta como donde quien quienes hay hace hacen hizo tiene tienen son es ser fue fueron esta estan estoy quiero quisiera puedo puedes dame dime muestrame mostrar muestra ver saber busca buscar lista listar listado me mi mis su sus se lo le les muy mas menos todo todos toda todas otro otra otros otras algun alguna algunos algunas ya si no hoy tambien solo solamente cada').split(' '));
const GENERICAS = new Set(('interaccion interacciones alianza alianzas cooperacion cooperaciones proyecto proyectos aliado aliados pais paises entidad entidades sector sectores bogota globo resultado resultados informacion datos resumen total cifras numero panorama actividad iniciativas relacion relaciones convenio convenios acuerdo acuerdos tipo tipos categoria categorias anio anios ano anos region regiones registro registros').split(' '));

function detectar(q: string, original: string): Entidades {
  const sel: Seleccion = {};
  const etiquetas: string[] = [];
  // Palabras (o comienzos de palabra, como «universidad» en «universidades») que ya se tradujeron a un filtro.
  const consumidas = new Set<string>();
  const consumir = (t: string) => norm(t).split(/[^a-z0-9]+/).filter(Boolean).forEach((x) => consumidas.add(x));
  const estaConsumida = (n: string) => consumidas.has(n) || [...consumidas].some((c) => c.length >= 4 && n.startsWith(c));
  const add = (id: string, v: string, label: string, fuente?: string) => { consumir(label); if (fuente) consumir(fuente); (sel[id] ??= []).includes(v) || (sel[id].push(v), etiquetas.push(label)); };
  const coincide = (re: RegExp) => q.match(re)?.[0];

  for (const p of PAISES) if (new RegExp(`\\b${norm(p.nombre)}\\b`).test(q)) add('pais', p.iso, p.nombre);
  for (const [a, iso] of ALIAS_PAIS) if (new RegExp(`\\b${a}\\b`).test(q)) add('pais', iso, paisPorIso.get(iso)!.nombre, a);
  if (/multilateral(es)?\b/.test(q) && !/red|organismo multilateral/.test(q)) add('pais', 'MULTI', 'Organismos multilaterales');

  for (const s of SECTORES) if (s !== 'Gobierno' && q.includes(norm(s))) add('sector', s, `Sector ${s}`);
  if (!sel.sector) for (const [re, s] of ALIAS_SECTOR) if (re.test(q)) { add('sector', s, `Sector ${s}`, coincide(re)); break; }

  for (const c of TIPOLOGIA) if (q.includes(norm(c.nombre))) add('cat', c.nombre, c.nombre);
  if (!sel.cat) for (const [re, c] of ALIAS_CAT) if (re.test(q)) { add('cat', c, c, coincide(re)); break; }
  for (const [re, t] of ALIAS_TIPO) if (re.test(q)) add('tipo', t, t, coincide(re));
  if (sel.tipo && sel.cat) { delete sel.cat; etiquetas.splice(0, etiquetas.length, ...etiquetas.filter((e) => !TIPOLOGIA.some((c) => c.nombre === e))); }

  for (const m of q.matchAll(/\b(202[2-6])\b/g)) add('anio', m[1], `Año ${m[1]}`, m[1]);
  for (const a of ALIADOS) {
    const k = claveAliado(a.nombre);
    const re = k.length <= 7 && k === k.toUpperCase() ? new RegExp(`\\b${k.replace(/[-]/g, '\\-')}\\b`) : null;
    if (re ? re.test(original) : q.includes(norm(k))) add('aliado', a.id, a.nombre);
  }
  for (const e of ENTIDADES) if (new RegExp(`\\b${e.sigla}\\b`).test(original) || q.includes(norm(e.nombre))) add('entidad', e.id, e.nombre);
  for (const [re, n] of ALIAS_NAT) if (re.test(q) && NATURALEZAS.includes(n as never)) { add('nat', n, `Aliados: ${n}`, coincide(re)); break; }

  // Región del aliado («Asia», «Latinoamérica», «europeos»…). Si la palabra es parte del nombre de un aliado ya reconocido
  // (p. ej. «Banco de Desarrollo de América Latina»), no se agrega como región.
  const nombresAliados = (sel.aliado ?? []).map((id) => norm(aliadoPorId.get(id)?.nombre ?? ''));
  for (const r of regionesEnTexto(q)) if (!nombresAliados.some((n) => n.includes(r.texto))) add('region', r.region, `Región: ${r.region}`, r.texto);

  if (/aprobad/.test(q)) add('flujo', 'APROBADA', FLUJO.APROBADA, 'aprobadas aprobada aprobados aprobado');
  if (/en revision|pendientes? de revis/.test(q)) { consumir('en revision pendientes pendiente revisar'); add('flujo', 'REVISION_CDRI', FLUJO.REVISION_CDRI); add('flujo', 'REVISION_ADMIN', FLUJO.REVISION_ADMIN); }
  if (/diligenciamiento|borrador/.test(q)) add('flujo', 'BORRADOR', FLUJO.BORRADOR, 'diligenciamiento borrador borradores');
  if (/devuelt/.test(q)) add('flujo', 'DEVUELTA', FLUJO.DEVUELTA, 'devuelta devueltas devuelto devueltos');
  if (/vigente/.test(q)) add('estado', 'Vigente', 'Vigentes', 'vigente vigentes');
  if (/terminad|finalizad/.test(q)) add('estado', 'Terminado', 'Terminadas', 'terminada terminadas terminado terminados finalizada finalizadas finalizado finalizados');

  const temas = TEMAS_RE.filter(([, re]) => re.test(original)).map(([t]) => t);

  // Lo que no se pudo traducir a un filtro: se junta en frases («Nueva Zelanda») y se avisa en lugar de ignorarlo.
  const noAplicado: string[] = [];
  let actual: string[] = [];
  const cerrar = () => { if (actual.length) noAplicado.push(actual.join(' ')); actual = []; };
  for (const palabra of original.match(/[\p{L}\p{N}]+/gu) ?? []) {
    const n = norm(palabra);
    const esFiltroAnio = /^\d+$/.test(n);
    const sinTraducir = n.length >= 3 && !PARADAS.has(n) && !GENERICAS.has(n) && !estaConsumida(n) && (esFiltroAnio ? n.length === 4 : true);
    if (sinTraducir) actual.push(palabra); else cerrar();
  }
  cerrar();
  return { sel, etiquetas, paises: sel.pais ?? [], sectores: sel.sector ?? [], aliados: sel.aliado ?? [], temas, noAplicado };
}

const qs = (sel: Seleccion) => {
  const p = new URLSearchParams();
  Object.entries(sel).forEach(([k, vs]) => vs.forEach((v) => p.append(k, v)));
  return p.toString();
};
const top = (pares: [string, number][], n = 3) => pares.slice(0, n).map(([k, v]) => `${k} (${num(v)})`).join(', ');

export function responder(pregunta: string, ctx: { interacciones: Interaccion[]; conSesion: boolean }): Respuesta {
  const q = norm(pregunta).replace(/[¿?¡!.,;:]/g, ' ').replace(/\s+/g, ' ').trim();
  const e = detectar(q, pregunta);
  const { interacciones, conSesion } = ctx;

  // ---- Perfiles (conversación guiada)
  if (/^soy ciudadan/.test(q)) return {
    texto: ['¡Gracias! Te muestro lo que hace Bogotá en el mundo. Puedes preguntarme por un país, un tema o un sector.'],
    sugerencias: ['¿Qué hace Bogotá con Japón?', '¿Cuántas interacciones hay en movilidad?', '¿Qué noticias hay hoy?', '¿Cómo está Bogotá en los índices internacionales?'],
  };
  if (/^represento una universidad/.test(q)) return {
    texto: ['Para la academia suelen ser útiles las becas y convocatorias abiertas, y los aliados académicos con los que Bogotá ya trabaja.'],
    sugerencias: ['Becas abiertas de educación', 'Interacciones con universidades', '¿Cómo está Bogotá en QS Best Student Cities?'],
  };
  if (/^represento una empresa/.test(q)) return {
    texto: ['Para empresas: anuncios de inversión, ruedas de negocios y eventos internacionales en la ciudad, además de convocatorias de innovación.'],
    sugerencias: ['Anuncios de inversión extranjera en 2026', 'Convocatorias abiertas de innovación', 'Congresos internacionales en Bogotá'],
  };
  if (/^trabajo en una entidad/.test(q)) return {
    texto: ['Para las entidades: puedes consultar la actividad de tu sector, las oportunidades por tema y, con sesión, a quién conviene priorizar.'],
    sugerencias: ['Interacciones del sector Ambiente en 2026', '¿Con quién conversar en movilidad?', 'Índices del sector Movilidad', 'Convocatorias abiertas de clima'],
  };
  if (/^represento otra ciudad/.test(q)) return {
    texto: ['Te puedo mostrar con qué ciudades y organismos trabaja Bogotá, y en qué temas tiene experiencia para compartir.'],
    sugerencias: ['Interacciones con gobiernos locales', '¿Qué hace Bogotá con la Unión Europea?', 'Cooperación Sur-Sur de Bogotá'],
  };

  // ---- Saludo o ayuda
  if (!q || /^(hola|buen[oa]s|hey|ayuda|que puedes|qué puedes|como funciona)/.test(q)) return {
    texto: [
      'Hola, soy el asistente de GLOBO. Respondo con los datos del sistema y te propongo filtros para que veas el detalle.',
      'Para orientarte mejor, ¿quién eres?',
    ],
    sugerencias: PERFILES,
  };

  // ---- Tipología
  if (/tipolog|como registr|que tipo de interacc|definicion|que es una interacc/.test(q)) {
    const t = e.sel.tipo?.[0] ? TIPOLOGIA.flatMap((c) => c.tipos).find((x) => x.nombre === e.sel.tipo![0]) : null;
    return {
      texto: t
        ? [`«${t.nombre}»: ${t.definicion}`, `Ejemplo: ${t.ejemplo}`]
        : [`GLOBO 2.0 registra cualquier actividad internacional, no solo cooperación. Hay ${TIPOLOGIA.length} categorías y ${TIPOLOGIA.reduce((s, c) => s + c.tipos.length, 0)} tipos.`, TIPOLOGIA.map((c) => c.nombre).join(' · ')],
      enlaces: [{ label: 'Ver tipología completa', to: '/tipologia' }],
      fuente: 'Tipología de interacciones de GLOBO 2.0',
    };
  }

  // ---- Semáforo de relacionamiento
  if (/conversar|relacionar(nos|se)?|confiable|semaforo|debida diligencia|con quien (deberia|podria|conviene)|priorizar/.test(q)) {
    if (!conSesion) return {
      texto: ['La recomendación de relacionamiento es información de uso interno de la Administración. Inicia sesión para consultarla.'],
      enlaces: [{ label: 'Iniciar sesión', to: '/ingresar' }],
    };
    let evals = evaluarTodos(interacciones);
    if (e.aliados.length) evals = evals.filter((x) => x.aliadoId && e.aliados.includes(x.aliadoId));
    else if (e.paises.length) evals = evals.filter((x) => x.aliadoId && e.paises.includes(aliadoPorId.get(x.aliadoId)?.pais ?? 'MULTI'));
    else if (e.sectores.length) {
      const ids = new Set(interacciones.filter((i) => e.sectores.includes(entidadPorId.get(i.entidadId)?.sector ?? '')).flatMap((i) => i.aliados.map((a) => a.aliadoId)));
      evals = evals.filter((x) => x.aliadoId && ids.has(x.aliadoId) && x.nivel === 'priorizar');
    }
    const muestra = evals.slice(0, 6);
    return {
      texto: muestra.length ? ['Esta es la recomendación del semáforo (calculada con reglas visibles; la decisión es de la Consejería):'] : ['No encontré organizaciones con esos criterios en el semáforo.'],
      datos: muestra.map((x) => [x.nombre, `${NIVELES[x.nivel].label} · ${x.razones[0]}`]),
      filtros: e.etiquetas,
      enlaces: [{ label: 'Abrir el semáforo completo', to: '/app/relacionamiento' }],
      fuente: 'Semáforo de relacionamiento de GLOBO (historial de GLOBO y verificación simulada)',
    };
  }

  // ---- Índices
  if (/indice|ranking|\bposicion(es)?\b|posicionada|clasificacion|escalafon|kearney|iese|icca|tomtom|iqair|euromonitor|startupblink|qs best|liveability|prosperity/.test(q)) {
    const porNombre = INDICES.filter((ix) => q.includes(norm(ix.organizacion.split(' ')[0])) || q.includes(norm(ix.nombre)));
    const ixs = porNombre.length ? porNombre : e.sectores.length ? INDICES.filter((ix) => ix.sectores.some((s) => e.sectores.includes(s))) : INDICES;
    const mejoran = ixs.filter((ix) => tendencia(ix).mejora > 0);
    return {
      texto: [
        porNombre.length ? 'Esto es lo que tengo de ese índice:' : e.sectores.length ? `Índices que dependen del sector ${e.sectores.join(', ')}:` : `Bogotá aparece en ${ixs.length} índices que seguimos; mejora en ${mejoran.length}.`,
      ],
      datos: ixs.slice(0, 6).map((ix) => { const t = tendencia(ix); return [`${ix.nombre} (${ix.organizacion})`, `Puesto ${num(t.ult)} de ${num(ix.ciudades)} · ${t.mejora > 0 ? 'mejora' : t.mejora < 0 ? 'empeora' : 'sin cambio'}`]; }),
      enlaces: [{ label: 'Ver índices', to: `/indices${e.sectores.length ? '?' + qs({ sector: e.sectores }) : ''}` }],
      fuente: 'Índices internacionales · posiciones ilustrativas en este prototipo',
    };
  }

  // ---- Oportunidades
  if (/convocatori|beca|oportunidad|subvenci|financiaci|fondos?\b|postular|grant|abiertas/.test(q)) {
    let ofs = OFERTAS.filter((o) => o.estado !== 'Cerrada');
    if (e.temas.length) ofs = ofs.filter((o) => o.temas.some((t) => e.temas.includes(t)));
    if (e.paises.length) ofs = ofs.filter((o) => o.paises.some((p) => e.paises.includes(p)));
    if (e.aliados.length) ofs = ofs.filter((o) => o.aliadoIds.some((a) => e.aliados.includes(a)));
    if (/beca/.test(q)) ofs = ofs.filter((o) => o.t === 'Educación y becas');
    if (/aliad/.test(q)) ofs = ofs.filter((o) => o.aliadoIds.length);
    ofs.sort((a, b) => a.dias - b.dias);
    const sel: Seleccion = { estado: ['Abierta', 'Por cerrar'] };
    if (e.temas.length) sel.tema = e.temas;
    if (e.paises.length) sel.pais = e.paises;
    if (/beca/.test(q)) sel.tipo = ['Educación y becas'];
    if (/aliad/.test(q)) sel.relacion = ['Oferente ya es aliado de Bogotá'];
    return {
      texto: ofs.length ? [`Encontré ${num(ofs.length)} oportunidades vigentes. Las que cierran primero:`] : ['No encontré oportunidades vigentes con esos criterios. Prueba con otro tema o revisa las cerradas como referencia.'],
      datos: ofs.slice(0, 4).map((o) => [o.n, `${o.t} · ${o.dias === 0 ? "cierra hoy" : `cierra en ${o.dias} ${o.dias === 1 ? "día" : "días"}`}`]),
      filtros: [...e.temas.map((t) => `Tema ${t}`), ...e.paises.map((p) => paisPorIso.get(p)!.nombre)],
      enlaces: [{ label: 'Ver oportunidades', to: `/oportunidades?${qs(sel)}` }],
      fuente: 'Boletín de Oferta Internacional para Bogotá',
    };
  }

  // ---- Noticias / actualidad
  if (/noticia|actualidad|novedad|radar|que pasa|que esta pasando|hoy\b|geopolit/.test(q)) {
    const proyecto = PROYECTOS.find((p) => q.includes(norm(p.nombre).split(' ').slice(0, 3).join(' ')) || (e.sectores.length && e.sectores.includes(p.sector)));
    let ns = NOTICIAS;
    if (e.paises.length) ns = ns.filter((n) => n.paises.some((p) => e.paises.includes(p)));
    if (e.aliados.length) ns = ns.filter((n) => n.aliados.some((a) => e.aliados.some((id) => aliadoPorId.get(id)?.nombre === a)));
    if (proyecto && !e.paises.length) ns = ns.filter((n) => n.proyecto === proyecto.id);
    if (/\bhoy\b/.test(q) && !e.paises.length && !proyecto) ns = ns.filter((n) => n.fecha === HOY);
    const sel: Seleccion = {};
    if (e.paises.length) sel.pais = e.paises;
    if (proyecto && !e.paises.length) sel.proyecto = [proyecto.id];
    return {
      texto: ns.length ? [`Hay ${ns.length} novedades en el radar${proyecto ? ` sobre ${proyecto.nombre}` : ''}. Las más recientes:`, 'Recuerda: en este prototipo las noticias son simuladas.'] : ['El radar no tiene novedades con esos criterios.'],
      datos: ns.slice(0, 3).map((n) => [n.titular, `${n.ambito} · Lectura: ${n.lectura}`]),
      enlaces: [{ label: 'Ver actualidad', to: `/actualidad${Object.keys(sel).length ? '?' + qs(sel) : ''}` }, ...e.paises.slice(0, 1).map((p) => ({ label: `Ficha de ${paisPorIso.get(p)!.nombre}`, to: `/pais/${p}` }))],
      fuente: 'Radar internacional de GLOBO (contenido simulado)',
    };
  }

  // ---- Interacciones (consulta por defecto)
  const hayEntidades = Object.keys(e.sel).length > 0;
  if (!hayEntidades && !/interacci|cuant|cooperaci|aliad|pais|relacion|bogota|que hace/.test(q)) return {
    texto: ['No estoy seguro de haber entendido. ¿Sobre qué quieres saber?'],
    entendio: false,
    sugerencias: ['¿Cuántas interacciones hay en 2026?', 'Convocatorias abiertas de clima', '¿Qué noticias hay hoy?', 'Índices del sector Movilidad', '¿Qué es una interacción?'],
  };
  const { resultado } = facetar(interacciones, FACETAS_LISTADO, e.sel);
  if (!resultado.length) return {
    texto: [`No encontré interacciones con: ${e.etiquetas.join(', ')}. Prueba quitando alguna condición.`],
    filtros: e.etiquetas,
    noAplicado: e.noAplicado.length ? e.noAplicado : undefined,
    sugerencias: ['¿Cuántas interacciones hay en 2026?', '¿Con qué países trabaja más Bogotá?'],
    fuente: 'GLOBO · fecha de corte 30 nov 2026',
  };
  // Con una región pedida, el resumen cuenta solo a los aliados de esa región (si no, aparecerían aliados de España o multilaterales).
  const regionDe = (aliadoId: string) => { const p = aliadoPorId.get(aliadoId)?.pais; return p ? paisPorIso.get(p)?.region ?? '—' : 'Multilateral'; };
  const regionesPedidas = e.sel.region;
  const aliadosDe = (i: Interaccion) => (regionesPedidas ? i.aliados.filter((a) => regionesPedidas.includes(regionDe(a.aliadoId))) : i.aliados);
  const aliados = countBy(resultado, (i) => aliadosDe(i).map((a) => aliadoPorId.get(a.aliadoId)?.nombre ?? '—'));
  const tipos = countBy(resultado, (i) => i.tipoColaboracion);
  const paises = countBy(resultado, (i) => aliadosDe(i).map((a) => { const p = aliadoPorId.get(a.aliadoId)?.pais; return p ? paisPorIso.get(p)!.nombre : 'Multilateral'; }));
  const entidades = countBy(resultado, (i) => entidadPorId.get(i.entidadId)?.sigla ?? '—');
  const vigentes = resultado.filter((i) => i.estado === 'Vigente').length;
  const datos: [string, string][] = [
    ['Interacciones', num(resultado.length)],
    ['Vigentes', num(vigentes)],
    ['Aliados principales', top(aliados)],
    ['Tipos más frecuentes', top(tipos)],
  ];
  if (!e.paises.length) datos.push([regionesPedidas ? 'Países de la región' : 'Países', top(paises)]);
  if (!e.sel.entidad) datos.push(['Entidades', top(entidades)]);
  const params = qs(e.sel);
  return {
    texto: [hayEntidades ? `Encontré ${num(resultado.length)} interacciones con estos filtros:` : `GLOBO tiene ${num(resultado.length)} interacciones registradas. Este es el panorama:`],
    datos,
    filtros: e.etiquetas,
    noAplicado: e.noAplicado.length ? e.noAplicado : undefined,
    enlaces: [
      { label: hayEntidades ? 'Aplicar filtros en el resumen' : 'Ver el resumen', to: `/${params ? '?' + params : ''}` },
      { label: 'Ver el listado', to: `/interacciones${params ? '?' + params : ''}` },
      ...e.paises.filter((p) => p !== 'MULTI').slice(0, 1).map((p) => ({ label: `Ficha de ${paisPorIso.get(p)!.nombre}`, to: `/pais/${p}` })),
    ],
    sugerencias: e.paises.length ? [`¿Qué noticias hay de ${paisPorIso.get(e.paises[0])?.nombre ?? 'este país'}?`, ...(conSesion ? [`¿Con quién conversar en ${paisPorIso.get(e.paises[0])?.nombre}?`] : [])] : undefined,
    fuente: 'GLOBO · fecha de corte 30 nov 2026',
  };
}

