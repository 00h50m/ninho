# F1: Início "só o essencial" e tarefa enxuta

O retorno foi: "layout confuso, muito poluído e pouco funcional". O Início do celular tinha mais de 20 blocos, e a lista do dia ocupava só um pedaço no alto.

## Início agora

1. **Saudação** com a data e "N para hoje", seguida da **sua lista**:
   - **Agora** (aberto): atrasadas primeiro, o que vence nas próximas 2 horas, essenciais sem horário, pontuais vencidas e as do plano da semana para hoje.
   - **Mais tarde hoje** (recolhido): o resto do dia.
   - **Sem pressa · semana e mês** (recolhido): semanais, quinzenais e mensais ainda sem dia.
   - **Feitas** (recolhido).
   - No celular, "Ver a de Sabrina →" troca para a lista da outra pessoa. No computador, as duas listas ficam lado a lado. Na casa de 1 pessoa, só a sua.
2. **Faixa da casa:** 🛒 itens para comprar · 🍲 jantar de hoje · 📅 próximo compromisso · 🐾 cães hoje. Cada um leva à tela dele.
3. **Avisos só quando importam** (os cartões maiores, como o plano da semana, o Faxinão e a rotina, ficam **depois** da lista, para ela estar sempre no alto):
   - configuração por terminar;
   - modo sobrevivência ou energia baixa;
   - pedido de ajuda;
   - plano da semana (domingo a terça);
   - Faxinão em andamento;
   - rotina com passos na hora;
   - manutenção vencendo (uma linha);
   - "Novidades no Ninho" (uma linha, que abre ao tocar).

## O que saiu do Início e onde ficou

| Antes no Início | Agora |
|---|---|
| Chips do topo (energia, nível e XP, sequência) | o topo tem só a busca e o perfil. A semana está em **Nós › Semana**; nível e sequência, em **Nós › Histórico** |
| "Sua conta", "Planejar o dia", "Faxinão" | no **+** (ação rápida) e em Casa |
| Números (% do dia, nível, sequência, desafio) | Nós › Histórico |
| Lista / Linha do tempo, botão Foco | o grupo **Agora** faz o papel do Foco |
| Nino, check-in, prioridades, semana, sugestão de ajuste | **Nós › Semana** |
| Meu dia (água) | aba **Meu dia** (e o + "Meu dia") |
| Cães hoje (com a ração e os cuidados) | atalho na faixa e a aba **Cães** |
| Jantar e "usar logo" da despensa | atalho na faixa e Casa › Compras › Jantar/Despensa |
| Agenda e vencimentos | atalho na faixa e Casa › Agenda |
| Sobrou | **Casa › Agenda**, no topo (só na casa com o Sobrou) |
| Manutenção | uma linha quando há algo vencendo, e Casa › Mais › Manutenção |
| Atalhos | o **+** |

## A linha da tarefa

- Mostra o nome e **no máximo uma** informação. A ordem de prioridade é:
  1. quem concluiu;
  2. pedido de ajuda;
  3. **atrasada · 07:30**;
  4. compromisso no horário;
  5. horário (ou "mais tarde");
  6. dia do plano;
  7. "até domingo" ou "até o fim do mês";
  8. ● essencial.
- Rotina dos cães leva o nome dos cães junto.
- **Saíram da linha:** XP (aparece no aviso ao concluir), categoria, rodízio, "próxima", ⇄ ✎ ⏭ e "Não deu". Tudo isso continua no **⋯** e no deslizar.

## Ajustes › O que aparece no Início

Agora a lista é: lista de compras, jantar, agenda, cães, aviso de manutenção e rotina com passos.

## Aviso "Nova versão disponível"

Funciona como no Minhas Corridas e no Sobrou. Quando sai uma versão nova, aparece no alto a faixa **"✨ Nova versão do Ninho disponível · Atualizar"**:
- **Atualizar** recarrega o app já na versão nova.
- **✕** esconde o aviso até a próxima verificação.
- O app pergunta a versão (`/api/versao`, que é o commit na Vercel) ao abrir, a cada 10 minutos, ao voltar para o app e quando a internet volta.
- Na montagem local não aparece.

## Sem migration

Nada para rodar no Supabase.

## Testes

- **Unitários:** `tests/inicioSimples.test.ts` (grupos e a linha da tarefa).
- **Ponta a ponta r60** (celular e computador):
  - a lista no alto da primeira tela;
  - o topo sem chips;
  - "Agora" aberto e os outros grupos fechados;
  - uma informação por linha;
  - a faixa e o atalho do jantar;
  - axe e sem rolagem lateral;
  - Nós › Semana com check-in e "Como está a semana";
  - o Sobrou em Casa › Agenda.
- **Ponta a ponta r61:** o aviso de nova versão: some com a mesma versão, aparece com outra, ✕ esconde e Atualizar recarrega.
- **Unitário `tests/versao.test.ts`.**
- **r54–r59 atualizados** para o layout novo (o Foco virou o grupo "Agora").
- **`e2e/tools/telas.js`:** capturas das telas principais para comparar antes e depois.
