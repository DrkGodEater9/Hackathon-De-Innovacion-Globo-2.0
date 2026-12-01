// Sitios oficiales de referencia de los aliados y del Distrito.
// Se usan para: (1) dar a cada noticia simulada un enlace a la página oficial real del organismo relacionado,
// (2) la lista de dominios que el asistente puede mostrar. Verificar y ampliar con la Consejería.

import { anfitrion } from '../lib/anfitrion';

export const SITIOS_OFICIALES: Record<string, string> = {
  'AECID Agencia Española de Cooperación': 'https://www.aecid.es',
  'AFD Agencia Francesa de Desarrollo': 'https://www.afd.fr',
  'Air Canada': 'https://www.aircanada.com',
  'Ayuntamiento de Madrid': 'https://www.madrid.es',
  'BID Banco Interamericano de Desarrollo': 'https://www.iadb.org',
  'Banco Mundial': 'https://www.bancomundial.org',
  'Bloomberg Philanthropies': 'https://www.bloomberg.org',
  'C40 Grupo de Liderazgo Climático': 'https://www.c40.org',
  'Ciudad de México': 'https://www.cdmx.gob.mx',
  'Expedia Group': 'https://www.expediagroup.com',
  'GIZ Cooperación Alemana': 'https://www.giz.de',
  'Gobierno Metropolitano de Seúl': 'https://english.seoul.go.kr',
  'ICCA Asociación Internacional de Congresos y Convenciones': 'https://www.iccaworld.org',
  'JICA Agencia de Cooperación Internacional del Japón': 'https://www.jica.go.jp',
  'KOICA Agencia de Cooperación de Corea': 'https://www.koica.go.kr',
  'Mayors Migration Council': 'https://www.mayorsmigrationcouncil.org',
  'Metropolis Asociación Mundial de Grandes Metrópolis': 'https://www.metropolis.org',
  'Ministerio de Relaciones Exteriores de Colombia': 'https://www.cancilleria.gov.co',
  'OIM Organización Internacional para las Migraciones': 'https://www.iom.int',
  'ONU-Hábitat': 'https://unhabitat.org',
  'Prefeitura de São Paulo': 'https://www.prefeitura.sp.gov.br',
  'UCCI Unión de Ciudades Capitales Iberoamericanas': 'https://ciudadesiberoamericanas.org',
  'Unión Europea': 'https://european-union.europa.eu',
};

export const PORTAL_BOGOTA = { nombre: 'Portal de la Alcaldía de Bogotá', url: 'https://bogota.gov.co' };
export const CANCILLERIA = { nombre: 'Cancillería de Colombia', url: 'https://www.cancilleria.gov.co' };

/** Dominios cuyos enlaces puede mostrar el asistente, además de los que vienen en las tarjetas. */
export const DOMINIOS_PERMITIDOS = [
  ...new Set([...Object.values(SITIOS_OFICIALES), PORTAL_BOGOTA.url, CANCILLERIA.url, 'https://news.un.org'].map((u) => anfitrion(u)!)),
];
