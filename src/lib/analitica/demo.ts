// Datos de DEMOSTRACIÓN de uso de la plataforma: sintéticos y deterministas (la misma semilla da siempre los mismos eventos), para que
// la vista «Uso de la plataforma» no salga vacía en la demo. Todos llevan demo: true. No son mediciones reales.

import type { DatosEvento, EventoUso, TipoEvento } from './tipos';

export const DIAS_DEMO = 180;
/** Fecha de corte de los datos de demostración (la misma de los datos sintéticos de GLOBO). */
export const FIN_DEMO = Date.UTC(2026, 10, 30, 23, 59, 59);
const SEMILLA = 20261201;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const RUTAS: [string, number][] = [['/', 30], ['/interacciones', 16], ['/interacciones/:id', 14], ['/oportunidades', 11], ['/actualidad', 8], ['/indices', 6], ['/tipologia', 3], ['/acerca', 3], ['/datos-abiertos', 4], ['/pais/:iso', 4], ['/ingresar', 2], ['/buzon', 1]];
const BUSQUEDAS: [string, number][] = [['movilidad', 9], ['educación 2025', 7], ['japón', 6], ['becas de maestría', 8], ['cambio climático', 6], ['turismo', 4], ['instrumentos firmados', 4], ['metro', 3], ['ods 11', 2], ['unión europea', 3], ['blockchain', 2], ['criptomonedas', 1], ['nueva zelanda', 1], ['inteligencia artificial', 3]];
const SIN_RESULTADO = new Set(['blockchain', 'criptomonedas', 'nueva zelanda']);
const FILTROS: [string, number][] = [['anio', 12], ['pdd', 8], ['region', 6], ['pais', 7], ['sector', 9], ['entidad', 4], ['cat', 5], ['tipo', 4], ['flujo', 3], ['nat', 2]];
const PREGUNTAS: { p: string; region?: string; tema?: string; ok: boolean; w: number }[] = [
  { p: 'alianzas de educación con asia en 2025', region: 'Asia y Pacífico', tema: 'Educación', ok: true, w: 8 },
  { p: 'interacciones con europa en 2024', region: 'Europa', ok: true, w: 7 },
  { p: 'qué hace bogotá con latinoamérica', region: 'América Latina y el Caribe', ok: true, w: 6 },
  { p: 'movilidad con japón', tema: 'Movilidad', ok: true, w: 6 },
  { p: 'becas de maestría abiertas', tema: 'Educación', ok: true, w: 7 },
  { p: 'convocatorias de clima', tema: 'Ambiente', ok: true, w: 5 },
  { p: 'cuántas interacciones hay en 2026', ok: true, w: 5 },
  { p: 'proyectos de salud con áfrica', region: 'Medio Oriente y África', tema: 'Salud', ok: true, w: 2 },
  { p: 'quiero hablar con una persona', ok: false, w: 3 },
  { p: 'blockchain en cooperación', ok: false, w: 2 },
  { p: 'cómo me inscribo a un curso', ok: false, w: 2 },
];
const DESCARGAS: [string, string, number][] = [['reporte_excel', 'csv', 5], ['datos_abiertos_interacciones', 'csv', 4], ['datos_abiertos_interacciones', 'json', 3], ['datos_abiertos_aliados', 'csv', 2], ['tendencias', 'csv', 2], ['datos_abiertos_oportunidades', 'csv', 2]];
const ACCIONES = ['crear_interaccion', 'enviar_a_revision', 'validar', 'aprobar', 'devolver', 'editar_interaccion'];
const TIPOS_REGISTRO = ['Universidad', 'Empresa', 'Organización social', 'Gobierno local', 'Persona'];
const TIPOS_SUGERENCIA = ['sugerencia', 'error en un dato', 'solicitud de información'];
// Elementos con data-track por pantalla y dónde suelen caer sus clics: [id, columna, fila, peso]
const CLICS: Record<string, [string, number, number, number][]> = {
  '/': [['nav-interacciones', 7, 0, 5], ['nav-oportunidades', 6, 0, 4], ['asistente-abrir', 9, 9, 6], ['inicio-buscar', 4, 2, 7], ['inicio-mapa', 5, 5, 4], ['iniciar-sesion', 9, 0, 3]],
  '/interacciones': [['filtro-panel', 1, 3, 8], ['listado-fila', 5, 4, 9], ['descargar-datos', 8, 1, 4], ['asistente-abrir', 9, 9, 3]],
  '/oportunidades': [['filtro-panel', 1, 3, 7], ['oferta-ver', 6, 4, 8], ['oferta-interes', 8, 5, 3]],
  '/datos-abiertos': [['descargar-csv', 5, 4, 8], ['descargar-json', 7, 4, 6], ['copiar-api', 4, 7, 3]],
};
const CLICS_DEFECTO: [string, number, number, number][] = [['nav-inicio', 2, 0, 3], ['contenido', 5, 4, 6], ['asistente-abrir', 9, 9, 3]];

const elegir = <T>(r: () => number, lista: [T, number][]): T => { const total = lista.reduce((s, x) => s + x[1], 0); let v = r() * total; for (const [x, w] of lista) { v -= w; if (v <= 0) return x; } return lista[0][0]; };
const entero = (r: () => number, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
const acotar = (n: number) => Math.min(9, Math.max(0, n));

let cache: EventoUso[] | null = null;

export function generarEventosDemo(): EventoUso[] {
  if (cache) return cache;
  const r = mulberry32(SEMILLA);
  const out: EventoUso[] = [];
  const inicio = FIN_DEMO - DIAS_DEMO * 864e5;
  for (let d = 0; d < DIAS_DEMO; d++) {
    const dia0 = inicio + d * 864e5;
    const diaSemana = new Date(dia0).getUTCDay();
    const base = (28 + d * 0.22) * (diaSemana === 0 || diaSemana === 6 ? 0.55 : 1.25);
    const sesiones = Math.round(base * (0.85 + r() * 0.3));
    for (let s = 0; s < sesiones; s++) {
      const sid = `sdemo-${d}-${s}`;
      const vid = `vdemo-${Math.floor(Math.pow(r(), 1.8) * 3200)}`;
      const dispositivo = r() < 0.58 ? 'celular' : 'escritorio';
      const origen = elegir(r, [['directo', 44], ['externo', 42], ['interno', 14]] as ['directo' | 'externo' | 'interno', number][]);
      let t = dia0 + entero(r, 7, 21) * 3_600_000 + entero(r, 0, 59) * 60_000;
      let ruta = '/';
      const poner = (tipo: TipoEvento, datos: DatosEvento = {}, rutaEvento = ruta) => { t += entero(r, 4, 90) * 1000; out.push({ t, sid, vid, tipo, ruta: rutaEvento, dispositivo, origen, datos, demo: true }); };
      const vistas = entero(r, 1, 4);
      for (let v = 0; v < vistas; v++) {
        ruta = v === 0 && r() < 0.55 ? '/' : elegir(r, RUTAS);
        poner('vista');
        const pts = CLICS[ruta] ?? CLICS_DEFECTO;
        for (let c = 0; c < entero(r, 0, 2); c++) {
          const [id, cx, cy] = r() < 0.2 ? [pts[0][0], entero(r, 0, 9), entero(r, 0, 9)] : (() => { const p = elegir(r, pts.map((x) => [x, x[3]] as [typeof x, number])); return [p[0], acotar(p[1] + entero(r, -1, 1)), acotar(p[2] + entero(r, -1, 1))]; })();
          poner('clic', { id: String(id), cx: Number(cx), cy: Number(cy) });
        }
      }
      if (r() < 0.28) for (let k = 0; k < entero(r, 1, 2); k++) { const texto = elegir(r, BUSQUEDAS); poner('busqueda', { texto, resultados: SIN_RESULTADO.has(texto) ? 0 : entero(r, 3, 220), origen: 'interna' }, '/interacciones'); }
      if (r() < 0.35) for (let k = 0; k < entero(r, 1, 3); k++) poner('filtro', { faceta: elegir(r, FILTROS) }, '/interacciones');
      if (r() < 0.12) for (let k = 0; k < entero(r, 1, 3); k++) { const q = elegir(r, PREGUNTAS.map((x) => [x, x.w] as [typeof x, number])); poner('asistente', { pregunta: q.p, entendio: q.ok, ...(q.region ? { region: q.region } : {}), ...(q.tema ? { tema: q.tema } : {}) }); }
      if (r() < 0.06) { const [recurso, formato] = elegir(r, DESCARGAS.map((x) => [[x[0], x[1]], x[2]] as [[string, string], number])); poner('descarga', { recurso, formato }); }
      if (r() < 0.012) poner('login', { perfil: r() < 0.7 ? 'ENLACE_ENTIDAD' : 'ADMIN' }, '/ingresar');
      if (r() < 0.012) poner('accion', { nombre: ACCIONES[entero(r, 0, ACCIONES.length - 1)] }, '/app/interacciones/:id');
      if (r() < 0.006) poner('registro', { tipo: TIPOS_REGISTRO[entero(r, 0, TIPOS_REGISTRO.length - 1)] }, '/registro');
      if (r() < 0.008) poner('sugerencia', { tipo: TIPOS_SUGERENCIA[entero(r, 0, 2)] }, '/buzon');
    }
  }
  cache = out.sort((a, b) => a.t - b.t);
  return cache;
}
