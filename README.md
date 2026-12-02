# GLOBO 2.0 · Sistema de Información Bogotá Global

Prototipo para el **Hackathon de Innovación · Retos de Gestión Pública 2026 – Reto 2** (Consejería Distrital de Relaciones Internacionales de Bogotá).

> El prototipo ya incluye:
> - **Portal público:** inicio con tableros e indicadores, mapa interactivo por país, consulta pública de interacciones con trazabilidad (sin nombres de personas), fichas de país, actualidad (radar automático con noticias reales de fuentes verificadas; simuladas si no hay backend), índices internacionales, oportunidades del Boletín de Oferta Internacional y tipología.
> - **Datos abiertos y participación:** catálogo con descarga CSV/JSON (licencia CC BY 4.0), API pública de solo lectura `/api/v1` con OpenAPI, buzón de sugerencias y registro opcional (simulados en el navegador).
> - **Gestión interna con sesión** (administrador y funcionario): formulario guiado, flujo de aprobación, reportes, Vigía internacional, Tendencias y patrones, ¿Con quién conversar? y Uso de la plataforma con los cinco indicadores de éxito.
> - **Asistente GLOBO** con IA (agentes con modelos gratuitos y un arnés que los mantiene dentro de sus funciones, carpeta `agente/`) y respaldo por reglas.
> - **Arquitectura:** frontend en Vercel; backend en Google Apps Script y Google Sheets (`gas/`).

⚠️ **Todos los datos son sintéticos.** Se generan de forma determinística en `src/data/seed.ts` respetando la estructura y los catálogos de la matriz de cooperación de GLOBO, pero ningún registro es real y no hay datos personales (Ley 1581 de 2012, Anexo 1 del reto).

## Qué incluye

| GLOBO 1.0 | En este prototipo |
|---|---|
| Dashboard «Resumen de Cooperación Internacional» | **Inicio**, igual con o sin sesión: tarjetas por estado, filtros, pestañas *Resumen general / Mapa por país* (número visible en cada país), detalle por país y vista de tabla |
| Ingreso con usuario y contraseña (JWT) | **Iniciar sesión** con tipo y número de documento y contraseña con **dos cuentas de demostración**: administrador y funcionario (se muestran en la pantalla de ingreso). La validación ocurre en el navegador: es solo para la demo |
| Funciones del usuario con sesión | Botones en el mismo inicio: nueva interacción, ver, revisar, aprobar, reportes y catálogos |
| Crear interacción (5 secciones) | **Formulario guiado**: Información, Aliados internacionales, Entidades distritales, Impacto, Avance; validación en línea, progreso por sección, aviso de posibles duplicados, borrador |
| Revisión CDRI y aprobación del administrador | **Flujo**: enviar → devolver con observaciones / validar → aprobar, con diálogo de confirmación y comentario |
| — | **Trazabilidad**: historial de quién hizo cada cambio y cuándo |
| Reporte en Excel por rango de fechas | **Reportes**: rango, estado y entidad; reportes frecuentes; vista previa; descarga CSV para Excel con las columnas de la matriz |
| Administración de datos de referencia | **Catálogos y usuarios**: usuarios, roles, entidades, aliados, países, monedas |
| Descargar manual | **Manual de usuario** en línea (imprimible a PDF) |

### Novedades de GLOBO 2.0 (recomendaciones de los expertos)

| Recomendación | En este prototipo |
|---|---|
| Revisar la tipología de interacciones | **Tipología** (`/tipologia`): 5 categorías y 23 tipos con definición y ejemplo; el formulario muestra los tipos según la categoría; tabla de equivalencias con GLOBO 1.0 |
| Registrar cualquier actividad, no solo cooperación (anuncios, eventos, producciones) | Categorías nuevas: *Eventos y producciones internacionales en Bogotá* (MICE, festivales, deporte, rodajes, ferias) e *Inversión, comercio y turismo* (anuncios de inversión, ruedas de negocios, promoción, rutas aéreas) |
| Dashboard diario de noticias y actualidad | **Actualidad** (`/actualidad`) y franja *Hoy en el radar* en el inicio: noticias por ámbito y señal (oportunidad, riesgo, seguimiento), cada una con su lectura para Bogotá y su cruce con GLOBO. Contenido **simulado** |
| Bogotá como base: qué proyectos de Bogotá tienen noticias | Bloque *Proyectos de Bogotá en la agenda internacional* (metro, flota eléctrica, cuidado, centro, clima, destino) y agenda de eventos próximos en la ciudad |
| Relacionar cada interacción con novedades geopolíticas del país | **Ficha de país** (`/pais/:iso`, desde el mapa) con lectura estratégica y contexto; sección *Contexto estratégico* en el detalle de cada interacción |
| Con quién conversar y con quién no | **¿Con quién conversar?** (`/app/relacionamiento`, solo con sesión): semáforo Priorizar / Mantener / Reactivar / Explorar / Precaución / No relacionar, con reglas visibles y razones. Las alertas graves solo se asignan a organizaciones **ficticias** |
| Índices internacionales para posicionar a Bogotá | **Índices** (`/indices`): 10 índices reales (Kearney, IESE, Oxford Economics, StartupBlink, QS, ICCA, Euromonitor, EIU, TomTom, IQAir) con tendencia, comparación con ciudades pares y tipos de interacción que aportan. Posiciones **ilustrativas** |
| (idea general) Oportunidades | **Oportunidades** (`/oportunidades`): 665 ofertas de 2026 del Boletín de Oferta Internacional (datos reales públicos), con estado, filtros y cruce por tema con GLOBO |

### Segunda ronda de ajustes

| Pedido | En este prototipo |
|---|---|
| Índices por los 15 sectores del Distrito | **Índices** muestra los 15 sectores administrativos (se agregó Gestión Jurídica con la Secretaría Jurídica Distrital). Cada índice indica los sectores que pueden moverlo; hay 15 índices (se sumaron LOSI de la ONU, City Prosperity Index de ONU-Hábitat, Safe Cities Index, Women, Business and the Law y Rule of Law Index), y al elegir un sector se cuentan las interacciones de ese sector que aportan |
| Chatbot | **Asistente GLOBO** (botón flotante en todas las páginas): entiende países, sectores, categorías, tipos, años, aliados, entidades y estados; responde con cifras de GLOBO, dice la fuente, propone filtros que se aplican con un clic, busca oportunidades, noticias e índices, consulta el semáforo con sesión, guía según el perfil y lee en voz alta. Simulado con reglas (src/lib/asistente.ts) |
| Filtros completos, a la izquierda, estilo tienda en línea | Panel lateral con grupos plegables, conteo por opción, buscador dentro de cada grupo, «Ver todas», chips de filtros aplicados y «Limpiar todo»; en celular se abre como cajón. Los filtros viven en la URL (se pueden compartir). Se usa en Inicio, Interacciones (22 filtros), Oportunidades (país, oferente, aliado o no aliado, cierre, financiación, modalidad, público, tema), Actualidad, Índices, ¿Con quién conversar? y Reportes |

### Cuentas de demostración

Son las dos que muestra la ventanita de la pantalla **Iniciar sesión** (con un botón para rellenar el formulario). Tipo de documento: *Cédula de ciudadanía*.

| Perfil | Documento | Contraseña |
|---|---|---|
| **Administrador** | `1000000001` | `Globo-Admin-2026` |
| **Funcionario** (enlace de la entidad IDT) | `1000000002` | `Globo-Func-2026` |

Son claves de demostración, públicas a propósito. **No las uses con datos reales.** Cómo se validan depende de si hay backend:

- **Sin `VITE_API_URL` (modo demostración):** se validan en el navegador (`src/lib/autenticacion.ts`). Sirve para mostrar los perfiles, no es seguridad real.
- **Con `VITE_API_URL` (backend de Apps Script):** el servidor valida el ingreso y entrega un **token firmado con HMAC** que dura 8 horas. Para crear estas dos cuentas en el backend: `npm run gas:usuarios` (ver [gas/README.md](gas/README.md)).

### El asistente y las regiones

El asistente (por reglas y con IA) reconoce la **región del aliado** (América del Norte, América Latina y el Caribe, Asia y Pacífico, Europa, Medio Oriente y África, Multilateral) y sus sinónimos comunes («Asia», «asiático», «Latinoamérica», «LATAM», «europeos», «Norteamérica»…), la aplica como filtro y la muestra en «Filtros que entendí». Con una región pedida, el resumen cuenta solo a los aliados y países de esa región. Si una palabra de la pregunta no se pudo traducir a un filtro, lo dice: «No pude aplicar: «…»». La lógica está en `src/lib/regiones.ts` y la usan `src/lib/asistente.ts` y `agente/herramientas/interacciones.ts` (parámetro `region`).

### Reglas del flujo

- Hay dos perfiles de sesión (cuentas de demostración en la pantalla *Iniciar sesión*):

  | Acción | Funcionario | Administrador |
  |---|---|---|
  | Crear interacciones y reportes | Sí (de su entidad) | Sí (de cualquier entidad) |
  | Editar | Solo las de su entidad, en borrador o devueltas | Cualquiera que no esté aprobada |
  | Enviar a revisión | Sí | Sí |
  | Devolver con observaciones (comentario obligatorio), validar y aprobar | No | Sí |
  | Catálogos, usuarios, Vigía internacional y **Tendencias y patrones** (`/app/tendencias`) | No | Sí |

  Las reglas viven en `src/lib/permisos.ts` (con pruebas). Sin backend se aplican en el navegador. **Con backend (`VITE_API_URL`) las aplica el servidor** con el rol y la entidad del token firmado: crear, editar y dar cada paso del flujo se guardan en la hoja de cálculo y el servidor rechaza lo que el perfil no puede hacer (ver [gas/README.md](gas/README.md)).
- Una interacción avanza: diligenciamiento → revisión CDRI → revisión Admin → aprobada.
- Las cifras del inicio son las mismas para cualquier visitante; cualquier persona puede consultar las interacciones y su trazabilidad (rol y entidad, sin nombres de personas, también en el chat); registrar, modificar y aprobar requieren sesión.

## Diseño y accesibilidad

- Identidad Bogotá: rojo institucional `#C8102E`, amarillo de la estrella `#FFB81C`, tipografías Montserrat (títulos) y Work Sans (texto); barra superior y pie GOV.CO.
- Contraste AA en textos, foco visible, enlace «Saltar al contenido», navegación completa con teclado (pestañas con flechas, diálogos con foco atrapado y `Esc`).
- Tamaño de texto ajustable (A− / A / A+) y modo de alto contraste en la barra GOV.CO.
- Estados con ícono + texto (nunca solo color); gráficos con valores visibles; el mapa tiene vista de tabla.
- Diseño adaptable a celular y respeto a `prefers-reduced-motion`.

## Cómo ejecutarlo

Requiere Node.js 18 o superior.

```bash
npm install
```

```bash
npm run dev
```

Abre la URL que muestra Vite (por defecto http://localhost:5173).

**Asistente con IA (opcional).** Copia `.env.example` como `.env`, pon una llave gratuita (Groq o Gemini) y, en otra terminal, ejecuta `npm run agente`. El botón «Pregúntale a GLOBO» pasa a usar los agentes. Sin llave sigue funcionando con el asistente por reglas. Detalles en [agente/README.md](agente/README.md); backend y actualización automática en [gas/README.md](gas/README.md).

Para compilar la versión de producción:

```bash
npm run build
```

## Uso de la plataforma, datos abiertos y participación

### Medición de uso (analítica propia)

Mide cómo se usa GLOBO **sin enviar nada a terceros** (no hay Google Analytics ni Hotjar). Código en `src/lib/analitica/`:

| Pieza | Qué hace |
|---|---|
| `consentimiento.ts` y `BannerMedicion` | Banner del primer ingreso («Solo medición» / «Rechazar»); se cambia desde «Preferencias de medición» en el pie. **Sin «Solo medición» no se crea ningún id ni se guarda ningún evento**; rechazar borra lo que hubiera |
| `rastreador.ts` | Único punto por el que pasa todo: vistas (ruta sin parámetros), búsquedas, filtros, descargas, clics en `data-track`, asistente, inicios de sesión, acciones de gestión, registros y sugerencias |
| `anonimizar.ts` | Búsquedas truncadas a 60 caracteres y preguntas a 100, sin correos, teléfonos ni números de 5 o más cifras |
| `almacen.ts` | `AlmacenEventos` (`registrar`, `consultar`, `agregar`). El del prototipo es `localStorage`: 12 meses y 20.000 eventos como máximo |
| `demo.ts` | Eventos **sintéticos** y deterministas (todos con `demo: true`) para que la vista no salga vacía |

Qué se guarda: un id aleatorio de sesión (se borra al cerrar la pestaña) y uno de visitante (solo para contar quién vuelve; se borra a los 12 meses), dispositivo (celular o escritorio) y origen (directo, interno o externo). No se guarda IP, documento ni lo que se escribe en los formularios. La política completa está en [Acerca → Política de tratamiento de datos](src/pages/public/Acerca.tsx) (`#/acerca#datos`).

La vista **Uso de la plataforma** (`#/app/uso`, solo administrador, junto a Tendencias) muestra visitas, sesiones, recurrentes y consultas con filtro de fechas, mapa de calor de clics (con tabla equivalente), páginas, búsquedas (también las que no dan resultado), filtros, embudo, asistente, dispositivo y origen, y los **cinco indicadores de éxito** con línea base, meta (propuesta, por validar) y valor. Lo que no se puede medir sale como «Sin medición» y dice qué falta; hoy es el caso del indicador 4 (uso para decisiones). Se puede elegir entre los datos de demostración y la medición real de este navegador.

**Cambiar a Matomo o Plausible autoalojados:** instala la herramienta en un servidor propio, agrega su script al `index.html` y, al iniciar la app, usa `usarProveedor(proveedorCompuesto(proveedorLocal(), proveedorMatomo()))` (o `proveedorPlausible()`) de `src/lib/analitica/adaptadores.ts`. Se sigue respetando el consentimiento. Para una base de datos propia, implementa `AlmacenEventos` y úsalo en `rastreador.ts`.

### Datos abiertos y API pública

- **Catálogo** (`#/datos-abiertos`, público, en el menú y el pie): interacciones, aliados, instrumentos, entidades, índices y oportunidades, cada uno con descripción, campos y tipos, fecha de corte, frecuencia y licencia **CC BY 4.0**. Descarga en CSV y JSON (XLSX no, porque el proyecto no tiene librería para eso; el CSV se abre en Excel). Solo campos no reservados: cada conjunto tiene una lista fija de campos y no sale el historial con nombres de personas. Cada descarga se cuenta en la analítica. Lógica en `src/lib/datosAbiertos.ts`.
- **API de solo lectura** `/api/v1` (`src/lib/apiPublica.ts`, una función pura): `GET /api/v1`, `/conjuntos`, `/{conjunto}` y `/openapi.json`. Paginación (`pagina`, `por_pagina` hasta 100), los mismos filtros de la interfaz (`anio`, `region`, `pais`, `sector`, `entidad`, `estado`, `flujo`), `formato=csv`, límite de 60 peticiones por minuto por IP, `Cache-Control` y `ETag` (304), CORS abierto y errores JSON con código. Documentación, ejemplos y especificación OpenAPI en la propia página.

```bash
curl "http://localhost:5173/api/v1/interacciones?anio=2025&region=Asia&por_pagina=5"
curl -o aliados.csv "http://localhost:5173/api/v1/aliados?formato=csv&por_pagina=100"
```

En desarrollo y en `vite preview` la sirve un plugin de `vite.config.ts`; en producción, la función de Vercel `api/v1/[...ruta].ts` (misma lógica; **no se probó desplegada**).

### Participación ciudadana

- **Buzón de sugerencias** (`#/buzon`, público; enlace en el pie y en Interacciones): tipo, mensaje y correo opcional, casilla de aviso de privacidad, campo trampa y tope de 3 envíos por sesión cada hora. Da un número de radicado **de demostración**. La vista interna (`#/app/buzon`, solo Consejería y administrador) lista los mensajes con estado (nuevo, en revisión, respondido) y filtros.
- **Registro opcional** (`#/registro`): nombre, tipo de organización, país, temas, correo y autorización. Muestra la alerta de oportunidades que recibiría; el envío es **simulado** (no se manda ningún correo). Alimenta el indicador 5.

**Qué quedó simulado y qué falta para producción:** el almacén de eventos, los mensajes del buzón y los registros viven solo en el navegador (hace falta una base de datos con control de acceso, retención y borrado); los radicados son de demostración (los asignaría gestión documental); las alertas no se envían (hace falta un servicio de correo con baja); los datos de uso son de demostración hasta que haya visitas reales de varias personas; la API sirve los datos sintéticos de referencia y su límite es por instancia (hace falta límite global y la base real); y el indicador 4 necesita un registro de decisiones o una encuesta.

## Calidad

```bash
npm run verificar     # tipos + pruebas unitarias + pruebas del agente + pruebas del backend de Apps Script
npm test              # solo las pruebas unitarias (Vitest); npm run test:watch para desarrollo
```

El workflow `.github/workflows/ci.yml` ejecuta lo mismo y compila el frontend en cada pull request. Todo corre sin internet ni llaves.

Qué cubren las pruebas de interfaz (`*.test.tsx`, con jsdom y Testing Library, sobre las rutas reales de la app en `src/rutas.tsx`):

- **Acceso por rutas** (`src/rutas.test.tsx`): quién entra a qué, con y sin sesión. «¿Con quién conversar?» exige sesión (redirige al ingreso y el público no ve su enlace); Vigía, Tendencias y Catálogos son solo del administrador.
- **Accesibilidad** (`src/accesibilidad.test.tsx`): todo control de 18 pantallas debe tener nombre accesible, y ningún `aria-describedby`, `aria-labelledby` o `aria-controls` puede apuntar a un id que no exista, ni haber ids repetidos. En el formulario «Nueva interacción» se revisa además cada campo por su etiqueta, la ayuda y el error enlazados, `aria-required`, `aria-invalid` y el foco en el primer error. Los `<details>` se abren antes de revisar, porque el contenido plegado no entra al árbol de accesibilidad.
- **Medición, datos abiertos y participación** (`src/medicionUI.test.tsx`, `src/lib/analitica/*.test.ts`, `src/lib/datosAbiertos.test.ts`, `src/lib/apiPublica.test.ts`, `src/pages/**/*.test.tsx`): consentimiento (sin consentimiento no se guarda nada), anonimización, permisos de `#/app/uso` y `#/app/buzon`, forma, paginación, filtros y errores de la API, que no salgan campos reservados, y validación, errores accesibles y foco en el primer error del buzón y del registro.
- **Detalle de interacciones** (`src/detalleProceso.test.tsx`): el público ve todas las interacciones, aprobadas o no, y las que están en proceso llevan la nota «Registro en proceso: aún no ha sido aprobado por la Consejería».

## Despliegue

- **Frontend → Vercel.** Sitio estático (`vercel.json`: build `npm run build`, salida `dist`; el `HashRouter` no necesita reglas de reescritura). La única variable es `VITE_API_URL`, la URL de la aplicación web del backend. Sin ella la página funciona sola, con el asistente por reglas y los datos del prototipo.
- **Backend → Google Apps Script + Google Sheets.** El agente de `agente/` corre como aplicación web de Apps Script y guarda los datos en una hoja de cálculo (`GLOBO_DB`). Paso a paso, decisiones de diseño y riesgos: **[gas/README.md](gas/README.md)**. Comandos: `npm run gas:construir`, `gas:probar`, `gas:subir`, `gas:cargar`.
- Supabase se retiró del repositorio (sigue en el historial de git). `.github/workflows/deploy.yml` (GitHub Pages) es opcional y solo se ejecuta a mano.

Sin backend, los cambios que hagas (interacciones nuevas, aprobaciones) se guardan en el navegador; se pueden borrar desde *Catálogos y usuarios → Restablecer datos de demostración*.

## Estructura

```
src/
  data/        catálogos (catalogos.ts), tipología (tipologia.ts), tipos (types.ts), datos sintéticos (seed.ts),
               radar simulado (radar.ts), índices (indices.ts) y boletín de oferta (oferta.json)
  state/       estado global, sesión y reglas del flujo de aprobación (store.tsx)
  lib/         formato es-CO, agregaciones, exportación, semáforo, facetas (facetas.ts), asistente (asistente.ts), boletín (oferta.ts),
               cliente del backend (apiCliente.ts), trazabilidad pública (trazabilidad.ts)
  components/  encabezado/pie GOV.CO, íconos, chips de estado, gráficos, mapa mundial, diálogos
  pages/public Inicio (dashboard), Actualidad, Índices, Oportunidades, Tipología, Ficha de país, Acerca, Iniciar sesión
  pages/app    con sesión: Interacciones, Formulario, Detalle, Reportes, ¿Con quién conversar?, Administración, Manual
```

Tecnología: React 18 + TypeScript + Vite, React Router (rutas con `#` para hosting estático), d3-geo + world-atlas para el mapa. Sin backend: en producción el estado se reemplaza por la API REST de GLOBO (Spring Boot + Oracle).

## Próximas fases (según la idea general del equipo)

1. Radar con fuentes reales: ingesta diaria (agencias, prensa del Distrito, sitios de aliados) y clasificación automática de cada nota.
2. Índices con cifras oficiales cargadas desde cada publicación, con fecha y enlace.
3. Debida diligencia conectada a listas restrictivas oficiales para el semáforo de relacionamiento.
4. Portal público completo: buscador único, fichas por aliado y entidad, datos abiertos con diccionario y fecha de corte; clasificación de publicación (público / clasificado / reservado).
5. Referentes (con quién conectar) y asistente de IA con consultas en lenguaje natural.
