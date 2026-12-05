export type Loja = { id: string; nome: string; cidade: string; cor: string };
export type Vendedor = { id: string; nome: string; lojaId: string; comissao: number; ativo: boolean };

export type Produto = {
  id: string;
  ref: string;
  nome: string;
  categoria: string;
  marca: string;
  colecao: string;
  custo: number;
  preco: number;
  cores: string[];
  tamanhos: string[];
  estoqueMin: number; // por loja, somando a grade
  estoqueMax: number;
  ncm: string;
  publicado: boolean; // aparece no catálogo e na loja virtual
  ativo: boolean;
  criadoEm: string;
};

/** chave de um item da grade: produto|cor|tamanho */
export type Sku = string;

export type ItemVenda = { sku: Sku; qtd: number; preco: number; desconto: number };

export type FormaPagamento = "dinheiro" | "debito" | "credito" | "pix" | "crediario" | "vale" | "link";
export type Pagamento = { forma: FormaPagamento; valor: number; parcelas?: number; vale?: string };

export type Canal = "loja" | "site" | "marketplace" | "social";

export type StatusNota = "autorizada" | "contingencia" | "cancelada";

export type Venda = {
  id: string;
  numero: number;
  data: string; // ISO
  lojaId: string;
  vendedorId: string;
  clienteId?: string;
  itens: ItemVenda[];
  desconto: number; // desconto no total
  total: number;
  pagamentos: Pagamento[];
  troco?: number;
  canal: Canal;
  nota: { tipo: "NFC-e" | "NF-e"; numero: number; status: StatusNota };
  cancelada?: boolean;
};

export type Cliente = {
  id: string;
  nome: string;
  cpf: string;
  telefone: string;
  cidade: string;
  nascimento: string; // AAAA-MM-DD
  limite: number;
  criadoEm: string;
  obs?: string;
};

export type Parcela = {
  id: string;
  vendaId: string;
  clienteId: string;
  lojaId: string;
  n: number;
  de: number;
  valor: number;
  vencimento: string; // AAAA-MM-DD
  pagoEm?: string;
  valorPago?: number;
};

export type ContaBancaria = { id: string; nome: string; tipo: "caixa" | "banco" | "digital"; saldoInicial: number };

export type Lancamento = {
  id: string;
  tipo: "pagar" | "receber";
  descricao: string;
  categoria: string;
  valor: number;
  vencimento: string; // AAAA-MM-DD
  pagoEm?: string;
  contaId: string;
  lojaId: string;
  origem?: string;
};

export type NotaAvulsa = {
  id: string;
  tipo: "NF-e";
  numero: number;
  natureza: string; // Transferência, Entrada de compra, Venda online…
  data: string;
  valor: number;
  status: StatusNota;
  destino: string;
  lojaId: string;
};

export type Vale = { id: string; codigo: string; clienteId?: string; valor: number; saldo: number; criadoEm: string; origem: string };

export type Troca = {
  id: string;
  data: string;
  vendaId: string;
  lojaId: string;
  itens: { sku: Sku; qtd: number; valor: number }[];
  motivo: string;
  defeito: boolean;
  valeCodigo: string;
};

export type Fornecedor = { id: string; nome: string; cnpj: string; prazo: number; cidade: string };

export type PedidoCompra = {
  id: string;
  numero: number;
  fornecedorId: string;
  lojaId: string;
  itens: { sku: Sku; qtd: number; custo: number }[];
  status: "aberto" | "recebido" | "cancelado";
  criadoEm: string;
  previsao: string;
  recebidoEm?: string;
  parcelas: number;
};

export type Transferencia = { id: string; data: string; de: string; para: string; itens: { sku: Sku; qtd: number }[]; nota: number };

export type StatusPedidoDigital = "novo" | "faturado" | "expedido" | "entregue" | "cancelado";
export type PedidoDigital = {
  id: string;
  numero: string;
  canal: Exclude<Canal, "loja">;
  origem: string; // nome do canal
  cliente: string;
  cidade: string;
  itens: { sku: Sku; qtd: number; preco: number }[];
  frete: number;
  total: number;
  status: StatusPedidoDigital;
  criadoEm: string;
  vendaId?: string;
  rastreio?: string;
};

export type LinkPagamento = { id: string; codigo: string; descricao: string; valor: number; criadoEm: string; pagoEm?: string; tipo: "link" | "pix" };

export type Estado = {
  versao: number;
  geradoEm: string; // dia em que os dados de demonstração foram gerados
  empresa: { nome: string; cnpj: string };
  lojas: Loja[];
  vendedores: Vendedor[];
  produtos: Produto[];
  /** estoque[lojaId][sku] */
  estoque: Record<string, Record<Sku, number>>;
  /** peças com defeito separadas da venda (vêm das trocas) */
  defeitos: Record<string, Record<Sku, number>>;
  clientes: Cliente[];
  vendas: Venda[];
  parcelas: Parcela[];
  contas: ContaBancaria[];
  lancamentos: Lancamento[];
  notas: NotaAvulsa[];
  vales: Vale[];
  trocas: Troca[];
  fornecedores: Fornecedor[];
  compras: PedidoCompra[];
  transferencias: Transferencia[];
  digitais: PedidoDigital[];
  links: LinkPagamento[];
  /** histórico mensal do ano anterior por loja (para o comparativo) */
  historicoMensal: Record<string, number[]>;
  seq: { venda: number; nfce: number; nfe: number; compra: number; digital: number };
  fiscal: { contingencia: boolean; serie: number };
};
