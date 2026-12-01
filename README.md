# GLOBO 2.0 · Sistema de Información Bogotá Global

Prototipo para el **Hackathon de Innovación · Retos de Gestión Pública 2026 – Reto 2** (Consejería Distrital de Relaciones Internacionales de Bogotá).

> **Fase 1 (este commit): réplica renovada de GLOBO 1.0.** Reproduce lo que hace hoy GLOBO, con un diseño nuevo basado en la identidad visual de la Alcaldía de Bogotá y en los lineamientos GOV.CO. Las funcionalidades nuevas del reto (portal público completo, datos abiertos, referentes, oportunidades, asistente con IA, noticias e índices internacionales) se agregan en fases siguientes.

⚠️ **Todos los datos son sintéticos.** Se generan de forma determinística en `src/data/seed.ts` respetando la estructura y los catálogos de la matriz de cooperación de GLOBO, pero ningún registro es real y no hay datos personales (Ley 1581 de 2012, Anexo 1 del reto).

## Qué incluye

| GLOBO 1.0 | En este prototipo |
|---|---|
| Dashboard «Resumen de Cooperación Internacional» | **Inicio**, igual con o sin sesión: tarjetas por estado, filtros, pestañas *Resumen general / Mapa por país* (número visible en cada país), detalle por país y vista de tabla |
| Ingreso con usuario y contraseña (JWT) | **Iniciar sesión** con tipo y número de documento y contraseña (el prototipo no valida credenciales). Hay un solo tipo de sesión |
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

### Reglas del flujo

- Quien inicia sesión puede crear, editar, enviar a revisión, devolver con observaciones (comentario obligatorio), validar, aprobar y gestionar catálogos.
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

**Asistente con IA (opcional).** Copia `.env.example` como `.env`, pon una llave gratuita (Groq o Gemini) y, en otra terminal, ejecuta `npm run agente`. El botón «Pregúntale a GLOBO» pasa a usar los agentes. Sin llave sigue funcionando con el asistente por reglas. Detalles en [agente/README.md](agente/README.md); base de datos y actualización automática en [supabase/README.md](supabase/README.md).

Para compilar la versión de producción:

```bash
npm run build
```

## Despliegue

- **Frontend → Vercel.** Sitio estático (`vercel.json`: build `npm run build`, salida `dist`; el `HashRouter` no necesita reglas de reescritura). La única variable es `VITE_API_URL`, la URL de la aplicación web del backend. Sin ella la página funciona sola, con el asistente por reglas y los datos del prototipo.
- **Backend → Google Apps Script + Google Sheets.** El agente de `agente/` corre como aplicación web de Apps Script y guarda los datos en una hoja de cálculo (`GLOBO_DB`). Paso a paso, decisiones de diseño y riesgos: **[gas/README.md](gas/README.md)**. Comandos: `npm run gas:construir`, `gas:probar`, `gas:subir`, `gas:cargar`.
- `supabase/` quedó **archivado** como alternativa (ver [supabase/README.md](supabase/README.md)). `.github/workflows/deploy.yml` (GitHub Pages) es opcional y solo se ejecuta a mano.

Los cambios que hagas en el prototipo (interacciones nuevas, aprobaciones) se guardan en el navegador; se pueden borrar desde *Catálogos y usuarios → Restablecer datos de demostración*.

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
