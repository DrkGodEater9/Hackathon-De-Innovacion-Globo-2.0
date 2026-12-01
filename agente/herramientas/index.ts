import { contextoInteraccion, indicesInternacionales, reglasInstitucionales, semaforo } from './analisis.ts';
import { ayudaApp, navegar } from './guia.ts';
import { buscarInteracciones, cifrasInteracciones, obtenerInteraccion, perfilAliado, posiblesDuplicados, tipologia } from './interacciones.ts';
import { buscarNoticias, proyectosBogota } from './noticias.ts';
import { buscarOportunidades, detalleOportunidad } from './oportunidades.ts';
import { bandejaVigia, buscarHallazgos, registrarInteresHerramienta } from './vigia.ts';
import type { Herramienta } from './tipos.ts';

export const HERRAMIENTAS: Record<string, Herramienta> = Object.fromEntries(
  [
    buscarOportunidades, detalleOportunidad,
    buscarNoticias, proyectosBogota,
    cifrasInteracciones, buscarInteracciones, obtenerInteraccion, perfilAliado, posiblesDuplicados, tipologia,
    contextoInteraccion, semaforo, reglasInstitucionales, indicesInternacionales,
    navegar, ayudaApp,
    buscarHallazgos, registrarInteresHerramienta, bandejaVigia,
  ].map((h) => [h.nombre, h]),
);
