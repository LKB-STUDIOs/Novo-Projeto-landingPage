# Criptografia pós-quântica no site da Ápice

O site é estático: a proteção pós-quântica dele é a **troca de chaves híbrida X25519MLKEM768 no HTTPS**, que acontece entre o navegador e a hospedagem. Não há nada a mudar no código para isso; o que fica no código é a trava contra criptografia clássica (`src/lib/cripto.test.ts`) e o selo (`src/lib/pqc.ts`).

## Hoje: Render (`apice-studio.onrender.com`)

O TLS é do Render e não tem configuração de grupos de chave do nosso lado. Ou ele já negocia X25519MLKEM768, ou não negocia.

**Verificar (30 segundos):**

1. Abra `https://apice-studio.onrender.com` no Chrome ou Edge atualizado.
2. F12 → aba **Privacy and security** (em versões antigas, **Security**) → seção **Connection**.
3. Leia a linha da troca de chaves (Key exchange):
   - **X25519MLKEM768** → pós-quântico ativo. Ligue o selo (abaixo).
   - **X25519** → só clássico. O selo fica desligado até o domínio próprio na Cloudflare.

**Ligar o selo:** em `src/lib/pqc.ts`, mude `ativo` para `true` e preencha `host` e `verificadoEm` (AAAA-MM-DD). O teste `src/lib/pqc.test.ts` impede publicar o selo sem esse registro. O selo aparece na seção de segurança da página inicial e no rodapé.

## Futuro: domínio próprio atrás da Cloudflare

É o caminho do PRD para garantir o PQC independentemente da hospedagem. A Cloudflare negocia X25519MLKEM768 com os navegadores em todos os planos, inclusive o gratuito.

1. **Domínio:** registrar (ex.: `lbksystem.com.br` no Registro.br) e apontar os servidores DNS para a Cloudflare.
2. **Render:** no serviço `apice-studio` → Settings → Custom Domains → adicionar o domínio (e o `www`). Anotar o destino CNAME que o Render indicar.
3. **Cloudflare DNS:** criar o CNAME para o destino do Render com o proxy ativado (nuvem laranja).
4. **Cloudflare SSL/TLS:** modo **Full (strict)**; ativar **Always Use HTTPS**; versão mínima **TLS 1.2**, com TLS 1.3 ligado.
5. **Conexão Cloudflare → Render (RF02):** a Cloudflare usa PQC até a origem quando a origem suporta. Como a origem é o Render, isso depende dele; registrar no CBOM o que for verificado.
6. **Verificar de novo** no navegador (passo a passo acima) no domínio novo e ligar o selo com o `host` novo.
7. **Atualizar:** `docs/seguranca/CBOM.md` (linha do HTTPS e data de revisão) e o `README.md` com o endereço novo.

## Por que não há mais nada a configurar no site

- Não há servidor próprio, SSH, banco, login, senhas, sessões nem webhooks recebidos (detalhes no `CBOM.md`).
- Certificado TLS pós-quântico está fora do escopo do PRD até as autoridades certificadoras emitirem em escala.
