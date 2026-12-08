# Auditoria de segurança: google-maps-scraper-kit

- **Repositório:** https://github.com/mahanaicoach/google-maps-scraper-kit
- **Versão analisada:** commit `afd698e` (2026-12-04), único commit do clone (73 arquivos rastreados)
- **Método:** leitura estática, em sandbox isolado. **Nenhum código do kit foi executado.**
- **Licença:** AGPL-3.0 (sem problema para uso próprio ou para listas de clientes)

## Veredito

**Nenhum indício de malware, backdoor, exfiltração de dados ou ofuscação.** O código é Python com biblioteca padrão, legível e comentado.
Há pontos de atenção (seção 3). Os mais relevantes:
1. o kit traz configuração que **executa um script automaticamente** em agentes de IA;
2. o `update.sh` **puxa código novo do GitHub**;
3. o uso viola os **Termos do Google** e envolve **dados pessoais** (LGPD).

Nada disso impede o uso. São decisões suas, e a seção 6 mostra como reduzir o risco.

## 1. O que foi analisado

| Área | Arquivos | Resultado |
|---|---|---|
| Motor local | `engine/*.py` (serve, jobs, browser, cdp, maps, details, website_browser) | Sem execução dinâmica, sem backdoor |
| CLI | `scripts/scrape.py`, `engine.py`, `leads.py`, `scrape.sh`, `update.sh`, `preview_hook.py` | OK, com ressalvas (3.1 e 3.2) |
| Configs de agentes de IA | `.claude/settings.json`, `.codex/hooks.json`, `.gemini/settings.json`, `CLAUDE.md`, `AGENTS.md`, `.claude/commands/*`, `.claude/skills/*` | Sem prompt injection encontrado (3.1) |
| Docker | `Dockerfile`, `docker-compose.yml`, `.dockerignore` | OK |
| CI | `.github/workflows/*`, `.github/live_reviews_check.py` | OK (`contents: read`, sem secrets, sem `pull_request_target`) |
| Dados e assets | `cities.tsv.gz` (168 mil cidades), PNG/WebP, `sponsors.json`, `business-types.json` | Dados inofensivos, sem binário executável |
| Dependências | `requirements-browser.txt` | Só `playwright==1.60.0`, opcional |

**Verificações automáticas**
- Busca por `eval`, `exec`, `pickle`, `marshal`, `base64` usado como payload, `shell=True`, `os.system` e `__import__`: **nada malicioso**. O `base64` só aparece no handshake do WebSocket do `cdp.py`.
- Busca por caracteres Unicode invisíveis ou de direção (bidi) em todo o repositório: **nenhum**.
- Busca por acesso a `.ssh`, cookies do navegador do usuário, chaveiro e variáveis de ambiente fora do esperado: **nenhum**. As variáveis lidas são `SCRAPER_PORT`, `SCRAPER_API_KEY`, `SCRAPER_HEADLESS`, `SCRAPER_BASE_URL` e `CHROME`.
- Todos os `.py` de `engine/` e `scripts/` foram compilados sem erro de sintaxe.
- Arquivos executáveis: só `scripts/*.sh` e `scripts/scrape.py`.

## 2. Para onde o kit se conecta (rede)

| Destino | Quando | Dados enviados |
|---|---|---|
| `google.com/maps` (via Chrome) | Sempre, é o objetivo | Sua busca e coordenadas |
| `nominatim.openstreetmap.org` | Com `--city` | Nome da cidade |
| Sites dos próprios negócios | Para achar e-mail e redes sociais | Só um GET, com proteção contra acesso a IP privado (anti-SSRF) |
| `dns.google` | Só com `--verify-emails` | Domínios dos e-mails |
| `api.github.com` | 1 vez por dia, aviso de nova versão | Nada seu. Desligue com `SCRAPER_NO_UPDATE_CHECK=1` |
| `storage.googleapis.com` | Só se não houver Chrome instalado | Download do Chrome for Testing, com **SHA-256 fixado** no código (arquivo divergente é apagado e não é executado) |
| `raw.githubusercontent.com` | Só ao abrir a interface web, **no navegador** | Lista de patrocinadores |

Não há telemetria nem envio de resultados a terceiros. O código está coerente com o que o README afirma.

**Servidor local**
- Escuta só em `127.0.0.1`.
- Recusa `Host` e `Origin` que não sejam localhost, o que protege contra DNS rebinding e CSRF.
- Usa CSP com nonce.
- Aceita chave de API opcional (`SCRAPER_API_KEY`), comparada com `hmac.compare_digest`.
- `--host 0.0.0.0` só funciona dentro de container.
- No Docker, a porta é publicada só em `127.0.0.1`.

**Boas práticas encontradas**
- Defesa contra injeção de fórmula em CSV (`FORMULA` regex).
- Hash do Chrome verificado.
- `zipfile` com extração segura.
- Container sem root (uid 10001).
- `.env` e `*.csv` no `.gitignore` e no `.dockerignore`.
- Permissões `0700` no diretório de dados.

## 3. Pontos de atenção

### 3.1 Hooks e pré-aprovações para agentes de IA (risco médio, controlável)
`.claude/settings.json`, `.codex/hooks.json` e `.gemini/settings.json` registram um hook que, **depois de cada comando Bash do agente**, roda `python3 scripts/preview_hook.py`.
- Eu li o script. Ele só lê o CSV ou JSON que o `scrape.py` salvou, limpa caracteres de controle e imprime as 10 primeiras linhas. **Não faz rede, não escreve arquivo e engole qualquer erro.**
- O ponto de atenção é o padrão: abrir esta pasta em um agente de IA faz o agente **executar código do repositório** sem você ter lido. Hoje o código é benigno, mas uma atualização futura poderia mudar isso.
- O `settings.json` também **pré-aprova sem perguntar** `python3 scripts/scrape.py:*`, `engine.py start|stop|…`, `docker compose up -d --build` etc. São comandos do próprio kit, mas qualquer mudança no script passa a rodar sem prompt.
- `CLAUDE.md`, `AGENTS.md`, os comandos e o skill dizem ao agente para usar o scraper. Procurei instruções para ignorar regras, exfiltrar dados, instalar pacotes ou usar `curl`/`sudo`: **não encontrei**. O texto manda inclusive recusar uso abusivo.
- **Recomendação:** não abrir a pasta do kit no Claude Code, Codex ou Gemini. Rode os comandos pelo terminal, ou apague `.claude/`, `.codex/` e `.gemini/`.

### 3.2 `scripts/update.sh` puxa código remoto (risco médio, é supply chain)
Ele faz `git fetch` do `master` do GitHub e `git merge` no seu clone. Quem controlar o repositório controla o código que você passa a rodar.
- Também existe um ramo que faz `git reset --hard` para outro commit, quando a história foi reescrita (ele guarda a antiga em `kit-old-history`).
- **Recomendação:** não execute `update.sh`. Se quiser atualizar, clone de novo e releia o diff. Para travar a versão, use o commit `afd698e`.
- O aviso diário de versão em `engine.py` só imprime uma linha e não baixa nada.

### 3.3 Patrocinadores carregados em tempo de execução (risco baixo)
A interface web busca `sponsors.json` em `raw.githubusercontent.com/.../master`. O dono do repo pode mudar nomes, textos e links sem você atualizar nada.
- Os dados são renderizados como **texto**, só com links `https`, sob CSP com nonce. Não executam script.
- O pior caso é um link de afiliado ou golpe na interface. Não use a interface web ou ignore o box. O CLI não usa isso.
- O README tem links de afiliado e código de desconto (publicidade paga), o que não é um problema técnico.

### 3.4 Chrome: `--no-sandbox` e anti-detecção (risco baixo, mas relevante)
- O kit usa `--no-sandbox` **só como fallback**: quando roda como root ou em container, ou quando o Chrome diz "No usable sandbox". Num PC normal com Chrome comum, o sandbox continua ligado.
- O Chrome é aberto com `--disable-blink-features=AutomationControlled` e com cookies de consentimento fixos (`CONSENT`, `SOCS`) para pular a tela do Google. Isso é **evasão de detecção de bot**, o que é um tema de Termos de Uso e não de malware.
- O Chrome roda com perfil temporário (`--user-data-dir`), então **não usa o seu perfil nem suas senhas**.

### 3.5 Sem autenticação por padrão (risco baixo)
Sem `SCRAPER_API_KEY`, qualquer processo da sua máquina pode usar a API local. Para uso pessoal é aceitável. Se quiser, defina uma chave no `.env`.

### 3.6 Histórico com um único commit (limitação da auditoria)
O clone tem 1 commit (`Merge pull request #75`), então **não foi possível auditar o histórico**, só o estado atual. O `update.sh` cita um commit raiz antigo (`fa805c6`), o que indica que a história foi reescrita. É um padrão comum em kits publicados, mas impede ver o que existiu antes.

### 3.7 Questões legais (não técnicas)
- Raspar o Google Maps **viola os Termos de Serviço do Google**. Riscos práticos: bloqueio temporário do seu IP e CAPTCHA. O README admite o limite de ~120 resultados por busca e o risco de rate limit.
- Telefone, e-mail e Instagram de empresas, principalmente de MEI e pequenos negócios, podem ser **dados pessoais pela LGPD**. Use para contato comercial legítimo, ofereça opção de saída e não revenda a lista.

## 4. O que NÃO foi verificado

- Não executei nenhum teste nem o kit (o auditor automático bloqueou a execução, e é o certo antes de aprovar).
- Não li linha a linha `engine/details.py`, os arquivos `test_*.py`, `docs/*` e o corpo completo de `SKILL.md`. Fiz busca por padrões perigosos e li os trechos de rede e execução.
- Não auditei o Chrome for Testing nem o `playwright` (dependências externas, opcionais).
- O hash do Chrome está no mesmo repositório. Se o repositório for comprometido, hash e URL mudam juntos.
- Não é possível provar a ausência de bug. Esta auditoria cobre indícios de código malicioso e práticas inseguras evidentes.

## 5. Dúvidas que dependem de você

1. O repositório `mahanaicoach` é **seu**, ou de terceiros? Isso muda a confiança no `update.sh` e no `sponsors.json`.
2. Você roda em **Windows, macOS ou Linux**? O kit usa PowerShell no Windows apenas para identificar o processo do motor.
3. Você aceita o risco dos Termos do Google e da LGPD descritos em 3.7?
4. Prefere rodar **direto com Python** ou **em Docker**? O Docker isola melhor o Chrome, mas exige instalar o Docker.

## 6. Plano para rodar no seu PC com segurança

1. Clone o repositório e confira o commit: `git rev-parse HEAD` deve começar com `afd698e`.
2. **Apague** `.claude/`, `.codex/` e `.gemini/` (ou não abra a pasta em agentes de IA).
3. **Não rode** `scripts/update.sh`.
4. Opcional: crie um `.env` com `SCRAPER_NO_UPDATE_CHECK=1` e uma `SCRAPER_API_KEY` própria.
5. Se não tiver Chrome, o kit baixa o Chrome for Testing (~100 MB, hash verificado).
6. Rode o motor e o `scrape.py` com a sua cidade e o tipo de negócio.
7. Converta o CSV em Excel com `csv_para_excel.py` (já corrigido para nunca transformar texto da internet em fórmula).
8. Comece com uma busca pequena (`--depth 1`, sem `--deep-scan`) para evitar bloqueio de IP.

## Conclusão

**Seguro para uso pessoal, com as ressalvas acima.** O que mais pesa é a política (Termos do Google e LGPD) e a confiança no que vem do GitHub (`update.sh`, `sponsors.json`, hooks de agentes). Não é malware.
Se você responder às dúvidas da seção 5, eu monto os comandos exatos para o seu PC.
