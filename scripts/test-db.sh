#!/usr/bin/env bash
# Testa as migrations num PostgreSQL LOCAL e descartável (nunca toca no Supabase).
#
# Cenário A — banco novo: stubs do Supabase + migrations (2x) + testes.
# Cenário B — banco de produção antigo simulado: schema antigo + tabelas que só
#             existiam em produção + dados com problemas conhecidos, depois
#             migrations (2x) e verificação de que nada foi perdido.
#
# Requer os binários do PostgreSQL (initdb, pg_ctl, psql). Use PG_BIN para apontar
# a pasta, ex.: PG_BIN=/usr/lib/postgresql/16/bin npm run test:db
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PG_BIN="${PG_BIN:-$(command -v pg_config >/dev/null && pg_config --bindir || echo /usr/lib/postgresql/16/bin)}"
PORT="${PGTEST_PORT:-54329}"
WORK="$(mktemp -d)"
RUN=()
if [ "$(id -u)" = "0" ]; then
  # o PostgreSQL não roda como root
  chown postgres "$WORK"
  RUN=(runuser -u postgres --)
fi
chmod 755 "$WORK"

cleanup() {
  "${RUN[@]}" "$PG_BIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

echo "› Iniciando PostgreSQL temporário em $WORK (porta $PORT)"
"${RUN[@]}" "$PG_BIN/initdb" -D "$WORK/data" -U postgres --auth=trust -E UTF8 --locale=C.UTF-8 >/dev/null
"${RUN[@]}" "$PG_BIN/pg_ctl" -D "$WORK/data" -o "-p $PORT -k $WORK -c listen_addresses=''" -l "$WORK/log" -w start >/dev/null

psql_run() { # $1 = banco, demais = arquivos
  local db="$1"; shift
  local args=() status=0
  for f in "$@"; do args+=(-f "$f"); done
  "${RUN[@]}" "$PG_BIN/psql" -X -q -h "$WORK" -p "$PORT" -U postgres -d "$db" -v ON_ERROR_STOP=1 "${args[@]}" >"$WORK/out.txt" 2>&1 || status=$?
  grep -E "ok - |FALHOU" "$WORK/out.txt" | sed 's/^.*NOTICE:  /  /' || true
  if [ "$status" -ne 0 ]; then
    echo "✗ psql falhou ($status):"; grep -E "ERROR|ERRO|FALHOU" "$WORK/out.txt" | head -20
    exit "$status"
  fi
}

check_report() { # roda um script de checagem e falha se aparecer FALHA
  local db="$1" file="$2"
  "${RUN[@]}" "$PG_BIN/psql" -X -q -h "$WORK" -p "$PORT" -U postgres -d "$db" -v ON_ERROR_STOP=1 -A -F ' | ' -f "$file" >"$WORK/report.txt" 2>&1
  sed 's/^/  /' "$WORK/report.txt"
  if grep -q "FALHA" "$WORK/report.txt"; then echo "✗ checagem com FALHA"; exit 1; fi
}

# A 011 (segurança por casa) é aplicada por último em cada cenário: os testes anteriores
# rodam como no app antigo; depois dela, 80-login confere quem enxerga o quê.
MIGRATIONS=(); for f in "$ROOT"/supabase/migrations/*.sql; do [[ "$f" == *rls_por_casa* ]] && RLS="$f" || MIGRATIONS+=("$f"); done
T="$ROOT/supabase/tests"

for db in fresh legacy prod; do
  "${RUN[@]}" "$PG_BIN/createdb" -h "$WORK" -p "$PORT" -U postgres "$db"
done

echo
echo "══ Cenário A: banco novo ══"
psql_run fresh "$T/00-supabase-stubs.sql"
echo "› migrations (1ª vez)"; psql_run fresh "${MIGRATIONS[@]}"
echo "› migrations (2ª vez, devem ser idempotentes)"; psql_run fresh "${MIGRATIONS[@]}"
psql_run fresh "$T/10-rpc-and-constraints.test.sql" "$T/20-gamification.test.sql" "$T/30-push.test.sql" "$T/50-casa.test.sql" "$T/60-rotina-flexivel.test.sql" "$T/70-telegram-ia.test.sql"
echo "› segurança por casa (011), 2x"; psql_run fresh "$RLS" "$RLS"
psql_run fresh "$T/80-login.test.sql" "$T/90-onboarding.test.sql" "$T/95-checkin.test.sql" "$T/97-rotinas-habitos.test.sql" "$T/98-sprint.test.sql" "$T/99-casa.test.sql" "$T/99b-caes.test.sql" "$T/99c-meudia.test.sql" "$T/99d-nos.test.sql" "$T/99e-lembretes.test.sql" "$T/99f-telegram-texto.test.sql" "$T/99g-parar.test.sql" "$T/99h-alimentacao.test.sql" "$T/99i-plano.test.sql" "$T/99j-fotos.test.sql" "$T/99k-objetivos.test.sql" "$T/99l-faxinao.test.sql" "$T/99m-refeicoes-salvas.test.sql" "$T/99n-alimentos-conferir.test.sql" "$T/99o-cardapio-proteina.test.sql" "$T/99p-agua-telegram.test.sql" "$T/99q-receitas-agenda.test.sql" "$T/99r-presentes.test.sql" "$T/99s-escala-caes.test.sql" "$T/99t-despensa-jantar.test.sql" "$T/99u-tarefa-periodo.test.sql" "$T/99v-pausa-compras-album.test.sql" "$T/99w-telegram-noite.test.sql" "$T/99x-pular-rotina-caes.test.sql" "$T/99y-erros-backup.test.sql" "$T/99z-mais-tarde.test.sql" "$T/99zz-plano-semana.test.sql" "$T/99zzz-modulos.test.sql" "$T/99zzzz-cadastro.test.sql" "$T/99zzzzz-metricas.test.sql"

echo
echo "══ Cenário B: produção antiga simulada ══"
psql_run legacy "$T/00-supabase-stubs.sql" "$T/fixtures-legacy-schema.sql" "$T/01-legacy-production.sql" "$T/02-legacy-before.sql"
echo "› pré-checagem (o que o script de diagnóstico mostra antes das migrations)"
"${RUN[@]}" "$PG_BIN/psql" -X -q -h "$WORK" -p "$PORT" -U postgres -d legacy -v ON_ERROR_STOP=1 -A -F ' | ' -f "$ROOT/supabase/scripts/pre-migration-check.sql" | sed 's/^/  /'
echo "› exportação JSON (backup A) antes das migrations"
"${RUN[@]}" "$PG_BIN/psql" -X -q -h "$WORK" -p "$PORT" -U postgres -d legacy -v ON_ERROR_STOP=1 -At -f "$ROOT/supabase/scripts/export-data-json.sql" >"$WORK/backup.json"
grep -q '"ninho_backup": "v1"' "$WORK/backup.json" && grep -q '"Penélope"' "$WORK/backup.json" && echo "  ok - backup JSON gerado ($(wc -c <"$WORK/backup.json") bytes)" || { echo "✗ backup JSON vazio"; exit 1; }
echo "› pós-checagem rodada por engano ANTES das migrations: deve avisar, não quebrar"
"${RUN[@]}" "$PG_BIN/psql" -X -q -h "$WORK" -p "$PORT" -U postgres -d legacy -v ON_ERROR_STOP=1 -A -F ' | ' -f "$ROOT/supabase/scripts/post-migration-check.sql" >"$WORK/early.txt" 2>&1 \
  && grep -q "migrations | FALHA | migrations ainda não aplicadas" "$WORK/early.txt" \
  && echo "  ok - pós-checagem antecipada mostra 'migrations ainda não aplicadas'" || { echo "✗ pós-checagem antecipada quebrou:"; cat "$WORK/early.txt"; exit 1; }
echo "› migrations (1ª vez)"; psql_run legacy "${MIGRATIONS[@]}"
echo "› migrations (2ª vez)"; psql_run legacy "${MIGRATIONS[@]}"
psql_run legacy "$T/03-legacy-after.test.sql" "$T/10-rpc-and-constraints.test.sql" "$T/20-gamification.test.sql" "$T/21-gamification-legacy.test.sql" "$T/30-push.test.sql" "$T/50-casa.test.sql" "$T/60-rotina-flexivel.test.sql" "$T/70-telegram-ia.test.sql"
echo "› pós-checagem"
check_report legacy "$ROOT/supabase/scripts/post-migration-check.sql"
check_report fresh "$ROOT/supabase/scripts/post-migration-check.sql" >/dev/null
echo "› rollback opcional + reaplicação das migrations"
psql_run legacy "$ROOT/supabase/scripts/rollback-fase-0.sql" "${MIGRATIONS[@]}"
check_report legacy "$ROOT/supabase/scripts/post-migration-check.sql" >/dev/null
echo "  ok - rollback e reaplicação sem erro"
echo "› segurança por casa (011) + desfazer + reaplicar"
psql_run legacy "$RLS" "$ROOT/supabase/scripts/rollback-rls-por-casa.sql" "$RLS" "$T/90-onboarding.test.sql" "$T/95-checkin.test.sql" "$T/97-rotinas-habitos.test.sql" "$T/98-sprint.test.sql" "$T/99-casa.test.sql" "$T/99b-caes.test.sql" "$T/99c-meudia.test.sql" "$T/99d-nos.test.sql" "$T/99e-lembretes.test.sql" "$T/99f-telegram-texto.test.sql" "$T/99g-parar.test.sql" "$T/99h-alimentacao.test.sql" "$T/99i-plano.test.sql" "$T/99j-fotos.test.sql" "$T/99k-objetivos.test.sql" "$T/99l-faxinao.test.sql" "$T/99m-refeicoes-salvas.test.sql" "$T/99n-alimentos-conferir.test.sql" "$T/99o-cardapio-proteina.test.sql" "$T/99p-agua-telegram.test.sql" "$T/99q-receitas-agenda.test.sql" "$T/99r-presentes.test.sql" "$T/99s-escala-caes.test.sql" "$T/99t-despensa-jantar.test.sql" "$T/99u-tarefa-periodo.test.sql" "$T/99v-pausa-compras-album.test.sql" "$T/99w-telegram-noite.test.sql" "$T/99x-pular-rotina-caes.test.sql" "$T/99y-erros-backup.test.sql" "$T/99z-mais-tarde.test.sql" "$T/99zz-plano-semana.test.sql" "$T/99zzz-modulos.test.sql" "$T/99zzzz-cadastro.test.sql" "$T/99zzzzz-metricas.test.sql"
check_report legacy "$ROOT/supabase/scripts/post-migration-check.sql" >/dev/null

echo
echo "══ Cenário C: schema REAL de produção (out/2026), 001 já aplicada ══"
psql_run prod "$T/00-supabase-stubs.sql" "$T/fixtures-prod-2026-10.sql"
psql_run prod "${MIGRATIONS[0]}"
echo "› migrations 002–006 (1ª vez)"; psql_run prod "${MIGRATIONS[@]:1}"
echo "› migrations 001–006 (2ª vez)"; psql_run prod "${MIGRATIONS[@]}"
psql_run prod "$T/40-prod-schema.test.sql" "$T/50-casa.test.sql" "$T/60-rotina-flexivel.test.sql" "$T/70-telegram-ia.test.sql"
psql_run prod "$RLS" "$T/80-login.test.sql" "$T/90-onboarding.test.sql" "$T/95-checkin.test.sql" "$T/97-rotinas-habitos.test.sql" "$T/98-sprint.test.sql" "$T/99-casa.test.sql" "$T/99b-caes.test.sql" "$T/99c-meudia.test.sql" "$T/99d-nos.test.sql" "$T/99e-lembretes.test.sql" "$T/99f-telegram-texto.test.sql" "$T/99g-parar.test.sql" "$T/99h-alimentacao.test.sql" "$T/99i-plano.test.sql" "$T/99j-fotos.test.sql" "$T/99k-objetivos.test.sql" "$T/99l-faxinao.test.sql" "$T/99m-refeicoes-salvas.test.sql" "$T/99n-alimentos-conferir.test.sql" "$T/99o-cardapio-proteina.test.sql" "$T/99p-agua-telegram.test.sql" "$T/99q-receitas-agenda.test.sql" "$T/99r-presentes.test.sql" "$T/99s-escala-caes.test.sql" "$T/99t-despensa-jantar.test.sql" "$T/99u-tarefa-periodo.test.sql" "$T/99v-pausa-compras-album.test.sql" "$T/99w-telegram-noite.test.sql" "$T/99x-pular-rotina-caes.test.sql" "$T/99y-erros-backup.test.sql" "$T/99z-mais-tarde.test.sql" "$T/99zz-plano-semana.test.sql" "$T/99zzz-modulos.test.sql" "$T/99zzzz-cadastro.test.sql" "$T/99zzzzz-metricas.test.sql"
check_report prod "$ROOT/supabase/scripts/post-migration-check.sql" >/dev/null
echo "  ok - pós-checagem sem FALHA no schema real"

if [ "${DUMP_SNAPSHOT:-}" = "1" ]; then
  echo "› Gerando snapshot do schema (banco novo)"
  "${RUN[@]}" "$PG_BIN/pg_dump" -h "$WORK" -p "$PORT" -U postgres -d fresh --schema-only --schema=public --no-owner --no-privileges \
    > "$WORK/snapshot.sql"
  cp "$WORK/snapshot.sql" "$ROOT/supabase/.snapshot-raw.sql"
fi

echo
echo "✓ Todos os testes do banco passaram"
