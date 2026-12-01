-- Vigía internacional (docs/PLAN-VIGIA.md, fase B).
-- Fuentes oficiales en lista blanca, clasificación contra el Plan de Desarrollo, filtro ciudadano y bandeja de revisión.
-- No crea una base paralela: agrega columnas a noticias y ofertas, que siguen alimentando la página y el chat.

-- ---------- §3.1 Fuentes (reemplaza fuentes_noticias) ----------
create table if not exists public.fuentes (
  id               bigint generated always as identity primary key,
  nombre           text not null,
  categoria        text not null check (categoria in (
                     'multilateral','banco_desarrollo','agencia_cooperacion','gobierno',
                     'red_ciudades','distrito','nacional','fundacion_oficial')),
  tipo             text not null check (tipo in ('rss','api_json','sitemap','listado_html')),
  url              text not null unique,
  dominios         text[] not null,                 -- los enlaces de sus hallazgos DEBEN estar en estos dominios
  produce          text[] not null default '{noticia}',
  aliado_id        text,
  aliado_nombre    text,                            -- nombre exacto en el catálogo (para el clasificador)
  paises           text[] not null default '{}',
  idioma           text not null default 'es',
  activa           boolean not null default false,  -- se activa solo cuando la Consejería la verifica
  max_por_corrida  int not null default 10,
  verificada_por   text,
  verificada_en    date,
  ultima_lectura   timestamptz,
  ultimo_error     text,
  constraint fuente_activa_verificada check (not activa or verificada_por is not null)
);

-- Migra las fuentes RSS existentes (ya estaban activas y revisadas por el equipo).
insert into public.fuentes (nombre, categoria, tipo, url, dominios, produce, activa, max_por_corrida, verificada_por, verificada_en, ultima_lectura, ultimo_error)
select f.nombre, 'multilateral', 'rss', f.url_rss,
       array[regexp_replace(regexp_replace(f.sitio, '^https?://(www\.)?', ''), '/.*$', '')],
       '{noticia}', f.activa, coalesce(f.max_por_corrida, 5), 'Migración fuentes_noticias', current_date, f.ultima_lectura, f.ultimo_error
from public.fuentes_noticias f
on conflict (url) do nothing;

-- ---------- §7 Columnas del Vigía en noticias y ofertas ----------
alter table public.noticias
  add column if not exists origen text not null default 'radar' check (origen in ('radar','vigia','simulada')),
  add column if not exists tipo_hallazgo text,
  add column if not exists subtipo_hallazgo text,
  add column if not exists pdd_objetivo int check (pdd_objetivo between 1 and 5),
  add column if not exists pdd_programas int[] not null default '{}',
  add column if not exists pdd_metas int[] not null default '{}',
  add column if not exists organizacion text,
  add column if not exists es_aliado boolean,
  add column if not exists relevancia int check (relevancia between 0 and 100),
  add column if not exists justificacion text,
  add column if not exists evidencia text,
  add column if not exists fuente_vigia_id bigint references public.fuentes (id) on delete set null,
  add column if not exists estado_revision text not null default 'sin_revisar' check (estado_revision in ('sin_revisar','revisado','descartado','convertido'));
update public.noticias set origen = 'simulada' where simulada and origen = 'radar';

alter table public.ofertas
  alter column cierre drop not null,               -- las oportunidades del Vigía sin fecha quedan solo en la bandeja
  add column if not exists origen text not null default 'boletin' check (origen in ('boletin','vigia')),
  add column if not exists tipo_hallazgo text,
  add column if not exists subtipo_hallazgo text,
  add column if not exists pdd_objetivo int check (pdd_objetivo between 1 and 5),
  add column if not exists pdd_programas int[] not null default '{}',
  add column if not exists pdd_metas int[] not null default '{}',
  add column if not exists organizacion text,
  add column if not exists es_aliado boolean,
  add column if not exists relevancia int check (relevancia between 0 and 100),
  add column if not exists justificacion text,
  add column if not exists evidencia text,
  add column if not exists clasificada_con_ia boolean not null default false,
  add column if not exists fuente_id bigint references public.fuentes (id) on delete set null,
  add column if not exists estado_revision text not null default 'sin_revisar' check (estado_revision in ('sin_revisar','revisado','descartado','convertido'));
create index if not exists ofertas_programas_idx on public.ofertas using gin (pdd_programas);
create index if not exists noticias_programas_idx on public.noticias using gin (pdd_programas);

create table if not exists public.vigia_corridas (
  id          bigint generated always as identity primary key,
  inicio      timestamptz not null default now(),
  fin         timestamptz,
  leidas      int not null default 0,
  nuevas      int not null default 0,
  descartadas int not null default 0,
  con_ia      int not null default 0,
  sin_ia      int not null default 0,
  errores     jsonb not null default '[]'::jsonb,
  informe     jsonb not null default '[]'::jsonb,
  tokens      int
);

create table if not exists public.hallazgos_historial (
  id            bigint generated always as identity primary key,
  hallazgo_tipo text not null check (hallazgo_tipo in ('noticia','oferta')),
  hallazgo_id   text not null,
  fecha         timestamptz not null default now(),
  rol           text,
  entidad_id    text,
  accion        text not null,
  comentario    text
);
create index if not exists hallazgos_historial_idx on public.hallazgos_historial (hallazgo_tipo, hallazgo_id);

-- ---------- §5.2 Filtro ciudadano «Me interesa para Bogotá» ----------
create table if not exists public.intereses (
  id            bigint generated always as identity primary key,
  hallazgo_tipo text not null check (hallazgo_tipo in ('noticia','oferta')),
  hallazgo_id   text not null,
  perfil        text check (perfil in ('ciudadania','academia','empresa','organizacion_social','entidad_publica')),
  comentario    text check (char_length(comentario) <= 280),
  huella        text not null,                     -- hash(IP + día + sal secreta): evita votos repetidos, no identifica
  creado_en     timestamptz not null default now(),
  unique (hallazgo_tipo, hallazgo_id, huella)
);

create or replace view public.intereses_resumen with (security_invoker = false) as
  select hallazgo_tipo, hallazgo_id, count(*) as intereses,
         count(*) filter (where comentario is not null) as comentarios
  from public.intereses group by 1, 2;

-- Seguridad: la ciudadanía NO escribe directo en la tabla (lo hace la Edge Function `interes`, con límite por IP).
-- Lectura pública solo de los conteos; los comentarios y el resto solo con la llave de servicio (funcionarios vía backend).
alter table public.fuentes enable row level security;
alter table public.vigia_corridas enable row level security;
alter table public.hallazgos_historial enable row level security;
alter table public.intereses enable row level security;
revoke all on public.intereses from anon, authenticated;
revoke all on public.fuentes, public.vigia_corridas, public.hallazgos_historial from anon, authenticated;
grant select on public.intereses_resumen to anon, authenticated;

-- ---------- Programación: el Vigía reemplaza a la ingesta de noticias (6:00 y 13:00 de Bogotá) ----------
select cron.unschedule(jobid) from cron.job where jobname = 'globo-ingesta-noticias';
select cron.unschedule(jobid) from cron.job where jobname = 'globo-vigia';
select cron.schedule('globo-vigia', '0 11,18 * * *', $$ select public.globo_llamar_funcion('vigia'); $$);

-- Limpieza semanal: intereses de más de 2 años (el conteo histórico ya quedó en las decisiones de la bandeja).
select cron.unschedule(jobid) from cron.job where jobname = 'globo-vigia-limpieza';
select cron.schedule('globo-vigia-limpieza', '45 8 * * 0', $$ delete from public.intereses where creado_en < now() - interval '2 years'; $$);
