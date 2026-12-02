// Punto de entrada de Google Apps Script. `npm run gas:construir` empaqueta esto (y todo el agente) en gas/Code.js.
// Despliegue: aplicación web con «Ejecutar como: yo» y «Acceso: cualquier persona». Ver gas/README.md.
//
// Funciones globales que el build expone (y que se pueden ejecutar desde el editor de Apps Script):
//   doGet, doPost         aplicación web
//   vigiaCorrida          corrida del Vigía y del radar automático (la llaman los activadores de las 6:00 y las 13:00)
//   instalarActivadores   crea los dos activadores (idempotente)
//   configurar            crea las propiedades del script que falten y dice cuáles debes llenar tú
//   cargarSemillas        sube a las hojas los datos del prototipo (oferta, noticias, interacciones, fuentes)

import { leerConfig } from '../config.ts';
import { crearClienteLLM } from '../llm.ts';
import { crearLimitadorVentana } from '../limite.ts';
import { atenderSolicitud, type DepsNucleo, type OperacionesAdmin, type Salida } from '../nucleo.ts';
import { instalarPromesaSincrona, correrSincrono } from '../gas/promesa-sincrona.ts';
import { contadoresCache, crearAlmacenSpreadsheet, crearBloqueo, hmacHex, hoyBogota, leerEnvGas, pausasCache, sha256Hex, traerVariosGas, transporteUrlFetch, ZONA, type Uso } from '../gas/plataforma.ts';
import { filaANoticia, filaAOferta, ofertaAFila, type FilaNoticia, type FilaOferta } from '../repositorio/filas.ts';
import { crearRepositorioHojas, ESQUEMAS, type AlmacenHojas, type Tabla } from '../repositorio/hojas.ts';
import { cargarSemillas as cargarSemillasEnHojas } from '../semillas.ts';
import { vigiaEnHojas } from '../vigia/corrida-hojas.ts';
import { enriquecerOferta, type OfertaRaw } from '../../src/lib/oferta.ts';
import { hallazgoDeNoticia, hallazgoDeOferta, type Hallazgo } from '../../src/lib/vigia.ts';

// Apps Script exige que doPost devuelva su resultado de forma síncrona. Todo su I/O ya es síncrono, así que el paquete
// reemplaza `Promise` por una versión síncrona (ver agente/gas/promesa-sincrona.ts) y el código async/await del agente no cambia.
instalarPromesaSincrona();

const TIEMPO_MAX_CORRIDA_MS = 5 * 60_000; // Apps Script corta a los 6 min: se termina con elegancia con 60 s de margen

// ---------- Propiedades del script ----------

const DEFECTOS_NO_SECRETOS: Record<string, string> = {
  LLM_PROVEEDORES: 'groq,gemini,openrouter',
  VIGIA_MAX_IA: '30',
  RADAR_MAX_IA: '20',
  AGENTE_MAX_PASOS: '4',
  LIMITE_PUBLICO: '20',
  LIMITE_SESION: '60',
  LIMITE_GLOBAL_HORA: '300',
};
/** Se crean vacías para que se vean en «Propiedades del script»; las llena la persona. Nunca se escriben llaves aquí. */
const PARA_LLENAR = ['SHEET_ID', 'CRON_TOKEN', 'GROQ_API_KEY', 'GEMINI_API_KEY', 'OPENROUTER_API_KEY'];
const LLAVES_IA = ['GROQ_API_KEY', 'GEMINI_API_KEY', 'OPENROUTER_API_KEY'];

/** Crea lo que falte y devuelve qué debe llenar la persona. No imprime valores de propiedades. */
function configurar() {
  const p = PropertiesService.getScriptProperties();
  const creadas: string[] = [];
  for (const [k, v] of Object.entries(DEFECTOS_NO_SECRETOS)) if (p.getProperty(k) == null) { p.setProperty(k, v); creadas.push(k); }
  for (const k of PARA_LLENAR) if (p.getProperty(k) == null) { p.setProperty(k, ''); creadas.push(k); }
  // La sal del «Me interesa» es un valor aleatorio interno: nadie tiene que conocerla.
  if (!p.getProperty('INTERES_SAL')) { p.setProperty('INTERES_SAL', Utilities.getUuid() + Utilities.getUuid()); creadas.push('INTERES_SAL (generada al azar)'); }
  // Secreto con el que se firman los tokens de sesión y se esconden los documentos. Si se cambia, todas las sesiones se cierran
  // y hay que volver a crear los usuarios (la llave de documento depende de él).
  if (!p.getProperty('SESION_SECRETO')) { p.setProperty('SESION_SECRETO', Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid()); creadas.push('SESION_SECRETO (generado al azar)'); }

  const vacio = (k: string) => !p.getProperty(k);
  const faltan: string[] = [];
  if (vacio('SHEET_ID')) faltan.push('SHEET_ID: el ID de la hoja de cálculo GLOBO_DB (el texto largo de su URL)');
  if (vacio('CRON_TOKEN')) faltan.push('CRON_TOKEN: una clave que inventes tú, para las operaciones de administración');
  if (LLAVES_IA.every(vacio)) faltan.push('al menos una llave de IA: GROQ_API_KEY, GEMINI_API_KEY u OPENROUTER_API_KEY (varias llaves separadas por coma)');
  const resumen = { creadas, faltan };
  console.log(`configurar(): ${creadas.length ? 'creó ' + creadas.join(', ') : 'no hubo nada que crear'}.`);
  console.log(faltan.length ? `Falta que llenes en Propiedades del script:\n- ${faltan.join('\n- ')}` : 'Propiedades completas.');
  return resumen;
}

// ---------- Dependencias de cada ejecución ----------

interface Entorno { deps: DepsNucleo; almacen: AlmacenHojas; uso: Uso }

/**
 * El secreto de sesión es un valor aleatorio interno (nadie tiene que conocerlo). Si falta —por ejemplo, porque se subió el código
 * nuevo y no se volvió a ejecutar configurar()— se crea aquí, una sola vez y dentro del bloqueo del script, para que el inicio de
 * sesión no falle con «sin_configurar». Si ya existe no se toca: cambiarlo cerraría todas las sesiones e invalidaría los usuarios.
 */
function asegurarSecretoSesion() {
  const p = PropertiesService.getScriptProperties();
  if (p.getProperty('SESION_SECRETO')) return;
  const lock = LockService.getScriptLock();
  lock.waitLock(20_000);
  try {
    if (!p.getProperty('SESION_SECRETO')) p.setProperty('SESION_SECRETO', Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid());
  } finally {
    lock.releaseLock();
  }
}

function construir(inicio: number = Date.now()): Entorno {
  const env = leerEnvGas;
  const idHoja = env('SHEET_ID');
  if (!idHoja) throw new SinConfigurar('Falta SHEET_ID en las propiedades del script. Ejecuta configurar() y llénalo.');
  asegurarSecretoSesion();
  const config = leerConfig(env);
  const uso: Uso = { http: 0 };
  const llm = crearClienteLLM(config.proveedores, config.timeoutMs, {
    transporte: transporteUrlFetch(uso),
    pausas: pausasCache(),
    dormir: async (ms) => { Utilities.sleep(ms); },
  });
  const bloqueo = crearBloqueo();
  const almacen = crearAlmacenSpreadsheet(idHoja, bloqueo);
  const repo = crearRepositorioHojas(almacen);

  const vigia = () => vigiaEnHojas({
    almacen, llm, traerVarios: traerVariosGas(uso), hoy: hoyBogota(), maxIA: Number(env('VIGIA_MAX_IA') ?? 30), maxIARadar: Number(env('RADAR_MAX_IA') ?? 20),
    hayTiempo: () => Date.now() - inicio < TIEMPO_MAX_CORRIDA_MS, llamadasHttp: () => uso.http,
  });

  const lotes = (tabla: Tabla, filas: Record<string, unknown>[]) => { for (let i = 0; i < filas.length; i += 500) almacen.upsert(tabla, filas.slice(i, i + 500)); };
  const clasificacion = (id: string, h: Hallazgo) => ({
    id, pdd_objetivo: h.pdd.objetivo, pdd_programas: h.pdd.programas, pdd_metas: h.pdd.metas, relevancia: h.relevancia, justificacion: h.justificacion,
    es_aliado: h.esAliado, organizacion: h.organizacion,
  });

  const admin: OperacionesAdmin = {
    vigia: async () => vigia(),
    async cargarOfertas(items: OfertaRaw[]) {
      const filas = [...new Map(items.map((o) => enriquecerOferta({ n: o.n, d: o.d ?? '', t: o.t ?? 'Convocatorias', f: o.f, u: o.u })).map((o) => [o.id, { ...ofertaAFila(o), origen: 'boletin' }])).values()];
      lotes('ofertas', filas);
      return { cargadas: filas.length };
    },
    // Reclasifica contra el Plan de Desarrollo lo que NO viene del Vigía (que ya trae su propia clasificación).
    async reclasificar() {
      const ofertas = (almacen.leer('ofertas') as unknown as FilaOferta[]).filter((f) => f.origen !== 'vigia' && f.cierre);
      const noticias = (almacen.leer('noticias') as unknown as FilaNoticia[]).filter((f) => f.origen !== 'vigia');
      lotes('ofertas', ofertas.map((f) => clasificacion(f.id, hallazgoDeOferta({ ...filaAOferta(f), f: f.cierre! }))));
      lotes('noticias', noticias.map((f) => clasificacion(f.id, hallazgoDeNoticia(filaANoticia(f)))));
      return { ofertas: ofertas.length, noticias: noticias.length };
    },
    semillas: async () => cargarSemillasEnHojas(almacen),
    async estado() {
      const p = PropertiesService.getScriptProperties();
      return {
        tablas: Object.fromEntries((Object.keys(ESQUEMAS) as Tabla[]).map((t) => [t, almacen.leer(t).length])),
        activadoresVigia: ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'vigiaCorrida').length,
        ia: llm.proveedores,
        propiedadesVacias: PARA_LLENAR.filter((k) => !p.getProperty(k)),
      };
    },
  };

  const deps: DepsNucleo = {
    repo, llm, config, env, admin, bloqueo, sha256: sha256Hex, hoyBogota, hmac: hmacHex, aleatorio: () => Utilities.getUuid(), ahora: Date.now,
    limitar: crearLimitadorVentana(contadoresCache()),
  };
  return { deps, almacen, uso };
}

class SinConfigurar extends Error {}

// ---------- Aplicación web ----------

const salida = (o: Salida | Record<string, unknown>) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

interface EventoWeb { postData?: { contents?: string }; parameter?: Record<string, string> }

function manejar(metodo: 'GET' | 'POST', e: EventoWeb) {
  try {
    const { deps } = construir();
    const r = correrSincrono(() => atenderSolicitud({ metodo, cuerpo: e?.postData?.contents, parametros: e?.parameter ?? {} }, deps));
    return salida(r);
  } catch (err) {
    if (err instanceof SinConfigurar) return salida({ ok: false, estado: 503, error: 'sin_configurar', mensaje: err.message });
    // El detalle solo queda en el registro de ejecuciones de Apps Script, nunca en la respuesta al navegador.
    console.error('[web] error', (err as Error)?.message);
    return salida({ ok: false, estado: 500, error: 'interno' });
  }
}

const doGet = (e: EventoWeb) => manejar('GET', e);
const doPost = (e: EventoWeb) => manejar('POST', e);

// ---------- Vigía y activadores ----------

/** Corrida del Vigía: la ejecutan los activadores a las ~6:00 y ~13:00 (también se puede ejecutar a mano). */
function vigiaCorrida() {
  const inicio = Date.now();
  const { deps } = construir(inicio);
  const r = correrSincrono(() => deps.admin.vigia());
  console.log(`vigiaCorrida(): ${JSON.stringify(r).slice(0, 2000)}`);
  return r;
}

/** Crea exactamente dos activadores diarios de vigiaCorrida (6:00 y 13:00, hora de Bogotá). Se puede repetir sin duplicarlos. */
function instalarActivadores() {
  for (const t of ScriptApp.getProjectTriggers()) if (t.getHandlerFunction() === 'vigiaCorrida') ScriptApp.deleteTrigger(t);
  // Apps Script ejecuta dentro de una franja de ±15 minutos de la hora indicada.
  for (const hora of [6, 13]) ScriptApp.newTrigger('vigiaCorrida').timeBased().atHour(hora).nearMinute(0).inTimezone(ZONA).everyDays(1).create();
  const n = ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'vigiaCorrida').length;
  console.log(`instalarActivadores(): ${n} activadores de vigiaCorrida (6:00 y 13:00, ${ZONA}).`);
  return n;
}

/** Carga inicial: sube a las hojas los datos que hoy son del prototipo. */
function cargarSemillas() {
  const { deps } = construir();
  const r = correrSincrono(() => deps.admin.semillas());
  console.log(`cargarSemillas(): ${JSON.stringify(r)}`);
  return r;
}

// El build agrega funciones globales (declaraciones de nivel superior) que llaman a estas.
(globalThis as unknown as { __globo: unknown }).__globo = { doGet, doPost, vigiaCorrida, instalarActivadores, configurar, cargarSemillas };
