/** Projetos do portfólio. Os 3 primeiros aparecem na página inicial; todos aparecem em /projetos. */
export type Projeto = {
  id: string;
  nome: string;
  tipo: string;
  descricao: string;
  chips: string[];
  cor: string;
  endereco: string; // o que aparece na barra da janela
  /** rota do app (Link) ou página estática/microsite (link normal) */
  rota?: string;
  href?: string;
  extra?: { rotulo: string; href: string };
  /** telas da demonstração em public/telas-projetos/<id>/ */
  telas: number;
};

const BASE = import.meta.env.BASE_URL;

export const PROJETOS: Projeto[] = [
  {
    id: "ferrus",
    nome: "Ferrus OS",
    tipo: "Sistema · Indústria",
    descricao:
      "Gestão industrial completa em 13 módulos: produção e OEE, qualidade com CEP e 8D, engenharia, manutenção, compras, logística, laboratório, meio ambiente, segurança e TI, em várias unidades.",
    chips: ["13 módulos", "Dashboards", "Tempo real", "Multiunidade"],
    cor: "#ff8a3d",
    endereco: "ferrus.app / painel",
    rota: "/projetos/ferrus",
    telas: 5,
  },
  {
    id: "support-cell-lab",
    nome: "Support Cell Lab",
    tipo: "Site · Assistência técnica",
    descricao:
      "Assistência premium para iPhone e Galaxy com showroom 360°, laboratório 3D em que o cliente clica em cada peça para ver reparo, tempo e preço, e orçamento em 3 passos no WhatsApp.",
    chips: ["Modelos 3D", "Vista explodida", "Orçamento", "Painel da loja"],
    cor: "#ff5a5f",
    endereco: "supportcelllab.com.br",
    href: `${BASE}support-cell-lab/`,
    extra: { rotulo: "Ver painel", href: `${BASE}support-cell-lab/painel/` },
    telas: 4,
  },
  {
    id: "lume",
    nome: "Lume Residence",
    tipo: "Site · Imobiliário",
    descricao:
      "Página de um imóvel com tour em vídeo que acompanha a rolagem: a câmera entra em cada ambiente e cada item da casa é detalhado com pontos numerados e cenas de perto.",
    chips: ["Tour em vídeo", "Detalhes por ambiente", "Rolagem", "Mobile"],
    cor: "#e7c487",
    endereco: "lumeresidence.com.br",
    href: `${BASE}casa-beulah-park/`,
    telas: 4,
  },
  {
    id: "atendente",
    nome: "Atendente de WhatsApp",
    tipo: "Automação · Atendimento",
    descricao:
      "Simulação de um atendente que responde na hora, mostra só os horários livres e deixa o cliente marcado na agenda. Também remarca e cancela pela conversa. Teste como cliente de uma barbearia, clínica ou estética.",
    chips: ["Resposta na hora", "Agenda", "Remarcar e cancelar", "Simulação"],
    cor: "#25d366",
    endereco: "whatsapp / atendente",
    rota: "/projetos/atendente",
    telas: 4,
  },
  {
    id: "brisa",
    nome: "Brisa Temporadas",
    tipo: "Site · Imobiliário",
    descricao:
      "Vitrine de imóveis para temporada com busca, filtros e galeria. A reserva acontece no Airbnb, com a segurança e o pagamento da plataforma.",
    chips: ["Vitrine", "Filtros", "Airbnb", "Mobile"],
    cor: "#ffb86b",
    endereco: "brisatemporadas.com.br",
    rota: "/projetos/brisa",
    telas: 4,
  },
  {
    id: "caete",
    nome: "Caeté Engenharia Ambiental",
    tipo: "Site · Consultoria ambiental",
    descricao:
      "Portfólio de uma consultoria de licenciamento ambiental com vídeo de fundo, linha do tempo da licença, cases em cartões empilhados e um simulador de prazo.",
    chips: ["Vídeo de fundo", "Rolagem imersiva", "Simulador"],
    cor: "#b6c98a",
    endereco: "caeteambiental.com.br",
    href: `${BASE}caete/`,
    telas: 4,
  },
  {
    id: "mensura",
    nome: "Mensura",
    tipo: "Plataforma de cursos · Metrologia",
    descricao:
      "Escola online de metrologia com aulas em vídeo dentro do site, área do aluno com progresso salvo, compra pelo WhatsApp e um paquímetro interativo para treinar a leitura.",
    chips: ["Aulas em vídeo", "Área do aluno", "Paquímetro interativo"],
    cor: "#ff8a65",
    endereco: "mensura.com.br",
    href: `${BASE}mensura/`,
    telas: 4,
  },
  {
    id: "vetta",
    nome: "Vetta",
    tipo: "Sistema · Varejo",
    descricao:
      "Gestão para lojas de calçados e moda: caixa com grade de cor e tamanho, crediário próprio, estoque multiloja, compras pela curva ABC, financeiro, NF-e e NFC-e, vendas online e um assistente que responde perguntas em português.",
    chips: ["PDV", "Crediário", "Multiloja", "Assistente IA"],
    cor: "#8b6cff",
    endereco: "vetta.app / painel",
    href: `${BASE}vetta/`,
    telas: 4,
  },
  {
    id: "doceira",
    nome: "Doceira Jefranciele",
    tipo: "Loja · Confeitaria",
    descricao:
      "Loja de bolos, kits de festa, doces e salgados com visual de confeitaria editorial e animações em GSAP: títulos que entram linha a linha, cardápio que se reorganiza ao filtrar e uma carta de recheios. Carrinho com preços e pedido enviado já escrito para o WhatsApp.",
    chips: ["GSAP", "Carrinho", "Pedido no WhatsApp", "Calculadora de festa"],
    cor: "#e9a3b4",
    endereco: "doceira / loja",
    href: `${BASE}doceira/`,
    telas: 4,
  },
];

export const telasDo = (p: Projeto) =>
  Array.from({ length: p.telas }, (_, i) => `${BASE}telas-projetos/${p.id}/${i + 1}.webp`);
