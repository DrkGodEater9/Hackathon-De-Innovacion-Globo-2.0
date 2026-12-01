-- Tareas programadas: así la base se mantiene actualizada sola.
--
-- ANTES de aplicar esta migración, guarda dos secretos en Vault (SQL Editor de Supabase):
--   select vault.create_secret('https://<ref-del-proyecto>.supabase.co', 'globo_project_url');
--   select vault.create_secret('<el mismo valor de CRON_TOKEN de las Edge Functions>', 'globo_cron_token');

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Llama a una Edge Function con el token compartido.
create or replace function public.globo_llamar_funcion(nombre text) returns bigint
language sql security definer set search_path = public, extensions as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'globo_project_url') || '/functions/v1/' || nombre,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-globo-token', (select decrypted_secret from vault.decrypted_secrets where name = 'globo_cron_token')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
$$;
revoke all on function public.globo_llamar_funcion(text) from public, anon, authenticated;

-- 1) Radar: lee las fuentes RSS oficiales todos los días a las 6:00 y 13:00 de Bogotá (11:00 y 18:00 UTC).
select cron.unschedule(jobid) from cron.job where jobname = 'globo-ingesta-noticias';
select cron.schedule('globo-ingesta-noticias', '0 11,18 * * *', $$ select public.globo_llamar_funcion('ingesta-noticias'); $$);

-- 2) Limpieza: registros de uso de más de 90 días y noticias simuladas cuando ya hay reales.
select cron.unschedule(jobid) from cron.job where jobname = 'globo-limpieza';
select cron.schedule('globo-limpieza', '30 8 * * 0', $$
  delete from public.chat_logs where creado_en < now() - interval '90 days';
  delete from public.noticias where simulada and (select count(*) from public.noticias where not simulada) >= 20;
$$);

-- Las ofertas no necesitan tarea: su estado se calcula con la fecha de hoy (vista ofertas_vigentes y el asistente).
-- Cuando llegue un boletín nuevo se cargan con la función cargar-ofertas (ver supabase/README.md).
