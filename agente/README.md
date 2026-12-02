# Asistente GLOBO · backend de agentes

Chatbot de toda la plataforma con arquitectura de agentes. Usa **modelos gratuitos** (Groq, Gemini, OpenRouter u Ollama local) mediante la API compatible con OpenAI. Cambiar de proveedor es cambiar una variable de entorno.

## Probarlo en local (5 minutos)

1. Saca una llave gratuita: [Groq](https://console.groq.com/keys) o [Google AI Studio](https://aistudio.google.com/apikey). No piden tarjeta.
2. Copia `.env.example` como `.env` y pega la llave (`GROQ_API_KEY=` o `GEMINI_API_KEY=`).
3. En una terminal: `npm run agente` (servidor del asistente en el puerto 8787).
4. En otra terminal: `npm run dev` y abre la página. El botón «Pregúntale a GLOBO» ya usa la IA.

Sin llave también funciona: el servidor responde 503 y la página usa el asistente por reglas de siempre.

```bash
npm run agente:probar            # 41 pruebas sin internet (modelo simulado)
npm run agente:probar -- --vivo  # además, 7 preguntas reales con los proveedores de .env
npm run agente:tipos             # revisión de tipos del backend
```

## Cómo funciona

```
Pregunta + historial + contexto de la página (ruta, interacción abierta)
   │
   ├─ guardian.ts      sin modelo: saludos, fuera de tema, manipulación, datos personales, opinión política
   ├─ enrutador.ts     palabras clave; si es ambigua, el modelo clasifica (JSON)
   ├─ agentes/         6 especialistas en paralelo, cada uno SOLO con sus herramientas
   │    Oportunidades · Actualidad · Interacciones · Analista (con sesión) · Índices · Guía
   ├─ herramientas/    funciones que leen los datos (el modelo nunca inventa cifras ni enlaces)
   ├─ arnes.ts         tope de consultas por turno, sin repetidas; descarta respuestas sin datos y revisa lo que dice el modelo
   └─ ensamblador.ts   tarjetas con datos reales, quita URLs no oficiales y formato raro
```

### Arnés (`arnes.ts`)

El guardián revisa la **pregunta**; el arnés controla lo que el modelo **hace** y **dice**, sin depender de que obedezca su prompt:

| Control | Qué pasa |
|---|---|
| Tope de consultas | 6 por turno sin sesión, 10 con sesión, compartidas entre los agentes. Al agotarse, el agente responde con lo que tiene |
| Consultas repetidas | La misma herramienta con los mismos argumentos (en cualquier orden) no se ejecuta dos veces |
| Respuesta sin datos | Si el agente no usó ninguna herramienta, su respuesta sale de su conocimiento general y se descarta («fuera de alcance»). Solo se permiten aclaraciones de una línea o seguimientos cortos de la conversación |
| Fuga de instrucciones | Se borran las líneas que repiten el prompt |
| Acciones afirmadas | «He registrado / aprobado / enviado…» se reemplaza: el asistente no ejecuta acciones, la persona confirma con un botón |
| Promesas y política | «Serás seleccionado», «te recomiendo votar por…» se reemplazan por el aviso institucional |
| Datos personales | Teléfonos y correos no institucionales se cambian por «[dato omitido]» |

Cada incidente queda en `chat_logs.bloqueo` como `arnes:<incidentes>` (sin el texto de la pregunta). Pruebas: `agente/arnes.test.ts` y la sección 13 de `npm run agente:probar`.

| Archivo | Qué hace |
|---|---|
| `config.ts` | Lee las variables: proveedores, límites, fecha de referencia |
| `llm.ts` | Cliente `/chat/completions` con salto automático al siguiente proveedor (429, caída, modelo inexistente). **Varias llaves por proveedor** (`GEMINI_API_KEY=a,b,c`): mejor modelo con todas las llaves → siguiente modelo → siguiente proveedor. El transporte HTTP, el almacén de pausas y la espera son inyectables (en Apps Script: `UrlFetchApp` y `CacheService`) |
| `chat.ts` | Orquesta todo el flujo |
| `http.ts` | Manejador `Request → Response` (CORS, límite por IP); lo usa el servidor local |
| `nucleo.ts` | Enrutador de solicitudes del backend de Apps Script (`chat`, `interes`, `hallazgos`, `admin`); lógica pura, sin servicios de Google |
| `sesion.ts` | Token de sesión firmado con HMAC y funciones de contraseña (lógica pura; el HMAC y el SHA-256 se inyectan) |
| `limite.ts` | Límite de uso por ventana sobre un almacén de contadores inyectable |
| `servidor-dev.ts` | Servidor local (`npm run agente`) |
| `repositorio/` | Datos: `local.ts` (los del prototipo), **`hojas.ts` (Google Sheets, producción)** `filas.ts` mapea filas ↔ objetos |
| `conocimiento/` | Reglas institucionales del Analista y el manual de la Guía. **Las reglas deben revisarlas en jurídica** |
| `ingesta/` | Radar automático: lector RSS, clasificador de noticias (ámbito, señal, países, aliados, proyecto y lectura para Bogotá) y `radar.ts`, que corre dentro de `vigiaCorrida` con las mismas notas que ya descargó el Vigía. Publica en `noticias` con `origen = radar`; la página Actualidad las pide con `{"accion": "noticias"}` y usa las simuladas solo si aún no hay reales |
| `entradas/apps-script.ts` | **Punto de entrada de producción**: `doGet`, `doPost`, `vigiaCorrida`, `instalarActivadores`, `configurar`, `cargarSemillas` (se empaqueta con `npm run gas:construir`) |
| `gas/` | Adaptadores de Google (`plataforma.ts`: HTTP, caché, bloqueo, Sheets) y la promesa síncrona que permite que `doPost` devuelva su resultado |

### Reglas de diseño

- **Las herramientas devuelven datos y tarjetas; el modelo solo redacta.** Los enlaces, fotos y fechas que ve la persona salen de las tarjetas, armadas por el servidor.
- **Los permisos los aplica el servidor.** Sin sesión, las herramientas internas (semáforo, perfil de aliado, posibles duplicados, analista, bandeja del Vigía) no se le ofrecen al modelo. La búsqueda y el detalle de interacciones son públicos, como la página, y sin sesión el historial muestra rol y entidad, nunca nombres de personas.
- **El contenido externo es dato, no instrucción.** Lo dicen todos los prompts, y el ensamblador elimina cualquier URL que no sea oficial.

## Agregar algo

- **Filtros de interacciones:** `PARAMETROS_FILTRO` en `herramientas/interacciones.ts` define los filtros comunes (país, **región del aliado**, sector, año, aliado, entidad, categoría, tipo, estado, flujo, texto). Lo que el modelo pida y no exista se devuelve en `no_reconocidos` para que lo diga en vez de ignorarlo.
- **Una herramienta:** crea un objeto `Herramienta` en `herramientas/` (nombre, descripción, esquema JSON, acceso, `ejecutar`), regístralo en `herramientas/index.ts` y agrégalo a la lista del agente en `agentes/definiciones.ts`.
- **Un agente:** agrega una entrada en `agentes/definiciones.ts` y sus palabras clave en `enrutador.ts`.
- **Un proveedor:** si es compatible con OpenAI, basta con `LLM_PROVEEDORES=personalizado` y `LLM_URL`, `LLM_API_KEY`, `LLM_MODELO`.

## Límites de los modelos gratuitos

- Tienen cupos por minuto y por día. Cada pregunta gasta de 2 a 4 llamadas (enrutador cuando hace falta, más el ciclo del agente). Con varias llaves en `LLM_PROVEEDORES` se reparte la carga.
- Los modelos pequeños a veces eligen mal los filtros. Las herramientas toleran nombres sin tilde, sinónimos y valores parciales, y la prueba `--vivo` sirve para comparar modelos.
- Para escalar: el mismo código acepta un proveedor de pago (por ejemplo, la API de Claude) cambiando el proveedor configurado.
