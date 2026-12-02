# Backend en Google Apps Script

El frontend (Vite + React) se publica en **Vercel** como sitio estático. El backend es una **aplicación web de Google Apps Script** que usa **Google Sheets como base de datos**. (Una versión anterior usó Supabase; se retiró del repositorio y sigue en el historial de git.)

```
Navegador (Vercel, estático, HashRouter: no necesita reglas de reescritura)
   │  POST text/plain (JSON en el cuerpo)  ·  GET
   ▼
Apps Script, aplicación web  (Ejecutar como: yo · Acceso: cualquier persona)
   ├─ doPost → chat | interes | hallazgos | admin
   ├─ Activadores de tiempo: vigiaCorrida() a las ~6:00 y ~13:00 (America/Bogota) · Vigía + radar automático
   ├─ PropertiesService → llaves de IA y secretos (nunca en el repo ni en el frontend)
   ├─ CacheService      → pausas de llaves de IA, límite de uso, caché de lecturas
   ├─ LockService       → toda escritura a las hojas
   └─ SpreadsheetApp    → GLOBO_DB (una pestaña por tabla, esquemas en `agente/repositorio/hojas.ts`)
```

El agente (`agente/`) sigue siendo el mismo TypeScript; solo cambia **dónde corre** y **dónde guarda los datos**. Los adaptadores de Google están aislados en `agente/gas/` y `agente/entradas/apps-script.ts`.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run gas:construir` | Empaqueta todo en `gas/Code.js` (un solo archivo; no se sube al repo) |
| `npm run gas:probar` | Prueba de humo: ejecuta ese paquete **tal cual** en un entorno sin `fetch`/`URL`/`Intl` y con servicios de Google simulados (más de 80 comprobaciones, incluido el inicio de sesión) |
| `npm run gas:subir` | Construye y sube con `clasp push` (necesita `GAS_SCRIPT_ID` y `clasp login`) |
| `npm run gas:usuarios` | Crea en el backend las dos cuentas de demostración (administrador y funcionario) con su clave: ver «Cuentas y sesión» |
| `npm run gas:cargar [op]` | Ejecuta una operación de administración en el backend ya desplegado: `semillas` (por defecto), `reclasificar`, `vigia`, `estado` |

## Primera vez, paso a paso

Datos que necesitas a mano: el **ID de la hoja** `GLOBO_DB` (el texto largo de su URL, entre `/d/` y `/edit`) y el **ID del proyecto** de Apps Script (Configuración del proyecto → IDs → *ID de la secuencia de comandos*).

1. **Hoja.** Crea una hoja de cálculo vacía llamada `GLOBO_DB`. No hace falta crear pestañas: el backend las crea con sus encabezados.
2. **Proyecto de Apps Script.** En [script.google.com](https://script.google.com) → *Nuevo proyecto*. Además activa la API en <https://script.google.com/home/usersettings> (*API de Google Apps Script → Activada*): clasp la necesita.
3. **Subir el código.** En tu computador, desde la carpeta del repo:
   ```bash
   npx clasp login                              # abre el navegador; la sesión queda en tu usuario, no en el repo
   echo GAS_SCRIPT_ID=<tu ID de proyecto> >> .env   # .env no se sube al repositorio
   npm run gas:subir
   ```
4. **Configurar.** En el editor de Apps Script, elige la función `configurar` y pulsa *Ejecutar*. La primera vez Google pide permisos (hojas de cálculo, solicitudes externas, activadores). Aparece *«Google no ha verificado esta aplicación»*: es tu propio script; pulsa *Configuración avanzada → Ir a … (no seguro)* y acepta. `configurar()` crea las propiedades que falten (con valores por defecto no secretos) y **te dice cuáles debes llenar tú**.
5. **Propiedades del script** (⚙ Configuración del proyecto → *Propiedades de la secuencia de comandos*). Llénalas tú; nadie más debe verlas:

   | Propiedad | Qué poner |
   |---|---|
   | `SHEET_ID` | El ID de `GLOBO_DB` |
   | `CRON_TOKEN` | Una clave larga que inventes. Protege las operaciones de administración |
   | `GROQ_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY` | Al menos una. **Puede haber varias llaves por proveedor, separadas por coma:** `llave1,llave2,llave3` |
   | `LLM_PROVEEDORES` | Orden de intento (por defecto `groq,gemini,openrouter`) |
   | `VIGIA_MAX_IA` | Clasificaciones con IA por corrida (30 por defecto; el límite de Apps Script es de 6 minutos) |
   | `RADAR_MAX_IA` | Noticias del radar automático clasificadas con IA por corrida (20 por defecto; el resto se clasifica por palabras y queda «pendiente de lectura») |
   | `INTERES_SAL` | La genera `configurar()` al azar; no hace falta tocarla |

   Orden de intento de la IA: el mejor modelo con **todas** sus llaves → el siguiente modelo con todas sus llaves → el siguiente proveedor. Una llave que recibe un 429 queda en pausa (en `CacheService`) y **sigue en pausa en las peticiones siguientes**.
6. **Datos iniciales.** Ejecuta `cargarSemillas` desde el editor. Sube el boletín de oferta, las noticias simuladas, las 4.061 interacciones sintéticas y la lista de fuentes del Vigía. Es seguro repetirla (no duplica filas). Solo la fuente *Noticias ONU* nace activa; **las demás esperan a que la Consejería las verifique**: para activar una, en la pestaña `fuentes` pon `activa = TRUE` y escribe quién la verificó en `verificada_por`.
7. **Activadores.** Ejecuta `instalarActivadores`. Deja exactamente dos activadores de `vigiaCorrida`: ~6:00 y ~13:00 (America/Bogota). Apps Script ejecuta dentro de una franja de ±15 minutos. Es seguro repetirla.
8. **Desplegar la aplicación web.** *Implementar → Nueva implementación → Aplicación web*. **Ejecutar como: Yo** y **Quién tiene acceso: Cualquier persona**. Copia la URL que termina en `/exec`.
9. **Comprobar.** Abre esa URL en el navegador: debe mostrar un JSON con `"ok": true`, `"repositorio": "hojas"` y `"ia": true`.
10. **Vercel.** Importa el repo en Vercel (ya hay un `vercel.json`: build `npm run build`, salida `dist`). Define la variable de entorno **`VITE_API_URL`** con la URL `/exec` y vuelve a desplegar.

**Cada vez que cambies el código:** `npm run gas:subir` y, en el editor, *Implementar → Administrar implementaciones → ✏ → Versión: Nueva versión*. Si creas una *implementación nueva* en vez de editar la existente, la URL cambia y hay que actualizar `VITE_API_URL`.

## Cuentas y sesión

El backend valida el ingreso y firma la sesión; ya no confía en lo que diga el navegador.

- **Usuarios en la hoja `usuarios`.** No se guarda el documento ni la clave: solo `llave_documento` (hash del documento con el secreto del script) y `clave_hash` (hash con una sal propia de cada usuario).
- **`SESION_SECRETO`** lo genera `configurar()` al azar. Con él se firman los tokens (HMAC-SHA256) y se esconden los documentos. Si lo cambias, se cierran todas las sesiones y hay que volver a crear los usuarios.
- **Token:** dura 8 horas (`SESION_HORAS`, entre 1 y 72). El navegador lo adjunta solo; el chat y el resto lo verifican en el servidor. El campo `sesion: true` que mande un navegador **se ignora**.
- **Límites del login:** 10 intentos por navegador y 5 por cuenta cada 10 minutos, y 200 por hora en total. Una cuenta inexistente, inactiva o con clave mala recibe la misma respuesta.
- **Crear cuentas** (solo con `CRON_TOKEN`; la clave debe tener 10 caracteres o más):
  - Las dos de demostración: `npm run gas:usuarios`.
  - Una cuenta real: `POST {accion:'admin', token:<CRON_TOKEN>, op:'crear_usuario', id, nombre, rol:'ADMIN'|'ENLACE_ENTIDAD', entidadId, tipoDocumento, documento, clave}`. Para desactivar a alguien, repite la llamada con `activo:false`.
- **Cuentas de demostración** (públicas, solo para la demo): administrador `1000000001` / `Globo-Admin-2026` y funcionario `1000000002` / `Globo-Func-2026`, con *Cédula de ciudadanía*. **Cámbialas por claves propias antes de cargar datos reales.**

## Interacciones: los permisos se aplican en el servidor

Con `VITE_API_URL`, crear, editar y dar los pasos del flujo (enviar, devolver, validar, aprobar) se hace **en el backend**, con el rol y la entidad del token firmado. El navegador solo manda lo que escribió la persona; el servidor decide el id, el estado y el historial (quién y cuándo).

| Acción de la aplicación web | Quién | Qué comprueba el servidor |
|---|---|---|
| `interaccion_guardar` | con token | Funcionario: solo su entidad y solo en borrador o devuelta. Administrador: cualquiera que no esté aprobada. El estado y el id no los elige el navegador |
| `interaccion_transicion` (`paso`: ENVIAR / DEVOLVER / VALIDAR / APROBAR) | con token | Funcionario: solo ENVIAR de lo suyo. Administrador: devolver (con comentario), validar y aprobar, en el orden del flujo |
| `interacciones_cambios` | pública | Devuelve solo lo que cambiaron personas, y **sin nombres** si no hay token válido (rol y entidad sí) |

- La lectura, la decisión y la escritura van dentro del bloqueo del script: dos personas guardando a la vez no se pisan ni repiten el id.
- Las 4.061 interacciones de la carga inicial viajan con la aplicación; en la hoja llevan `origen = semilla`. Lo que escribe una persona queda con `origen = usuario` y es lo único que el navegador pide al servidor.
- **Si ya habías cargado las semillas antes de este cambio**, borra la pestaña `interacciones` y vuelve a ejecutar `cargarSemillas` para que tenga la columna `origen`.
- Sin `VITE_API_URL` todo sigue funcionando en el navegador, con las mismas reglas aplicadas en `src/lib/permisos.ts`.
- Pendiente: la pantalla «Catálogos y usuarios» todavía edita una lista local de demostración; las cuentas reales se crean con `crear_usuario`.

## Qué decisiones de diseño hay que conocer

- **`doPost` debe devolver su resultado de forma síncrona, pero el agente usa `async/await`.** Todo el I/O de Apps Script ya es síncrono, así que el paquete compila `async/await` a generadores y reemplaza `Promise` por una versión síncrona con su propia cola (`agente/gas/promesa-sincrona.ts`). El código del agente no cambia. Consecuencia: **no se puede usar asincronía real** (`setTimeout`, `fetch`, `await` de algo que nunca termina); si ocurre, falla con un mensaje claro.
- **No hay `fetch`, `URL`, `URLSearchParams`, `TextEncoder`, `crypto` ni `AbortController`.** El cliente de IA recibe un transporte inyectable (`UrlFetchApp`); las URL se leen con `src/lib/anfitrion.ts`. `npm run gas:probar` ejecuta el paquete **sin** esas APIs y revisa que no se usen.
- **CORS.** Apps Script no deja poner encabezados propios. El frontend llama con `Content-Type: text/plain` y **sin ningún otro encabezado** (así el navegador no hace preflight) y sigue la redirección de `/exec`. Todas las respuestas son JSON (`ContentService`).
- **Sin códigos HTTP.** Apps Script siempre responde 200: el código va en el cuerpo (`{ok, estado, error?, mensaje?}`). El cliente (`src/lib/apiCliente.ts`) lo unifica.
- **Sin IP ni encabezados.** El límite de uso es por *identificador anónimo* que genera el navegador, más un límite global por hora (`LIMITE_GLOBAL_HORA`), ambos en `CacheService`. **Es un límite blando.**
- **Pausas de la IA entre ejecuciones.** Cada petición es una ejecución nueva; las pausas se guardan en `CacheService` por proveedor, modelo y posición de llave (nunca la llave).
- **Hojas.** Las columnas de texto tienen formato «@» (si no, Sheets convierte `2026-11-30` en fecha y `=algo` en fórmula); además cualquier texto que empiece con `= + - @` se guarda neutralizado, porque hay texto de fuentes externas y comentarios de la ciudadanía. Las escrituras son por lotes y dentro de `LockService`. Las listas y objetos se guardan como JSON en la celda (máx. 49.000 caracteres: si no cabe, **falla con un error claro** en vez de cortarse).
- **Tiempo.** La corrida del Vigía lee todas las fuentes en paralelo (`UrlFetchApp.fetchAll`), clasifica hasta `VIGIA_MAX_IA` hallazgos con IA y **termina con elegancia a los 5 minutos** (queda marcada `cortada` en `vigia_corridas`). `vigia_corridas` también guarda cuántas llamadas HTTP gastó (cuota gratuita: ~20.000 `UrlFetch` por día y ~90 minutos de activadores por día en cuentas personales).

## Rotar una llave

1. Edita la propiedad en Apps Script (por ejemplo, agrega la nueva llave al final de `GEMINI_API_KEY`, o reemplázala).
2. No hace falta volver a desplegar: las propiedades se leen en cada petición.
3. Revoca la llave vieja en la consola del proveedor.

Para rotar `CRON_TOKEN`: cámbialo en las propiedades y en tu `.env` local. Para invalidar las huellas de «Me interesa» (por ejemplo, tras una sospecha de manipulación), cambia `INTERES_SAL`: los votos de ese día dejan de reconocerse como repetidos.

## Riesgos conocidos (no resueltos hoy)

1. **La pantalla «Catálogos y usuarios» no está conectada al backend.** Las cuentas reales se crean con la operación `crear_usuario`; mientras tanto, esa pantalla edita una lista local de demostración. Y hasta tener una revisión de seguridad **no cargues en la hoja datos que no sean públicos o sintéticos.**
2. **El límite de uso es blando** (identificador anónimo y contador no atómico): frena abusos accidentales y protege la cuota, no es seguridad.
3. **Sheets no es una base de datos transaccional.** Sirve para decenas de miles de filas y poca escritura concurrente; más allá, migrar a una base real. Hoy **`chat_logs` crece con cada consulta** y nada lo limpia: bórrale filas viejas a mano de vez en cuando.
4. **El acceso es «Cualquier persona».** Quien conozca la URL `/exec` puede llamarla; por eso las operaciones de administración exigen `CRON_TOKEN` y todo lo demás es de consulta pública.
5. **Las propiedades del script son legibles por quien tenga acceso de edición al proyecto.** Comparte el proyecto solo con quien deba administrarlo.

## Qué cubre `npm run gas:probar` y qué no

Cubre: el paquete carga sin `fetch`/`URL`/`Intl`; `doPost` responde síncronamente; la configuración; el 429 de una llave con salto a la siguiente y pausa persistente; el chat con las herramientas de cada agente sobre las hojas; «Me interesa» (un voto por persona y día, comentarios con datos personales rechazados); la carga de semillas sin fechas ni fórmulas accidentales y sin pasar el tamaño de hoja por defecto; los activadores; una corrida completa del Vigía; y que ninguna llave aparezca en el paquete, en `dist/` ni en los registros.

No cubre (es una simulación, no Google): los permisos y la pantalla de autorización, las cuotas reales, la latencia real de `SpreadsheetApp`, el comportamiento exacto de CORS contra `script.google.com`, ni que cada API se llame con la firma exacta que espera Google. **La primera ejecución real en Google es la prueba definitiva:** sigue los pasos de arriba y verifica con el paso 9.

## Problemas conocidos

- **`Security Error: Content directory is a symlink` al hacer `npm run gas:subir` en Windows.** No hay ningún enlace: clasp compara la ruta del directorio como texto y algunas terminales la dan con la unidad en minúscula (`c:\…`) mientras el sistema la devuelve en mayúscula (`C:\…`). `gas/subir.mjs` ya normaliza el directorio antes de lanzar clasp; si lo ves ejecutando `clasp` a mano, hazlo desde una terminal que abra la ruta como `C:\…`.
- **`User has not enabled the Apps Script API`.** Actívala en <https://script.google.com/home/usersettings> (*API de Google Apps Script → Activada*) y repite el comando.
