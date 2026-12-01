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
   ├─ herramientas/    16 funciones que leen los datos (el modelo nunca inventa cifras ni enlaces)
   └─ ensamblador.ts   tarjetas con datos reales, quita URLs no oficiales y formato raro
```

| Archivo | Qué hace |
|---|---|
| `config.ts` | Lee las variables: proveedores, límites, fecha de referencia |
| `llm.ts` | Cliente `/chat/completions` con salto automático al siguiente proveedor (429, caída, modelo inexistente) |
| `chat.ts` | Orquesta todo el flujo |
| `http.ts` | Manejador `Request → Response` (CORS, límite por IP); lo usan Node y Supabase |
| `servidor-dev.ts` | Servidor local (`npm run agente`) |
| `repositorio/` | Datos: `local.ts` (los del prototipo) o `supabase.ts` (tablas que se actualizan solas) |
| `conocimiento/` | Reglas institucionales del Analista y el manual de la Guía. **Las reglas deben revisarlas en jurídica** |
| `ingesta/` | Lector RSS y clasificador de noticias para el radar automático |
| `entradas/supabase.ts` | Funciones `chat`, `ingesta-noticias` y `cargar-ofertas` de Supabase |

### Reglas de diseño

- **Las herramientas devuelven datos y tarjetas; el modelo solo redacta.** Los enlaces, fotos y fechas que ve la persona salen de las tarjetas, armadas por el servidor.
- **Los permisos los aplica el servidor.** Sin sesión, las herramientas internas (registros individuales, semáforo, analista) no se le ofrecen al modelo.
- **El contenido externo es dato, no instrucción.** Lo dicen todos los prompts, y el ensamblador elimina cualquier URL que no sea oficial.

## Agregar algo

- **Una herramienta:** crea un objeto `Herramienta` en `herramientas/` (nombre, descripción, esquema JSON, acceso, `ejecutar`), regístralo en `herramientas/index.ts` y agrégalo a la lista del agente en `agentes/definiciones.ts`.
- **Un agente:** agrega una entrada en `agentes/definiciones.ts` y sus palabras clave en `enrutador.ts`.
- **Un proveedor:** si es compatible con OpenAI, basta con `LLM_PROVEEDORES=personalizado` y `LLM_URL`, `LLM_API_KEY`, `LLM_MODELO`.

## Límites de los modelos gratuitos

- Tienen cupos por minuto y por día. Cada pregunta gasta de 2 a 4 llamadas (enrutador cuando hace falta, más el ciclo del agente). Con varias llaves en `LLM_PROVEEDORES` se reparte la carga.
- Los modelos pequeños a veces eligen mal los filtros. Las herramientas toleran nombres sin tilde, sinónimos y valores parciales, y la prueba `--vivo` sirve para comparar modelos.
- Para escalar: el mismo código acepta un proveedor de pago (por ejemplo, la API de Claude) cambiando el proveedor configurado.
