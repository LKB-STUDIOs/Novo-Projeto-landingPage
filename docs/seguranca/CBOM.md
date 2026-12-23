# CBOM: site de portfólio da Ápice

Inventário de criptografia (Cryptography Bill of Materials) do site `apice-studio.onrender.com` e dos microsites publicados com ele. Atualizar a cada entrega que mexa em hospedagem, dependências ou dados.

- **Revisado em:** 23/12/2026
- **Dono:** Lahel
- **Resumo:** o site público não tem back-end nem coleta dados. A exceção é a Plataforma (`/admin`), da equipe: login e banco Postgres no **Supabase**, com acesso protegido por RLS. O código da aplicação não usa criptografia assimétrica, e isso é verificado no build; a criptografia do login e do banco é operada pelo Supabase (linhas 8 a 10).

## Onde existe criptografia

| # | Onde | Algoritmo | Biblioteca / quem opera | Resiste a ataque quântico? | Situação |
|---|---|---|---|---|---|
| 1 | HTTPS do navegador até o Render | TLS 1.3, troca de chaves híbrida **X25519MLKEM768**, cifra AES_128_GCM (verificado no Chrome em 07/12/2026); certificado emitido por WE1, com assinatura clássica | Borda do Render | Troca de chaves: sim. Certificado: não (aguardando certificados PQC das autoridades, fora do escopo do PRD) | Ativo |
| 2 | HSTS, `nosniff`, anti-clickjacking, Permissions-Policy | Não é criptografia: obriga o uso de HTTPS | `render.yaml` e `public/_headers` | — | Ativo |
| 3 | Microsite Mensura: código de acesso aos cursos | SHA-256 no navegador (`crypto.subtle`), em `apps/mensura/src/lib/aluno.ts` | Web Crypto do navegador | Sim (hash simétrico de 256 bits) | Ver "Pontos de atenção" |
| 4 | Integridade das dependências | SHA-512 no `package-lock.json` (campo `integrity`) | npm | Sim | Ativo |
| 5 | Gatilho de deploy no Render | URL secreta (Deploy Hook) guardada como segredo `RENDER_DEPLOY_HOOK_URL` no GitHub Actions, enviada por HTTPS | GitHub e Render | Depende do TLS de GitHub e Render | Ativo |
| 6 | Imagens externas (Brisa Temporadas) | HTTPS do `images.unsplash.com` | Unsplash | Depende do TLS do Unsplash | Ativo |
| 7 | Links para WhatsApp e Airbnb | HTTPS do destino; nenhum dado é enviado pelo site | Meta e Airbnb | Depende dos destinos | Ativo |
| 8 | Plataforma `/admin` → Supabase (API e login) | HTTPS até `<projeto>.supabase.co`; troca de chaves **não verificada** | Supabase | A verificar (ver "Pontos de atenção") | Ativo quando configurado |
| 9 | Sessão da Plataforma | JWT do Supabase Auth, guardado no `sessionStorage`. Algoritmo de assinatura escolhido no painel do Supabase: **deve ser HS256 (HMAC-SHA256)** | Supabase Auth | Sim, se HS256. Não, se ES256/RS256 | Configurar ao criar o projeto (`supabase/LEIA-ME.md`) |
| 10 | Senhas dos sócios e dados da Plataforma | Senhas com **bcrypt** (padrão do Supabase Auth); banco com criptografia em disco AES-256 | Supabase | Sim (simétricos), mas bcrypt não é o Argon2id do RF08 | Exceção registrada |

Dados guardados no navegador (`localStorage`/`sessionStorage`) pelos demos (Ferrus, Mensura, Support Cell Lab, Vetta, Caeté) são fictícios e não são criptografados, por escolha: não há dado real de cliente. O carrinho da Doceira Jefranciele (`apps/doceira`) guarda só itens e quantidades no `localStorage`; nome, endereço e data digitados no pedido ficam apenas na memória da página e seguem para o WhatsApp por link `https://wa.me`.

## Requisitos do PRD aplicados a este site

| Requisito | Aplica? | Situação neste site |
|---|---|---|
| RF01 HTTPS com troca de chaves híbrida | Sim | **Atendido:** o Render negocia X25519MLKEM768 com o Chrome (verificado em 07/12/2026) |
| RF02 Borda → origem com PQC | Não | Site estático servido direto pelo Render, sem servidor de origem próprio |
| RF03 SSH administrativo | Não | Não há servidor nosso; o deploy é feito pelo Render |
| RF04 Tráfego interno | Sim (Plataforma) | Navegador → Supabase por HTTPS; a troca de chaves híbrida do `supabase.co` ainda não foi verificada |
| RF05 Sessões e tokens sem RSA/ECC | Sim | Site público: nenhum token. Plataforma: JWT do Supabase, que precisa estar com chave de assinatura **HS256** no painel (projetos novos podem vir com ES256). O teste `src/lib/cripto.test.ts` barra RS256/ES256 no código |
| RF06 Webhooks assinados | Não | O site não recebe webhooks; só dispara o Deploy Hook |
| RF07 Dados sensíveis em repouso | Sim (Plataforma) | Nomes e contatos de clientes e valores ficam no Postgres do Supabase, com criptografia em disco do provedor e acesso só por RLS |
| RF08 Senhas com Argon2id | Sim (Plataforma) | **Exceção:** o Supabase Auth usa bcrypt e não permite trocar. Mitigação: cadastro público desligado, senhas fortes, só 3 contas |
| RF09 WireGuard da equipe | Não | Não há acesso remoto a servidor deste site |
| RF10 CBOM | Sim | Este documento |
| Crypto agility | Sim | Não há algoritmo no código da aplicação; o TLS é configurado na hospedagem |
| Zero RSA/ECC fixo no código | Sim | Verificado a cada build pelo `npm test` (roda no Render e no GitHub Pages) |

## Verificação do TLS (RF01)

Última verificação: 07/12/2026, Chrome, `lbk-studio.onrender.com` → TLS 1.3, X25519MLKEM768, AES_128_GCM. O site mudou para `apice-studio.onrender.com` em 23/12/2026 e o endereço novo ainda não foi verificado. Para verificar:

1. Abrir `https://apice-studio.onrender.com` no Chrome atualizado.
2. Abrir as Ferramentas do desenvolvedor (F12) → **Privacy and security** (ou **Security**) → **Connection**.
3. Ver o campo de troca de chaves: **X25519MLKEM768** = híbrido pós-quântico ativo. **X25519** = só clássico.
4. Pelo terminal, com OpenSSL 3.5 ou mais novo:
   ```bash
   openssl s_client -connect apice-studio.onrender.com:443 -groups X25519MLKEM768 </dev/null 2>/dev/null | grep -i "group"
   ```

Se aparecer só X25519, o caminho do PRD é colocar o domínio próprio da Ápice atrás da Cloudflare, que negocia X25519MLKEM768 com os navegadores em todos os planos, e manter o Render como origem. Passo a passo e como ligar o selo: [`PQC-site.md`](PQC-site.md).

**Selo "Pós-quântico" no site:** desligado desde 23/12/2026, na troca para `apice-studio.onrender.com` (`src/lib/pqc.ts`). Tinha sido ligado em 07/12/2026, verificado no endereço antigo. Ao mudar de hospedagem ou domínio, verificar de novo e atualizar `host` e `verificadoEm`.

## Pontos de atenção

- **Plataforma `/admin` no Supabase** (23/12/2026). Antes de usar com dados reais:
  1. **Chave de assinatura do JWT em HS256.** Em *Project Settings → JWT Keys*, a chave em uso deve ser a de segredo compartilhado (HS256). Se o projeto vier com ECC (P-256/ES256) ou RSA, crie uma chave HS256 e faça a rotação para ela.
  2. **Verificar o TLS do `supabase.co`** como na seção RF01 (`openssl s_client -connect <projeto>.supabase.co:443 -groups X25519MLKEM768`) e registrar aqui o resultado.
  3. **Dados pessoais (LGPD):** os leads têm nome e contato de pessoas. Guardar só o necessário e apagar leads perdidos antigos.

- **Código de acesso do Mensura não é proteção real.** A conferência é feita no navegador, comparando o SHA-256 do código com hashes que estão no próprio JavaScript publicado. Quem abrir o código consegue testar códigos curtos por força bruta ou liberar os cursos editando o `localStorage`. Serve para demonstração. Para vender cursos de verdade, a liberação precisa acontecer em um servidor.
- **Content-Security-Policy em todos os microsites** (07/12/2026): Caeté, Support Cell Lab (site e painel), Mensura, Vetta e Lume Residence. Exceções documentadas: Support Cell Lab permite WebAssembly (`'wasm-unsafe-eval'`) e worker `blob:` para o decodificador Draco dos modelos 3D; Lume Residence permite estilo em atributo (`style-src-attr`) para posicionar pinos e zooms, e mídia `blob:` para o vídeo do tour; Mensura permite os players do YouTube.
- **Certificado TLS continua clássico.** Previsto no PRD como não-objetivo até as autoridades certificadoras emitirem certificados pós-quânticos em escala.

## Como manter

- Toda entrega nova roda `npm test`: o teste `src/lib/cripto.test.ts` falha se aparecer RSA, curva elíptica, JWT assinado com chave assimétrica, `jsonwebtoken`/`jose` ou MD5/SHA-1 em `src/`, `public/` ou em qualquer `apps/*/src` e `apps/*/public`.
- Ao adicionar um microsite, integração, formulário que envie dados ou mudar de hospedagem, atualizar a tabela "Onde existe criptografia" e a data de revisão.
- Mudanças no banco da Plataforma entram como nova migração em `supabase/migrations/`, sempre com RLS ligado em tabela nova.
