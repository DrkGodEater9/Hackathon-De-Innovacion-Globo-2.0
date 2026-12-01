-- Esquema del asistente GLOBO en Supabase.
-- Tablas: ofertas (boletín), noticias (radar), fuentes_noticias (RSS oficiales), interacciones, chat_logs.
-- Lectura pública solo para ofertas y noticias; el resto solo lo leen las Edge Functions con la llave de servicio.

-- ---------- Ofertas del Boletín de Oferta Internacional ----------
create table if not exists public.ofertas (
  id            text primary key,                 -- OF-<hash del enlace y el nombre> (estable)
  nombre        text not null,
  descripcion   text not null default '',
  tipo          text not null,                    -- Educación y becas | Subvenciones | Convocatorias | Premios
  cierre        date not null,
  url           text not null,
  paises        text[] not null default '{}',     -- ISO numérico
  oferentes     text[] not null default '{}',
  aliado_ids    text[] not null default '{}',
  relacion      text,
  financiacion  text,
  modalidad     text,
  publico       text[] not null default '{}',
  temas         text[] not null default '{}',
  nivel         text[] not null default '{}',     -- Pregrado, Maestría, Doctorado…
  elegibilidad  text,
  creado_en     timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index if not exists ofertas_cierre_idx on public.ofertas (cierre);
create index if not exists ofertas_nivel_idx on public.ofertas using gin (nivel);

-- El estado (abierta / por cerrar / cerrada) se calcula con la fecha de hoy: nunca queda desactualizado.
create or replace view public.ofertas_vigentes with (security_invoker = true) as
select o.*,
       (o.cierre - current_date) as dias_para_cierre,
       case when o.cierre < current_date then 'Cerrada'
            when o.cierre - current_date <= 15 then 'Por cerrar'
            else 'Abierta' end as estado
from public.ofertas o;

-- ---------- Fuentes oficiales del radar ----------
create table if not exists public.fuentes_noticias (
  id              bigint generated always as identity primary key,
  nombre          text not null,
  url_rss         text not null unique,
  sitio           text not null,
  activa          boolean not null default true,
  max_por_corrida int default 5,
  ultima_lectura  timestamptz,
  ultimo_error    text
);

-- ---------- Noticias del radar ----------
create table if not exists public.noticias (
  id             text primary key,                -- N-001 (simuladas) o RSS-<hash del enlace>
  fecha          date not null,
  hora           text,
  titular        text not null,
  resumen        text not null default '',
  ambito         text not null,
  senal          text not null check (senal in ('oportunidad', 'riesgo', 'seguimiento')),
  paises         text[] not null default '{}',
  aliados        text[] not null default '{}',
  proyecto       text,
  lectura        text not null default '',
  imagen         text,
  imagen_alt     text,
  fuente_nombre  text not null,
  fuente_url     text not null,
  fuente_tipo    text not null default 'nota' check (fuente_tipo in ('nota', 'referencia')),
  url            text unique,                     -- enlace a la nota original (null en las simuladas)
  simulada       boolean not null default false,
  fuente_id      bigint references public.fuentes_noticias (id) on delete set null,
  clasificada_con_ia boolean not null default false,
  revisada       boolean not null default false,  -- la Consejería puede marcarla como revisada
  creado_en      timestamptz not null default now()
);
create index if not exists noticias_fecha_idx on public.noticias (fecha desc);

-- ---------- Interacciones (copia para el asistente; la fuente oficial es la API de GLOBO) ----------
create table if not exists public.interacciones (
  id              text primary key,               -- AAAA-NNNN
  flujo           text not null,
  fecha_registro  date not null,
  entidad_id      text not null,
  datos           jsonb not null,                 -- objeto Interaccion completo (src/data/types.ts)
  actualizado_en  timestamptz not null default now()
);
create index if not exists interacciones_fecha_idx on public.interacciones (fecha_registro desc);

-- ---------- Registro de uso del asistente (sin texto de las preguntas ni datos personales) ----------
create table if not exists public.chat_logs (
  id              bigint generated always as identity primary key,
  creado_en       timestamptz not null default now(),
  agentes         text[] not null default '{}',
  herramientas    text[] not null default '{}',
  proveedor       text,
  modelo          text,
  ms              int,
  tokens_entrada  int,
  tokens_salida   int,
  bloqueo         text,
  con_sesion      boolean not null default false,
  error           text
);
create index if not exists chat_logs_fecha_idx on public.chat_logs (creado_en desc);

-- ---------- actualizado_en automático ----------
create or replace function public.tocar_actualizado_en() returns trigger language plpgsql as $$
begin new.actualizado_en := now(); return new; end $$;
drop trigger if exists ofertas_tocar on public.ofertas;
create trigger ofertas_tocar before update on public.ofertas for each row execute function public.tocar_actualizado_en();
drop trigger if exists interacciones_tocar on public.interacciones;
create trigger interacciones_tocar before update on public.interacciones for each row execute function public.tocar_actualizado_en();

-- ---------- Seguridad (RLS) ----------
alter table public.ofertas          enable row level security;
alter table public.noticias         enable row level security;
alter table public.fuentes_noticias enable row level security;
alter table public.interacciones    enable row level security;
alter table public.chat_logs        enable row level security;

-- Ofertas y noticias son información pública (lectura). Nadie escribe con la llave pública.
drop policy if exists "ofertas lectura publica" on public.ofertas;
create policy "ofertas lectura publica" on public.ofertas for select to anon, authenticated using (true);
drop policy if exists "noticias lectura publica" on public.noticias;
create policy "noticias lectura publica" on public.noticias for select to anon, authenticated using (true);
-- interacciones, fuentes_noticias y chat_logs: sin políticas → solo la llave de servicio (Edge Functions).

-- ---------- Fuentes iniciales ----------
-- Verificar que cada RSS siga activo y ampliar la lista con la Consejería (sitios oficiales de aliados, Cancillería, prensa del Distrito).
insert into public.fuentes_noticias (nombre, url_rss, sitio)
values ('Noticias ONU (español)', 'https://news.un.org/feed/subscribe/es/news/all/rss.xml', 'https://news.un.org/es')
on conflict (url_rss) do nothing;
