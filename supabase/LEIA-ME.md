# Plataforma Ápice no Supabase

A área `/admin` do site guarda leads, projetos e financeiro num banco Postgres do
Supabase, com login por e-mail e senha. Os três sócios veem os mesmos dados, de
qualquer computador.

## Como a segurança funciona

- O site leva só a **URL** do projeto e a **chave pública** (publishable/anon). Elas
  identificam o projeto, não dão acesso a nada sozinhas.
- Quem protege os dados é o **RLS** (Row Level Security) do banco: só um usuário
  logado **e** cadastrado na tabela `public.admins` lê ou grava. Visitantes sem login
  não têm permissão nenhuma; alguém que crie uma conta, mas não esteja em `admins`, vê zero linhas.
- O login dura enquanto o navegador estiver aberto (a sessão fica no `sessionStorage`).
- **Nunca** use a chave `secret`/`service_role` no site nem em variáveis `VITE_`.

## Passo a passo (uma vez só)

### 1. Criar o projeto
1. Entre em supabase.com → **New project**. Região sugerida: **South America (São Paulo)**.
2. Guarde a senha do banco num gerenciador de senhas.

### 2. Criar as tabelas
1. No projeto: **SQL Editor** → **New query**.
2. Cole todo o conteúdo de `supabase/migrations/20261223120000_plataforma.sql` e clique em **Run**.

(Com a Supabase CLI: `supabase link --project-ref <ref>` e depois `supabase db push`.)

### 3. Fechar o cadastro público
**Authentication → Sign In / Providers → Email**: desligue **Allow new users to sign up**.
O RLS já bloqueia quem não é admin, mas assim ninguém consegue nem criar conta.

### 3b. Assinatura do login em HS256 (padrão pós-quântico da Ápice)
O padrão de segurança da Ápice (`docs/seguranca/CBOM.md`, RF05) não aceita tokens assinados com
RSA ou curva elíptica. Em **Project Settings → JWT Keys**, confira o tipo da chave em uso:

- **HS256 / Shared secret (Legacy JWT secret):** tudo certo.
- **ECC (P-256) ou RSA:** crie uma nova chave do tipo **HS256 (Shared Secret)**, deixe-a como
  standby e use **Rotate keys** para ela virar a chave em uso.

O site não depende do tipo da chave, então pode trocar sem mexer no código.

### 4. Criar as contas dos sócios
1. **Authentication → Users → Add user → Create new user**: e-mail, senha forte e
   **Auto Confirm User** marcado. Repita para cada sócio.
2. No **SQL Editor**, libere as contas como administradoras (troque os e-mails):

```sql
insert into public.admins (user_id, nome)
select id, nome
from auth.users
join (values
  ('lahel@exemplo.com', 'Lahel'),
  ('bruno@exemplo.com', 'Bruno'),
  ('kenni@exemplo.com', 'Kenni')
) as s (email, nome) using (email);

select a.nome, u.email from public.admins a join auth.users u on u.id = a.user_id;
```

Para tirar o acesso de alguém: `delete from public.admins where user_id = (select id from auth.users where email = '...');`

### 5. Ligar o site ao projeto
Em **Project Settings → API** (ou **API Keys**), copie:

| Variável | Valor |
|---|---|
| `VITE_SUPABASE_URL` | Project URL, ex.: `https://abcdefgh.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | chave **publishable** (`sb_publishable_...`) ou a **anon** antiga |

- **Render:** serviço `apice-studio` → **Environment** → adicione as duas → **Save** e faça um novo deploy
  (as variáveis entram no build).
- **Local:** copie `.env.example` para `.env` e preencha.

Sem essas variáveis, `/admin` mostra "Plataforma ainda não conectada" e o resto do site funciona normalmente.

### 6. Trazer os dados antigos
Quem já usava a versão que guardava tudo no navegador: entre em `/admin` **no mesmo navegador**,
abra **Configurações** e clique em **Enviar ao banco**. Também dá para usar **Restaurar backup**
com um arquivo `.json` baixado antes.

## Tabelas

| Tabela | Conteúdo |
|---|---|
| `admins` | quem pode usar a plataforma (só se altera pelo painel/SQL do Supabase) |
| `leads` | pedidos de orçamento, por etapa do funil |
| `projetos` | entregas, status, progresso, prazo, valor e responsável |
| `lancamentos` | receitas e despesas |

Cada linha guarda quem criou (`criado_por`) e quando mudou pela última vez (`atualizado_em`).
A função `importar_dados(jsonb)` troca todos os dados numa transação só (restaurar backup,
carregar exemplo, apagar tudo): ou tudo dá certo, ou nada muda.
