-- ══════════════════════════════════════════════════════════════════════
-- Ninho · 048 · Data de início das métricas ("recomeçar a contar")
--
-- · households.metrics_since: a partir de que dia o Painel e as Conquistas contam. null = desde sempre.
--   Também guarda quem mudou (metrics_since_by) e quando (metrics_since_at).
-- · ninho_metrics_since(casa) → a data (ou null).
-- · ninho_set_metrics_since(casa, data, quem): qualquer pessoa da casa muda (ou volta a null).
--   Não pode ser no futuro.
-- · XP total, placar da semana, sequências e conquistas passam a contar só a partir dessa data.
--
-- Não apaga nada: conclusões, XP e histórico continuam guardados. Voltar para "desde sempre"
-- mostra tudo de novo. As funções mantêm o mesmo nome, parâmetros e retorno.
-- ══════════════════════════════════════════════════════════════════════

alter table public.households add column if not exists metrics_since    date;
alter table public.households add column if not exists metrics_since_by text;
alter table public.households add column if not exists metrics_since_at timestamptz;
comment on column public.households.metrics_since is 'Painel e Conquistas contam a partir deste dia (null = desde sempre). Nada é apagado.';

create or replace function public.ninho_metrics_since(p_household_id uuid)
returns date language sql stable security invoker set search_path = public as $$
  select metrics_since from public.households where id = p_household_id
$$;

create or replace function public.ninho_set_metrics_since(p_household_id uuid, p_date date, p_by text)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare v record;
begin
  if p_date is not null and p_date > public.ninho_today() then
    raise exception 'NINHO_X: a data de início não pode ser no futuro' using errcode = '22023';
  end if;
  if p_by is not null and p_by not in ('g', 's') then
    raise exception 'NINHO_X: pessoa inválida' using errcode = '22023';
  end if;
  update public.households
     set metrics_since = p_date, metrics_since_by = p_by, metrics_since_at = now()
   where id = p_household_id
  returning metrics_since, metrics_since_by, metrics_since_at into v;
  if not found then raise exception 'NINHO_FORBIDDEN: casa não encontrada ou não é sua' using errcode = '42501'; end if;
  return jsonb_build_object('since', v.metrics_since, 'by', v.metrics_since_by, 'at', v.metrics_since_at);
end $$;

-- ── XP total: só a partir da data ──────────────────────────────────────
create or replace function public.ninho_household_xp(p_household_id uuid)
returns integer language sql stable security invoker set search_path = public as $$
  select coalesce(sum(x.amount), 0)::integer
  from public.xp_history x
  where x.household_id = p_household_id and x.voided_at is null
    and (public.ninho_metrics_since(p_household_id) is null
         or coalesce(x.activity_date, public.ninho_local_date(x.created_at)) >= public.ninho_metrics_since(p_household_id))
$$;

-- ── Sequências: um dia antes da data não conta ─────────────────────────
create or replace function public.ninho_day_active(p_household_id uuid, p_day date, p_who text default null)
returns boolean language sql stable security invoker set search_path = public as $$
  select (public.ninho_metrics_since(p_household_id) is null or p_day >= public.ninho_metrics_since(p_household_id))
     and (exists (select 1 from public.task_completions where household_id = p_household_id and date = p_day and (p_who is null or completed_by = p_who))
       or exists (select 1 from public.dog_completions  where household_id = p_household_id and date = p_day and (p_who is null or completed_by = p_who)))
$$;

-- (mesmo corpo da versão mais nova, migration 20261108120000: dias da semana, período, pausa e pulos)
create or replace function public.ninho_day_on_track(p_household_id uuid, p_day date)
returns boolean language plpgsql stable security invoker set search_path = public as $$
declare v_since date := public.ninho_metrics_since(p_household_id);
begin
  if v_since is not null and p_day < v_since then return false; end if;
  if not exists (select 1 from public.tasks t
                 where t.household_id = p_household_id and t.active and t.essential and t.frequency = 'daily'
                   and public.ninho_local_date(t.created_at) <= p_day
                   and public.ninho_task_on_day(t.weekdays, p_day)
                   and (t.starts_on is null or t.starts_on <= p_day) and (t.ends_on is null or t.ends_on >= p_day)
                   and (t.paused_until is null or t.paused_until < p_day)) then
    return public.ninho_day_active(p_household_id, p_day, null);
  end if;
  return not exists (
    select 1 from public.tasks t
    where t.household_id = p_household_id and t.active and t.essential and t.frequency = 'daily'
      and public.ninho_local_date(t.created_at) <= p_day
      and public.ninho_task_on_day(t.weekdays, p_day)
      and (t.starts_on is null or t.starts_on <= p_day) and (t.ends_on is null or t.ends_on >= p_day)
      and (t.paused_until is null or t.paused_until < p_day)
      and not exists (select 1 from public.task_completions c where c.task_id = t.id and c.date = p_day)
      and not exists (select 1 from public.task_skips s where s.task_id = t.id and s.date = p_day));
end $$;

-- a sequência antiga (usada pelo Telegram e pelas notificações) também respeita a data
create or replace function public.ninho_streak(p_household_id uuid, p_today date default null)
returns integer language plpgsql stable security invoker set search_path = public as $$
declare
  v_day   date := coalesce(p_today, public.ninho_today());
  v_count integer := 0;
begin
  if not public.ninho_day_active(p_household_id, v_day, null) then v_day := v_day - 1; end if;
  while v_count < 3660 and public.ninho_day_active(p_household_id, v_day, null) loop
    v_count := v_count + 1;
    v_day := v_day - 1;
  end loop;
  return v_count;
end $$;

-- ── Placar da semana ───────────────────────────────────────────────────
create or replace function public.ninho_weekly_scores(p_household_id uuid, p_week_start date)
returns jsonb language sql stable security invoker set search_path = public as $$
  with w as (
    select coalesce(earned_by, 'unknown') as who, amount, on_time
    from public.xp_history
    where household_id = p_household_id and voided_at is null
      and activity_date between p_week_start and p_week_start + 6
      and (public.ninho_metrics_since(p_household_id) is null or activity_date >= public.ninho_metrics_since(p_household_id))
  )
  select jsonb_build_object(
    'g',       jsonb_build_object('xp', coalesce(sum(amount) filter (where who = 'g'), 0), 'done', count(*) filter (where who = 'g'), 'on_time', count(*) filter (where who = 'g' and on_time)),
    's',       jsonb_build_object('xp', coalesce(sum(amount) filter (where who = 's'), 0), 'done', count(*) filter (where who = 's'), 'on_time', count(*) filter (where who = 's' and on_time)),
    'unknown', jsonb_build_object('xp', coalesce(sum(amount) filter (where who = 'unknown'), 0), 'done', count(*) filter (where who = 'unknown'), 'on_time', 0))
  from w
$$;

-- ── Conquistas: só conclusões a partir da data ─────────────────────────
create or replace function public.ninho_achievement_stats(p_household_id uuid, p_today date default null)
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare
  v_t     date := coalesce(p_today, public.ninho_today());
  v_since date := coalesce(public.ninho_metrics_since(p_household_id), '1900-01-01'::date);
  v_out   jsonb := '{}'::jsonb;
  w       text;
  v_cat   jsonb;
begin
  foreach w in array array['g','s'] loop
    select coalesce(jsonb_object_agg(category, n), '{}'::jsonb) into v_cat from (
      select t.category, count(*) as n
      from public.task_completions c join public.tasks t on t.id = c.task_id
      where c.household_id = p_household_id and c.completed_by = w and c.date >= v_since
      group by t.category
    ) x;
    v_cat := v_cat || jsonb_build_object('dogs', coalesce((v_cat->>'dogs')::int, 0) +
      (select count(*) from public.dog_completions where household_id = p_household_id and completed_by = w and date >= v_since));

    v_out := v_out || jsonb_build_object(w, jsonb_build_object(
      'categories', v_cat,
      'heavy', (select count(*) from public.task_completions c join public.tasks t on t.id = c.task_id
                where c.household_id = p_household_id and c.completed_by = w and t.weight = 'heavy' and c.date >= v_since),
      'on_time', (select count(*) from public.xp_history
                  where household_id = p_household_id and earned_by = w and on_time and voided_at is null
                    and coalesce(activity_date, public.ninho_local_date(created_at)) >= v_since),
      'early', (select count(*) from (
                  select created_at from public.task_completions where household_id = p_household_id and completed_by = w and date >= v_since
                  union all
                  select created_at from public.dog_completions where household_id = p_household_id and completed_by = w and date >= v_since) e
                where to_char(e.created_at at time zone 'America/Sao_Paulo', 'HH24:MI') < '08:00'),
      'flash', coalesce((select max(n) from (
                  select count(*) over (order by created_at range between current row and interval '60 minutes' following) as n
                  from public.task_completions where household_id = p_household_id and completed_by = w and date >= v_since) f), 0),
      'best_streak', public.ninho_best_streak_of(p_household_id, v_t, 'person', w)
    ));
  end loop;
  return v_out;
end $$;

-- ── Permissões (as funções recriadas mantêm as que já tinham) ─────────
do $$
declare f text;
begin
  foreach f in array array['public.ninho_metrics_since(uuid)', 'public.ninho_set_metrics_since(uuid, date, text)'] loop
    execute format('revoke all on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon', f); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('grant execute on function %s to authenticated', f); end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f); end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
