// Noticias del radar para la página Actualidad.
// Con el backend real (VITE_API_URL) se piden las noticias que publicó el radar automático y el Vigía; si no hay backend,
// falla o todavía no hay ninguna real, se usan las simuladas del prototipo (y la página lo avisa).

import { useEffect, useState } from 'react';
import { programaPorCodigo } from '../data/pdd';
import { AMBITOS, HOY, NOTICIAS, SENALES, type Noticia } from '../data/radar';
import { apiRemota, llamarApi } from './apiCliente';

export interface EstadoRadar {
  noticias: Noticia[];
  /** Fecha de referencia para «hoy» (la del servidor si hay noticias reales). */
  hoy: string;
  /** true si son noticias reales del backend; false si son las simuladas del prototipo. */
  reales: boolean;
  cargando: boolean;
}

const PROTOTIPO: EstadoRadar = { noticias: NOTICIAS, hoy: HOY, reales: false, cargando: false };
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const https = (u: unknown): u is string => typeof u === 'string' && /^https:\/\//.test(u);
const textos = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** Plan de desarrollo clasificado por el servidor: solo códigos que existen en la lista cerrada; si no queda ninguno, se calcula por palabras. */
function pddDeApi(x: unknown): Noticia['pdd'] {
  const p = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const programas = (Array.isArray(p.programas) ? p.programas : []).map(Number).filter((c) => programaPorCodigo.has(c)).slice(0, 3);
  if (!programas.length) return undefined;
  return { objetivo: programaPorCodigo.get(programas[0])!.objetivo, programas, motivo: typeof p.motivo === 'string' && p.motivo.trim() ? p.motivo.trim().slice(0, 300) : undefined };
}

/** Valida lo que llega del servidor: lo que no tenga la forma esperada se descarta (nunca se confía en su forma). */
export function noticiasDeApi(datos: Record<string, unknown>): Noticia[] {
  const lista = Array.isArray(datos.noticias) ? datos.noticias : [];
  return lista.flatMap((x): Noticia[] => {
    const n = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
    const fuente = (n.fuente && typeof n.fuente === 'object' ? n.fuente : {}) as Record<string, unknown>;
    if (typeof n.id !== 'string' || typeof n.titular !== 'string' || typeof n.fecha !== 'string' || !FECHA.test(n.fecha)) return [];
    if (!AMBITOS.includes(n.ambito as Noticia['ambito']) || !(String(n.senal) in SENALES)) return [];
    if (typeof fuente.nombre !== 'string' || !https(fuente.url)) return [];
    const imagen = typeof n.imagen === 'string' && (https(n.imagen) || /^radar\/[a-z]+\.svg$/.test(n.imagen)) ? n.imagen : '';
    return [{
      id: n.id, fecha: n.fecha, hora: typeof n.hora === 'string' ? n.hora : '', titular: n.titular, resumen: typeof n.resumen === 'string' ? n.resumen : '',
      ambito: n.ambito as Noticia['ambito'], senal: n.senal as Noticia['senal'], paises: textos(n.paises), aliados: textos(n.aliados),
      proyecto: typeof n.proyecto === 'string' ? n.proyecto : undefined, lectura: typeof n.lectura === 'string' ? n.lectura : '',
      fuente: { nombre: fuente.nombre, url: fuente.url, tipo: fuente.tipo === 'referencia' ? 'referencia' : 'nota' },
      imagen, imagenAlt: typeof n.imagenAlt === 'string' ? n.imagenAlt : '', url: https(n.url) ? n.url : undefined,
      simulada: false, origen: n.origen === 'vigia' ? 'vigia' : 'radar', pdd: pddDeApi(n.pdd),
    }];
  }).sort((a, b) => `${b.fecha} ${b.hora}`.localeCompare(`${a.fecha} ${a.hora}`));
}

let pendiente: Promise<EstadoRadar> | null = null;

/** Pide las noticias una sola vez por visita (las páginas que las usan comparten la misma respuesta). */
export function cargarNoticiasRadar(): Promise<EstadoRadar> {
  if (!apiRemota) return Promise.resolve(PROTOTIPO);
  pendiente ??= llamarApi({ accion: 'noticias' }, 20_000)
    .then(({ estado, datos }): EstadoRadar => {
      const noticias = estado === 200 ? noticiasDeApi(datos) : [];
      if (!noticias.length) return PROTOTIPO;
      return { noticias, hoy: typeof datos.fecha === 'string' && FECHA.test(datos.fecha) ? datos.fecha : HOY, reales: true, cargando: false };
    })
    .catch(() => {
      pendiente = null; // se reintenta en la próxima visita
      return PROTOTIPO;
    });
  return pendiente;
}

export function useNoticiasRadar(): EstadoRadar {
  const [estado, setEstado] = useState<EstadoRadar>(apiRemota ? { noticias: [], hoy: HOY, reales: false, cargando: true } : PROTOTIPO);
  useEffect(() => {
    let vigente = true;
    cargarNoticiasRadar().then((r) => { if (vigente) setEstado(r); });
    return () => { vigente = false; };
  }, []);
  return estado;
}
