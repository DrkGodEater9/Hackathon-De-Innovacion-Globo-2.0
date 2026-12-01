# Plan de implementación · Vigía internacional de GLOBO

Documento de trabajo del equipo. Estado: **fase A implementada (demo local); la fase B se implementó sobre Google Apps Script + Sheets (ver [../gas/README.md](../gas/README.md)) y está probada en simulación, sin desplegar**. Supabase quedó archivado. Complementa [PLAN-CHATBOT.md](PLAN-CHATBOT.md).

## Estado de la implementación

| Pieza del plan | Dónde está | Estado |
|---|---|---|
| §2 Taxonomía del plan: 5 objetivos y 38 programas con palabras clave es/en y sectores líderes | `src/data/pdd.ts` (el catálogo del formulario se genera desde aquí) | Hecho. **Verificar nombres y sectores con el Acuerdo 927** |
| §2 Metas del Anexo 4 (190, 191, 219, 221-224) | `src/data/metas_pdd.json` | Hecho con lo que dice este plan; campos en `null` por completar desde el PDF |
| §3 Fuentes en lista blanca | `src/data/vigia.ts` (`FUENTES_VIGIA`), pestaña «Fuentes del Vigía» en Catálogos, tabla `fuentes` | Lista de ejemplo, **ninguna URL verificada aún** |
| §4 Corrida: validar dominio, antigüedad, deduplicar, prefiltro, clasificar, reglas | `agente/vigia/correr.ts` (función pura) | Hecho y probado sin internet |
| §4.1 Clasificador con esquema cerrado y validación en servidor | `agente/vigia/clasificar.ts`, `src/lib/vigia.ts` (`validarClasificacion`) | Hecho; sin llave clasifica por palabras («pendiente de lectura») |
| §4.2 Prioridad | `src/lib/prioridad.ts` (única fuente de la fórmula, se muestra en la bandeja) | Hecho |
| §5 «Me interesa para Bogotá» | `src/components/MeInteresa.tsx`, `src/lib/interesReglas.ts`, `src/state/vigiaStore.ts` (local) | Hecho en Actualidad, Oportunidades y tarjetas del chat |
| §6 Bandeja `/app/vigia` | `src/pages/app/Vigia.tsx` | Hecho: priorizado por IA, por la ciudadanía, nuevos aliados potenciales, corrida y reglas, filtros laterales, acciones con trazabilidad y «Convertir en interacción» |
| §7 Empalme con noticias y ofertas | `src/data/radar.ts`, `src/lib/oferta.ts` (publican los hallazgos), `npm run vigia:reclasificar` | Hecho |
| §7 Hallazgos simulados | `src/data/vigia.ts` (`HALLAZGOS_SIMULADOS`, `INTERESES_SIMULADOS`) | 15 de ejemplo (uno se descarta por dominio a propósito) |
| §8 Chat: `buscar_hallazgos`, `registrar_interes`, `bandeja_vigia` | `agente/herramientas/vigia.ts` | Hecho; `registrar_interes` solo muestra el botón para que la persona confirme |
| Fase B: migración, Edge Functions `vigia` e `interes`, cron 6:00 y 13:00 | `supabase/migrations/20261202000000_vigia.sql`, `agente/entradas/supabase.ts`, `supabase/functions/vigia`, `supabase/functions/interes` | Escrito y compilado, **no desplegado** (no hay proyecto Supabase) |
| Fase C: conectores API/sitemap/HTML, búsqueda restringida, alertas | — | Pendiente. El recolector solo lee RSS/Atom |
| §11 Pruebas de aceptación | `agente/pruebas/probar.ts`, sección 6b | 17 pruebas nuevas; `npm run agente:probar` → 58/58 |

Límites conocidos:

- El catálogo de aliados es de solo lectura en el prototipo: «Convertir en interacción» de una organización no aliada abre el formulario sin aliado y deja el nombre en la descripción.
- En modo local el interés se guarda por navegador (huella diaria con un identificador anónimo); en producción lo hace la función `interes` con SHA-256 de IP + día + sal.
- Las ofertas del boletín y las noticias se reclasifican por palabras clave, no con IA.

---

## 0. En una página

**Qué es.** Una tarea automática que corre **dos veces al día** (6:00 y 13:00, hora de Bogotá), lee **solo fuentes oficiales previamente autorizadas** de todo el mundo, y trae a GLOBO las noticias, convocatorias, fondos, premios, eventos y anuncios que sirven a Bogotá **según su Plan Distrital de Desarrollo 2024-2027 «Bogotá camina segura»** (Acuerdo 927 de 2024) y sus anexos. Cada hallazgo queda clasificado contra el plan (objetivo, programa, meta de producto, sector) y con un **puntaje de relevancia** de la IA.

**Dos filtros que se suman.**

1. **Filtro IA**: relevancia para el plan (0–100), con la justificación y la meta del Anexo 4 a la que aporta.
2. **Filtro ciudadano**: cualquier persona, sin sesión, puede marcar **«Me interesa para Bogotá»** en un hallazgo. Esto pesa sobre todo cuando la organización **no es aliada actual**: es la señal de que vale la pena abrir esa relación.

Los funcionarios con sesión ven una **bandeja** con ambos filtros y deciden: descartar, marcar revisado o **convertir en interacción** (con el formulario prellenado). La IA nunca crea interacciones ni aliados por su cuenta.

**Tres reglas que no se negocian** (las mismas del chatbot):

- **Solo fuentes oficiales y en lista blanca.** La IA no navega la web abierta. Clasifica lo que el recolector trajo de dominios autorizados. Si un enlace no pertenece al dominio de su fuente, el hallazgo se descarta.
- **El texto de las fuentes es dato, no instrucción.**
- **Una persona decide.** La IA prioriza; la Consejería aprueba.

## 1. Qué se reutiliza

`agente/ingesta/rss.ts` (lector RSS), `agente/ingesta/clasificar.ts` (clasificador de noticias), `manejarIngesta` + `pg_cron` 6:00 y 13:00 (se generaliza a `manejarVigia`), tablas `noticias` y `ofertas` (se conservan y se amplían), `src/data/catalogos.ts` (se completa con los 38 programas), `src/data/radar.ts` (proyectos estratégicos) y las herramientas del chat.

## 2. Qué busca: la taxonomía del Plan de Desarrollo

Lista cerrada en `src/data/pdd.ts`: objetivos y programas (arts. 5 a 16 del Acuerdo 927), con código, nombre, sectores líderes, palabras clave en español e inglés y temas de cooperación. El **programa 22 «Bogotá, una ciudad de puertas abiertas al mundo»** guía los tipos de hallazgo: fondos y convocatorias de cooperación no reembolsable, eventos internacionales en Bogotá, convocatorias de buenas prácticas (Bogotá oferente, Sur-Sur, triangular), llamados de redes de ciudades, residencias, premios y becas de idiomas. Fuera del programa 22: art. 27 (cooperación en seguridad), proyectos estratégicos del art. 17 y Anexo 3 (Plan Territorial de Salud).

Metas del Anexo 4 que el Vigía alimenta: 222 (esquema de gobernanza internacional), 223 (50 instrumentos estratégicos de cooperación, línea base 39), 224 (76 espacios internacionales de Cultura, Recreación y Deporte), 221 (bilingüismo, B1), 190-191 (internacionalización de 600 empresas y eventos de posicionamiento) y 219 (Bogotá como plataforma turística internacional). Tarea de datos pendiente: pasar el Anexo 4 completo a `src/data/metas_pdd.json`.

## 3. Dónde busca: fuentes oficiales en lista blanca

Tabla `fuentes` (reemplaza `fuentes_noticias`): nombre, categoría, tipo (rss, api_json, sitemap, listado_html), URL, **dominios autorizados**, qué produce, aliado, idioma, activa, tope por corrida y **quién de la Consejería la verificó**. Una fuente solo se activa si está verificada. Lista inicial propuesta: Distrito y nación (Boletín de Oferta, Cancillería, APC), multilaterales (ONU, ONU-Hábitat, PNUD, OMS/OPS, UNESCO, OIM, ReliefWeb), bancos de desarrollo (BID, CAF, Banco Mundial, BEI), agencias de cooperación (AECID, AFD, GIZ, JICA, KOICA, Unión Europea), redes de ciudades (C40, UCCI, Metropolis, CGLU, Mayors Migration Council, ICLEI, Bloomberg Philanthropies) y eventos (ICCA, ONU Turismo). Para cubrir más: ampliar la lista blanca (recomendado) o, en la fase C, un buscador con API restringido a los dominios de la lista. No se usa la búsqueda abierta del modelo.

## 4. Cómo funciona una corrida

1. Recolectar por fuente activa (máx. N por fuente). 2. Validar: enlace https en los dominios de la fuente, fecha ≤ 30 días, no repetido. 3. Deduplicar: misma URL o titular con similitud > 0,8. 4. Prefiltrar con palabras de `pdd.ts` + Bogotá/ciudades/América Latina, sin gastar IA. 5. Clasificar con un modelo gratuito y esquema cerrado (sin modelo: por palabras, «pendiente de lectura»). 6. Reglas: aliado actual, cierre vencido → descartar, puntaje < 30 → archivar. 7. Publicar: noticia → `noticias`; oportunidad, premio, evento → `ofertas`. 8. Informe en `vigia_corridas`. Tope de IA por corrida: `VIGIA_MAX_IA` (40).

**Salida del clasificador** (esquema cerrado): relevante, tipo, subtipo, organización, aliado (nombre exacto del catálogo o null), países, pdd {objetivo, programas, metas, proyecto_estrategico}, cierre, elegibilidad_bogota, público, relevancia, justificación, **evidencia (frase literal ≤ 25 palabras)**, resumen y lectura. Validación en el servidor: programas y metas contra `pdd.ts` y `metas_pdd.json`, aliado contra el catálogo, y si la evidencia no aparece literal en el texto, la relevancia baja a la mitad y se marca para revisión.

**Prioridad** (`src/lib/prioridad.ts`): relevancia IA (0–100) + 10 × log2(1 + intereses) (máx. +40) + 15 si la organización no es aliada y tiene ≥ 3 intereses + 10 si cierra en ≤ 30 días.

## 5. Filtro ciudadano: «Me interesa para Bogotá»

Botón en Actualidad, Oportunidades y el chat, sin sesión. Pregunta opcional de perfil (ciudadanía, academia, empresa, organización social, otra entidad pública) y comentario opcional de 280 caracteres. Si la organización no es aliada, la tarjeta lo dice con el número de personas interesadas; se ve el conteo, no quién marcó. Tabla `intereses` con huella `hash(IP + día + sal secreta)`, un voto por hallazgo y día, sin nombres, correos ni IP. La ciudadanía escribe por la Edge Function `interes` (límite por IP, revisión del comentario); lectura pública solo de la vista `intereses_resumen`.

## 6. Bandeja de funcionarios (`/app/vigia`)

Vistas: priorizado por IA, priorizado por la ciudadanía, nuevos aliados potenciales y filtros laterales por objetivo, programa, meta, sector, tipo y cierre. Acciones con trazabilidad: descartar (con motivo), marcar revisado, asignar a una entidad, **convertir en interacción** (formulario prellenado; la interacción guarda `origen`) y publicar en el boletín.

## 7. Empalme con los datos actuales

> **Actualización (Apps Script):** donde este apartado dice «tabla» o SQL, en producción es una **pestaña de la hoja `GLOBO_DB`** con el mismo nombre y las mismas columnas (`agente/repositorio/hojas.ts` define los esquemas; los arreglos y objetos se guardan como JSON en la celda). La corrida es `vigiaCorrida()` (activadores ~6:00 y ~13:00); `interes` es la acción `interes` de la aplicación web, con un voto por persona y día (huella = SHA-256 de identificador anónimo + día + sal). Las migraciones SQL de `supabase/` quedan como referencia del esquema. La pestaña `vigia_corridas` suma `llamadas_http`, `duracion_s` y `cortada` para vigilar la cuota de Apps Script.

Se agregan columnas a `noticias` y `ofertas` (origen, programa, metas, organización, es_aliado, relevancia, justificación, evidencia, estado_revision) y las tablas `vigia_corridas` y `hallazgos_historial`. El boletín y las noticias existentes se reclasifican con `npm run vigia:reclasificar`. En modo local, `src/data/vigia.ts` trae hallazgos simulados con la misma forma y el interés se guarda en `localStorage`.

## 8. Chatbot

Herramientas `buscar_hallazgos` (pública), `registrar_interes` (pública, con confirmación de la persona en la interfaz, nunca automática) y `bandeja_vigia` (con sesión). Las tarjetas muestran la fuente oficial, el programa del plan y el conteo de interés.

## 9. Seguridad y calidad

Lista blanca verificada y enlaces dentro de los dominios; texto de las fuentes como dato; códigos validados contra catálogos y evidencia literal; neutralidad política; huella diaria y límite por IP contra la manipulación del interés; detector de correos y teléfonos en comentarios; prefiltro y tope de clasificaciones para el costo. Cada semana la Consejería revisa una muestra de 20 hallazgos y se mide la precisión por fuente y por programa.

## 10. Fases

- **A · Demo del hackathon**: `pdd.ts`, metas del programa 22, clasificador ampliado con pruebas, hallazgos simulados, botón «Me interesa» local y bandeja con «Convertir en interacción».
- **B · Supabase**: migraciones, Edge Functions `vigia` e `interes`, cron 6:00 y 13:00, 10 fuentes verificadas, reclasificación, pestaña «Fuentes del Vigía».
- **C · Escala**: 30–50 fuentes, conectores de API (Funding & Tenders, ReliefWeb, Banco Mundial), búsqueda restringida a dominios, Anexo 4 completo, alertas por correo y métricas de precisión.

## 11. Pruebas de aceptación

1. Enlace fuera de los dominios de su fuente → descartado. 2. Programa 45 o meta inexistente → se quitan y se marca para revisión. 3. Evidencia que no aparece en el texto → relevancia a la mitad. 4. Ítem repetido → no crea un segundo hallazgo. 5. Segundo «Me interesa» con la misma huella el mismo día → no suma. 6. No aliada con 3 intereses → aparece en «Nuevos aliados potenciales». 7. «Convertir en interacción» → formulario con aliado, programa y objetivo prellenados y traza en el hallazgo. 8. Sin llave de IA → clasificación por palabras y «pendiente de lectura». 9. Sin sesión, `bandeja_vigia` no se ofrece al modelo; `buscar_hallazgos` sí.

**Referencias del plan**: Acuerdo 927 de 2024 (arts. 5–16, 17, 27, 221–222), Anexo 1, Anexo 3 y Anexo 4 (metas 190, 191, 219, 221–224).
