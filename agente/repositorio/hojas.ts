// Repositorio sobre Google Sheets (pestañas = tablas, primera fila = encabezados), con los MISMOS nombres de tabla y de
// columna que el esquema de ESQUEMAS. Así el frontend, el chat y el Vigía no cambian: solo cambia dónde se guarda.
//
// Este archivo es lógica pura (sin SpreadsheetApp): define los esquemas, convierte celdas y arma el repositorio sobre una
// interfaz `AlmacenHojas`. La implementación real con SpreadsheetApp está en agente/gas/hojas-gas.ts, y hay una en memoria
// (`crearAlmacenMemoria`) para las pruebas, que pasa por la misma conversión de celdas.

import { hallazgoDeNoticia, hallazgoDeOferta, type Hallazgo } from '../../src/lib/vigia.ts';
import type { Noticia } from '../../src/data/radar.ts';
import type { Interaccion } from '../../src/data/types.ts';
import type { Oferta } from '../../src/lib/oferta.ts';
import { conClasificacion, filaANoticia, filaAOferta, type FilaNoticia, type FilaOferta } from './filas.ts';
import type { ConteoInteres, RegistroUso, Repositorio, UsuarioRegistro } from './tipos.ts';

// ---------- Esquemas ----------

/**
 * texto: '' si está vacío · textoNulo: null si está vacío · numero · bool: '' = false · boolNulo: '' = null ·
 * jsonLista: arreglo guardado como JSON ('' = []) · json: objeto como JSON ('' = null).
 */
export type TipoColumna = 'texto' | 'textoNulo' | 'numero' | 'bool' | 'boolNulo' | 'jsonLista' | 'json';
export interface Esquema {
  columnas: [nombre: string, tipo: TipoColumna][];
  /** Identidad autoincremental (como `generated always as identity` en SQL). */
  autoId?: boolean;
}

const T = (...n: string[]) => n.map((x) => [x, 'texto'] as [string, TipoColumna]);
const TN = (...n: string[]) => n.map((x) => [x, 'textoNulo'] as [string, TipoColumna]);
const N = (...n: string[]) => n.map((x) => [x, 'numero'] as [string, TipoColumna]);
const L = (...n: string[]) => n.map((x) => [x, 'jsonLista'] as [string, TipoColumna]);
const B = (...n: string[]) => n.map((x) => [x, 'bool'] as [string, TipoColumna]);

/** Columnas del Vigía (migración 20261202000000_vigia.sql) comunes a noticias y ofertas. */
const VIGIA: [string, TipoColumna][] = [
  ...T('origen'), ...TN('tipo_hallazgo', 'subtipo_hallazgo'), ...N('pdd_objetivo'), ...L('pdd_programas', 'pdd_metas'), ...TN('organizacion'),
  ['es_aliado', 'boolNulo'], ...N('relevancia'), ...TN('justificacion', 'evidencia'), ...T('estado_revision'),
];

export const ESQUEMAS = {
  ofertas: {
    columnas: [
      ...T('id', 'nombre', 'descripcion', 'tipo', 'cierre', 'url'), ...L('paises', 'oferentes', 'aliado_ids'), ...TN('relacion', 'financiacion', 'modalidad'),
      ...L('publico', 'temas', 'nivel'), ...TN('elegibilidad'), ...VIGIA, ...B('clasificada_con_ia'), ...N('fuente_id'), ...T('creado_en', 'actualizado_en'),
    ],
  },
  noticias: {
    columnas: [
      ...T('id', 'fecha'), ...TN('hora'), ...T('titular', 'resumen', 'ambito', 'senal'), ...L('paises', 'aliados'), ...TN('proyecto'), ...T('lectura'),
      ...TN('imagen', 'imagen_alt'), ...T('fuente_nombre', 'fuente_url', 'fuente_tipo'), ...TN('url'), ...B('simulada', 'clasificada_con_ia', 'revisada'),
      ...N('fuente_id', 'fuente_vigia_id'), ...VIGIA, ...T('creado_en'),
    ],
  },
  fuentes: {
    autoId: true,
    columnas: [
      ...N('id'), ...T('nombre', 'categoria', 'tipo', 'url'), ...L('dominios', 'produce'), ...TN('aliado_id', 'aliado_nombre'), ...L('paises'), ...T('idioma'),
      ...B('activa'), ...N('max_por_corrida'), ...TN('verificada_por', 'verificada_en', 'ultima_lectura', 'ultimo_error'),
    ],
  },
  // `datos` guarda el objeto Interaccion completo como JSON (límite de Sheets: 50.000 caracteres por celda).
  // `origen`: 'semilla' (carga inicial) o 'usuario' (la creó o modificó una persona desde la aplicación).
  interacciones: { columnas: [...T('id', 'flujo', 'fecha_registro', 'entidad_id', 'origen'), ['datos', 'json'], ...T('actualizado_en')] },
  intereses: { autoId: true, columnas: [...N('id'), ...T('hallazgo_tipo', 'hallazgo_id'), ...TN('perfil', 'comentario'), ...T('huella', 'creado_en')] },
  vigia_corridas: {
    autoId: true,
    columnas: [...N('id'), ...T('inicio'), ...TN('fin'), ...N('leidas', 'nuevas', 'descartadas', 'con_ia', 'sin_ia'), ['errores', 'jsonLista'], ['informe', 'jsonLista'], ...N('tokens'),
      // Solo en Sheets: cuánta cuota de Apps Script (~20.000 llamadas UrlFetch por día) gastó la corrida.
      ...N('llamadas_http', 'duracion_s'), ...B('cortada')],
  },
  // Cuentas de acceso. El documento NO se guarda: solo `llave_documento` (hash con secreto) y la clave como hash con sal propia.
  usuarios: {
    columnas: [...T('id', 'nombre', 'correo', 'rol', 'entidad_id', 'llave_documento', 'sal', 'clave_hash'), ...B('activo'), ...T('creado_en')],
  },
  hallazgos_historial: { autoId: true, columnas: [...N('id'), ...T('hallazgo_tipo', 'hallazgo_id', 'fecha'), ...TN('rol', 'entidad_id'), ...T('accion'), ...TN('comentario')] },
  chat_logs: {
    autoId: true,
    columnas: [...N('id'), ...T('creado_en'), ...L('agentes'), ...TN('proveedor', 'modelo'), ...N('ms'), ...L('herramientas'), ...TN('bloqueo'), ...B('con_sesion'), ...TN('error'), ...N('tokens_entrada', 'tokens_salida')],
  },
} satisfies Record<string, Esquema>;

export type Tabla = keyof typeof ESQUEMAS;
export type Fila = Record<string, unknown>;

/** Límite de Google Sheets por celda (con un poco de margen). */
export const MAX_CELDA = 49_000;

// ---------- Conversión de celdas ----------

// Cero o más apóstrofos y luego un carácter que Sheets interpretaría como fórmula o como número con signo.
const EMPIEZA_FORMULA = /^'*[=+\-@]/;

/**
 * Nunca se escribe una fórmula a partir de texto externo (títulos de fuentes, comentarios de la ciudadanía): una celda que
 * empieza con = + - @ se guarda con un apóstrofo delante. Al leer, se quita. (Las columnas de texto además tienen formato «@».)
 */
export function neutralizarFormula(s: string) {
  return EMPIEZA_FORMULA.test(s) ? `'${s}` : s;
}
// Inverso exacto: quita UN apóstrofo solo si lo que sigue habría sido neutralizado (así «'=x» y «=x» vuelven tal cual).
const recuperarTexto = (s: string) => (/^'+[=+\-@]/.test(s) ? s.slice(1) : s);

export function aCelda(valor: unknown, tipo: TipoColumna, columna = ''): string | number | boolean {
  switch (tipo) {
    case 'texto':
    case 'textoNulo':
      return valor == null ? '' : neutralizarFormula(String(valor));
    case 'numero':
      return valor == null || valor === '' || Number.isNaN(Number(valor)) ? '' : Number(valor);
    case 'bool':
      return valor === true || valor === 'true' || valor === 1;
    case 'boolNulo':
      return valor == null || valor === '' ? '' : valor === true || valor === 'true' || valor === 1;
    case 'jsonLista':
    case 'json': {
      if (valor == null) return '';
      const s = JSON.stringify(valor);
      if (s.length > MAX_CELDA) throw new Error(`El valor de «${columna}» (${s.length} caracteres) supera el límite de una celda de Google Sheets (${MAX_CELDA}).`);
      return s;
    }
  }
}

export function deCelda(celda: unknown, tipo: TipoColumna): unknown {
  const vacia = celda === '' || celda == null;
  switch (tipo) {
    case 'texto': return vacia ? '' : recuperarTexto(String(celda));
    case 'textoNulo': return vacia ? null : recuperarTexto(String(celda));
    case 'numero': return vacia || Number.isNaN(Number(celda)) ? null : Number(celda);
    case 'bool': return celda === true || /^true$/i.test(String(celda));
    case 'boolNulo': return vacia ? null : celda === true || /^true$/i.test(String(celda));
    case 'jsonLista':
    case 'json':
      if (vacia) return tipo === 'jsonLista' ? [] : null;
      try { return JSON.parse(String(celda)); } catch { return tipo === 'jsonLista' ? [] : null; }
  }
}

/** Fila de celdas → objeto, siguiendo los encabezados reales de la hoja (se toleran columnas reordenadas o agregadas a mano). */
export function filaDeCeldas(tabla: Tabla, encabezados: string[], celdas: unknown[]): Fila {
  const tipos = new Map<string, TipoColumna>(ESQUEMAS[tabla].columnas);
  const f: Fila = {};
  encabezados.forEach((h, i) => { const t = tipos.get(h); if (t) f[h] = deCelda(celdas[i], t); });
  // Columnas del esquema que la hoja aún no tiene: valor vacío.
  for (const [n, t] of tipos) if (!(n in f)) f[n] = deCelda('', t);
  return f;
}

/**
 * Objeto → fila de celdas según los encabezados. Si se pasa `existente`, los campos que el objeto no trae conservan su valor
 * (así una actualización parcial no borra el resto de la fila).
 */
export function celdasDeFila(tabla: Tabla, encabezados: string[], fila: Fila, existente?: unknown[]): (string | number | boolean)[] {
  const tipos = new Map<string, TipoColumna>(ESQUEMAS[tabla].columnas);
  return encabezados.map((h, i) => {
    const t = tipos.get(h);
    if (!t) return (existente?.[i] ?? '') as string | number | boolean;
    if (!(h in fila)) return (existente ? existente[i] ?? '' : aCelda(undefined, t, h)) as string | number | boolean;
    return aCelda(fila[h], t, h);
  });
}

export const encabezadosDe = (tabla: Tabla) => ESQUEMAS[tabla].columnas.map(([n]) => n);

// ---------- Almacén ----------

export interface AlmacenHojas {
  /** Todas las filas de la tabla como objetos (ya convertidas por tipo). Una tabla inexistente es una lista vacía. */
  leer(tabla: Tabla): Fila[];
  /** Agrega filas. Si la tabla tiene identidad y falta `id`, lo asigna; si existe `creado_en` y falta, lo llena. */
  insertar(tabla: Tabla, filas: Fila[]): void;
  /** Inserta o reemplaza por `id`. Los campos ausentes conservan su valor; `actualizado_en` se actualiza si existe. */
  upsert(tabla: Tabla, filas: Fila[]): void;
  /** Cambia campos de una fila existente. Devuelve false si no existe. */
  actualizar(tabla: Tabla, id: string | number, cambios: Fila): boolean;
}

/** Almacén en memoria: sirve para las pruebas y para ensayar sin Google. Guarda celdas, así prueba la conversión real. */
export function crearAlmacenMemoria(ahora: () => string = () => new Date().toISOString()): AlmacenHojas & { celdas(tabla: Tabla): unknown[][] } {
  const datos = new Map<Tabla, unknown[][]>();
  const tabla = (t: Tabla) => { let d = datos.get(t); if (!d) { d = []; datos.set(t, d); } return d; };
  const enc = (t: Tabla) => encabezadosDe(t);
  const idCol = (t: Tabla) => enc(t).indexOf('id');
  const sello = (t: Tabla, f: Fila): Fila => ({ ...f, ...(enc(t).includes('creado_en') && !f.creado_en ? { creado_en: ahora() } : {}) });
  return {
    celdas: (t) => tabla(t),
    leer: (t) => tabla(t).map((c) => filaDeCeldas(t, enc(t), c)),
    insertar(t, filas) {
      const d = tabla(t);
      for (const f0 of filas) {
        const f = sello(t, f0);
        if ((ESQUEMAS[t] as Esquema).autoId && f.id == null) f.id = d.reduce((m, c) => Math.max(m, Number(c[idCol(t)]) || 0), 0) + 1;
        d.push(celdasDeFila(t, enc(t), f));
      }
    },
    upsert(t, filas) {
      const d = tabla(t);
      for (const f0 of filas) {
        const f: Fila = { ...sello(t, f0), ...(enc(t).includes('actualizado_en') ? { actualizado_en: ahora() } : {}) };
        const i = d.findIndex((c) => String(c[idCol(t)]) === String(f.id));
        if (i < 0) d.push(celdasDeFila(t, enc(t), f));
        else d[i] = celdasDeFila(t, enc(t), f, d[i]);
      }
    },
    actualizar(t, id, cambios) {
      const d = tabla(t);
      const i = d.findIndex((c) => String(c[idCol(t)]) === String(id));
      if (i < 0) return false;
      d[i] = celdasDeFila(t, enc(t), { ...cambios, ...(enc(t).includes('actualizado_en') ? { actualizado_en: ahora() } : {}) }, d[i]);
      return true;
    },
  };
}

// ---------- Repositorio ----------

export function crearRepositorioHojas(almacen: AlmacenHojas): Repositorio {
  const ofertasFilas = () => almacen.leer('ofertas') as unknown as FilaOferta[];
  const noticiasFilas = () => almacen.leer('noticias') as unknown as FilaNoticia[];

  return {
    nombre: 'hojas',
    // Las oportunidades del Vigía sin fecha de cierre solo se ven en la bandeja, no en el boletín.
    ofertas: async (): Promise<Oferta[]> =>
      ofertasFilas().filter((f) => f.cierre).sort((a, b) => String(b.cierre).localeCompare(String(a.cierre))).map(filaAOferta),
    // Lo que la Consejería descartó en la bandeja no se muestra (ni en Actualidad ni en el chat).
    noticias: async (): Promise<Noticia[]> =>
      noticiasFilas().filter((f) => f.estado_revision !== 'descartado').sort((a, b) => `${b.fecha} ${b.hora ?? ''}`.localeCompare(`${a.fecha} ${a.hora ?? ''}`)).map(filaANoticia),
    interacciones: async (): Promise<Interaccion[]> =>
      almacen.leer('interacciones').map((f) => f.datos as Interaccion).filter(Boolean).sort((a, b) => a.id.localeCompare(b.id)),

    hallazgos: async (hoy: string): Promise<Hallazgo[]> => {
      const ofertas = ofertasFilas().filter((f) => (!f.cierre || f.cierre >= hoy) && f.estado_revision !== 'descartado');
      const noticias = noticiasFilas().filter((f) => f.estado_revision !== 'descartado');
      return [
        ...ofertas.map((f) => {
          const h = conClasificacion(hallazgoDeOferta({ ...filaAOferta(f), f: f.cierre ?? hoy }), f);
          return f.cierre ? h : { ...h, cierre: null };
        }),
        ...noticias.map((f) => conClasificacion(hallazgoDeNoticia(filaANoticia(f)), f)),
      ];
    },

    intereses: async () => {
      const m = new Map<string, ConteoInteres>();
      for (const f of almacen.leer('intereses')) {
        const id = String(f.hallazgo_id);
        const c = m.get(id) ?? { total: 0, comentarios: 0 };
        c.total++;
        if (f.comentario) c.comentarios++;
        m.set(id, c);
      }
      return m;
    },

    // Un voto por hallazgo y huella (la huella cambia cada día). El llamador debe tener el bloqueo de escritura.
    registrarInteres: async (r) => {
      const ya = almacen.leer('intereses').some((f) => f.hallazgo_tipo === r.tipo && f.hallazgo_id === r.clave && f.huella === r.huella);
      if (ya) return false;
      almacen.insertar('intereses', [{ hallazgo_tipo: r.tipo, hallazgo_id: r.clave, perfil: r.perfil ?? null, comentario: r.comentario ?? null, huella: r.huella }]);
      return true;
    },

    interaccionPorId: async (id: string): Promise<Interaccion | null> => (almacen.leer('interacciones').find((f) => f.id === id)?.datos as Interaccion | undefined) ?? null,

    siguienteIdInteraccion: async (anio: string): Promise<string> => {
      const max = almacen.leer('interacciones').reduce((m, f) => (String(f.id).startsWith(anio + '-') ? Math.max(m, Number(String(f.id).slice(5)) || 0) : m), 0);
      return `${anio}-${String(max + 1).padStart(4, '0')}`;
    },

    guardarInteraccion: async (i: Interaccion) => {
      almacen.upsert('interacciones', [{ id: i.id, flujo: i.flujo, fecha_registro: i.fechaRegistro, entidad_id: i.entidadId, origen: 'usuario', datos: i }]);
    },

    interaccionesDeUsuarios: async (): Promise<Interaccion[]> =>
      almacen.leer('interacciones').filter((f) => f.origen === 'usuario').map((f) => f.datos as Interaccion).filter(Boolean),

    usuarioPorLlave: async (llave: string): Promise<UsuarioRegistro | null> => {
      const f = almacen.leer('usuarios').find((x) => x.llave_documento === llave);
      return f
        ? { id: String(f.id), nombre: String(f.nombre), correo: String(f.correo), rol: f.rol as UsuarioRegistro['rol'], entidadId: String(f.entidad_id), llaveDocumento: String(f.llave_documento), sal: String(f.sal), claveHash: String(f.clave_hash), activo: f.activo === true }
        : null;
    },

    guardarUsuario: async (u: UsuarioRegistro) => {
      almacen.upsert('usuarios', [{ id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol, entidad_id: u.entidadId, llave_documento: u.llaveDocumento, sal: u.sal, clave_hash: u.claveHash, activo: u.activo }]);
    },

    registrarUso: async (r: RegistroUso) => {
      almacen.insertar('chat_logs', [{
        agentes: r.agentes, proveedor: r.proveedor ?? null, modelo: r.modelo ?? null, ms: r.ms, herramientas: r.herramientas, bloqueo: r.bloqueo ?? null,
        con_sesion: r.conSesion, error: r.error?.slice(0, 500) ?? null, tokens_entrada: r.tokensEntrada ?? null, tokens_salida: r.tokensSalida ?? null,
      }]);
    },
  };
}
