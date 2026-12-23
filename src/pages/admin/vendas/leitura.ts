// Cálculo puro: arquivo bagunçado (.xlsx ou .csv) -> vendas limpas -> resumo.
export type Celula = string | number;
export type Campo = "data" | "preco" | "quantidade" | "total" | "produto" | "vendedor" | "cliente" | "regiao" | "status";
export type Mapa = Partial<Record<Campo, number>>;
export type Aba = { nome: string; linhas: Celula[][]; base1904?: boolean; mapa?: Mapa };
export type Dimensao = "produto" | "vendedor" | "cliente" | "regiao";
export type Venda = Record<Dimensao, string> & { data: string | null; valor: number; quantidade: number | null };

export const normalizar = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/\s+/g, ' ').trim();

/* ---------- CSV ---------- */

export function decodificar(buffer: ArrayBuffer) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer); }
  catch { return new TextDecoder('windows-1252').decode(buffer); } // CSV salvo pelo Excel no Brasil
}

export function lerCSV(texto: string): string[][] {
  texto = texto.replace(/^\uFEFF/, '');
  const amostra = texto.split(/\r?\n/).slice(0, 30).join('\n').replace(/"[^"]*"/g, '');
  const sep = [';', '\t', ','].map(s => [s, amostra.split(s).length] as const).sort((a, b) => b[1] - a[1])[0]![0];
  const linhas: string[][] = [];
  let linha: string[] = [], campo = '', aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]!;
    if (aspas) {
      if (c !== '"') campo += c;
      else if (texto[i + 1] === '"') { campo += '"'; i++; }
      else aspas = false;
    } else if (c === '"' && !campo.trim()) { aspas = true; campo = ''; }
    else if (c === sep) { linha.push(campo); campo = ''; }
    else if (c === '\n') { linha.push(campo); linhas.push(linha); linha = []; campo = ''; }
    else if (c !== '\r') campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas;
}

/* ---------- XLSX (um zip com XML dentro) ---------- */

async function descompactar(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  const v = new DataView(bytes.buffer);
  let fim = bytes.length - 22;
  while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--;
  if (fim < 0) throw new Error('O arquivo não é um .xlsx válido (ou ainda está sendo salvo).');
  const entradas = new Map<string, { metodo: number; dados: Uint8Array<ArrayBuffer> }>();
  let p = v.getUint32(fim + 16, true);
  for (let n = v.getUint16(fim + 10, true); n > 0; n--) {
    const metodo = v.getUint16(p + 10, true), tam = v.getUint32(p + 20, true);
    const tamNome = v.getUint16(p + 28, true), local = v.getUint32(p + 42, true);
    const nome = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + tamNome));
    const inicio = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    entradas.set(nome, { metodo, dados: bytes.subarray(inicio, inicio + tam) });
    p += 46 + tamNome + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return async (nome: string) => {
    const e = entradas.get(nome);
    if (!e) return '';
    let dados: Uint8Array<ArrayBuffer> | ArrayBuffer = e.dados;
    if (e.metodo === 8) {
      const fluxo = new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      dados = await new Response(fluxo).arrayBuffer();
    }
    // tira prefixos de namespace (<x:row> -> <row>)
    return new TextDecoder().decode(dados).replace(/<(\/?)[A-Za-z]\w*:/g, '<$1');
  };
}

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const desescapar = (s: string): string => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (tudo, e: string) =>
  e[0] === '#' ? String.fromCodePoint(e[1]!.toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
    : ENTIDADES[e] ?? tudo);
const atributo = (tag: string, nome: string) => (tag.match(new RegExp('\\s' + nome + '="([^"]*)"')) || [])[1];
const textos = (xml: string) => desescapar([...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '')
  .matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => m[1]).join(''));

function lerAba(xml: string, compartilhadas: string[]): Celula[][] {
  const linhas: Celula[][] = [];
  for (const [, attrsLinha, corpo] of xml.matchAll(/<row\b([^>]*?)(?<!\/)>([\s\S]*?)<\/row>/g)) {
    const linha: Celula[] = [];
    for (const [, attrs = '', dentro = ''] of corpo!.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = atributo(attrs, 'r');
      const col = ref ? [...ref.match(/^[A-Z]+/)![0]].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : linha.length;
      const tipo = atributo(attrs, 't');
      const bruto = (dentro.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/) || [])[1];
      let valor: Celula = '';
      if (tipo === 'inlineStr') valor = textos(dentro);
      else if (bruto === undefined || tipo === 'e') valor = '';
      else if (tipo === 's') valor = compartilhadas[Number(bruto)] ?? '';
      else if (tipo === 'str' || tipo === 'd') valor = desescapar(bruto);
      else valor = Number(bruto);
      linha[col] = valor;
    }
    const num = Number(atributo(attrsLinha!, 'r')) || linhas.length + 1;
    linhas[num - 1] = Array.from(linha, c => c ?? '');
  }
  return Array.from(linhas, l => l ?? []);
}

export async function lerXlsx(buffer: ArrayBuffer): Promise<Aba[]> {
  const ler = await descompactar(buffer);
  const pasta = await ler('xl/workbook.xml');
  const rels = await ler('xl/_rels/workbook.xml.rels');
  const alvos = new Map([...rels.matchAll(/<Relationship\b[^>]*>/g)]
    .map(([tag]) => [atributo(tag, 'Id'), atributo(tag, 'Target')] as const));
  const compartilhadas = [...(await ler('xl/sharedStrings.xml')).matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)]
    .map(m => textos(m[1] || ''));
  const base1904 = /date1904="(1|true)"/.test(pasta);
  const abas: Aba[] = [];
  for (const [tag] of pasta.matchAll(/<sheet\b[^>]*>/g)) {
    const alvo = alvos.get(atributo(tag, 'r:id') ?? atributo(tag, 'id'));
    if (!alvo) continue;
    const xml = await ler(alvo.startsWith('/') ? alvo.slice(1) : 'xl/' + alvo);
    abas.push({ nome: desescapar(atributo(tag, 'name') ?? ''), linhas: lerAba(xml, compartilhadas), base1904 });
  }
  return abas;
}

export async function lerArquivo(nome: string, buffer: ArrayBuffer): Promise<Aba[]> {
  if (/\.xlsx$|\.xlsm$/i.test(nome)) return lerXlsx(buffer);
  if (/\.xls$/i.test(nome)) throw new Error('Formato .xls antigo: abra no Excel e salve como .xlsx.');
  return [{ nome: 'CSV', linhas: lerCSV(decodificar(buffer)) }];
}

/* ---------- Entender as colunas ---------- */

// A ordem importa: "valor unitário" precisa ser reconhecido antes de "valor".
export const CAMPOS: Record<Campo, string[]> = {
  data: ['data', 'dt', 'data da venda', 'data venda', 'data do pedido', 'emissao', 'dia', 'date'],
  preco: ['valor unitario', 'preco unitario', 'vl unit', 'vlr unit', 'valor unit', 'preco', 'unitario', 'unit price'],
  quantidade: ['quantidade', 'qtd', 'qtde', 'quant', 'unidades', 'qty'],
  total: ['valor total', 'total', 'vl total', 'vlr total', 'faturamento', 'receita', 'valor da venda', 'valor', 'vlr', 'amount'],
  produto: ['produto', 'item', 'descricao', 'mercadoria', 'servico', 'product'],
  vendedor: ['vendedor', 'vendedora', 'vendedor(a)', 'consultor', 'representante', 'atendente', 'responsavel'],
  cliente: ['cliente', 'comprador', 'razao social', 'customer'],
  regiao: ['regiao', 'cidade', 'estado', 'uf', 'loja', 'filial', 'unidade', 'canal'],
  status: ['status', 'situacao'],
};

export function mapearColunas(cabecalho: unknown[]): Mapa {
  const nomes = Array.from(cabecalho, c => normalizar(c).replace(/\(?r\$\)?|[.:*_-]/g, ' ').replace(/\s+/g, ' ').trim());
  const mapa: Mapa = {};
  const usadas = new Set<number>();
  const tentar = (comparar: (n: string, s: string) => boolean) => {
    for (const [campo, sinonimos] of Object.entries(CAMPOS) as [Campo, string[]][]) {
      if (mapa[campo] !== undefined) continue;
      for (const s of sinonimos) {
        const i = nomes.findIndex((n, j) => n && !usadas.has(j) && comparar(n, s));
        if (i >= 0) { mapa[campo] = i; usadas.add(i); break; }
      }
    }
  };
  tentar((n, s) => n === s);
  tentar((n, s) => (' ' + n + ' ').includes(' ' + s + ' '));
  return mapa;
}

export function acharCabecalho(linhas: Celula[][]) {
  let melhor = { indice: -1, pontos: 1 };
  linhas.slice(0, 40).forEach((linha, indice) => {
    const mapa = mapearColunas(linha);
    const temValor = mapa.total !== undefined || mapa.preco !== undefined;
    const pontos = Object.keys(mapa).length + (temValor ? 1 : 0);
    if (pontos > melhor.pontos) melhor = { indice, pontos };
  });
  return melhor.indice;
}

/* ---------- Entender os valores ---------- */

export function lerNumero(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v ?? '').replace(/R\$|\s/gi, '').replace(/(un|und|unid|pc|pcs|cx)\.?$/i, '');
  const negativo = /^\(.*\)$|^-|-$/.test(s);
  s = s.replace(/^[(+-]+|[)-]+$/g, '');
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const virgula = s.lastIndexOf(','), ponto = s.lastIndexOf('.');
  if (virgula >= 0 && ponto >= 0) {
    s = virgula > ponto ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (virgula >= 0) {
    s = s.indexOf(',') === virgula ? s.replace(',', '.') : s.replace(/,/g, '');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, ''); // "1.234" no padrão brasileiro é mil duzentos e trinta e quatro
  }
  const n = Number(s);
  return Number.isFinite(n) ? (negativo ? -n : n) : null;
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function montarData(a: number, m: number, d: number): string | null {
  if (a < 100) a += 2000;
  const t = new Date(Date.UTC(a, m - 1, d));
  if (a < 1990 || a > 2100 || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return t.toISOString().slice(0, 10);
}

export function lerData(v: unknown, base1904?: boolean): string | null {
  if (typeof v === 'number') {
    if (v < 30000 || v > 75000) return null;
    return new Date(Date.UTC(1899, 11, 30) + (Math.floor(v) + (base1904 ? 1462 : 0)) * 864e5).toISOString().slice(0, 10);
  }
  const s = normalizar(v);
  let m;
  if ((m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/))) return montarData(+m[1]!, +m[2]!, +m[3]!);
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})(?!\d)/))) {
    // dia/mês; só inverte quando o "mês" passa de 12
    return +m[2]! > 12 ? montarData(+m[3]!, +m[1]!, +m[2]!) : montarData(+m[3]!, +m[2]!, +m[1]!);
  }
  if ((m = s.match(/^(\d{1,2})(?: de |[-/ ])([a-z]{3})[a-z]*\.?(?: de |[-/ ])(\d{2}|\d{4})$/))) {
    const mes = MESES.indexOf(m[2]!) + 1;
    return mes ? montarData(+m[3]!, mes, +m[1]!) : null;
  }
  return null;
}

/* ---------- Limpeza ---------- */

const DIMENSOES: Dimensao[] = ['produto', 'vendedor', 'cliente', 'regiao'];

// "joão silva", "JOAO  SILVA" e "João Silva" viram um nome só: a grafia mais caprichada.
function unificarNomes(vendas: Venda[], campo: Dimensao) {
  const grupos = new Map<string, Map<string, number>>();
  for (const v of vendas) {
    if (!v[campo]) continue;
    const chave = normalizar(v[campo]);
    const grafias = grupos.get(chave) ?? new Map<string, number>();
    grupos.set(chave, grafias.set(v[campo], (grafias.get(v[campo]) ?? 0) + 1));
  }
  const nota = (s: string) => (s !== s.toUpperCase() && s !== s.toLowerCase() ? 2 : 0) + (s.normalize('NFD') !== s ? 1 : 0);
  let unificadas = 0;
  const escolhido = new Map<string, string>();
  for (const [chave, grafias] of grupos) {
    unificadas += grafias.size - 1;
    escolhido.set(chave, [...grafias].sort((a, b) => nota(b[0]) - nota(a[0]) || b[1] - a[1])[0]![0]);
  }
  for (const v of vendas) if (v[campo]) v[campo] = escolhido.get(normalizar(v[campo]))!;
  return unificadas;
}

// abas: [{ nome, linhas, base1904, mapa? }]. "mapa" substitui o reconhecimento automático.
export function limpar(abas: Aba[]) {
  const vendas: Venda[] = [];
  const rel = { vazias: 0, totais: 0, cabecalhos: 0, semValor: [] as string[], semData: [] as string[], canceladas: 0, repetidas: 0, unificadas: 0 };
  const vistas = new Set();
  for (const aba of abas) {
    const cab = acharCabecalho(aba.linhas);
    if (cab < 0) continue;
    const mapa = aba.mapa || mapearColunas(aba.linhas[cab]!);
    const assinatura = (l: Celula[]) => Array.from(l, normalizar).join('|').replace(/\|+$/, '');
    const titulo = assinatura(aba.linhas[cab]!);
    for (let i = cab + 1; i < aba.linhas.length; i++) {
      const linha = aba.linhas[i]!;
      const onde = (abas.length > 1 ? aba.nome + ' ' : '') + 'linha ' + (i + 1);
      const pega = (campo: Campo) => { const col = mapa[campo]; return col === undefined ? '' : linha[col] ?? ''; };
      if (!linha.some(c => String(c ?? '').trim())) { rel.vazias++; continue; }
      if (assinatura(linha) === titulo) { rel.cabecalhos++; continue; }
      const data = lerData(pega('data'), aba.base1904);
      if (!data && linha.some(c => /^(sub ?)?total\b/.test(normalizar(c)))) { rel.totais++; continue; }
      if (/cancel|estorn|devolvid/.test(normalizar(pega('status')))) { rel.canceladas++; continue; }
      const quantidade = lerNumero(pega('quantidade'));
      const preco = lerNumero(pega('preco'));
      let valor = lerNumero(pega('total'));
      if (valor === null && preco !== null) valor = preco * (quantidade ?? 1);
      if (valor === null) { rel.semValor.push(onde); continue; }
      // linha só com um número no rodapé é soma, não venda
      if (!data && !DIMENSOES.some(c => String(pega(c)).trim())) { rel.totais++; continue; }
      if (!data && mapa.data !== undefined) rel.semData.push(onde);
      const venda: Venda = { data, valor, quantidade, produto: '', vendedor: '', cliente: '', regiao: '' };
      for (const c of DIMENSOES) venda[c] = String(pega(c)).replace(/\s+/g, ' ').trim();
      const marca = assinatura(linha);
      if (vistas.has(marca)) rel.repetidas++;
      vistas.add(marca);
      vendas.push(venda);
    }
  }
  for (const campo of DIMENSOES) rel.unificadas += unificarNomes(vendas, campo);
  return { vendas, rel };
}

/* ---------- Resumo ---------- */

function somarPor<V extends Venda>(vendas: V[], chave: (v: V) => string) {
  const soma = new Map<string, number>();
  for (const v of vendas) {
    const k = chave(v);
    soma.set(k, (soma.get(k) || 0) + v.valor);
  }
  return soma;
}

function proximoMes(mes: string) {
  const [a = 0, m = 0] = mes.split('-').map(Number);
  return m === 12 ? (a + 1) + '-01' : a + '-' + String(m + 1).padStart(2, '0');
}

// de/ate: "AAAA-MM" ou vazio. Vendas sem data só entram quando não há filtro.
export function resumir(vendas: Venda[], de = '', ate = '') {
  const lista = vendas.filter(v => (!de && !ate) || (v.data && (!de || v.data.slice(0, 7) >= de) && (!ate || v.data.slice(0, 7) <= ate)));
  const faturamento = lista.reduce((s, v) => s + v.valor, 0);
  const datadas = lista.filter((v): v is Venda & { data: string } => !!v.data);
  const soma = somarPor(datadas, v => v.data.slice(0, 7));
  const chaves = [...soma.keys()].sort();
  const meses: { mes: string; valor: number }[] = [];
  for (let m = chaves[0]; m && m <= chaves[chaves.length - 1]!; m = proximoMes(m)) {
    meses.push({ mes: m, valor: soma.get(m) || 0 });
  }
  const rankings: Partial<Record<Dimensao, { nome: string; valor: number }[]>> = {};
  for (const campo of DIMENSOES) {
    if (!lista.some(v => v[campo])) continue;
    rankings[campo] = [...somarPor(lista, v => v[campo] || '(sem nome)')]
      .map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor);
  }
  return {
    faturamento,
    vendas: lista.length,
    ticket: lista.length ? faturamento / lista.length : 0,
    unidades: lista.some(v => v.quantidade !== null) ? lista.reduce((s, v) => s + (v.quantidade || 0), 0) : null,
    ultimaData: datadas.reduce((m, v) => (v.data > m ? v.data : m), ''),
    meses,
    rankings,
  };
}
