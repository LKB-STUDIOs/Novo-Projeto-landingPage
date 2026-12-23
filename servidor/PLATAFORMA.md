# Plataforma Ápice (/admin): back-end no Render

A área `/admin` guarda leads, projetos e financeiro num **Postgres no Render**, com login próprio.
Os três sócios veem os mesmos dados, de qualquer computador.

```
site estático (apice-studio)  ──HTTPS──▶  API (apice-plataforma-api)  ──rede interna──▶  Postgres (apice-plataforma-db)
```

## Segurança (padrão LBK-PQC, `docs/seguranca/CBOM.md`)

- **Senhas com Argon2id** (19 MiB, 2 iterações): a senha nunca é guardada nem aparece em log.
- **Sessão opaca, sem JWT:** o navegador recebe um token aleatório de 256 bits e o banco guarda só o
  SHA-256 dele. A sessão dura 8 horas e termina ao fechar o navegador.
- **Sem cadastro aberto:** só entram os e-mails da variável `ADMIN_CONTAS`. Cada sócio cria a própria
  senha no **Primeiro acesso**, com o código de convite.
- **Só o site chama a API** (CORS). O login bloqueia por tempo crescente a partir da 5ª tentativa errada.
- **O banco não tem acesso pela internet:** só a API alcança o banco, pela rede interna do Render.
- **Trocar a senha** desconecta os outros computadores em que a pessoa estava conectada.

## Vendas

A aba **Vendas** guarda no banco a última planilha publicada (tabela `vendas`), e quem publica por último vale.
Vão para o servidor **todas as colunas** das abas com vendas: não use planilha com CPF ou dado que a equipe
não precise ver. "Remover para todos" apaga a planilha do banco.

## Colocar no ar (uma vez só)

1. **Aplicar o Blueprint.** No Render: **Blueprints** → o Blueprint deste repositório → **Manual Sync**.
   Isso cria o serviço `apice-plataforma-api` e o banco `apice-plataforma-db` (veja `render.yaml`).
   O banco fica no plano **free (gratuito, expira em 30 dias), que é pago**: o gratuito do Render apaga o banco depois de 30 dias.
2. **Informar os sócios.** Quando o Render pedir `ADMIN_CONTAS`, preencha com os e-mails e nomes, assim:
   `lahel@exemplo.com:Lahel, bruno@exemplo.com:Bruno, kenni@exemplo.com:Kenni`
3. **Conferir o endereço da API.** Abra `apice-plataforma-api` no painel. O endereço precisa ser
   `https://apice-plataforma-api.onrender.com`. Se o Render der outro, corrija `VITE_API_URL` no site
   `apice-studio` (**Environment**) e faça um novo deploy dele.
4. **Testar.** Abra `https://apice-plataforma-api.onrender.com/api/saude`. Tem que aparecer `{"ok":true}`.
5. **Pegar o código de convite.** Em `apice-plataforma-api` → **Environment**, copie `CODIGO_CONVITE`
   (o Render gerou sozinho) e mande para os sócios por um canal seguro.
6. **Primeiro acesso de cada sócio.** Em `/admin` → **Primeiro acesso? Criar minha senha**: e-mail,
   código de convite e uma senha com 10 caracteres ou mais.
7. **(Recomendado) Desligar o convite.** Depois que os três criarem a senha, apague `CODIGO_CONVITE`
   do Environment. Sem o código, o primeiro acesso fica desligado.

## Dia a dia

| Quero… | Como |
|---|---|
| Dar acesso a alguém | Acrescente `email:Nome` em `ADMIN_CONTAS`. A pessoa faz o primeiro acesso, com `CODIGO_CONVITE` ligado. |
| Tirar o acesso de alguém | Tire o e-mail de `ADMIN_CONTAS`. Ao reiniciar, a conta é desativada e desconectada. |
| Alguém esqueceu a senha | Defina `REDEFINIR_SENHA=email@...` e salve. Depois que a pessoa refizer o primeiro acesso, **apague a variável**, senão a senha é apagada de novo a cada reinício. |
| Trazer dados da versão antiga (salvos no navegador) | No mesmo navegador: `/admin` → **Configurações** → **Enviar ao banco**. |
| Backup | **Configurações → Baixar backup**. O Render também guarda cópias do banco nos planos pagos. |

Mudar uma variável no Render reinicia a API, e as mudanças valem a partir daí.

**Plano gratuito da API:** sem uso por uns 15 minutos, o serviço dorme. A primeira chamada depois disso
leva até 1 minuto, e a tela avisa "o servidor está acordando". Um plano pago tira essa espera.

## Rodar no computador

```bash
cp servidor/.env.example servidor/.env   # preencha DATABASE_URL, ORIGENS_SITE=http://localhost:5173, ADMIN_CONTAS e CODIGO_CONVITE
npm run plataforma                       # API em http://localhost:8789
```

No `.env` da raiz (site): `VITE_API_URL=http://localhost:8789`, e depois `npm run dev`.

**Testes com banco:** `TESTE_DATABASE_URL=postgres://... npm test`. Esse banco é **apagado** a cada
execução, então nunca use o de produção. Sem a variável, só rodam os testes que não precisam de banco.

## Arquivos

| Arquivo | Para quê |
|---|---|
| `servidor/plataforma.ts` | a API: login, sessão, primeiro acesso e dados |
| `servidor/migracoes/*.sql` | tabelas. Aplicadas sozinhas ao iniciar, uma vez cada. Para mudar o banco, crie um arquivo novo (`002_...sql`) e não edite os antigos |
| `src/pages/admin/api.ts`, `acesso.ts`, `banco.ts` | o lado do site |
| `src/pages/admin/dados.ts` | validação usada pelos dois lados |
