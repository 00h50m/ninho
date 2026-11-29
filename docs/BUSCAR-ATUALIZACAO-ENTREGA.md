# Buscar atualização no perfil

Pedido: um botão para forçar a atualização a qualquer momento, além do aviso automático.

## Como funciona

- Em **Perfil › Sua conta** aparece "Atualização do app", com a versão atual e o botão **Buscar atualização**.
- Se há uma versão nova no ar, o app atualiza na hora.
- Se já está na versão mais nova, ele avisa e oferece **"Recarregar mesmo assim"**.
- Sem internet, ele pede para tentar de novo.

## Ajuste no aviso automático

A faixa "Nova versão disponível" ficava por cima do botão do perfil no celular. Agora ela aparece logo abaixo da barra do topo.

## Sem migration

Nada para rodar no Supabase.

## Testes

- **Ponta a ponta r64:**
  - na versão mais nova, avisa e oferece recarregar;
  - com versão nova no ar, recarrega;
  - sem conexão, avisa;
  - a faixa não cobre o perfil;
  - axe.
- **r53 a r63** seguem passando.
