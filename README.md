# Ápice: site e microsites

Site da **Ápice** (Lahel, Bruno e Kenni) em **React 19 + Vite 8 + TypeScript**, com animações em **GSAP**, **Motion** e **Three.js** (React Three Fiber).

## Rodar

```bash
npm ci           # instala exatamente as versões do package-lock
npm run dev      # http://localhost:5173
npm test         # testes
npm run build    # gera a pasta dist/
npm run preview  # testa o build localmente
```

Requer Node 20.19 ou mais recente.

## Páginas

| Rota | O que é |
|---|---|
| `/` | Portfólio: cena 3D guiada pela rolagem, serviços, processo, nichos, projetos, segurança, equipe e contato |
| `/projetos/ferrus` | **Ferrus OS**: demonstração do sistema de gestão industrial com 13 módulos (dados fictícios, salvos só no navegador) |
| `/admin` | **Plataforma Ápice**: área interna da equipe (botão "Admin" no cabeçalho): painel, leads em quadro por etapa, projetos com prazo e responsável, financeiro e backup. Veja abaixo |
| `/projetos/brisa` | **Brisa Temporadas**: vitrine de imóveis com reserva no Airbnb |
| `/doceira/` | **Doceira Jefranciele**: loja de bolos, kits, doces e salgados com cena 3D guiada pela rolagem e carrinho que fecha no WhatsApp (microsite em `apps/doceira`) |
| `/vetta/` | **Vetta**: sistema de gestão para varejo de calçados e moda (microsite em `apps/vetta`, veja abaixo) |
| `/casa-beulah-park/` | **Lume Residence**: página estática de um imóvel, com tour em vídeo que acompanha a rolagem e detalhes de cada ambiente (arquivos em `public/casa-beulah-park/`) |

Cada página é baixada só quando o visitante abre. O Three.js (a parte mais pesada) carrega depois que a página já apareceu.

## Estrutura

```
src/main.tsx              rotas
src/pages/Home.tsx        página principal + coreografia de scroll (GSAP ScrollTrigger)
src/pages/home.css        visual da página principal
src/sections/             seções da página principal
src/components/           nav, preloader, botões magnéticos, WhatsApp flutuante…
src/three/                cena 3D (partículas que mudam de forma, formas flutuantes)
src/lib/contato.ts        número do WhatsApp e montagem segura dos links
src/pages/ferrus/         Ferrus OS (veja abaixo)
src/pages/brisa/          Brisa Temporadas (imóveis em imoveis.ts)
public/equipe/            fotos da equipe: lahel.jpg, bruno.jpg, kenni.jpg (veja LEIA-ME.txt)
```

**Trocar o WhatsApp:** edite `src/lib/contato.ts`. Todos os botões usam esse arquivo.
**Trocar imóveis da Brisa:** edite `src/pages/brisa/imoveis.ts` e, no campo `airbnb`, cole o link do anúncio real.

### Plataforma Ápice (`src/pages/admin/`)

Área administrativa do estúdio, aberta pelo botão **Admin** no cabeçalho da página inicial.

- **Primeiro acesso:** quem abrir `/admin` num navegador sem acesso criado define o e-mail e a senha do administrador.
- **Painel:** leads em aberto, valor em negociação, conversão, projetos ativos e atrasados, resultado do mês, gráfico de 6 meses e próximos prazos.
- **Leads:** quadro por etapa (novo → em contato → proposta → fechado/perdido); lead fechado vira projeto com um clique.
- **Projetos:** status, progresso, prazo, valor e responsável (Lahel, Bruno, Kenni).
- **Financeiro:** receitas e despesas por mês.
- **Vendas:** transforma uma planilha de vendas bagunçada (`.xlsx` ou `.csv`) em painel. No Chrome e no Edge, "Ligar planilha" relê o arquivo sempre que ele é salvo. A planilha é lida no navegador; só vai para o servidor se a plataforma compartilhada estiver ligada (`servidor/PLATAFORMA.md`). Código em `src/pages/admin/vendas/`.
- **Revisor:** confere se o começo do vídeo (primeiros 30 s) cumpre o que o título promete. Compara palavras, sem IA; há um botão que copia o pedido para revisar o sentido no Claude. Nada do que se cola ali é salvo.
- **Vídeos:** escolhe um vídeo de uma pasta do Google Drive e envia ao YouTube já com título e data de publicação (veja abaixo).
- **Configurações:** baixar e restaurar backup (JSON), trocar senha, apagar dados.

#### Vídeos (Drive → YouTube)

O envio é feito pelo próprio navegador: o arquivo é lido do Drive em pedaços e repassado ao YouTube como privado, com a data de publicação. A aba precisa ficar aberta até terminar, e o acesso ao Google vale cerca de 1 hora.

Configuração (uma vez):

1. No [Google Cloud](https://console.cloud.google.com/), crie um projeto e ative **Google Drive API** e **YouTube Data API v3**.
2. Configure a tela de consentimento OAuth e adicione as contas da equipe como usuários de teste.
3. Crie um ID de cliente OAuth do tipo **Aplicativo da Web** com o URI de redirecionamento `https://SEU-DOMINIO/admin/videos` (para testar: `http://localhost:5173/admin/videos`).
4. Coloque o ID em `VITE_GOOGLE_CLIENT_ID` (`.env.local` ou variável do deploy) e gere o site de novo.

A API do YouTube tem cota diária de envios por projeto.

**Limite importante:** o site é estático, sem servidor. Os dados ficam só no navegador de quem usa (localStorage) e não são compartilhados entre computadores, a não ser pelo backup. A senha (guardada como hash PBKDF2, nunca em texto) protege os dados daquele navegador, mas não é login de servidor. Para uso por toda a equipe com dados compartilhados, o próximo passo é um back-end com banco de dados e autenticação.

| Arquivo | Para quê |
|---|---|
| `Admin.tsx` | telas |
| `Revisor.tsx`, `abertura.ts` | tela e regras do revisor de abertura |
| `dados.ts` | tipos, validação, indicadores, dados de exemplo |
| `acesso.ts` | criação de acesso, login e sessão (8 h) |
| `admin.css` | visual |

### Ferrus OS (`src/pages/ferrus/`)

Painel de gestão industrial de uma empresa fictícia (Metalúrgica Aurora, 3 unidades). Cada módulo tem endereço próprio: `/projetos/ferrus/<módulo>`.

| Módulo | O que mostra |
|---|---|
| Visão geral | Faturamento x meta, OEE por unidade, eventos ao vivo, saúde das áreas, alertas, plano de ação |
| Produção | OEE, status das 28 máquinas, apontamento de produção, registros com busca e exportação CSV |
| Qualidade | Carta de controle (CEP) com Cp/Cpk, Pareto, quadro de NCs, reclamações de clientes pelo 8D |
| Engenharia | Projetos PPAP (fases APQP e 18 elementos), mudanças de engenharia, estrutura de produto com custo |
| Manutenção | MTBF/MTTR, ordens de serviço, mapa de calor de paradas, preventiva de moldes |
| Compras | Gasto x orçamento, aprovação de requisições, pedidos, avaliação de fornecedores (IQF) |
| Logística | Expedição por etapas, OTD, posição de estoque com mínimo e máximo |
| Metrologia e Laboratório | Calibração de instrumentos, estudos de MSA, ensaios comparados com a especificação |
| Ambiental | Água, energia, emissões, resíduos, licenças |
| Segurança do trabalho | Dias sem acidente, pirâmide de Bird, ocorrências, treinamentos NR |
| TI | Chamados com SLA, inventário, conformidade ISO 27001, disponibilidade dos serviços |
| Usuários e acesso | Liberação de cadastros, matriz de permissões por perfil, auditoria |

Também tem busca rápida (Ctrl+K ou ⌘K), filtro por unidade, notificações, tema claro e escuro, e funciona no celular.

| Arquivo | Para quê |
|---|---|
| `dados.ts` | gera os dados fictícios (semente fixa: todo visitante vê os mesmos números) |
| `nucleo.ts` | datas, formatação, CSV |
| `graficos.tsx` | gráficos em SVG puro, sem biblioteca |
| `ui.tsx` | componentes (indicador, tabela, quadro kanban, abas, janela) |
| `modulos/` | uma tela por área |
| `ferrus.css` | visual, com as cores do tema em variáveis no começo do arquivo |

As alterações feitas na demonstração ficam só no navegador de quem abre e voltam ao padrão no dia seguinte, ou pelo botão "Restaurar dados" no rodapé.

### Lume Residence (Beulah Park) (`public/casa-beulah-park/`)

Página estática (HTML, CSS e JS próprios, fora do app React). GSAP e fontes ficam no próprio site, sem CDN. O tour é o vídeo `tour-ai.mp4` (1920×1080, 30 fps; `tour-ai-720.mp4` para celular) controlado pela rolagem. Tem `noindex` enquanto estiver em rascunho.
**Antes de publicar:** troque o WhatsApp (`CONFIG.whatsapp` em `casa.js`) e confira os textos dos itens em `ROOMS`.

## Segurança

**Criptografia pós-quântica (padrão LBK-PQC):** inventário em [`docs/seguranca/CBOM.md`](docs/seguranca/CBOM.md). O teste `src/lib/cripto.test.ts` roda em todo build e falha se aparecer RSA, curva elíptica, JWT com chave assimétrica ou MD5/SHA-1 no código do site ou dos microsites.

O site não tem back-end, login real nem formulário que envie dados. O formulário de contato só monta a mensagem e abre o WhatsApp.

- **Content-Security-Policy** restrita, injetada no build: só scripts, estilos e fontes do próprio site, sem `eval`, sem scripts inline, sem iframes.
- **Cabeçalhos HTTP** prontos em `public/_headers` (Netlify e Cloudflare Pages) e `vercel.json`: HSTS, anti-clickjacking, `nosniff`, Permissions-Policy.
- **Fontes hospedadas no próprio site**: nenhuma chamada ao Google Fonts, o que é melhor para a LGPD e para a velocidade.
- **Links externos** com `rel="noopener noreferrer"`. A mensagem do WhatsApp passa por limpeza: remove caracteres invisíveis e limita o tamanho.
- **Exportação CSV do Ferrus** protegida contra injeção de fórmulas no Excel.
- **Dependências**: versões fixas no `package-lock.json`, instaladas só se publicadas há pelo menos uma semana (proteção contra pacotes comprometidos). `npm audit --omit=dev` roda no deploy.
  - Aviso conhecido: o `picomatch`, usado só pelas ferramentas de build, tem um alerta de lentidão (ReDoS) ainda sem correção publicada. Ele não vai para o site.

O GitHub Pages não permite configurar cabeçalhos HTTP. Para ter HSTS e anti-clickjacking de verdade, publique na **Vercel**, **Netlify** ou **Cloudflare Pages**: os arquivos já estão prontos.

## Publicação

- **GitHub Pages**: em Settings → Pages, escolha **Source: GitHub Actions**. A cada push na `main`, o workflow testa, gera e publica.
- **Render** (recomendado): New → **Blueprint** → escolha este repositório → **Apply**. O `render.yaml` já configura o build, as rotas e os cabeçalhos de segurança.
- **Vercel, Netlify ou Cloudflare**: importe o repositório, use o comando `npm run build` e a pasta `dist`. Sem `BASE_PATH`, o site fica na raiz do domínio.

## Direitos autorais

© Ápice. Todos os direitos reservados. O código está público para consulta e portfólio; copiar, modificar, redistribuir ou usar comercialmente exige autorização por escrito. Veja `LICENSE`.

## Microsites com build próprio

Projetos completos que têm o próprio `package.json` ficam em `apps/` e são gerados dentro do `dist/` pelo `scripts/postbuild.mjs`:

| Pasta | Publicado em |
| --- | --- |
| `apps/support-cell-lab` | `/support-cell-lab/` |
| `apps/caete` | `/caete/` |
| `apps/mensura` | `/mensura/` |
| `apps/vetta` | `/vetta/` |
| `apps/doceira` | `/doceira/` |

Para trabalhar em um deles: `cd apps/support-cell-lab && npm install && npm run dev`.

### Caeté Engenharia Ambiental (`apps/caete`)

Portfólio de uma consultoria de licenciamento ambiental (empresa, clientes e números **fictícios**). React 19 + Vite + Tailwind 4, GSAP (ScrollTrigger e SplitText), Motion e Lenis. Fontes: Work Sans, Fraunces e IBM Plex Mono.

- **Vídeo de fundo do hero:** `public/media/hero.mp4` (18 s, 1280×720, sem áudio, ~4 MB) e `hero-poster.jpg`. Imagem de mata em vale do Pixabay (Pixabay Content License, uso livre), cortada com *crossfade* de 2 s para o loop não dar salto. Para trocar, substitua os dois arquivos mantendo os nomes.
- **Textos, clientes e cases:** `src/lib/data.ts`.
- **WhatsApp do formulário:** constante `WHATSAPP` em `src/components/Contato.tsx` (hoje é um número fictício).

### Vetta · Gestão para varejo (`apps/vetta`)

ERP de varejo de calçados e moda (rede fictícia **Passo Leve**, 3 lojas). React 19 + Vite, sem back-end e sem bibliotecas de gráfico. Rotas pelo `#` (`#/pdv`, `#/financeiro/dre`…). Os dados são gerados a partir da data de hoje e salvos só no navegador; “Restaurar dados” em Configurações volta ao início.

| Módulo | O que faz |
| --- | --- |
| Página inicial | Resumo financeiro, compromissos do dia, pendências a pagar e receber, saldo de contas, calendário financeiro, DRE, vendas de 30 dias, mais vendidos e alertas |
| Assistente IA | Perguntas em português (“produtos sem venda há 90 dias com estoque acima de 10”) com resposta, tabela e atalhos. Ajuste de preço pedido em texto só vale depois de confirmar |
| Caixa (PDV) | Busca por nome, referência ou EAN, grade cor × tamanho com estoque das outras lojas, desconto, vários pagamentos (dinheiro com troco, Pix, débito, crédito parcelado, crediário com limite e bloqueio, vale-troca), NFC-e e cupom para impressão. Atalhos F2, F4 e F9 |
| Produtos e estoque | Catálogo, grade por loja, ajuste de inventário, transferência entre lojas com NF-e, peças com defeito |
| Compras | Sugestão por curva ABC, giro, cobertura e mínimo/máximo; pedidos por fornecedor com a quantidade distribuída pela grade; recebimento gera estoque e contas a pagar |
| Clientes e crediário | Cadastro com validação de CPF, limite, parcelas com multa e juros, inadimplência por faixa, aniversariantes |
| Financeiro | Contas a pagar e receber, fluxo de caixa projetado, DRE gerencial, extrato por conta |
| Trocas e devoluções | Troca pelo número da venda, vale-troca, cancelamento de venda do dia |
| Fiscal | NF-e e NFC-e, simulação de queda da SEFAZ (contingência) e transmissão das pendentes |
| Vendas digitais | Pedidos de loja virtual, marketplaces e catálogo social em quadro; faturar, expedir e entregar; catálogo publicado; link de pagamento e Pix |
| Relatórios | Vendas por loja, categoria e pagamento; ano x ano; vendedores e comissão; curva ABC; exportação CSV |

| Arquivo | Para quê |
| --- | --- |
| `src/lib/semente.ts` | gera os dados fictícios (catálogo, clientes, 4 meses de vendas, financeiro) |
| `src/lib/acoes.ts` | todas as operações (venda, troca, compra, baixa…) com as regras de negócio |
| `src/lib/consultas.ts` | cálculos (estoque, ABC, DRE, fluxo, inadimplência) |
| `src/lib/ia.ts` | assistente: entende a intenção e o período da pergunta e responde com as consultas |
| `src/ui.tsx` | componentes e gráficos em SVG |
| `src/estilo.css` | visual (cores em variáveis no começo do arquivo) |

**Limites da demonstração:** a nota fiscal, a chave de acesso, o Pix e os pedidos de marketplace são simulados. O assistente roda no navegador por reconhecimento de intenção; para perguntas abertas, o próximo passo é um back-end com um modelo de linguagem usando as mesmas consultas como ferramentas. Para virar produto: banco de dados e login por usuário, emissor fiscal homologado com certificado A1, integração com adquirente/Pix e com os marketplaces.

### Doceira Jefranciele · loja com bolo 3D (`apps/doceira`)

Loja de uma confeiteira (preços e regras dos folhetos da cliente). React 19 + Vite + three.js, sem back-end. O carrinho fica no navegador (`localStorage`) e, no fim, o pedido vira uma mensagem pronta para o WhatsApp.

- **Cena 3D** (`src/three/forno.ts`): um bolo feito do zero conforme a rolagem: trigo, ovos que quebram, fermento, açúcar, manteiga e leite caem na tigela, a massa é batida, vai para a forma, o forno abre, a câmera entra nele, o bolo cresce e dourada, sai, ganha chantilly, bicos, morangos e topper. Tudo é função do progresso de rolagem (sem física), então dá para rolar para frente e para trás. O three.js carrega depois da página (`import()`), e sem WebGL aparece uma versão estática.
- **Legendas dos passos:** `PASSOS` em `src/components/Hero3D.tsx` (os números de progresso seguem os de `forno.ts`).
- **Preços, sabores, regras (sinal de 50%, 5 dias, taxa de entrega, topper):** `src/data/catalogo.ts`. É o único arquivo que precisa mudar para atualizar o cardápio.
- **WhatsApp:** `LOJA.whatsappNumero` em `src/data/catalogo.ts`; a mensagem é montada em `src/lib/whatsapp.ts`, com limpeza do texto digitado.
- **Fotos:** `public/img/*.webp`, recortadas dos folhetos. Para trocar por fotos melhores, substitua mantendo o nome (quadradas, até ~640 px).
- **Suposições a confirmar com a cliente:** o preço dos bolos (R$ 70 e R$ 85) foi tratado como **por kg**; tamanhos de 1 a 5 kg; salgadinhos de 25 em 25 a partir de 50; o Kit 02 não aparece nos folhetos e por isso não existe no site.

### Mensura · Escola de Metrologia (`apps/mensura`)

Plataforma de cursos de metrologia com aulas do YouTube tocando dentro do site, área do aluno e botão do WhatsApp. React 19 + Vite, sem back-end. Rotas pelo `#` (`#/curso/<slug>`, `#/curso/<slug>/aula/<id>`, `#/aluno`), então funciona em qualquer hospedagem estática.

| Arquivo | O que trocar |
| --- | --- |
| `src/config.ts` | nome da escola, WhatsApp, dados do professor, depoimentos e códigos de acesso. `DEMONSTRACAO = true` mostra os avisos de dados fictícios |
| `src/cursos.ts` | cursos, preços, link de pagamento (`checkout`), módulos, aulas e o link do YouTube de cada aula |
| `src/estilo.css` | cores e fontes (variáveis no começo do arquivo) |

- **Vídeos:** cole o link do YouTube no campo `youtube` da aula. O player só carrega quando o aluno clica e usa `youtube-nocookie.com`. Aulas com `gratis: true` ficam abertas para qualquer visitante.
- **Compra:** o botão abre o `checkout` do curso (Mercado Pago, Hotmart, Kiwify…) ou, se estiver vazio, o WhatsApp com a mensagem pronta.
- **Área do aluno:** o aluno digita nome e código de acesso; o progresso fica salvo no navegador dele. Para criar um código: `npm run codigo -- TURMA-MARCO-26` e cole a linha em `CODIGOS_ACESSO`. **Apague o código de teste `DEMO-METRO` antes de vender.**
- **Limite importante:** sem servidor, o bloqueio das aulas pagas é só de interface. Quem souber mexer no código do site encontra os links dos vídeos. Publique as aulas pagas como "Não listado" no YouTube e, quando precisar de proteção real (login por aluno, acesso com prazo), use um back-end (Supabase, Firebase) ou a área de membros de uma plataforma como Hotmart ou Kiwify.
- **Dados de demonstração:** professor (Prof. Rafael Monteiro), números e depoimentos são fictícios, e as 31 aulas usam vídeos públicos de outros canais do YouTube como exemplo (o canal aparece como crédito abaixo do player). Troque tudo antes de vender e mude `DEMONSTRACAO` para `false`.
- **Professor 3D** (`src/components/professor3d.ts`): boneco feito só com formas do three.js, de jaleco, óculos e crachá, segurando um paquímetro que abre e fecha; a cabeça segue o mouse. O three.js só é baixado quando a seção chega perto da tela.
- **Página do paquímetro interativo** (`src/components/Paquimetro.tsx`): nônio de 0,05 mm, com modo explorar e modo desafio.
