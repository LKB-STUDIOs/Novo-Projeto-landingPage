# Plataforma: login e dados compartilhados

`servidor/plataforma.ts` confere o login e guarda o que a equipe compartilha em `/admin`:
leads, projetos, financeiro e vendas. Toda conta da lista `ADMIN_USERS` vê e edita tudo.

## Publicar no Render

O serviço `apice-plataforma` está no `render.yaml`. **É pago** (plano Starter mais 1 GB de disco;
confira o valor em render.com/pricing). Se o Blueprint já estiver ligado ao repositório, o serviço
pode ser criado assim que o `render.yaml` chegar à `main`.

1. Gere as contas: `npm run admin:hash -- email:senha email2:senha2`. Senhas longas e diferentes.
2. Em `apice-plataforma`, defina `ADMIN_USERS` (o texto depois de `VITE_ADMIN_USERS=`) e
   `PLATAFORMA_ORIGENS` (endereço do site, ex.: `https://apice-studio.onrender.com`).
3. No `apice-studio`, defina `VITE_API_URL` (endereço do `apice-plataforma`), **apague
   `VITE_ADMIN_USERS`** e gere o site de novo.

**Levar os dados que já existem:** antes do passo 3, em `/admin/config`, "Baixar backup".
Depois, já no site novo, "Restaurar backup".

## Na sua máquina

Preencha `ADMIN_USERS` e `PLATAFORMA_ORIGENS=http://localhost:5173` em `servidor/.env`, rode
`npm run plataforma` e, em outro terminal, o site com `VITE_API_URL=http://localhost:8789` no `.env.local`.

## Como funciona e limites

- Sessão de 8 horas. Cinco senhas erradas travam por 15 minutos.
- A tela busca novidades a cada 5 segundos.
- Se duas pessoas editam leads ou financeiro ao mesmo tempo, a segunda é avisada e refaz a alteração.
  Em Vendas, vale a última planilha enviada.
- Em Vendas, vão para o servidor **todas as colunas** das abas com vendas. Não use planilha com CPF
  ou outro dado que a equipe não precise ver.
- Trocar ou tirar um acesso: mude `ADMIN_USERS`; o serviço reinicia e a conta removida perde o acesso.
  Para quem só trocou a senha, a sessão aberta vale até vencer.
- Roda em uma só instância (o disco não permite mais). Guarda a versão anterior de cada documento em
  `*.anterior.json`. Baixe backups de tempos em tempos.
