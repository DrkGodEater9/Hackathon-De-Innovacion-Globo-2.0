# Supabase para el asistente GLOBO

> **ARCHIVADO.** El backend de producción pasó a **Google Apps Script + Google Sheets** (ver [../gas/README.md](../gas/README.md)). Este directorio se conserva como alternativa y como referencia del esquema: las pestañas de la hoja usan los mismos nombres de tabla y de columna que estas migraciones. No lo borres hasta confirmar que Apps Script cubre todo lo que necesitas.

Todo está listo para cuando exista un proyecto de Supabase. **Todavía no se ha creado ninguno.** Mientras tanto, el asistente funciona con los datos locales del prototipo.

Si el equipo ya tiene un proyecto, revisen antes que no existan tablas con los mismos nombres: `ofertas`, `noticias`, `fuentes_noticias`, `interacciones` y `chat_logs`.

## Qué se actualiza solo

| Dato | Cómo se mantiene al día | Frecuencia |
|---|---|---|
| **Noticias del radar** | `pg_cron` llama a la función `ingesta-noticias`, que lee las fuentes RSS oficiales de la tabla `fuentes_noticias`, descarta lo repetido, clasifica con el modelo gratuito (ámbito, señal, países, aliados, lectura para Bogotá) y guarda la foto (`og:image`) y el enlace de la nota | 6:00 y 13:00 (hora de Bogotá) |
| **Estado de las ofertas** (abierta, por cerrar, cerrada) | Se calcula con la fecha de hoy en cada consulta (vista `ofertas_vigentes` y herramientas del asistente). Nunca queda desactualizado | Siempre |
| **Ofertas nuevas del boletín** | Se cargan con `POST /functions/v1/cargar-ofertas` (enriquece nivel, elegibilidad, tema y oferente). **No hay lectura automática del boletín**: falta confirmar con la Consejería si existe un feed o archivo que se pueda leer cada semana | Cuando llegue un boletín |
| **Interacciones** | Hoy, carga inicial con los datos sintéticos. En producción se sincronizan desde la API de GLOBO (Spring Boot + Oracle) o la app escribe directamente | Pendiente de integración |
| **Limpieza** | Borra registros de uso de más de 90 días y las noticias simuladas cuando ya hay 20 reales | Semanal |

## Montarlo (cuando haya proyecto)

Requiere la [CLI de Supabase](https://supabase.com/docs/guides/local-development/cli/getting-started).

```bash
supabase login
supabase link --project-ref <ref-del-proyecto>

# 1) Tablas, vista y seguridad
supabase db push          # aplica supabase/migrations/20261201000000_asistente_esquema.sql
```

2) En el **SQL Editor** del proyecto, guarda los dos secretos que usan las tareas programadas:

```sql
select vault.create_secret('https://<ref-del-proyecto>.supabase.co', 'globo_project_url');
select vault.create_secret('<un texto largo aleatorio>', 'globo_cron_token');
```

La segunda migración (`20261201000100_asistente_tareas.sql`, tareas con `pg_cron`) necesita esos secretos. Si `db push` la aplicó antes de crearlos, no pasa nada: las tareas leen los secretos cada vez que corren.

3) Secretos de las funciones (los mismos nombres que en `.env.example`):

```bash
supabase secrets set GROQ_API_KEY=... GEMINI_API_KEY=... CRON_TOKEN=<el mismo texto de globo_cron_token> ORIGENES_PERMITIDOS=https://<usuario>.github.io
```

4) Empaquetar y desplegar las funciones:

```bash
npm run supabase:construir
supabase functions deploy chat --no-verify-jwt
supabase functions deploy ingesta-noticias --no-verify-jwt
supabase functions deploy cargar-ofertas --no-verify-jwt
```

`--no-verify-jwt` deja la función `chat` abierta para la ciudadanía. La protegen el límite por IP y `ORIGENES_PERMITIDOS`. Las otras dos exigen el encabezado `x-globo-token`.

5) Cargar los datos del prototipo (pon `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` en `.env`):

```bash
npm run supabase:cargar
```

6) Conectar la página publicada: en GitHub, *Settings → Secrets and variables → Actions → Variables*, crea `VITE_CHAT_URL` con el valor `https://<ref>.supabase.co/functions/v1/chat`. El flujo `.github/workflows/deploy.yml` ya la pasa al build.

## Probar a mano

```bash
# Ingesta de noticias ahora mismo
curl -X POST https://<ref>.supabase.co/functions/v1/ingesta-noticias -H "x-globo-token: <CRON_TOKEN>"

# Cargar ofertas nuevas
curl -X POST https://<ref>.supabase.co/functions/v1/cargar-ofertas -H "x-globo-token: <CRON_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"items":[{"n":"Nombre","d":"Descripción","t":"Educación y becas","f":"2027-03-31","u":"https://bogota.gov.co/boletin-oferta-internacional/..."}]}'

# Estado del asistente
curl https://<ref>.supabase.co/functions/v1/chat/salud
```

## Fuentes del radar

La migración deja una fuente inicial (Noticias ONU en español, RSS verificado en diciembre de 2026). Para agregar más fuentes oficiales:

```sql
insert into public.fuentes_noticias (nombre, url_rss, sitio) values ('<nombre>', '<url del RSS>', '<sitio>');
```

Si una fuente falla, el motivo queda en `fuentes_noticias.ultimo_error`.

## Seguridad

- La llave de servicio (`SUPABASE_SERVICE_ROLE_KEY`) vive solo en las funciones y en tu `.env`. Nunca en el frontend ni en el repositorio.
- RLS activo en todas las tablas: el público solo puede **leer** ofertas y noticias. Interacciones, fuentes y registros de uso no tienen políticas, así que solo las ven las funciones.
- `chat_logs` no guarda el texto de las preguntas: solo agente, herramientas, proveedor, tiempos y tokens.
