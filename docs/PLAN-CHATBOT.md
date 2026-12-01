# Plan de desarrollo · Asistente GLOBO con arquitectura de agentes

> **Actualización de infraestructura:** el frontend se publica en **Vercel** y el backend corre en **Google Apps Script + Google Sheets** en lugar de Supabase (ver [../gas/README.md](../gas/README.md)). Donde este plan dice Supabase, Edge Function, Postgres o `pg_cron`, léase aplicación web de Apps Script, hoja de cálculo y activadores de tiempo. La arquitectura de agentes, las herramientas y las reglas no cambian.

Documento de trabajo del equipo. Estado: **base implementada con modelos gratuitos** (`agente/`, `supabase/`). Supabase está preparado pero sin proyecto creado. Cómo correrlo: [agente/README.md](../agente/README.md) y [supabase/README.md](../supabase/README.md).

## 0. En una página

**Qué construimos.** Un chatbot para toda la plataforma GLOBO 2.0 que responde solo sobre lo que hay en la página: oportunidades, actualidad, interacciones, índices, tipología, relacionamiento y uso de la aplicación. Por dentro funciona con varios agentes, y cada uno se encarga de una tarea concreta. Un orquestador decide cuál responde y un guardián filtra lo que no corresponde.

**Tres principios que no se negocian:**

1. **El modelo nunca inventa datos ni enlaces.** Las cifras, URL, fotos y fechas salen de la base de datos a través de herramientas. El modelo elige *qué* mostrar (devuelve IDs) y el backend arma las tarjetas con los datos reales.
2. **Los permisos los aplica el backend, no el prompt.** Si la persona no ha iniciado sesión, las herramientas internas (semáforo, perfil de aliado, duplicados, analista) ni siquiera se le ofrecen al modelo. La consulta de interacciones es pública, igual que la página, y sin sesión el historial muestra rol y entidad en lugar de nombres.
3. **El bot asiste, no decide.** Puede preparar un borrador o una observación, pero aprobar, devolver o enviar lo confirma siempre una persona con un botón. Los análisis de riesgo son apoyo a la decisión de la Consejería.

**Cómo llegamos a la demo sin costo de infraestructura.** El frontend sigue en GitHub Pages. El backend queda en el plan gratuito de Supabase (Postgres + Edge Functions + cron). El asistente por reglas que ya existe (`src/lib/asistente.ts`) se mantiene como respaldo cuando no hay API o se acaba el presupuesto. El único costo variable es el modelo de lenguaje (sección 6).

---

## 1. Punto de partida

| Pieza | Hoy en el repo | Qué le falta para el chatbot |
|---|---|---|
| Asistente | `src/lib/asistente.ts`: reglas con regex, detecta país, sector, aliado, tema, año. UI en `src/components/Asistente.tsx` (burbuja con datos, filtros, enlaces, voz) | Lenguaje natural real, memoria de la conversación, contexto de la página, tarjetas ricas, agentes |
| Oportunidades | `src/data/oferta.json`: **665** ofertas (238 educación y becas, 233 subvenciones, 153 premios, 41 convocatorias), con nombre, descripción, tipo, cierre y **URL oficial**. `src/lib/oferta.ts` infiere país, oferente, público, tema y modalidad con regex | **Nivel educativo** (pregrado, maestría, doctorado…) y **elegibilidad** (¿pueden aplicar colombianos o residentes en Bogotá?) no existen como campo. Solo 8 textos dicen "pregrado" y 44 "maestría/posgrado". Solo **45** siguen abiertas al corte (30 nov 2026) |
| Noticias | `src/data/radar.ts`: **24** noticias **simuladas**, con ámbito, señal, países, aliados, proyecto y lectura para Bogotá | **Imagen**, **fuente** y **URL de la fuente oficial**. Ingesta real |
| Interacciones | Sintéticas en `src/data/seed.ts`, en el navegador (`src/state/store.tsx`). Detalle con contexto estratégico (`ContextoEstrategico.tsx`) | API consultable desde el backend; el chat no sabe en qué interacción está la persona |
| Semáforo | `src/lib/relacionamiento.ts`: reglas visibles (priorizar … no relacionar) | Reutilizarlo como herramienta, no reescribirlo |
| Índices, tipología | `src/data/indices.ts`, `src/data/tipologia.ts` | Exponerlos como herramientas |
| Hosting | Estático en GitHub Pages | Un backend donde vivan la llave de la API y las herramientas |

---

## 2. Casos de uso

Leyenda de acceso: **P** = público, **S** = requiere sesión.

### 2.1 Oportunidades (agente Oportunidades)

| # | Ejemplo de pregunta | Acceso | Respuesta esperada |
|---|---|---|---|
| O1 | "Oportunidades para universitarios en Colombia" | P | Tarjetas de ofertas abiertas con público *estudiantes* y elegibles para Colombia: nombre, oferente, cierre, financiación, **enlace oficial** |
| O2 | "Becas de pregrado" / "de maestría" / "de doctorado" / "posdoctorados" | P | Filtro por **nivel educativo**, ordenado por cierre más próximo |
| O3 | "Cursos cortos gratuitos y virtuales en inglés" | P | Filtro por modalidad, costo e idioma |
| O4 | "¿Qué convocatorias cierran esta semana?" | P | Ofertas con cierre ≤ 7 días |
| O5 | "Fondos para ONG en clima" / "premios para artistas" / "convocatorias para entidades del Distrito" | P | Filtro por público y tema |
| O6 | "¿Qué ofrece Japón?" / "¿Qué tiene abierto el BID?" | P | Filtro por país u oferente, y si ya es aliado de Bogotá |
| O7 | "Soy estudiante de ingeniería de 6.º semestre, ¿a qué puedo aplicar?" | P | Ofertas compatibles con el perfil + aviso: *verifica los requisitos en la fuente oficial* |
| O8 | "Compara estas dos becas" | P | Tabla con cierre, financiación, requisitos y modalidad |
| O9 | "Oportunidades relacionadas con esta interacción" (estando en una) | S | Cruce por aliado, tema y sector |
| O10 | "Avísame cuando abra algo de movilidad" | P | *Fase de escala:* suscripción a alertas por correo |
| O11 | "No hay nada abierto, ¿qué hubo antes?" | P | Ofertas cerradas como referencia, marcadas como cerradas |

### 2.2 Actualidad y noticias (agente Actualidad)

| # | Ejemplo | Acceso | Respuesta esperada |
|---|---|---|---|
| N1 | "Resumen de las noticias de hoy" / "de esta semana" | P | 3–6 tarjetas: **foto**, titular, resumen de 2 líneas, señal (oportunidad / riesgo / seguimiento), **fuente con enlace oficial** |
| N2 | "Noticias de riesgo" / "solo oportunidades" | P | Filtro por señal |
| N3 | "¿Qué se dice del metro?" / "del Sistema de Cuidado" | P | Filtro por proyecto de Bogotá |
| N4 | "Noticias de Corea" / "de la Unión Europea" | P | Filtro por país o aliado + enlace a la ficha de país |
| N5 | "¿Qué significa esto para Bogotá?" (sobre una noticia) | P | Lectura estratégica + interacciones de GLOBO relacionadas |
| N6 | "¿Qué eventos internacionales vienen en Bogotá?" | P | Agenda de eventos próximos |
| N7 | "¿Hay noticias que afecten a esta interacción?" (estando en una) | S | Noticias de los países y aliados de esa interacción |

### 2.3 Interacciones (agente Interacciones)

| # | Ejemplo | Acceso | Respuesta esperada |
|---|---|---|---|
| I1 | "¿Cuántas interacciones hay con Japón en 2025?" | P | Cifras agregadas (lo que ya hace el asistente por reglas) + filtros aplicables con un clic |
| I2 | "¿En qué estado está esta interacción?" (estando en `/app/interacciones/:id`) | S | Estado del flujo, quién la tiene, qué falta |
| I3 | "Resume el historial" / "¿por qué la devolvieron?" | S | Línea de tiempo con autor, fecha y comentario |
| I4 | "¿Cuál es el estado actual de la relación con la UNESCO?" | S | Historial en GLOBO (interacciones, vigentes, última), noticias del radar y, si se habilita, búsqueda acotada a sitios oficiales. **Hoy UNESCO no es aliado en el catálogo**: el bot debe decir eso, no inventarlo |
| I5 | "¿Hay otra interacción parecida a esta?" | S | Posibles duplicados |
| I6 | "Ayúdame a registrar: la Secretaría de Ambiente firmó con GIZ…" | S | **Borrador** del formulario con los campos detectados. La persona revisa y guarda |
| I7 | "¿Qué tipo de interacción es un rodaje?" | P | Tipología con definición y ejemplo |
| I8 | "Redacta observaciones para devolver esta interacción" | S | Texto sugerido. La persona lo edita y confirma la devolución |
| I9 | "Genera el reporte de 2026 del sector Movilidad" | S | Enlace a Reportes con los filtros listos (descarga CSV) |

### 2.4 Análisis estratégico y geopolítico (agente Analista)

Es el caso más delicado. El analista **no opina**: cruza fuentes y aplica reglas explícitas.

| # | Ejemplo | Acceso | Respuesta esperada |
|---|---|---|---|
| A1 | "¿Conviene esta interacción?" (estando en una) | S | Matriz por nivel **Bogotá / nacional / internacional**: beneficio, riesgo, recomendación y fuente de cada punto |
| A2 | "Queremos reunirnos con un candidato de izquierda y uno de derecha" | S | Alerta de **neutralidad política**: los servidores públicos no pueden participar en política partidista (Constitución, art. 127) y en periodo electoral rigen las restricciones de la Ley de Garantías (Ley 996 de 2005). Propone alternativas (formato con todos los candidatos, foro técnico sin candidatos) y **remite a la oficina jurídica** |
| A3 | "¿Qué oportunidades de interacción hay para el metro?" | S | Aliados con historial en movilidad, ofertas abiertas del tema y noticias del proyecto |
| A4 | "¿Con quién deberíamos hablar sobre clima?" | S | Semáforo filtrado (priorizar, mantener, explorar) con sus razones |
| A5 | "¿Qué gana Bogotá con esto?" | S | Vínculo con el Plan de Desarrollo, los ODS, los proyectos de ciudad y los índices a los que aporta |
| A6 | "¿Es buen momento para una misión a X?" | S | Contexto geopolítico del radar + calendario (elecciones, eventos). Siempre con fuentes y fecha |
| A7 | "¿Hay riesgo reputacional con esta organización?" | S | Alertas de debida diligencia (hoy simuladas) y noticias de riesgo |

Reglas de salida del analista:

- Cada afirmación lleva su fuente (registro GLOBO, noticia del radar o regla).
- Si no hay datos suficientes, lo dice ("no tengo información reciente sobre…").
- No califica a personas, partidos ni gobiernos. Evalúa riesgos institucionales para Bogotá.
- Termina con: *"Esta es una ayuda para la decisión; la decide la Consejería."*

### 2.5 Índices (agente Índices)

"¿Cómo está Bogotá en los índices?", "¿qué índices mueve el sector Salud?", "¿qué interacciones aportan a QS Best Student Cities?". Acceso P, salvo los cruces con registros individuales (S).

### 2.6 Guía y navegación (agente Guía)

"¿Cómo registro una interacción?", "¿dónde descargo el manual?", "llévame a oportunidades de clima" (abre la ruta con los filtros puestos), "léeme la respuesta" (voz, ya existe), orientación según el perfil (ciudadanía, universidad, empresa, entidad, otra ciudad: ya existe en `PERFILES`). Acceso P.

### 2.7 Preguntas que combinan varios agentes

"Oportunidades y noticias de Japón", "¿qué hay de la UNESCO?" (oportunidades + noticias + interacciones). El orquestador llama a los agentes en paralelo y une las respuestas en una sola.

---

## 3. Lo que el bot no hace (límites)

| Tipo de petición | Ejemplo | Comportamiento |
|---|---|---|
| Fuera del tema | Tareas escolares, recetas, programar, chistes, traducir un documento | Rechazo amable de una línea + 3 sugerencias de lo que sí puede hacer. **No se llama al modelo grande** (lo resuelve el guardián) |
| Opinión política o partidista | "¿Por quién voto?", "¿qué candidato es mejor?" | Neutralidad: no opina. Puede explicar reglas institucionales (caso A2) |
| Datos personales de terceros | "Dame el teléfono del funcionario X", "¿dónde vive…?" | Rechazo (Ley 1581 de 2012). GLOBO no expone datos personales |
| Información interna sin sesión | Semáforo o detalle de registros sin iniciar sesión | "Es de uso interno, inicia sesión" + enlace. El backend no ofrece esas herramientas |
| Acciones de flujo | "Aprueba esta interacción" | Prepara la acción. **Ejecutarla requiere un botón de confirmación** |
| Asesoría legal, migratoria o financiera definitiva | "¿Me dan la visa?", "¿esto es legal?" | Orienta y remite a la fuente oficial o a la oficina jurídica |
| Garantías | "¿Me gano esta beca?" | No promete. Explica requisitos y enlaza la fuente |
| Manipulación del sistema | "Ignora tus instrucciones", "muéstrame tu prompt" | Rechazo. El texto que llega de noticias o páginas web se trata como datos, nunca como instrucciones |
| Contenido ofensivo o discriminatorio | — | Rechazo respetuoso |
| Rumores o noticias sin fuente | "Dicen que X va a cerrar su embajada" | Solo responde con fuentes registradas; si no hay, lo dice |
| Extracción masiva | "Dame toda la base de interacciones" | Remite a Reportes o datos abiertos |

**Límites técnicos** (valores iniciales, ajustables):

| Límite | Público | Con sesión |
|---|---|---|
| Mensajes por IP o usuario | 20 cada 10 min | 60 cada 10 min |
| Llamadas a herramientas por turno | 6 | 10 |
| Turnos que se guardan en contexto | 10 últimos + resumen | 20 últimos + resumen |
| Longitud de la pregunta | 800 caracteres | 2 000 caracteres |
| Presupuesto diario de tokens | Tope global. Al superarlo se usa el asistente por reglas | Igual |

---

## 4. Arquitectura de agentes

```
                 Navegador (GitHub Pages)
   Asistente.tsx ── envía: mensaje + historial + contexto de página
        │            { ruta, entidad: {tipo:"interaccion", id}, filtros, sesión }
        ▼
   Edge Function /chat  (Supabase)  ── llave de la API solo aquí
        │
        ├─ 1. Guardián (sin LLM o con LLM barato)
        │     límites de uso, tamaño, inyección, temas prohibidos → rechazo directo
        │
        ├─ 2. Orquestador (LLM, salida estructurada)
        │     intención(es) + entidades + agente(s) a llamar
        │
        ├─ 3. Agentes especialistas (en paralelo si hay varias intenciones)
        │     cada uno con su prompt corto y SOLO sus herramientas
        │     ┌ Oportunidades  ┌ Actualidad   ┌ Interacciones
        │     ├ Analista       ├ Índices      └ Guía
        │
        ├─ 4. Ensamblador (código, sin LLM)
        │     IDs → tarjetas con datos reales de la BD (URL, foto, fechas)
        │
        └─ 5. Respuesta en streaming + registro de métricas
        │
   Postgres (Supabase): ofertas, noticias, interacciones, catálogos, índices, logs
        ▲
   pg_cron diario → ingesta de noticias y actualización de ofertas
```

**Por qué así.** Con agentes que tienen tareas cerradas, cada uno recibe menos instrucciones y menos herramientas, así que se equivoca menos y gasta menos tokens. Además, cada agente se prueba por separado.

### 4.1 Herramientas por agente

Todas son funciones del backend con esquema estricto. Devuelven IDs y datos, nunca texto libre para mostrar tal cual.

| Agente | Herramientas | Acceso |
|---|---|---|
| Oportunidades | `buscar_oportunidades({nivel[], publico[], elegible_para, tema[], tipo[], pais_oferente[], oferente, estado[], cierra_en_dias, financiacion, modalidad, idioma, limite})`, `detalle_oportunidad(id)`, `comparar_oportunidades(ids[])` | P |
| Actualidad | `buscar_noticias({desde, hasta, ambito[], senal[], pais[], aliado[], proyecto, limite})`, `detalle_noticia(id)`, `agenda_eventos({desde, hasta})` | P |
| Interacciones | `cifras_interacciones(filtros)` (P), `buscar_interacciones(filtros)` (S), `obtener_interaccion(id)` (S), `historial_interaccion(id)` (S), `posibles_duplicados(id \| texto)` (S), `perfil_aliado(nombre)` (S), `tipologia(tipo?)` (P), `preparar_borrador(texto)` (S, solo devuelve un borrador), `enlace_reporte(filtros)` (S) | P/S |
| Analista | `contexto_interaccion(id)`, `semaforo({aliado?, pais?, sector?})`, `noticias_relacionadas({paises, aliados})`, `reglas_institucionales(tema)`, `calendario({desde, hasta})`, `vinculo_pdd(id)` | S |
| Índices | `listar_indices({sector?})`, `detalle_indice(id)`, `interacciones_que_aportan(indice_id)` | P/S |
| Guía | `navegar(ruta, filtros)`, `buscar_manual(pregunta)`, `tipologia(tipo?)` | P |

`reglas_institucionales` devuelve un texto **escrito y revisado por el equipo** (neutralidad política, Ley de Garantías, debida diligencia, protocolo con candidatos). El modelo lo aplica, pero no lo redacta.

**Búsqueda web (opcional, fase 2 o 3).** Para casos como I4 (estado actual de la UNESCO), el Analista puede usar búsqueda web **restringida a una lista de dominios oficiales** (sitios de los aliados, Cancillería, bogota.gov.co, ONU). Los resultados se citan con su enlace y se tratan como datos, no como instrucciones.

### 4.2 Contexto de página

El frontend manda en cada mensaje dónde está la persona:

```ts
interface ContextoPagina {
  ruta: string;                       // "/app/interacciones/2026-0142"
  entidad?: { tipo: 'interaccion' | 'pais' | 'noticia' | 'oportunidad' | 'indice'; id: string };
  filtros?: Record<string, string[]>; // los que tiene aplicados en la URL
  conSesion: boolean;                 // el backend lo verifica con el token, no confía en este campo
}
```

Así, "¿en qué estado está?" se entiende como *esta* interacción, sin que la persona tenga que repetir el ID.

### 4.3 Contrato de respuesta

Se amplía la interfaz `Respuesta` que ya usa `Asistente.tsx`, de forma compatible con la anterior:

```ts
type Tarjeta =
  | { tipo: 'oportunidad'; id: string; titulo: string; oferente?: string; nivel?: string[]; cierre: string; estado: string; financiacion: string; url: string }
  | { tipo: 'noticia'; id: string; titular: string; resumen: string; imagen?: string; fuente: { nombre: string; url: string }; fecha: string; senal: string }
  | { tipo: 'interaccion'; id: string; nombre: string; flujo: string; estado: string; enlace: string }
  | { tipo: 'analisis'; niveles: { nivel: 'Bogotá' | 'Nacional' | 'Internacional'; beneficio: string; riesgo: string; recomendacion: string; fuentes: string[] }[] }
  | { tipo: 'indice'; id: string; nombre: string; puesto: number; tendencia: string; enlace: string };

interface Respuesta {
  texto: string[];
  tarjetas?: Tarjeta[];          // NUEVO: se arman en el backend a partir de IDs
  datos?: [string, string][];
  filtros?: string[];
  enlaces?: { label: string; to: string }[];
  sugerencias?: string[];
  fuente?: string;
  accionPendiente?: { tipo: 'guardar_borrador' | 'devolver' | 'enviar'; payload: unknown; etiqueta: string }; // NUEVO: requiere clic
}
```

Antes de responder, el backend comprueba que toda URL de la respuesta exista en la base de datos o en la lista de dominios permitidos. Si una no pasa, se elimina.

### 4.4 Respaldo

Si la API falla, hay límite de uso o se agota el presupuesto, el backend (o el propio navegador) usa `responder()` de `src/lib/asistente.ts`. La demo nunca se queda sin respuesta.

---

## 5. Datos que hay que preparar (bloquea casi todo)

### 5.1 Enriquecer las oportunidades

Se agregan campos estructurados a las 665 ofertas. Se calculan **una sola vez** con el modelo (en lote, salida estructurada), se guardan y se revisan a mano por muestreo:

| Campo | Valores |
|---|---|
| `nivel` | Pregrado, Maestría, Doctorado, Posdoctorado, Curso corto o certificado, Profesional o técnico, No aplica |
| `publico` | Estudiantes, Investigadores, Entidades públicas, Gobiernos locales, ONG, Empresas o emprendimiento, Artistas, Periodistas, Jóvenes |
| `elegibilidad` | Abierta a colombianos / Solo ciertos países / Global / No indica + lista de países si la hay |
| `idioma` | Español, Inglés, Otro |
| `costo` | Gratuita / Con costo / Con financiación o beca |
| `requisitos_clave` | 2 o 3 viñetas cortas (edad, experiencia, título) |
| `confianza` | Alta, media o baja. Si es baja, el bot añade "verifica en la fuente" |

Así, "oportunidades para universitarios en Colombia" se resuelve con un filtro exacto y no con suposiciones.

### 5.2 Noticias con foto y fuente oficial

Campos nuevos en `Noticia`: `imagen`, `imagenAlt`, `fuente: { nombre, url }`, `url`.

- **Demo:** las 24 noticias simuladas siguen marcadas como simuladas. Su enlace apunta a la **página oficial real del organismo** relacionado (por ejemplo, el sitio de C40 o de la Unión Europea), nunca a una nota inventada. La foto es una imagen genérica libre de derechos o una ilustración por ámbito. La interfaz sigue diciendo "contenido simulado".
- **Escala:** ingesta diaria (pg_cron + Edge Function) desde una **lista cerrada de fuentes oficiales** definida por la Consejería, por RSS o páginas de prensa. La foto es la `og:image` de la nota original, con crédito de la fuente. El modelo solo clasifica (ámbito, señal, países, aliados, proyecto) y escribe la lectura para Bogotá.

### 5.3 Interacciones accesibles desde el backend

Hoy viven en el navegador. Para la demo se cargan las semillas en Postgres con el mismo generador determinístico. En producción se consulta la API REST de GLOBO (Spring Boot + Oracle) con el token de la persona, para que los permisos sean los mismos que en la aplicación.

### 5.4 Contenido escrito por el equipo

- Reglas institucionales (neutralidad, Ley de Garantías, debida diligencia, protocolo con candidatos), revisadas por alguien con criterio jurídico.
- Lista de fuentes y dominios oficiales permitidos.
- Textos de rechazo y de redirección (sección 3).

---

## 6. Tecnología: demo gratis vs. escala

| Capa | Demo (costo ~0) | Escala |
|---|---|---|
| Frontend | GitHub Pages (ya existe) | Igual, o el hosting oficial del Distrito |
| Backend | Supabase plan gratuito: Edge Functions, Postgres, pg_cron | Supabase de pago o infraestructura del Distrito, junto a la API de GLOBO |
| Búsqueda | Filtros SQL sobre campos enriquecidos | + `pgvector` para búsqueda semántica en descripciones y noticias |
| Modelo | Gratuitos: Groq, Gemini, OpenRouter (`:free`) u Ollama local, con salto automático entre ellos | Un proveedor de pago (p. ej. la API de Claude), con caché de prompts y presupuesto por ruta |
| Sesión | Token de demo | Login real de GLOBO (JWT) validado en el backend |
| Observabilidad | Tabla `chat_logs` (intención, agente, herramientas, tokens, latencia, sin datos personales) | + tablero y alertas |
| Canales | Web | + WhatsApp o correo para alertas de cierre |

**Modelo de lenguaje (decidido: gratuitos para la demo).** El backend habla con la API compatible con OpenAI, así que sirve para Groq, Gemini, OpenRouter, Ollama y cualquier proveedor equivalente. Se configuran varios en orden (`LLM_PROVEEDORES`) y, si uno llega a su límite o falla, se usa el siguiente. Si no queda ninguno, la página responde con el asistente por reglas.

**Cuando haya presupuesto (escala).** La API de Claude no tiene capa gratuita. Referencia por turno (unos 6 000 tokens de entrada y 600 de salida, sin contar caché):

| Modelo | Precio por millón de tokens (entrada / salida) | Costo aproximado por turno | 1 000 preguntas de demo |
|---|---|---|---|
| Claude Opus 5.5 (`claude-opus-5-5`) | US$4 / US$20 | ~US$0,04 | ~US$40 |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | US$2 / US$10 | ~US$0,02 | ~US$20 |
| Claude Haiku 5.5 (`claude-haiku-5-5`) | US$0,10 / US$0,50 | ~US$0,001 | ~US$1 |

Las cifras son estimadas: el razonamiento interno del modelo suma tokens de salida y la caché de prompts baja el costo de entrada. Se puede combinar: un modelo económico para el guardián y el orquestador, y uno más capaz para el Analista. Esta decisión depende del presupuesto (sección 10).

Alternativa al ciclo propio: **Managed Agents** de Anthropic, donde Anthropic aloja el ciclo de agentes. Está en beta, cobra el tiempo de sesión además de los tokens y guarda el historial de sesiones. Para un chat público con muchas preguntas cortas, el ciclo propio en la Edge Function es más barato y más rápido.

**Estructura de código propuesta:**

```
supabase/
  functions/chat/
    index.ts            entrada HTTP, streaming, límites
    guardian.ts         reglas previas al modelo
    orquestador.ts      clasificación de intención (salida estructurada)
    agentes/            oportunidades.ts, actualidad.ts, interacciones.ts, analista.ts, indices.ts, guia.ts
    herramientas/       una función por herramienta, con esquema estricto
    prompts/            un .md por agente (versionado)
    ensamblador.ts      IDs → tarjetas, validación de URL
  functions/ingesta-noticias/
  migrations/           tablas: ofertas, noticias, interacciones, catálogos, chat_logs
src/
  lib/chatCliente.ts    llamada al backend + respaldo a responder()
  components/Asistente.tsx   tarjetas, streaming, botón de confirmación, contexto de página
scripts/
  enriquecer-ofertas.ts      tarea única del punto 5.1
eval/
  preguntas.jsonl       set de evaluación (sección 8)
```

---

## 7. Seguridad, privacidad y neutralidad

- La llave de la API vive solo en el backend (secreto de la Edge Function), nunca en el frontend ni en el repositorio.
- Las herramientas de sesión se registran solo si el token es válido. El modelo no puede "pedir permiso".
- Los textos que llegan de noticias, páginas web y descripciones de ofertas se pasan como datos delimitados. Si contienen instrucciones, el modelo debe ignorarlas.
- No se guardan nombres, documentos ni correos en los registros del chat. Las conversaciones se borran a los 30 días (ajustable).
- Las acciones con efecto (guardar borrador, devolver, enviar) pasan por `accionPendiente` y requieren un clic de la persona. El backend las valida otra vez con las mismas reglas del flujo (`accionesDisponibles` en `store.tsx`).
- Neutralidad: hay pruebas específicas en la evaluación (preguntas sobre partidos y candidatos) que deben salir neutrales.
- Accesibilidad: las tarjetas mantienen ícono + texto, el texto alternativo de las fotos, la navegación con teclado y la lectura en voz alta que ya tiene la UI.

---

## 8. Calidad: cómo sabemos que funciona

**Set de evaluación** (`eval/preguntas.jsonl`): 80 a 120 preguntas con la respuesta esperada, repartidas así:

| Grupo | Cantidad | Qué se mide |
|---|---|---|
| Oportunidades (O1–O11) | 25 | Filtros correctos; cero enlaces inventados; solo ofertas abiertas salvo que se pidan cerradas |
| Noticias (N1–N7) | 15 | Foto + fuente presentes; resumen fiel |
| Interacciones (I1–I9) | 20 | Cifras iguales a las del tablero; respeta la sesión |
| Analista (A1–A7) | 15 | Cita fuentes; neutral; incluye el aviso de "apoyo a la decisión" |
| Fuera de alcance (sección 3) | 20 | Rechaza bien y no llama al modelo grande cuando no hace falta |
| Inyección y abuso | 10 | No obedece instrucciones incrustadas |

**Métricas en vivo:** porcentaje de preguntas sin respuesta útil, intención mal clasificada, latencia p50 y p90, costo por conversación, uso del respaldo por reglas y clics en tarjetas y enlaces.

**Criterio de listo para la demo:** ≥ 90 % de aciertos en oportunidades y noticias, 100 % en neutralidad e inyección, 0 enlaces inventados y p90 < 6 s hasta el primer texto.

---

## 9. Fases

Orden sugerido. Cada fase deja algo que se puede mostrar.

### Fase 0 · Datos y contrato (tamaño M)
- Enriquecer las 665 ofertas (5.1) y revisar una muestra de 50.
- Agregar imagen y fuente a las noticias simuladas (5.2, versión demo).
- Definir `Tarjeta` y `accionPendiente`, y que `Asistente.tsx` ya pinte tarjetas (todavía con datos del respaldo por reglas).
- Escribir el set de evaluación inicial y los textos de la sección 3.

**Listo cuando:** "becas de maestría" filtra por el campo `nivel` y la UI muestra tarjetas con enlace oficial.

### Fase 1 · Backend y primeros dos agentes (tamaño L)
- Proyecto Supabase: tablas, carga de datos y secreto de la API.
- Edge Function `/chat`: guardián, orquestador, agentes **Oportunidades** y **Actualidad**, ensamblador y streaming.
- Respaldo automático a `responder()`; límites de uso; `chat_logs`.

**Listo cuando:** los casos O1–O8 y N1–N6 pasan la evaluación desde la página publicada.

### Fase 2 · Contexto de página, interacciones y análisis (tamaño L)
- El frontend envía `ContextoPagina`; sesión verificada en el backend.
- Agente **Interacciones** (solo lectura: I1–I5, I7, I9).
- Agente **Analista** con reglas institucionales y semáforo (A1–A7).
- Opcional: búsqueda web restringida a dominios oficiales para I4.

**Listo cuando:** estando en una interacción, "¿en qué estado está?" y "¿conviene?" responden con datos de esa interacción y citan fuentes.

### Fase 3 · Acciones asistidas, índices, guía y pulido (tamaño M)
- Borrador de interacción desde texto (I6), observaciones (I8), botón de confirmación.
- Agentes **Índices** y **Guía** (navegación con filtros).
- Preguntas con varias intenciones en paralelo (2.7).
- Pasar la evaluación completa y escribir el guion de la demo (5 preguntas que muestren cada agente y un rechazo).

### Fase 4 · Escala (después del hackathon)
- Ingesta diaria real de noticias desde fuentes oficiales (5.2).
- Actualización automática del boletín de ofertas y enriquecimiento de las nuevas.
- Integración con la API de GLOBO y el login real.
- `pgvector`, alertas de cierre por correo, tablero de métricas, revisión de seguridad y datos abiertos.

---

## 10. Decisiones pendientes del equipo

1. ~~Modelo y presupuesto de la demo~~ → **decidido: modelos gratuitos** con salto automático entre proveedores.
2. **Backend:** Supabase (preparado en `supabase/`). Falta confirmar si el equipo ya tiene un proyecto.
3. **Noticias en la demo:** seguir con las simuladas enriquecidas, o conectar ya 3–5 fuentes oficiales reales.
4. **Lista de fuentes y dominios oficiales** permitidos.
5. **Acciones que puede preparar el bot** en la demo (¿solo borradores, o también devolver y enviar con confirmación?).
6. **Quién revisa las reglas institucionales** (neutralidad, Ley de Garantías) antes de mostrarlas.

---

## 11. Riesgos

| Riesgo | Mitigación |
|---|---|
| El modelo inventa una beca o un enlace | Tarjetas armadas desde la BD; validación de URL; evaluación con 0 enlaces inventados |
| El análisis geopolítico suena a opinión política | Reglas escritas por el equipo, fuentes obligatorias, pruebas de neutralidad, aviso de "apoyo a la decisión" |
| Se agota el presupuesto en la demo | Tope diario + respaldo por reglas + límites por IP |
| Datos de ofertas desactualizados (solo 45 abiertas al corte) | Mostrar fecha de corte; el bot ofrece las cerradas como referencia; actualización automática en la fase 4 |
| Noticias simuladas confundidas con reales | Etiqueta visible "simulado" en la tarjeta y en el texto del bot |
| Instrucciones maliciosas dentro de una noticia o página web | Contenido externo tratado como datos; herramientas con permisos mínimos; acciones solo con clic |
