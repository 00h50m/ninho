# Data de início das métricas (recomeçar a contar) · migration 048

Pedido: "é importante pras métricas ter botão de resetar ou marcar data de início".

**Escolhas:**
- vale para **tudo**: os números do Painel e as Conquistas (XP, nível, sequências e medalhas);
- vale para a **casa toda**;
- **qualquer uma das duas** pode mudar.

## Como funciona

- No Painel, abaixo de Semana/Mês, aparece **"Contando desde o começo · Recomeçar ou mudar"** ou **"Contando desde 01/12 · Giovanna mudou em 02/12"**.
- A janela tem três opções:
  - **Recomeçar hoje**;
  - **Ou a partir de** uma data (não pode ser no futuro);
  - **Contar tudo de novo, desde o começo**.
- **Nada é apagado.** Conclusões, XP e histórico continuam no banco; só deixam de contar. Voltar a "desde o começo" mostra tudo de novo.
- Quando o período anterior começou antes da data, os números não comparam ("desde 01/12" no lugar do "↑ 20% vs. mês passado").

## Banco (048)

- `households.metrics_since`, `metrics_since_by` e `metrics_since_at`.
- `ninho_metrics_since(casa)` e `ninho_set_metrics_since(casa, data, quem)`. Só quem é da casa muda (RLS), e não aceita data no futuro.
- Passam a respeitar a data:
  - `ninho_household_xp`;
  - `ninho_weekly_scores`;
  - `ninho_day_active` e `ninho_day_on_track` (base de todas as sequências);
  - `ninho_streak` (Telegram e notificações);
  - `ninho_achievement_stats`.

  Elas mantêm o mesmo nome, os mesmos parâmetros e o mesmo retorno. `ninho_day_on_track` parte da versão mais nova (dias da semana, período, pausa e pulos).
- **Sem o 048 rodado,** o Painel funciona como antes e a linha "Contando desde" não aparece.

## Testes

- **Banco** (`supabase/tests/99zzzzz-metricas.test.sql`, nos 3 cenários):
  - sem data, conta tudo;
  - com data, XP, sequência, melhor sequência, conquistas e placar só a partir dela;
  - data no futuro é recusada;
  - voltar a "desde sempre" mostra tudo (nada apagado);
  - quem não é da casa não muda.

  Todos os testes antigos do banco seguem passando.
- **Unitários:** `clip` e `comparable` em `tests/painel.test.ts`.
- **Ponta a ponta r66:**
  - "Recomeçar hoje" grava a data e quem mudou;
  - o Painel conta só hoje e o XP recomeça;
  - nada é apagado;
  - "Contar tudo de novo" volta;
  - axe na janela.
- **r60 e r65** ficaram independentes da hora do dia (perto da meia-noite falhavam).
