# Ápice Outliers

Encontra os vídeos com pelo menos 5x a mediana de visualizações do próprio canal.

## Como usar

Dê dois cliques em `iniciar.bat`. A tela abre em http://127.0.0.1:8790.

| Plataforma | Como |
|---|---|
| YouTube | Link do canal. Vídeos longos e Shorts têm medianas separadas. |
| TikTok | Link do perfil. |
| Instagram Reels | Aba "Colar números" (a coleta automática do yt-dlp está quebrada). |

## Regra

Mediana dos últimos N vídeos de cada formato (padrão: 100). É outlier quem tem
`visualizações >= multiplicador x mediana`. Vídeos recém-publicados ainda estão
acumulando visualizações e entram na conta do mesmo jeito.

## Se parar de funcionar

As plataformas mudam com frequência. Atualize o coletor:

    .venv\Scripts\python -m pip install -U yt-dlp

`coleta.py` tem duas correções locais para o yt-dlp 2026.12.12: visualizações dos
Shorts e dos vídeos em colaboração. Shorts não trazem data.

## Testes

    .venv\Scripts\python -m unittest

## Projeto

Ferramenta local da Ápice (Python + HTML/CSS/JS, sem build). Precisa rodar na
máquina de quem usa: o site publicado é estático e não executa a coleta, por isso
este app não entra no `scripts/postbuild.mjs`.

`src/` é a interface (identidade Ápice; fontes Saira, Sora e JetBrains Mono, licença OFL).
