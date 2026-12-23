import fs from "node:fs";
import { expect, test } from "vitest";
import * as L from "./leitura";

const ler = (f: string) => L.lerArquivo(f, new Uint8Array(fs.readFileSync(new URL(f, import.meta.url))).buffer);

test('números em vários formatos', () => {
  const casos = { 'R$ 1.234,56': 1234.56, '1,234.56': 1234.56, '1.234': 1234, '12.50': 12.5, '89,9': 89.9, '(50,00)': -50, '-R$ 10': -10, '3 un': 3, 'a confirmar': null, '': null };
  for (const [entrada, esperado] of Object.entries(casos)) expect(L.lerNumero(entrada), entrada).toBe(esperado);
});

test('datas em vários formatos', () => {
  for (const d of ['05/03/2026', '5/3/26', '2026-03-05', '5 de março de 2026', '05/mar/26', 46086]) {
    expect(L.lerData(d), String(d)).toBe('2026-03-05');
  }
  expect(L.lerData('31/02/2026')).toEqual(null);
  expect(L.lerData('12/25/2026')).toEqual('2026-12-25');
});

test('separa valor unitário de total', () => {
  expect(L.mapearColunas(['Valor Unit. (R$)', 'Qtd', 'Valor'])).toEqual({ preco: 0, quantidade: 1, total: 2 });
});

test('CSV bagunçado: título, totais, cancelada, grafias, total calculado', () => {
  const linhas = L.lerCSV(['Relatório;;;', '', 'Data;Vendedor;Qtd;Preço;Total;Status',
    '01/01/2026;Ana;2;10,00;20,00;ok', '02/01/2026;ANA ;3;10,00;;ok', '03/01/2026;Bia;1;5,00;5,00;Cancelado',
    'Data;Vendedor;Qtd;Preço;Total;Status', ';;;TOTAL;50,00;', ';;;;50,00;', '04/02/2026;Bia;1;;abc;ok'].join('\n'));
  const { vendas, rel } = L.limpar([{ nome: 'CSV', linhas }]);
  expect(vendas.map(v => [v.vendedor, v.valor])).toEqual([['Ana', 20], ['Ana', 30]]);
  expect([rel.totais, rel.canceladas, rel.cabecalhos, rel.vazias, rel.unificadas, rel.semValor.length]).toEqual([2, 1, 1, 0, 1, 1]);
});

test('resumo preenche mês sem venda e filtra período', () => {
  const v = (data: string | null, valor: number) => ({ data, valor, quantidade: null, produto: 'x', vendedor: '', cliente: '', regiao: '' });
  const vendas = [v('2025-12-10', 10), v('2026-02-01', 30), v(null, 5)];
  const tudo = L.resumir(vendas);
  expect(tudo.faturamento).toEqual(45);
  expect(tudo.meses.map(m => m.valor)).toEqual([10, 0, 30]);
  expect(L.resumir(vendas, '2026-01', '').faturamento).toEqual(30);
});

test('lê .xlsx com várias abas, texto compartilhado e data do Excel', async () => {
  const abas = await ler('teste.xlsx');
  expect(abas.map(a => a.nome)).toEqual(['Jan', 'Fev', 'Notas']);
  const { vendas } = L.limpar(abas);
  expect(vendas.map(v => [v.data, v.produto, v.valor])).toEqual([['2026-01-15', 'Café & Cia', 100.5], ['2026-02-03', 'Chá', 1200]]);
});

test('exemplo: soma bate com as linhas pagas', async () => {
  const { vendas, rel } = L.limpar(await ler('exemplo.csv'));
  const texto = fs.readFileSync(new URL('exemplo.csv', import.meta.url), 'utf8').split(/\r?\n/);
  const esperado = texto.map(l => l.split(';')).filter(c => c[7] === 'Pago' && c[4] !== 'a confirmar')
    .reduce((s, c) => s + L.lerNumero(c[4])! * L.lerNumero(c[5])!, 0);
  expect(Math.abs(L.resumir(vendas).faturamento - esperado) < 0.01).toBe(true);
  expect(rel.totais).toEqual(6);
  expect(L.resumir(vendas).rankings.vendedor!.length).toEqual(4);
});
