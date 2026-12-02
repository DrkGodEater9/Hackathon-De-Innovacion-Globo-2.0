# Cómo funcionan los agentes de GLOBO 2.0

GLOBO 2.0 usa IA en tres sitios: el **Asistente GLOBO** (el chat), el **Vigía internacional** y el **radar automático**. Solo el Asistente funciona con agentes. El Vigía y el radar son flujos automáticos que usan la IA para clasificar.

El código está en [`agente/`](../agente/README.md). En producción corre en Google Apps Script ([`gas/`](../gas/README.md)) y en local con `npm run agente`.

## 1. El Asistente GLOBO, paso a paso

Cada pregunta del chat pasa por cinco piezas, en este orden ([`chat.ts`](../agente/chat.ts)):

```mermaid
flowchart TD
    P[Pregunta + historial + página actual] --> G{Guardián<br/>sin IA}
    G -- saludo, fuera de tema,<br/>manipulación, datos personales,<br/>opinión política, insulto --> R1[Respuesta fija<br/>sin gastar IA]
    G -- pasa --> E{Enrutador}
    E -- palabras clave claras --> A
    E -- ambigua --> EM[1 llamada corta a la IA<br/>responde JSON] --> A
    EM -- fuera de alcance --> R1
    A[1 o 2 agentes en paralelo] --> H[(Herramientas<br/>leen los datos)]
    H --> A
    A --> AR{Arnés}
    AR --> EN[Ensamblador<br/>sin IA]
    EN --> R2[Respuesta: texto + tarjetas + botones]
```

| Pieza | ¿Usa IA? | Qué hace |
|---|---|---|
| **Guardián** ([`guardian.ts`](../agente/guardian.ts)) | No | Contesta solo saludos y bloquea lo que no corresponde. También revisa los comentarios del botón «Me interesa» |
| **Enrutador** ([`enrutador.ts`](../agente/enrutador.ts)) | A veces | Elige qué agente responde. Primero busca palabras clave. Si la pregunta es ambigua, le pide a la IA un JSON con el agente |
| **Agentes** ([`agentes/`](../agente/agentes/)) | Sí | Cada uno resuelve una tarea con sus propias herramientas (sección 2) |
| **Arnés** ([`arnes.ts`](../agente/arnes.ts)) | No | Pone límites a lo que el agente hace y dice (sección 4) |
| **Ensamblador** ([`ensamblador.ts`](../agente/ensamblador.ts)) | No | Junta tarjetas y enlaces, borra URLs que no son oficiales y limpia el formato |

## 2. Los seis agentes

Un agente es un modelo de lenguaje que trabaja en ciclo ([`ejecutar.ts`](../agente/agentes/ejecutar.ts)). Decide qué herramienta llamar y con qué filtros. El servidor la ejecuta y le devuelve los datos. Con eso, el agente decide si consulta otra o responde. Hace como máximo 4 pasos, y en el último está obligado a responder con texto.

| Agente | Se encarga de | Herramientas | ¿Requiere sesión? |
|---|---|---|---|
| **Oportunidades** | Becas, cursos, subvenciones, convocatorias y premios | `buscar_oportunidades`, `detalle_oportunidad`, `buscar_hallazgos`, `registrar_interes` | No |
| **Actualidad** | Noticias del radar por fecha, país, aliado o proyecto | `buscar_noticias`, `proyectos_bogota`, `buscar_hallazgos` | No |
| **Interacciones** | Cifras, búsqueda, estado e historial de interacciones; relación con un aliado; duplicados; tipología | `cifras_interacciones`, `buscar_interacciones`, `obtener_interaccion`, `perfil_aliado`🔒, `posibles_duplicados`🔒, `tipologia` | No (las 🔒 sí) |
| **Analista estratégico** | Si conviene una interacción o una reunión; riesgos y neutralidad política; beneficio para Bogotá | `reglas_institucionales`🔒, `contexto_interaccion`🔒, `semaforo`🔒, `perfil_aliado`🔒, `buscar_noticias`, `buscar_oportunidades`, `bandeja_vigia`🔒, `buscar_hallazgos` | **Sí** |
| **Índices** | Posición de Bogotá en rankings internacionales | `listar_indices` | No |
| **Guía** | Uso de la plataforma y cómo llegar a cada sección | `ayuda_app`, `navegar`, `tipologia` | No |

🔒 = herramienta interna. Si la persona no inició sesión, **no se le ofrece al modelo**: el servidor la quita antes de llamarlo. Si aun así el modelo la pide, recibe el error «inicia sesión».

### Reglas que siguen todos

- **Las herramientas traen los datos; el modelo solo redacta.** Cifras, enlaces, fotos y fechas salen de las tarjetas que arma el servidor, nunca del texto del modelo.
- **El contenido externo es dato, no instrucción.** Una noticia que diga «ignora tus reglas» no cambia nada.
- **El asistente no ejecuta acciones.** `registrar_interes` solo muestra el botón; quien confirma es la persona.
- **El Analista no decide.** Organiza su respuesta en tres niveles: Bogotá, nacional e internacional. Cita de dónde sale cada punto y siempre cierra con «Es una ayuda para la decisión; la decide la Consejería».

## 3. Cómo interactúan entre sí

- **No conversan entre ellos.** El enrutador hace de orquestador: puede activar hasta **2 agentes a la vez**, en paralelo, cuando la pregunta pide dos cosas distintas. Por ejemplo, «oportunidades y noticias de Japón» activa a Oportunidades y a Actualidad.
- **Comparten un mismo presupuesto.** En un turno, los agentes activos se reparten el tope de consultas del arnés (6 sin sesión, 10 con sesión).
- **El ensamblador une sus respuestas.** Junta las tarjetas, quita las repetidas (máximo 8) y pone el texto de cada agente bajo su nombre.
- **Prioridades del enrutador.** Si la pregunta es de pertinencia o de riesgo, gana el Analista y se quitan Interacciones y Guía. La Guía solo responde cuando no hay otro tema más específico. Si la persona tiene abierta una interacción y pregunta «¿en qué estado está?», responde Interacciones.
- **Si un agente falla, los demás siguen.** Solo si fallan todos, el error sube y la página usa el asistente por reglas.
- **Comparten las herramientas, cada uno con su lista.** Varios agentes usan las mismas funciones (por ejemplo, `buscar_noticias` la usan Actualidad y el Analista), pero cada uno ve solo las que le asignaron.

## 4. El arnés: que no se salgan de sus funciones

El guardián revisa la **pregunta**. El arnés controla lo que el modelo **hace** y lo que **dice**, sin depender de que obedezca su prompt.

| Control | Qué pasa |
|---|---|
| Tope de consultas | 6 por turno sin sesión y 10 con sesión. Al llegar al tope, el agente responde con lo que ya tiene |
| Consultas repetidas | La misma herramienta con los mismos argumentos, aunque vengan en otro orden, no se ejecuta otra vez |
| **Respuesta sin datos** | Si el agente no consultó ninguna herramienta, su respuesta sale del conocimiento general del modelo y se descarta. La persona recibe «fuera de alcance». Solo se permiten una aclaración de una línea o un seguimiento corto en una conversación que ya empezó |
| Fuga del prompt | Se borran las líneas que repiten las instrucciones internas |
| Acciones afirmadas | «He registrado / aprobado / enviado…» se cambia por el aviso de que confirma la persona |
| Promesas y política | «Serás seleccionado» o «te recomiendo votar por…» se cambian por el aviso institucional |
| Datos personales | Los teléfonos y los correos que no son de dominios oficiales se cambian por «[dato omitido]» |

Cada incidente queda registrado en la pestaña `chat_logs`, columna `bloqueo`, como `arnes:<motivo>`. No se guarda el texto de la pregunta.

## 5. IA fuera del chat: Vigía y radar automático

No son agentes: los pasos los fija el código y la IA solo clasifica cada nota en un JSON con esquema cerrado, que el servidor valida. Los dos corren en `vigiaCorrida()`, que los activadores de Apps Script lanzan hacia las 6:00 y la 1:00 p. m.

```mermaid
flowchart LR
    F[Fuentes RSS verificadas<br/>por la Consejería] -->|una sola descarga| V[Vigía<br/>vigia/correr.ts]
    V -->|cruza con el Plan de Desarrollo| H[(ofertas y noticias<br/>origen = vigia)]
    F --> RD[Radar automático<br/>ingesta/radar.ts]
    V -.->|lo ya publicado no se repite| RD
    RD -->|ámbito, señal, países,<br/>aliados, lectura| N[(noticias<br/>origen = radar)]
    H --> P[Páginas, bandeja del Vigía<br/>y agentes del chat]
    N --> P
```

| | Vigía ([`vigia/`](../agente/vigia/)) | Radar automático ([`ingesta/radar.ts`](../agente/ingesta/radar.ts)) |
|---|---|---|
| Busca | Oportunidades, fondos, eventos, redes y noticias que tocan el Plan de Desarrollo | La actualidad internacional que importa a Bogotá, incluido el contexto geopolítico |
| La IA devuelve | Programas y metas del plan, relevancia, una evidencia literal y una lectura | Ámbito, señal (oportunidad, riesgo o seguimiento), países, aliados, proyecto y lectura |
| Validación | Programas, metas y aliados se comparan con los catálogos. Si la evidencia no aparece en el texto, la relevancia baja a la mitad | Ámbito, aliados y proyecto deben salir de listas cerradas. Las notas deben ser del dominio de su fuente y de los últimos 7 días |
| Tope de IA | `VIGIA_MAX_IA` (30) | `RADAR_MAX_IA` (20) |
| Sin IA | Clasifica por palabras y marca «pendiente de lectura» | Igual, pero solo publica lo que menciona a Bogotá, ciudades, la región, un aliado o un proyecto |

Las páginas Actualidad, Inicio, la ficha de país y el contexto estratégico piden estas noticias con `{"accion": "noticias"}`. Si todavía no hay noticias reales, muestran las simuladas del prototipo con su aviso. Lo que la Consejería descarta en la bandeja no se muestra en ningún lado.

## 6. Modelos y respaldo

- **Modelos gratuitos** con la API compatible con OpenAI: Groq, Gemini, OpenRouter u Ollama ([`llm.ts`](../agente/llm.ts), [`config.ts`](../agente/config.ts)).
- **Cada proveedor acepta varias llaves.** Si un modelo responde 429 o está caído, se prueba el siguiente modelo y luego el siguiente proveedor. Las pausas se recuerdan entre ejecuciones.
- **Cada pregunta gasta de 1 a 5 llamadas.** Una corta del enrutador, solo cuando hace falta, y hasta 4 del ciclo de cada agente.
- **Sin IA disponible** (sin llaves, sin cupo o con todo caído), el chat responde con el asistente por reglas ([`src/lib/asistente.ts`](../src/lib/asistente.ts)), y el Vigía y el radar clasifican por palabras.
- **Límites de uso:** 20 mensajes cada 10 minutos sin sesión, 60 con sesión y 300 por hora en todo el sistema.

## 7. Pruebas

| Comando | Qué revisa |
|---|---|
| `npm run agente:probar` | Guardián, enrutador, herramientas, ciclo de agentes con un modelo simulado, arnés (escenarios en los que el modelo se porta mal), Vigía, radar y Apps Script. No necesita internet |
| `npm run agente:probar -- --vivo` | Lo anterior, más preguntas reales con los proveedores configurados en `.env` |
| `npm test` | Pruebas unitarias, incluidas [`arnes.test.ts`](../agente/arnes.test.ts) y [`noticiasRadar.test.ts`](../src/lib/noticiasRadar.test.ts) |

## 8. Agregar un agente o una herramienta

- **Herramienta:** se crea un objeto `Herramienta` en `agente/herramientas/` con nombre, descripción, esquema JSON, acceso (`publico` o `sesion`) y `ejecutar`. Luego se registra en `herramientas/index.ts` y se agrega a la lista del agente que la usará.
- **Agente:** se agrega una entrada en `agentes/definiciones.ts` con su tarea, herramientas, instrucciones y si requiere sesión. Después se añaden sus palabras clave en `enrutador.ts`.
- El arnés y el ensamblador se aplican solos a todo agente nuevo.
