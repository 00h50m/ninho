# A parte de jogo vai para o Painel

Pedido: "a parte gamificada não fica no painel?" A resposta foi levar tudo para lá.

## Painel › Conquistas (no fim do Painel)

- **Nível da casa** ("Seu nível" na casa de 1 pessoa): XP total, nível, barra até o próximo nível e quanto falta. Mostra também o XP de cada pessoa.
- **Sequências:** casa ativa, casa em dia e a sequência de cada pessoa, com o recorde.
- **Conquistas:** as medalhas, com o progresso de cada uma.
- **Sequências das tarefas:** por exemplo, "Regar: 12 dias seguidos".

## O que saiu de Nós

- **Nós › Semana › Equilíbrio:** saiu o cartão "Nível do casal".
- **Nós › Histórico:** saíram Sequências, Conquistas e Sequências das tarefas. Ficaram o mês do casal, os check-ins, as 4 semanas, a linha do tempo, o mapa do mês e a retrospectiva.
- O **Guia** foi atualizado.

## Sem migration

Nada para rodar no Supabase.

## Testes

- **r65:** a seção Conquistas com nível, XP e barra, as sequências e as conquistas no Painel, e Nós › Histórico sem a parte de jogo.
- **r56:** a sequência "Regar 8 dias seguidos" agora é conferida no Painel.
- Todos os outros (r53 a r64) passam.
