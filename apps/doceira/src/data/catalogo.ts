/**
 * Catálogo da Doceira Jefranciele: preços e regras tirados dos folhetos da cliente.
 * Para mudar um preço ou um sabor, edite só este arquivo.
 */

export const LOJA = {
  nome: "Doceira Jefranciele",
  slogan: "Bolos artesanais com amor",
  whatsappNumero: "5547984462944",
  whatsappExibicao: "(47) 98446-2944",
  retirada: "Bairro Jardim Iririú · Rua Canoas, nº 1389",
  taxaEntregaZonaLeste: 10,
  diasAntecedencia: 5,
  sinalPercentual: 50,
  topperPreco: 15,
} as const;

export const SABORES_TRADICIONAIS = [
  "4 leites", "2 amores", "Brigadeiro", "Beijinho", "Abacaxi com coco",
  "Paçoquinha", "Sonho de valsa", "Ouro Branco", "Ninho com oreo",
] as const;

export const SABORES_ESPECIAIS = [
  "Ninho com morango", "Ninho com uva", "Ninho com nutella", "Ferrero Roche",
  "Rafaello", "Doce de leite com ameixa",
] as const;

export const PESOS_BOLO = [1, 1.5, 2, 2.5, 3, 4, 5] as const;

export type CategoriaId = "bolos" | "kits" | "doces" | "salgados";

export const CATEGORIAS: { id: CategoriaId; nome: string; emoji: string }[] = [
  { id: "bolos", nome: "Bolos", emoji: "🎂" },
  { id: "kits", nome: "Kits de festa", emoji: "🎁" },
  { id: "doces", nome: "Doces", emoji: "🧁" },
  { id: "salgados", nome: "Salgados", emoji: "🥐" },
];

export type Variante = { id: string; nome: string; preco: number };

type Base = {
  id: string;
  nome: string;
  cat: CategoriaId;
  foto: string;
  /** fotos extras (kits) */
  fotos?: string[];
  desc: string;
  selo?: string;
};

export type Produto = Base &
  (
    | { modo: "bolo"; precoKg: number; sabores: readonly string[]; nota: string }
    | { modo: "kit"; preco: number; itens: string[]; nota: string; capacidade: string }
    | {
        modo: "unidade";
        /** preço de UMA unidade em cada variante */
        variantes: Variante[];
        rotuloPreco: string;
        min: number;
        passo: number;
        /** vários produtos com o mesmo grupo somam para o pedido mínimo */
        grupo?: { id: string; min: number; nome: string };
        nota: string;
      }
    | { modo: "fixo"; variantes: Variante[]; rotuloPreco: string; nota: string }
  );

const cento = (id: string, nome: string, precoCento: number): Variante => ({
  id,
  nome,
  preco: precoCento / 100,
});

export const PRODUTOS: Produto[] = [
  {
    id: "bolo-tradicional",
    nome: "Bolo Tradicional",
    cat: "bolos",
    foto: "bolo-chantilly",
    desc: "Massa fofinha, recheio cremoso e decoração simples inclusa. Escolha o sabor e o tamanho.",
    selo: "R$ 70/kg",
    modo: "bolo",
    precoKg: 70,
    sabores: SABORES_TRADICIONAIS,
    nota: "Decoração simples inclusa. Seguimos a foto de referência, mas isso não garante um bolo idêntico.",
  },
  {
    id: "bolo-especial",
    nome: "Bolo Especial",
    cat: "bolos",
    foto: "bolo-morango",
    desc: "Sabores gourmet como Ferrero Roche, Rafaello e Ninho com Nutella, feitos com muito capricho.",
    selo: "R$ 85/kg",
    modo: "bolo",
    precoKg: 85,
    sabores: SABORES_ESPECIAIS,
    nota: "Decoração simples inclusa. Seguimos a foto de referência, mas isso não garante um bolo idêntico.",
  },
  {
    id: "kit-01",
    nome: "Kit 01",
    cat: "kits",
    foto: "kit1-bolo",
    fotos: ["kit1-bolo", "kit1-salgados", "kit1-doces"],
    desc: "O kit ideal para uma comemoração em família.",
    selo: "Mais em conta",
    modo: "kit",
    preco: 170,
    itens: ["1 bolo (1 kg)", "30 doces", "50 salgadinhos"],
    capacidade: "até ~12 pessoas",
    nota: "Bolo com decoração simples. Docinhos de 13 g e salgadinhos de festa de 20 g.",
  },
  {
    id: "kit-03",
    nome: "Kit 03",
    cat: "kits",
    foto: "kit3-bolo",
    fotos: ["kit3-bolo", "kit3-salgados", "kit3-doces"],
    desc: "Bolo de 2 kg com muitos doces e salgadinhos para a turma toda.",
    selo: "Queridinho",
    modo: "kit",
    preco: 300,
    itens: ["1 bolo (2 kg)", "50 doces", "100 salgadinhos"],
    capacidade: "até ~25 pessoas",
    nota: "Bolo com decoração simples. Docinhos de 13 g e salgadinhos de festa de 20 g.",
  },
  {
    id: "kit-04",
    nome: "Kit 04",
    cat: "kits",
    foto: "kit4-bolo",
    fotos: ["kit4-bolo", "kit4-minis", "kit4-doces"],
    desc: "A festa completa: bolo de 3 kg, minis, salgadinhos e docinhos.",
    selo: "Festa completa",
    modo: "kit",
    preco: 590,
    itens: ["Bolo 3 kg", "25 mini X", "25 mini dog", "25 mini esfirra", "25 mini pizza", "100 salgadinhos", "100 docinhos"],
    capacidade: "até ~50 pessoas",
    nota: "Bolo com decoração simples. Docinhos de 13 g e salgadinhos de festa de 20 g.",
  },
  {
    id: "copinhos",
    nome: "Copinhos de Chocolate",
    cat: "doces",
    foto: "copinhos",
    desc: "Copinho de chocolate com recheio gourmet de Ninho ou Brigadeiro gourmet, coberto com a fruta escolhida.",
    modo: "unidade",
    variantes: [
      { id: "morango", nome: "Morango", preco: 3.5 },
      { id: "uva", nome: "Uva", preco: 3.5 },
      { id: "cereja", nome: "Cereja", preco: 4 },
      { id: "physalis", nome: "Physalis", preco: 4 },
      { id: "castanhas", nome: "Castanhas", preco: 3 },
      { id: "nozes", nome: "Nozes", preco: 3 },
      { id: "ninho-nutella", nome: "Ninho e Nutella", preco: 4 },
    ],
    rotuloPreco: "a unidade",
    min: 10,
    passo: 10,
    grupo: { id: "copinhos", min: 50, nome: "Copinhos de Chocolate" },
    nota: "Pedido mínimo de 50 unidades no total, com 2 tipos de frutas.",
  },
  {
    id: "cupcakes",
    nome: "Cupcakes Personalizados",
    cat: "doces",
    foto: "cupcakes",
    desc: "Cupcake personalizado com topper em papelaria. Recheios de Ninho, Brigadeiro ou Massa de Chocolate.",
    modo: "unidade",
    variantes: [
      { id: "ninho", nome: "Recheio de Ninho", preco: 8 },
      { id: "brigadeiro", nome: "Recheio de Brigadeiro", preco: 8 },
      { id: "chocolate", nome: "Massa de Chocolate", preco: 8 },
    ],
    rotuloPreco: "a unidade",
    min: 10,
    passo: 1,
    nota: "Pedido mínimo de 10 unidades.",
  },
  {
    id: "mini-donuts",
    nome: "Mini Donuts",
    cat: "doces",
    foto: "donuts",
    desc: "Mini donuts com coberturas variadas, perfeitos para a mesa de doces.",
    modo: "unidade",
    variantes: [cento("donuts", "Mini Donuts", 180)],
    rotuloPreco: "R$ 180,00 o cento",
    min: 25,
    passo: 25,
    nota: "Pedido mínimo de 25 unidades.",
  },
  {
    id: "salgadinhos",
    nome: "Salgadinhos de Festa",
    cat: "salgados",
    foto: "salgadinhos",
    desc: "Salgadinhos artesanais fritos na hora da entrega, de 20 g cada.",
    modo: "unidade",
    variantes: [
      cento("coxinha", "Coxinha", 85),
      cento("bolinha-queijo", "Bolinha de Queijo", 85),
      cento("risolis-calabresa", "Risolis de Calabresa e Queijo", 85),
      cento("risolis-carne", "Risolis de Carne", 85),
      cento("pastelzinho", "Pastelzinho de Carne", 100),
    ],
    rotuloPreco: "o cento",
    min: 50,
    passo: 25,
    nota: "Pedidos a partir de 50 unidades. Consultar disponibilidade dos sabores.",
  },
  {
    id: "minis",
    nome: "Minis",
    cat: "salgados",
    foto: "kit4-minis",
    desc: "Mini lanches macios e recheados, a alegria da criançada e dos adultos.",
    modo: "unidade",
    variantes: [
      cento("mini-hamburguer", "Mini Hambúrguer", 150),
      cento("mini-esfirra", "Mini Esfirra", 150),
      cento("mini-pizza", "Mini Pizza", 150),
      cento("mini-dog", "Mini Dog", 150),
    ],
    rotuloPreco: "R$ 150,00 o cento",
    min: 25,
    passo: 25,
    nota: "Pedido mínimo de 25 unidades.",
  },
  {
    id: "empadao",
    nome: "Empadão",
    cat: "salgados",
    foto: "empadao",
    desc: "Empadão de 26 cm e 2,5 kg, com massa amanteigada. Serve de 20 a 25 fatias.",
    modo: "fixo",
    variantes: [
      { id: "frango-cremoso", nome: "Frango Cremoso", preco: 120 },
      { id: "frango-palmito", nome: "Frango e Palmito", preco: 130 },
      { id: "palmito", nome: "Palmito", preco: 140 },
      { id: "brocolis-bacon", nome: "Brócolis com Bacon", preco: 120 },
      { id: "frango-catupiry", nome: "Frango com Catupiry", preco: 140 },
      { id: "carne", nome: "Carne", preco: 140 },
    ],
    rotuloPreco: "cada",
    nota: "Somente 1 sabor por empadão.",
  },
  {
    id: "torta-fria",
    nome: "Torta Fria",
    cat: "salgados",
    foto: "torta-fria",
    desc: "Torta fria cremosa, de 25 a 30 pedaços.",
    modo: "fixo",
    variantes: [{ id: "torta", nome: "Torta Fria", preco: 130 }],
    rotuloPreco: "cada",
    nota: "Rende de 25 a 30 pedaços.",
  },
];

export const produtoPorId = (id: string) => PRODUTOS.find((p) => p.id === id);
