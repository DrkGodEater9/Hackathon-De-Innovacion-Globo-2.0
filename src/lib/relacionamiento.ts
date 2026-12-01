// Semáforo de relacionamiento: ¿con quién conviene conversar y con quién no?
// Se calcula con reglas explícitas a partir del historial de GLOBO y de alertas de debida diligencia.
// Es una ayuda para la Consejería, no una decisión: cada nivel muestra sus razones.

import { ALIADOS, nombrePais, type Aliado } from '../data/catalogos';
import { HOY, NOTICIAS, PROSPECTOS } from '../data/radar';
import type { Interaccion } from '../data/types';

export type Nivel = 'priorizar' | 'mantener' | 'reactivar' | 'explorar' | 'precaucion' | 'evitar';

export const NIVELES: Record<Nivel, { label: string; cls: string; icon: 'star' | 'checkCircle' | 'refresh' | 'search' | 'alert' | 'x'; ayuda: string }> = {
  priorizar: { label: 'Priorizar', cls: 'chip-ok', icon: 'star', ayuda: 'Relación muy activa en el último año, sin alertas.' },
  mantener: { label: 'Mantener', cls: 'chip-cdri', icon: 'checkCircle', ayuda: 'Historial reciente sin alertas.' },
  reactivar: { label: 'Reactivar', cls: 'chip-draft', icon: 'refresh', ayuda: 'Hay historial, pero poca actividad en el último año.' },
  explorar: { label: 'Explorar', cls: 'chip-neutral', icon: 'search', ayuda: 'Sin historial con Bogotá y sin alertas: se puede conversar.' },
  precaucion: { label: 'Precaución', cls: 'chip-admin', icon: 'alert', ayuda: 'Alertas moderadas o propuestas fallidas: revisar con la Consejería antes de conversar.' },
  evitar: { label: 'No relacionar', cls: 'chip-back', icon: 'x', ayuda: 'Alerta grave de debida diligencia.' },
};
export const ORDEN_NIVEL: Nivel[] = ['priorizar', 'mantener', 'reactivar', 'explorar', 'precaucion', 'evitar'];

export interface Evaluacion {
  nombre: string;
  pais: string;
  naturaleza: string;
  esAliado: boolean;
  aliadoId?: string;
  nivel: Nivel;
  razones: string[];
  interacciones: number;
  vigentes: number;
  ultima: string | null;
  noticias: number;
  motivo?: string;
}

function mesesEntre(a: string, b: string) {
  const [ya, ma] = a.split('-').map(Number);
  const [yb, mb] = b.split('-').map(Number);
  return (yb - ya) * 12 + (mb - ma);
}

export function evaluarAliado(al: Aliado, its: Interaccion[]): Evaluacion {
  const propias = its.filter((i) => i.aliados.some((a) => a.aliadoId === al.id));
  const vigentes = propias.filter((i) => i.estado === 'Vigente').length;
  const noAceptadas = propias.filter((i) => i.estado === 'No aceptado').length;
  const ultima = propias.reduce<string | null>((m, i) => (!m || i.fechaRegistro > m ? i.fechaRegistro : m), null);
  const noticias = NOTICIAS.filter((n) => n.aliados.includes(al.nombre));
  const riesgos = noticias.filter((n) => n.senal === 'riesgo');
  const razones: string[] = [];
  let nivel: Nivel;

  if (propias.length === 0) {
    nivel = 'explorar';
    razones.push('Aún no hay interacciones registradas en GLOBO.');
  } else {
    const recientes = propias.filter((i) => mesesEntre(i.fechaRegistro, HOY) < 12).length;
    razones.push(`${propias.length} interacciones en GLOBO, ${recientes} en los últimos 12 meses y ${vigentes} vigentes.`);
    if (recientes >= 20 && vigentes >= 5) {
      nivel = 'priorizar';
      razones.push('Relación muy activa y con varias interacciones vigentes.');
    } else if (recientes <= 8) {
      nivel = 'reactivar';
      razones.push('Poca actividad en el último año: proponer una nueva agenda.');
    } else {
      nivel = 'mantener';
      razones.push('Actividad regular en el último año.');
    }
    if (propias.length >= 6 && noAceptadas / propias.length >= 0.12) {
      nivel = 'precaucion';
      razones.push(`${noAceptadas} propuestas no aceptadas: revisar qué falló antes de insistir.`);
    }
  }
  if (riesgos.length) razones.push(`${riesgos.length} noticia(s) de riesgo en el radar: revisar el contexto.`);
  else if (noticias.length) razones.push(`${noticias.length} noticia(s) recientes en el radar.`);
  razones.push('Sin alertas en listas restrictivas (verificación simulada).');

  return {
    nombre: al.nombre, pais: al.pais ? nombrePais(al.pais) : 'Multilateral', naturaleza: al.naturaleza, esAliado: true, aliadoId: al.id,
    nivel, razones, interacciones: propias.length, vigentes, ultima, noticias: noticias.length,
  };
}

export function evaluarTodos(its: Interaccion[]): Evaluacion[] {
  const nombres = new Set(ALIADOS.map((a) => a.nombre));
  const aliados = ALIADOS.map((a) => evaluarAliado(a, its));
  const prospectos: Evaluacion[] = PROSPECTOS.filter((p) => !nombres.has(p.nombre)).map((p) => {
    const graves = p.alertas.filter((a) => a.tipo === 'grave');
    const nivel: Nivel = graves.length ? 'evitar' : p.alertas.length ? 'precaucion' : 'explorar';
    return {
      nombre: p.nombre, pais: p.pais ? nombrePais(p.pais) : 'Sin verificar', naturaleza: p.naturaleza, esAliado: false, nivel,
      razones: [...p.alertas.map((a) => (a.tipo === 'grave' ? 'Alerta grave: ' : 'Alerta: ') + a.texto), ...(p.alertas.length ? [] : ['Sin alertas en la verificación inicial (simulada).']), 'Sin historial en GLOBO.'],
      interacciones: 0, vigentes: 0, ultima: null, noticias: 0, motivo: p.motivo,
    };
  });
  return [...prospectos, ...aliados];
}
