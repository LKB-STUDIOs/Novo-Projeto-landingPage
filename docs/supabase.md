# Banco online da Plataforma LBK (Supabase)

Com o Supabase conectado, reuniões, votações, metas, tarefas, financeiro e contratos ficam na nuvem e aparecem em tempo real para os três sócios, em qualquer aparelho. O login passa a ser do Supabase, e a troca de senha vale em todos os aparelhos.

## 1. Criar o projeto
1. Em supabase.com, crie um projeto (região São Paulo).
2. **Authentication → Sign In / Providers → Email**: desligue **Allow new users to sign up**. Assim ninguém cria conta.
3. **Authentication → Users → Add user → Create new user**, marcando **Auto Confirm User**, para cada sócio:
   - bruno.orben@lbk.com
   - lahel.landim@lbk.com
   - kenni.maki@lbk.com
   Use senhas fortes (12+ caracteres).

## 2. Criar as tabelas
**SQL Editor → New query**: cole o conteúdo de `supabase/schema.sql` e clique em **Run**. Ele cria as tabelas, liga o tempo real e restringe tudo aos e-mails da tabela `socios` (RLS).

## 3. Conectar o site
Em **Project Settings → API**, copie a **Project URL** e a chave **anon public**. No Render (serviço lbk-studio → Environment), crie:

| Variável | Valor |
|---|---|
| `VITE_SUPABASE_URL` | Project URL |
| `VITE_SUPABASE_ANON_KEY` | chave anon public |

Faça um novo deploy. **Nunca** use a chave `service_role` no site.

## Segurança
- A chave `anon` é pública por natureza. O que protege os dados é o login e as regras RLS: só e-mails da tabela `socios` leem ou gravam.
- Para incluir um sócio: crie o usuário em Authentication e adicione o e-mail na tabela `socios`.

## App no iPhone
O painel já é responsivo. No Safari: **Compartilhar → Adicionar à Tela de Início** abre como app. Um app nativo (Capacitor) pode reaproveitar este mesmo código e o mesmo Supabase.
