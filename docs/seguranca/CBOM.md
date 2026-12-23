# CBOM: site de portfólio da Ápice

Inventário de criptografia (Cryptography Bill of Materials) do site `apice-studio.onrender.com` e dos microsites publicados com ele. Atualizar a cada entrega que mexa em hospedagem, dependências ou dados.

- **Revisado em:** 23/12/2026 (TLS, endereço e back-end da Plataforma `/admin`)
- **Dono:** Lahel
- **Resumo:** o site público não tem login nem guarda dados. A exceção é a Plataforma (`/admin`), da equipe, que tem uma API própria no Render (`servidor/plataforma.ts`) com Postgres, senhas com **Argon2id** e **sessão opaca** (sem JWT). Nenhuma parte usa criptografia assimétrica no código, e isso é verificado no build. A proteção em trânsito é o TLS do Render.

## Onde existe criptografia

| # | Onde | Algoritmo | Biblioteca / quem opera | Resiste a ataque quântico? | Situação |
|---|---|---|---|---|---|
| 1 | HTTPS do navegador até o Render | TLS 1.3, troca de chaves híbrida **X25519MLKEM768**, cifra TLS_AES_256_GCM_SHA384 (verificado com OpenSSL em 23/12/2026); certificado com assinatura clássica | Borda do Render | Troca de chaves: sim. Certificado: não (aguardando certificados PQC das autoridades, fora do escopo do PRD) | Ativo |
| 2 | HSTS, `nosniff`, anti-clickjacking, Permissions-Policy | Não é criptografia: obriga o uso de HTTPS | `render.yaml` e `public/_headers` | — | Ativo |
| 3 | Microsite Mensura: código de acesso aos cursos | SHA-256 no navegador (`crypto.subtle`), em `apps/mensura/src/lib/aluno.ts` | Web Crypto do navegador | Sim (hash simétrico de 256 bits) | Ver "Pontos de atenção" |
| 4 | Integridade das dependências | SHA-512 no `package-lock.json` (campo `integrity`) | npm | Sim | Ativo |
| 5 | Gatilho de deploy no Render | URL secreta (Deploy Hook) guardada como segredo `RENDER_DEPLOY_HOOK_URL` no GitHub Actions, enviada por HTTPS | GitHub e Render | Depende do TLS de GitHub e Render | Ativo |
| 6 | Imagens externas (Brisa Temporadas) | HTTPS do `images.unsplash.com` | Unsplash | Depende do TLS do Unsplash | Ativo |
| 7 | Links para WhatsApp e Airbnb | HTTPS do destino; nenhum dado é enviado pelo site | Meta e Airbnb | Depende dos destinos | Ativo |
| 8 | Senhas da Plataforma `/admin` | **Argon2id** (19 MiB, 2 iterações, 1 linha), formato PHC | `@node-rs/argon2` em `servidor/plataforma.ts` | Sim (função de memória simétrica) | Ativo quando a API estiver no ar |
| 9 | Sessão da Plataforma | Token opaco aleatório de 256 bits (`crypto.randomBytes`), guardado no banco só como SHA-256, válido por 8 h | Node.js (`node:crypto`) | Sim | Ativo quando a API estiver no ar |
| 10 | Navegador → API da Plataforma | HTTPS na borda do Render, a mesma do site (linha 1) | Render | Troca de chaves: a verificar em `apice-plataforma-api.onrender.com` | Ativo quando a API estiver no ar |
| 11 | API → Postgres | Rede privada do Render, sem TLS e sem acesso pela internet | Render | — (não sai da rede do Render) | Ativo quando a API estiver no ar |

Dados guardados no navegador (`localStorage`/`sessionStorage`) pelos demos (Ferrus, Mensura, Support Cell Lab, Vetta, Caeté) são fictícios e não são criptografados, por escolha: não há dado real de cliente. O carrinho da Doceira Jefranciele (`apps/doceira`) guarda só itens e quantidades no `localStorage`; nome, endereço e data digitados no pedido ficam apenas na memória da página e seguem para o WhatsApp por link `https://wa.me`.

## Requisitos do PRD aplicados a este site

| Requisito | Aplica? | Situação neste site |
|---|---|---|
| RF01 HTTPS com troca de chaves híbrida | Sim | **Atendido:** o Render negocia X25519MLKEM768 (verificado com OpenSSL em 23/12/2026) |
| RF02 Borda → origem com PQC | Não | Site estático servido direto pelo Render, sem servidor de origem próprio |
| RF03 SSH administrativo | Não | Não há servidor nosso; o deploy é feito pelo Render |
| RF04 Tráfego interno | Sim (Plataforma) | API → Postgres pela rede privada do Render, sem TLS e sem acesso de fora (`ipAllowList` vazio). Navegador → API por HTTPS na mesma borda do Render do site |
| RF05 Sessões e tokens sem RSA/ECC | Sim | **Atendido:** a Plataforma usa sessão opaca, um token aleatório de 256 bits do qual o banco guarda só o SHA-256 e que expira em 8 h. Nenhum JWT. O teste `src/lib/cripto.test.ts` barra JWT RS256/ES256 e similares |
| RF06 Webhooks assinados | Não | O site não recebe webhooks; só dispara o Deploy Hook |
| RF07 Dados sensíveis em repouso | Sim (Plataforma) | Nomes e contatos de clientes e valores ficam no Postgres do Render, com a criptografia em disco do provedor. Acesso só pela API autenticada |
| RF08 Senhas com Argon2id | Sim | **Atendido:** Argon2id (m=19 MiB, t=2, p=1) em `servidor/plataforma.ts`, conferido no teste `servidor/plataforma.test.ts` |
| RF09 WireGuard da equipe | Não | Não há acesso remoto a servidor deste site |
| RF10 CBOM | Sim | Este documento |
| Crypto agility | Sim | Não há algoritmo no código da aplicação; o TLS é configurado na hospedagem |
| Zero RSA/ECC fixo no código | Sim | Verificado a cada build pelo `npm test` (roda no Render e no GitHub Pages) |

## Verificação do TLS (RF01)

Última verificação: 23/12/2026, OpenSSL 4.1.0, `apice-studio.onrender.com` → TLS 1.3, X25519MLKEM768, TLS_AES_256_GCM_SHA384 (não conferido no painel do Chrome). Para repetir:

1. Abrir `https://apice-studio.onrender.com` no Chrome atualizado.
2. Abrir as Ferramentas do desenvolvedor (F12) → **Privacy and security** (ou **Security**) → **Connection**.
3. Ver o campo de troca de chaves: **X25519MLKEM768** = híbrido pós-quântico ativo. **X25519** = só clássico.
4. Pelo terminal, com OpenSSL 3.5 ou mais novo:
   ```bash
   openssl s_client -connect apice-studio.onrender.com:443 -groups X25519MLKEM768 </dev/null 2>/dev/null | grep -i "group"
   ```

Se aparecer só X25519, o caminho do PRD é colocar o domínio próprio da Ápice atrás da Cloudflare, que negocia X25519MLKEM768 com os navegadores em todos os planos, e manter o Render como origem. Passo a passo e como ligar o selo: [`PQC-site.md`](PQC-site.md).

**Selo "Pós-quântico" no site:** ligado em 23/12/2026 após a verificação em `apice-studio.onrender.com` (`src/lib/pqc.ts`). Ao mudar de hospedagem ou domínio, verificar de novo e atualizar `host` e `verificadoEm`.

## Pontos de atenção

- **Plataforma `/admin`** (23/12/2026): depois do primeiro deploy da API, verificar o TLS de `apice-plataforma-api.onrender.com` como na seção RF01 e registrar aqui. Os leads têm nome e contato de pessoas (LGPD): guardar só o necessário e apagar leads perdidos antigos.

- **Código de acesso do Mensura não é proteção real.** A conferência é feita no navegador, comparando o SHA-256 do código com hashes que estão no próprio JavaScript publicado. Quem abrir o código consegue testar códigos curtos por força bruta ou liberar os cursos editando o `localStorage`. Serve para demonstração. Para vender cursos de verdade, a liberação precisa acontecer em um servidor.
- **Content-Security-Policy em todos os microsites** (07/12/2026): Caeté, Support Cell Lab (site e painel), Mensura, Vetta e Lume Residence. Exceções documentadas: Support Cell Lab permite WebAssembly (`'wasm-unsafe-eval'`) e worker `blob:` para o decodificador Draco dos modelos 3D; Lume Residence permite estilo em atributo (`style-src-attr`) para posicionar pinos e zooms, e mídia `blob:` para o vídeo do tour; Mensura permite os players do YouTube.
- **Certificado TLS continua clássico.** Previsto no PRD como não-objetivo até as autoridades certificadoras emitirem certificados pós-quânticos em escala.

## Como manter

- Toda entrega nova roda `npm test`: o teste `src/lib/cripto.test.ts` falha se aparecer RSA, curva elíptica, JWT assinado com chave assimétrica, `jsonwebtoken`/`jose` ou MD5/SHA-1 em `src/`, `servidor/`, `public/` ou em qualquer `apps/*/src` e `apps/*/public`.
- Ao adicionar um microsite, integração, formulário que envie dados ou mudar de hospedagem, atualizar a tabela "Onde existe criptografia" e a data de revisão.
