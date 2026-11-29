# Painel da casa (6ª aba)

Pedido: uma aba de dashboard. A escolha foi o **painel da casa**, como uma **nova aba na barra**.

## O que mostra

- **Semana | Mês** no alto. O padrão é o mês, do dia 1 até hoje.
- **Números do período:**
  - tarefas feitas;
  - cuidados dos cães (só na casa com pets);
  - itens comprados;
  - compromissos.

  Cada número vem com a variação contra o **mesmo trecho** do período anterior. Exemplo: de 1 a 25 deste mês contra 1 a 25 do mês passado.
- **Feitas por semana:** 8 semanas de tarefas e cuidados dos cães.
  - Cada barra é dividida por pessoa e tem legenda.
  - Tocar ou passar o mouse numa semana mostra os números dela.
  - Há uma tabela para leitor de tela.
- **Divisão:** quanto cada pessoa fez no período, em % e em quantidade. Não aparece na casa de 1 pessoa.
- **Por cômodo:** tarefas feitas no período, do maior para o menor.
- **Compras:** itens comprados e o total gasto nos itens com preço.
- **Contas:** vencimentos do período, com pagas, em aberto e vencidas.

## Cores

- Cada pessoa tem a sua cor no gráfico (`--dv-g` e `--dv-s` em `styles/tokens.css`), na mesma família de cor dela no app.
- As cores foram ajustadas por tema até passar no validador de paleta: saturação, faixa de claridade, separação para daltonismo e contraste com o fundo, nos 5 temas.
- O texto nunca usa a cor da pessoa.

## Dados

- `lib/services/painel.ts` lê cerca de 9 semanas: conclusões de tarefas e dos cães, compras finalizadas e a agenda.
- A leitura respeita a RLS da casa e busca em páginas de 1000 linhas.
- `lib/painel.ts` faz as contas, sem banco.

## Sem migration

Nada para rodar no Supabase.

## Testes

- **Unitários `tests/painel.test.ts`:**
  - período e comparação justa;
  - variação;
  - semanas;
  - divisão;
  - cômodos;
  - compras e contas.
- **Ponta a ponta r65** (celular e computador):
  - a aba na barra;
  - os números;
  - 8 semanas por pessoa;
  - a legenda;
  - a divisão;
  - os cômodos;
  - compras com R$;
  - as contas;
  - a tabela para leitor;
  - a troca Semana/Mês;
  - axe;
  - sem rolagem lateral.
