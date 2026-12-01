// Generador determinístico de datos SINTÉTICOS para el prototipo.
// Respeta la estructura y los catálogos de GLOBO 1.0, pero ningún registro corresponde
// a una interacción real ni contiene datos personales (Ley 1581 de 2012 / Anexo 1 del reto).

import {
  ALIADOS,
  ENTIDADES,
  ESTADOS,
  FORMALIZACIONES,
  MONEDAS,
  ODS,
  OBJETIVOS_PDD,
  POLITICAS_PUBLICAS,
  PROGRAMAS_PDD,
  TIPOS_ACCION,
  tiposDe,
  TIPOS_INSTRUMENTO,
  type EstadoFlujo,
} from './catalogos';
import type { Interaccion, Usuario } from './types';

/** PRNG mulberry32: misma semilla → mismos datos en todos los navegadores. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Estado del generador: se reinicia al empezar generarInteracciones(), así cada llamada produce LOS MISMOS datos (antes, la segunda
// llamada en el mismo proceso seguía la secuencia y daba otros). Importa para cargar las semillas en las hojas de Google.
const SEMILLA = 20261202;
let r = rng(SEMILLA);
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(r() * arr.length)];
function weighted<T>(items: readonly T[], weights: number[]): T {
  const total = weights.reduce((s, w) => s + w, 0);
  let x = r() * total;
  for (let i = 0; i < items.length; i++) {
    x -= weights[i];
    if (x <= 0) return items[i];
  }
  return items[items.length - 1];
}
const pad = (n: number, l = 2) => String(n).padStart(l, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function addDays(s: string, days: number) {
  const d = new Date(s + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return iso(d);
}

// Entidades con más actividad internacional pesan más (como en la matriz real).
const PESO_ENTIDAD: Record<string, number> = {
  IDT: 14, CDRI: 12, SDDE: 6, SED: 5, SDA: 5, SDM: 5, SDSCJ: 5, SCRD: 5, IDRD: 4, SDS: 4, SDMujer: 4,
  SG: 4, IDPYBA: 3, SDHT: 3, RENOBO: 3, EMB: 3, TM: 3, SDIS: 3, IDARTES: 3, IBO: 3, ATIC: 3, SDP: 2,
};
const pesosEntidades = ENTIDADES.map((e) => PESO_ENTIDAD[e.sigla] ?? 1);
const pesosAliados = ALIADOS.map((a) => (a.pais === null ? 3 : a.naturaleza === 'Gobierno local' ? 2 : 1.5));

const EVENTOS = [
  'Foro Urbano Mundial', 'Cumbre Mundial de Alcaldes C40', 'Feria Internacional de Turismo FITUR',
  'Smart City Expo World Congress', 'Congreso Mundial de Metropolis', 'Asamblea de la UCCI',
  'Semana de la Movilidad Sostenible', 'Foro de Ciudades Seguras', 'Encuentro Iberoamericano de Innovación Pública',
  'Cumbre de Ciudades y Migración', 'Bogotá Audiovisual Market', 'Semana del Clima de América Latina',
  'Foro Global de Turismo Gastronómico', 'Encuentro de Ciudades Creativas', 'Conferencia de Datos Abiertos',
];
const TEMAS: Record<string, string[]> = {
  'Desarrollo Económico, Industria y Turismo': ['turismo sostenible', 'promoción de destino', 'economía nocturna', 'emprendimiento', 'inversión extranjera'],
  'Gestión Pública': ['diplomacia de ciudad', 'gobierno abierto', 'innovación pública', 'transformación digital', 'integración regional'],
  Educación: ['bilingüismo', 'movilidad académica', 'educación STEM', 'formación docente'],
  Salud: ['salud pública', 'atención primaria', 'salud mental', 'vigilancia epidemiológica'],
  Ambiente: ['acción climática', 'calidad del aire', 'bienestar animal', 'biodiversidad urbana', 'gestión del riesgo'],
  Movilidad: ['movilidad sostenible', 'buses eléctricos', 'seguridad vial', 'transporte masivo'],
  Hábitat: ['vivienda social', 'renovación urbana', 'revitalización del centro'],
  Planeación: ['ordenamiento territorial', 'indicadores urbanos'],
  Hacienda: ['finanzas sostenibles', 'obras por impuestos'],
  Gobierno: ['espacio público', 'participación ciudadana'],
  'Seguridad, Convivencia y Justicia': ['seguridad ciudadana', 'prevención del delito', 'gestión de emergencias'],
  Mujer: ['equidad de género', 'prevención de violencias basadas en género', 'sistema de cuidado'],
  'Integración Social': ['inclusión social', 'atención a migrantes', 'primera infancia'],
  'Cultura, Recreación y Deporte': ['economía creativa', 'patrimonio cultural', 'deporte y recreación', 'festivales internacionales'],
  'Gestión Jurídica': ['defensa jurídica del Estado', 'contratación pública transparente'],
};

function nombreInteraccion(tipo: string, entidad: (typeof ENTIDADES)[number], aliado: string, tema: string) {
  const primera = aliado.split(' ')[0];
  const corto = /^[A-ZÁÉÍÓÚ]{2,6}$/.test(primera) ? primera : aliado.replace(/ \(.*\)$/, '');
  switch (tipo) {
    case 'Asistencia técnica': return `Asistencia técnica de ${corto} en ${tema}`;
    case 'Cooperación financiera no reembolsable': return `Recursos de cooperación para proyectos de ${tema}`;
    case 'Intercambio de conocimiento y buenas prácticas': return `Intercambio de buenas prácticas en ${tema} con ${corto}`;
    case 'Formación, becas y capacitación': return `Curso internacional sobre ${tema}`;
    case 'Cooperación Sur-Sur y triangular': return `Bogotá comparte su experiencia en ${tema} con ${corto}`;
    case 'Donación en especie': return `Donación de equipos para ${tema}`;
    case 'Participación en evento internacional': return `Participación en ${pick(EVENTOS)}`;
    case 'Visita oficial recibida': return `Visita oficial de ${corto} a Bogotá`;
    case 'Misión oficial al exterior': return `Misión técnica de ${entidad.sigla} sobre ${tema}`;
    case 'Membresía o liderazgo en red de ciudades': return `Participación de Bogotá en la red ${corto}`;
    case 'Premio o reconocimiento': return `Postulación a premio internacional en ${tema}`;
    case 'Vocería, publicación o ranking': return `Bogotá como caso de estudio en ${tema}`;
    case 'Congreso o evento de negocios (MICE)': return `Congreso internacional de ${tema} en Bogotá`;
    case 'Evento cultural o festival': return pick(['Temporada de teatro con compañías internacionales', 'Temporada internacional de música en Bogotá', 'Muestra internacional de artes visuales', 'Festival de cine con país invitado']);
    case 'Evento deportivo': return pick(['Media maratón internacional en Bogotá', 'Copa internacional de BMX en Bogotá', 'Gran fondo internacional de ciclismo', 'Torneo internacional de patinaje']);
    case 'Producción audiovisual (rodaje)': return pick(['Rodaje de serie internacional en el centro histórico', 'Rodaje de largometraje extranjero en Bogotá', 'Producción publicitaria internacional en Bogotá', 'Documental internacional sobre Bogotá']);
    case 'Feria o exposición': return pick(['Feria del libro con país invitado', 'Feria internacional de turismo en Bogotá', 'Feria de industrias creativas con compradores internacionales']);
    case 'Anuncio de inversión extranjera': return `Anuncio de nueva sede de ${corto} en Bogotá`;
    case 'Misión comercial o rueda de negocios': return `Rueda de negocios internacional de ${tema}`;
    case 'Promoción turística de destino': return `Promoción de Bogotá como destino de ${tema}`;
    case 'Conectividad aérea': return `Nueva ruta aérea internacional con ${corto}`;
    case 'Intercambio con ciudad o región colombiana': return `Intercambio Col-Col sobre ${tema}`;
    default: return `Gestión conjunta con ${corto} en ${tema}`;
  }
}

/** Pesos de cada tipo dentro de su categoría (siguen el orden de TIPOLOGIA). */
const PESO_TIPO: Record<string, number[]> = {
  'Cooperación internacional': [26, 10, 30, 20, 8, 6],
  'Diplomacia de ciudad y posicionamiento': [50, 18, 10, 10, 7, 5],
  'Eventos y producciones internacionales en Bogotá': [30, 25, 15, 18, 12],
  'Inversión, comercio y turismo': [25, 30, 35, 10],
  'Cooperación Col-Col': [60, 40],
};
/** Aliados propios de los tipos nuevos. */
const ALIADOS_TIPO: Record<string, string[]> = {
  'Producción audiovisual (rodaje)': ['Andes Norte Studios (productora ficticia)', 'Lumen Films (productora ficticia)'],
  'Congreso o evento de negocios (MICE)': ['ICCA Asociación Internacional de Congresos y Convenciones', 'ONU Turismo', 'SEGITTUR'],
  'Anuncio de inversión extranjera': ['Nordtech Services (empresa ficticia)', 'Kaito Mobility (empresa ficticia)', 'Expedia Group'],
  'Conectividad aérea': ['Air Canada'],
  'Misión comercial o rueda de negocios': ['ProColombia', 'Expo City Dubai'],
  'Intercambio con ciudad o región colombiana': ['APC Agencia Presidencial de Cooperación Internacional'],
  'Articulación con entidad nacional': ['Ministerio de Relaciones Exteriores de Colombia', 'APC Agencia Presidencial de Cooperación Internacional'],
};
const CON_RECURSOS = ['Cooperación financiera no reembolsable', 'Asistencia técnica', 'Formación, becas y capacitación', 'Donación en especie', 'Cooperación Sur-Sur y triangular'];
const LARGOS = ['Asistencia técnica', 'Cooperación financiera no reembolsable', 'Membresía o liderazgo en red de ciudades', 'Cooperación Sur-Sur y triangular'];

const ANIOS = [2022, 2023, 2024, 2025, 2026];
const PESO_ANIO = [10, 17, 24, 28, 21];

function fechaEnAnio(anio: number) {
  const maxMes = anio === 2026 ? 10 : 11; // datos con corte a noviembre de 2026
  const d = new Date(anio, Math.floor(r() * (maxMes + 1)), 1 + Math.floor(r() * 28));
  return iso(d);
}

/** Distribución del flujo replicando el tablero real de GLOBO 1.0 (4.061 interacciones). */
function flujoParaIndice(i: number): EstadoFlujo {
  if (i < 129) return 'BORRADOR';
  if (i < 129 + 125) return 'REVISION_CDRI';
  if (i < 129 + 125 + 2) return 'REVISION_ADMIN';
  if (i < 129 + 125 + 2 + 35) return 'DEVUELTA';
  return 'APROBADA';
}

export const TOTAL_SEMILLA = 4061;

export function generarInteracciones(): Interaccion[] {
  r = rng(SEMILLA);
  const out: Interaccion[] = [];
  const contadorAnio = new Map<string, number>();
  for (let i = 0; i < TOTAL_SEMILLA; i++) {
    const flujo = flujoParaIndice(i);
    // los registros pendientes son recientes
    const anio = flujo === 'APROBADA' ? weighted(ANIOS, PESO_ANIO) : 2026;
    const fechaRegistro = flujo === 'APROBADA' ? fechaEnAnio(anio) : iso(new Date(2026, 8 + Math.floor(r() * 3), 1 + Math.floor(r() * 28)));
    const entidad = weighted(ENTIDADES, pesosEntidades);
    const tipoAccion = weighted(TIPOS_ACCION, [38, 36, 12, 10, 4]);
    const tipoColaboracion = weighted(tiposDe(tipoAccion), PESO_TIPO[tipoAccion]);
    const nAliados = r() < 0.78 ? 1 : r() < 0.7 ? 2 : 3;
    const aliadosIds = new Set<string>();
    const propios = ALIADOS_TIPO[tipoColaboracion];
    if (propios && r() < 0.3) {
      const nombreAliado = pick(propios);
      aliadosIds.add(ALIADOS.find((x) => x.nombre === nombreAliado)!.id);
    }
    while (aliadosIds.size < nAliados) aliadosIds.add(weighted(ALIADOS, pesosAliados).id);
    const conRecursos = CON_RECURSOS.includes(tipoColaboracion) && r() < 0.55;
    const aliados = [...aliadosIds].map((aliadoId, k) => {
      const moneda = conRecursos && k === 0 ? weighted(MONEDAS, [3, 5, 4, 1, 1, 1]).codigo : 'COP';
      const base = conRecursos && k === 0 ? Math.round((5_000 + r() * 400_000) / 100) * 100 : 0;
      const valor = moneda === 'COP' ? base * 4000 : moneda === 'JPY' ? base * 150 : moneda === 'KRW' ? base * 1300 : base;
      return {
        aliadoId,
        aporteNoMonetario: conRecursos ? '' : pick(['Conocimiento técnico', 'Espacio y logística del evento', 'Expertos invitados', 'Material de formación', 'Difusión internacional']),
        moneda,
        valor,
      };
    });
    const aliadoPpal = ALIADOS.find((a) => a.id === aliados[0].aliadoId)!;
    const tema = pick(TEMAS[entidad.sector] ?? TEMAS['Gestión Pública']);
    const fechaInicio = addDays(fechaRegistro, Math.floor(r() * 30) - 10);
    const duracion = LARGOS.includes(tipoColaboracion)
      ? 365 + Math.floor(r() * 730)
      : tipoColaboracion === 'Formación, becas y capacitación' || tipoColaboracion === 'Producción audiovisual (rodaje)'
        ? 15 + Math.floor(r() * 150)
        : Math.floor(r() * 5);
    const fechaFin = addDays(fechaInicio, duracion);
    const terminado = fechaFin < '2026-11-30';
    const estado = flujo !== 'APROBADA' && r() < 0.4
      ? 'Propuesta / aplicación / introducción'
      : terminado
        ? r() < 0.04 ? 'No aceptado' : 'Terminado'
        : weighted(ESTADOS, [80, 0, 18, 2]);
    const tipoInstrumento = LARGOS.includes(tipoColaboracion) && r() < 0.6
      ? weighted(TIPOS_INSTRUMENTO, tipoColaboracion === 'Membresía o liderazgo en red de ciudades' ? [75, 12, 2, 8, 2, 1] : [30, 25, 35, 6, 2, 2])
      : 'Sin tipo de instrumento';
    const formalizacion = tipoInstrumento === 'Sin tipo de instrumento'
      ? weighted(FORMALIZACIONES, [80, 4, 4, 12])
      : weighted(FORMALIZACIONES, [0, 70, 22, 8]);
    const objetivoPDD = weighted(OBJETIVOS_PDD, [8, 15, 55, 14, 8]);
    const anioReg = fechaRegistro.slice(0, 4);
    const seq = (contadorAnio.get(anioReg) ?? 0) + 1;
    contadorAnio.set(anioReg, seq);
    const nombre = nombreInteraccion(tipoColaboracion, entidad, aliadoPpal.nombre, tema);
    const it: Interaccion = {
      id: `${fechaRegistro.slice(0, 4)}-${pad(seq, 4)}`,
      fechaRegistro,
      entidadId: entidad.id,
      entidadesSecundarias: r() < 0.15 ? [weighted(ENTIDADES, pesosEntidades).id].filter((x) => x !== entidad.id) : [],
      acompanamientoCDRI: entidad.sigla === 'CDRI' || r() < 0.55,
      aliados,
      tipoAccion,
      tipoColaboracion,
      nombre,
      descripcion: `${entidad.nombre} adelantó la interacción "${nombre}" con ${aliadoPpal.nombre}, orientada a fortalecer las capacidades de Bogotá en ${tema}. Registro sintético generado para el prototipo GLOBO 2.0.`,
      esAplicacion: r() < 0.16,
      tipoInstrumento,
      estado,
      formalizacion,
      fechaInicio,
      fechaFin,
      objetivoPDD,
      programa: pick(PROGRAMAS_PDD[objetivoPDD]),
      politica: pick(POLITICAS_PUBLICAS),
      ods: weighted(ODS, [1, 4, 4, 3, 1, 1, 15, 16, 3, 12, 6, 6, 25]),
      avance: estado === 'Terminado'
        ? `Interacción culminada. Se documentaron los resultados y aprendizajes en ${tema} para la entidad.`
        : `En curso: la entidad avanza en las actividades acordadas sobre ${tema}.`,
      flujo,
      historial: [],
    };
    // Historial de flujo coherente con el estado
    const enlace = `Enlace ${entidad.sigla}`;
    it.historial.push({ fecha: fechaRegistro + 'T09:00:00', usuario: enlace, rol: 'ENLACE_ENTIDAD', accion: 'Creó la interacción' });
    if (flujo !== 'BORRADOR') {
      it.historial.push({ fecha: addDays(fechaRegistro, 1) + 'T10:00:00', usuario: enlace, rol: 'ENLACE_ENTIDAD', accion: 'Envió a revisión de la Consejería' });
    }
    if (flujo === 'DEVUELTA') {
      it.historial.push({
        fecha: addDays(fechaRegistro, 4) + 'T15:00:00', usuario: 'Enlace Consejería', rol: 'ENLACE_CDRI', accion: 'Devolvió con observaciones',
        comentario: pick([
          'Ajusta el tipo de instrumento: no es un acuerdo, elige memorando de entendimiento.',
          'Amplía en el avance el beneficio tangible que le quedó a Bogotá.',
          'Falta el valor del aporte del aliado en pesos.',
          'Verifica la fecha de finalización; es anterior a la fecha de inicio.',
        ]),
      });
    }
    if (flujo === 'REVISION_ADMIN' || flujo === 'APROBADA') {
      it.historial.push({ fecha: addDays(fechaRegistro, 4) + 'T15:00:00', usuario: 'Enlace Consejería', rol: 'ENLACE_CDRI', accion: 'Validó y envió al administrador' });
    }
    if (flujo === 'APROBADA') {
      it.historial.push({ fecha: addDays(fechaRegistro, 6) + 'T11:00:00', usuario: 'Administrador GLOBO', rol: 'ADMIN', accion: 'Aprobó la interacción', comentario: 'Interacción aprobada por el administrador del sistema.' });
    }
    out.push(it);
  }
  return out.sort((a, b) => (a.fechaRegistro < b.fechaRegistro ? 1 : -1));
}

/** Usuarios de demostración (ficticios). */
export const USUARIOS_DEMO: Usuario[] = [
  { id: 'U-001', nombre: 'Enlace IDT (demo)', correo: 'enlace.idt@demo.globo', rol: 'ENLACE_ENTIDAD', entidadId: 'EN-03', activo: true },
  { id: 'U-002', nombre: 'Enlace Consejería (demo)', correo: 'enlace.cdri@demo.globo', rol: 'ENLACE_CDRI', entidadId: 'EN-01', activo: true },
  { id: 'U-003', nombre: 'Administrador GLOBO (demo)', correo: 'admin@demo.globo', rol: 'ADMIN', entidadId: 'EN-01', activo: true },
  { id: 'U-004', nombre: 'Enlace SDA (demo)', correo: 'enlace.sda@demo.globo', rol: 'ENLACE_ENTIDAD', entidadId: 'EN-09', activo: true },
  { id: 'U-005', nombre: 'Enlace SED (demo)', correo: 'enlace.sed@demo.globo', rol: 'ENLACE_ENTIDAD', entidadId: 'EN-06', activo: false },
];
