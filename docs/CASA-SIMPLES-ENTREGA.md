# F2: Casa, Cães e Meu dia mais leves

O retorno foi: "a parte da casa está muito carregada; emojis demais, muita informação, tem que rolar; tem que ter um jeito mais fácil de navegar".

## Navegação: um nível só de abas

- No alto, uma linha: **Tarefas · Compras · Agenda · Mais**, sem emojis.
- O número aparece só onde pede ação: itens para comprar, agenda vencida e manutenção vencida.
- A aba leva sempre à tela principal do grupo. As outras telas abrem por um atalho em texto ("Rotinas com passos ›", "Despensa ›", "Jantar ›") e têm **"‹ Tarefas"**, **"‹ Compras"** ou **"‹ Mais"** para voltar.
- **Mais** virou uma lista com Manutenção, Faxinão (se a IA estiver ligada), Sugestões de tarefas e Ajustes.

## A lista de tarefas

- Cada tarefa mostra o nome e **uma linha**: "Todo dia · 07:30 · Giovanna", "Toda semana · revezando", "Dias úteis". Um pedido de ajuda ou uma pausa aparecem no lugar dessa linha.
- Essencial vira um ponto vermelho antes do nome.
- **Saíram da linha:** peso/XP, rodízio, "nunca feita", horário com ✕, checklist, observações e os botões G/S/↻. Tudo continua no formulário (tocar na tarefa).
- **⋯** abre: quem faz (pessoa 1 / pessoa 2 / revezando), editar, pausar e remover. Na casa de 1 pessoa, sem "quem faz".
- **Filtros recolhidos:** a busca e um botão **Filtrar**. Ao escolher um filtro, o botão mostra o nome dele e aparece "Ver todas".
- Cômodos sem emoji.

## Cães

- "Quem cuida dos cães" virou uma linha: **"Quem cuida: alternando · Mudar"**. "Mudar" abre a escala como antes. Na casa de 1 pessoa, não aparece.
- **Saúde:** fica só o que está previsto (ou "Em dia"). Os 7 botões de registrar ficam em **"+ Registrar cuidado"**, ao lado de "Histórico".
- Sem "Raça não informada"; "+ Nova rotina" virou um link discreto.

## Meu dia

- **No celular, um bloco por vez.** Os números do alto escolhem qual abre: água, sono, autocuidado, remédios, treino, humor e objetivos. Abre na Água, ou nos Remédios se houver dose atrasada.
- **No computador**, todos os blocos continuam à vista, e o número rola até o bloco.
- Saíram os emojis das abas, dos números e dos títulos. O subtítulo ficou "Só você vê o que não compartilhar".

## Sem migration

Nada para rodar no Supabase.

## Testes

- **Unitários:** `tests/casaSimples.test.ts` (abas, voltar, a linha da tarefa).
- **Ponta a ponta r62:**
  - abas numa linha;
  - a linha da tarefa;
  - filtros recolhidos;
  - o ⋯ troca quem faz (conferido no banco);
  - Mais em lista com voltar;
  - Rotinas a partir de Tarefas;
  - axe e sem rolagem lateral.
- **Ponta a ponta r63** (celular e computador):
  - Cães com a escala numa linha e a saúde recolhida;
  - Meu dia com um bloco por vez no celular e todos à vista no computador;
  - axe.
- **r53 e r57:** o atalho para as telas da Casa foi atualizado.
