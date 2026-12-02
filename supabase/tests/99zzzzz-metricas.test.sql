-- Testes da migration 048 (data de início das métricas): sem data, conta tudo; com data, XP,
-- placar, sequências e conquistas contam só dali em diante; nada é apagado; voltar a "desde sempre"
-- mostra tudo de novo; não aceita data futura; quem não é da casa não muda.
\set ON_ERROR_STOP on
create or replace function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is distinct from true then raise exception 'FALHOU: %', msg; end if; raise notice 'ok - %', msg; end $$;

-- casa fictícia com uma tarefa feita nos últimos 6 dias pela pessoa g (XP 2 por dia)
insert into public.households (id, name) values ('d8d8d8d8-0000-0000-0000-0000000000d8', 'Casa métricas') on conflict (id) do nothing;
insert into public.tasks (id, household_id, title, category, frequency, weight, active, created_at)
values ('d8d8d8d8-1111-0000-0000-000000000001', 'd8d8d8d8-0000-0000-0000-0000000000d8', 'Varrer teste', 'kitchen', 'daily', 'medium', true, now() - interval '30 days')
on conflict (id) do nothing;
insert into public.task_completions (task_id, household_id, completed_by, date)
select 'd8d8d8d8-1111-0000-0000-000000000001', 'd8d8d8d8-0000-0000-0000-0000000000d8', 'g', public.ninho_today() - g
from generate_series(0, 5) g;
insert into public.xp_history (household_id, amount, reason, earned_by, activity_date)
select 'd8d8d8d8-0000-0000-0000-0000000000d8', 2, 'task:d8d8d8d8-1111-0000-0000-000000000001:' || to_char(public.ninho_today() - g, 'YYYY-MM-DD'), 'g', public.ninho_today() - g
from generate_series(0, 5) g;

select pg_temp.ok(public.ninho_metrics_since('d8d8d8d8-0000-0000-0000-0000000000d8') is null, 'casa começa sem data: conta desde sempre');
select pg_temp.ok(public.ninho_household_xp('d8d8d8d8-0000-0000-0000-0000000000d8') = 12, 'sem data: XP de tudo (12)');
select pg_temp.ok(public.ninho_streak('d8d8d8d8-0000-0000-0000-0000000000d8') = 6, 'sem data: sequência de 6 dias');
select pg_temp.ok((public.ninho_streaks('d8d8d8d8-0000-0000-0000-0000000000d8') ->> 'g')::int = 6, 'sem data: sequência da pessoa 6');
select pg_temp.ok((public.ninho_achievement_stats('d8d8d8d8-0000-0000-0000-0000000000d8') -> 'g' -> 'categories' ->> 'kitchen')::int = 6, 'sem data: conquistas com 6 de cozinha');

-- uma pessoa da casa (papel authenticated)
insert into auth.users (id, email) values ('d8d8d8d8-6666-0000-0000-000000000001', 'metricas@casa.test') on conflict do nothing;
do $$ begin
  if to_regclass('public.household_members') is not null then
    insert into public.household_members (user_id, household_id, who) values ('d8d8d8d8-6666-0000-0000-000000000001', 'd8d8d8d8-0000-0000-0000-0000000000d8', 'g') on conflict do nothing;
  end if;
end $$;
select set_config('request.jwt.claim.sub', 'd8d8d8d8-6666-0000-0000-000000000001', false), set_config('request.jwt.claims', '{"sub":"d8d8d8d8-6666-0000-0000-000000000001","role":"authenticated"}', false);
set role authenticated;

-- recomeçar há 1 dia: só ontem e hoje contam
select pg_temp.ok((public.ninho_set_metrics_since('d8d8d8d8-0000-0000-0000-0000000000d8', public.ninho_today() - 1, 'g') ->> 'by') = 'g', 'a pessoa da casa marca a data de início (e fica quem mudou)');
select pg_temp.ok(public.ninho_metrics_since('d8d8d8d8-0000-0000-0000-0000000000d8') = public.ninho_today() - 1, 'a data fica guardada');
select pg_temp.ok(public.ninho_household_xp('d8d8d8d8-0000-0000-0000-0000000000d8') = 4, 'com data: XP só de ontem e hoje (4)');
select pg_temp.ok(public.ninho_streak('d8d8d8d8-0000-0000-0000-0000000000d8') = 2, 'com data: sequência de 2 dias');
select pg_temp.ok((public.ninho_streaks('d8d8d8d8-0000-0000-0000-0000000000d8') ->> 'house_best')::int = 2, 'com data: melhor sequência também recomeça');
select pg_temp.ok((public.ninho_achievement_stats('d8d8d8d8-0000-0000-0000-0000000000d8') -> 'g' -> 'categories' ->> 'kitchen')::int = 2, 'com data: conquistas só com 2 de cozinha');
select pg_temp.ok((public.ninho_weekly_scores('d8d8d8d8-0000-0000-0000-0000000000d8', public.ninho_today() - 6) -> 'g' ->> 'xp')::int = 4, 'com data: placar da semana só a partir da data');

-- data no futuro: recusa
do $$ begin
  perform public.ninho_set_metrics_since('d8d8d8d8-0000-0000-0000-0000000000d8', public.ninho_today() + 1, 'g');
  raise exception 'FALHOU: aceitou data no futuro';
exception when invalid_parameter_value then raise notice 'ok - data no futuro é recusada';
end $$;

-- voltar a contar tudo
select pg_temp.ok((public.ninho_set_metrics_since('d8d8d8d8-0000-0000-0000-0000000000d8', null, 'g') ->> 'since') is null, 'voltar a "desde sempre"');
select pg_temp.ok(public.ninho_household_xp('d8d8d8d8-0000-0000-0000-0000000000d8') = 12, 'nada foi apagado: XP de tudo de novo (12)');
select pg_temp.ok(public.ninho_streak('d8d8d8d8-0000-0000-0000-0000000000d8') = 6, 'e a sequência volta a 6');
reset role;

-- quem não é da casa não muda
insert into auth.users (id, email) values ('d8d8d8d8-6666-0000-0000-000000000002', 'outra@casa.test') on conflict do nothing;
select set_config('request.jwt.claim.sub', 'd8d8d8d8-6666-0000-0000-000000000002', false), set_config('request.jwt.claims', '{"sub":"d8d8d8d8-6666-0000-0000-000000000002","role":"authenticated"}', false);
set role authenticated;
do $$ begin
  perform public.ninho_set_metrics_since('d8d8d8d8-0000-0000-0000-0000000000d8', public.ninho_today(), 's');
  raise exception 'FALHOU: quem não é da casa mudou a data';
exception when insufficient_privilege then raise notice 'ok - quem não é da casa não muda a data';
end $$;
reset role;
select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false);
select pg_temp.ok(public.ninho_metrics_since('d8d8d8d8-0000-0000-0000-0000000000d8') is null, 'a data continua como estava');

-- limpeza
delete from public.xp_history where household_id = 'd8d8d8d8-0000-0000-0000-0000000000d8';
delete from public.task_completions where household_id = 'd8d8d8d8-0000-0000-0000-0000000000d8';
delete from public.tasks where household_id = 'd8d8d8d8-0000-0000-0000-0000000000d8';
do $$ begin
  if to_regclass('public.household_members') is not null then delete from public.household_members where household_id = 'd8d8d8d8-0000-0000-0000-0000000000d8'; end if;
end $$;
delete from public.households where id = 'd8d8d8d8-0000-0000-0000-0000000000d8';
delete from auth.users where id in ('d8d8d8d8-6666-0000-0000-000000000001', 'd8d8d8d8-6666-0000-0000-000000000002');
