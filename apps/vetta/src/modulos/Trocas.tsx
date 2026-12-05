import { useState } from "react";
import { useSistema } from "../lib/store";
import { Campo, Icone, Kpi, Modal, Painel, Selo, Tabela, Vazio } from "../ui";
import { descSku, nomeCliente, nomeLoja } from "../lib/consultas";
import { cancelarVenda, registrarTroca } from "../lib/acoes";
import { brl, contem, dataBR, diasEntre, hoje, horaBR } from "../lib/util";

const MOTIVOS = ["Tamanho não serviu", "Cor diferente da esperada", "Defeito de fabricação", "Desistência", "Presente"];

export default function Trocas() {
  const { e, agir } = useSistema();
  const [b, setB] = useState("");
  const [vendaId, setVendaId] = useState<string | null>(null);
  const [qtd, setQtd] = useState<Record<string, number>>({});
  const [motivo, setMotivo] = useState(MOTIVOS[0]);
  const [defeito, setDefeito] = useState(false);
  const [vale, setVale] = useState<{ codigo: string; valor: number } | null>(null);
  const [confirmaCancelar, setConfirmaCancelar] = useState(false);

  const termo = b.trim();
  const achadas = termo
    ? e.vendas.filter((v) => !v.cancelada && (String(v.numero) === termo || String(v.nota.numero) === termo || (v.clienteId && contem(nomeCliente(e, v.clienteId), termo)))).slice(-8).reverse()
    : [];
  const venda = e.vendas.find((v) => v.id === vendaId);
  const jaTrocado = (s: string) => e.trocas.filter((t) => t.vendaId === vendaId).flatMap((t) => t.itens).filter((i) => i.sku === s).reduce((a, i) => a + i.qtd, 0);
  const prazo = venda ? diasEntre(venda.data, hoje()) : 0;

  const confirmar = () => {
    if (!venda) return;
    const r = agir((x) => registrarTroca(x, venda.id, Object.entries(qtd).map(([sku, q]) => ({ sku, qtd: q })), motivo, defeito || motivo.startsWith("Defeito")));
    if (r) { setVale(r); setQtd({}); setVendaId(null); setB(""); }
  };

  return (
    <>
      <div className="kpis">
        <Kpi rotulo="Trocas no mês" valor={e.trocas.filter((t) => t.data.startsWith(hoje().slice(0, 7))).length} />
        <Kpi rotulo="Vales com saldo" valor={brl(e.vales.reduce((s, v) => s + v.saldo, 0))} detalhe={`${e.vales.filter((v) => v.saldo > 0).length} vales`} tom="roxo" />
        <Kpi rotulo="Com defeito" valor={e.trocas.filter((t) => t.defeito).length} detalhe="Separadas do estoque" tom="laranja" />
        <Kpi rotulo="Prazo de troca" valor="30 dias" detalhe="Política da loja" />
      </div>
      <div className="duas-colunas">
        <Painel titulo="Nova troca ou devolução">
          <Campo rotulo="Número da venda, da nota ou nome do cliente">
            <input className="input" value={b} onChange={(ev) => { setB(ev.target.value); setVendaId(null); }} placeholder="Ex.: 1234" />
          </Campo>
          {!venda && achadas.length > 0 && (
            <ul className="lista-escolha">
              {achadas.map((v) => (
                <li key={v.id}><button onClick={() => { setVendaId(v.id); setQtd({}); }}>
                  <span><b>Venda {v.numero}</b><small>{dataBR(v.data)} {horaBR(v.data)} · {nomeLoja(e, v.lojaId)} · {nomeCliente(e, v.clienteId)}</small></span><span>{brl(v.total)}</span>
                </button></li>
              ))}
            </ul>
          )}
          {termo && !venda && !achadas.length && <Vazio>Nenhuma venda encontrada.</Vazio>}
          {venda && (
            <div className="troca">
              <p><b>Venda {venda.numero}</b> · {dataBR(venda.data)} · {nomeCliente(e, venda.clienteId)} {prazo > 30 ? <Selo tom="vermelho">fora do prazo ({prazo} dias)</Selo> : <Selo tom="verde">{prazo} dias</Selo>}</p>
              <table className="tabela compacta">
                <thead><tr><th>Item</th><th className="dir">Pago</th><th className="centro">Volta</th></tr></thead>
                <tbody>
                  {venda.itens.map((i) => {
                    const max = i.qtd - jaTrocado(i.sku);
                    return (
                      <tr key={i.sku}>
                        <td>{descSku(e, i.sku)}{max < i.qtd && <small className="bloco suave">{i.qtd - max} já trocada(s)</small>}</td>
                        <td className="dir">{brl(i.preco - i.desconto)}</td>
                        <td className="centro"><input className="input-grade" type="number" min={0} max={max} disabled={!max} value={qtd[i.sku] ?? 0} onChange={(ev) => setQtd({ ...qtd, [i.sku]: Math.min(max, Math.max(0, Number(ev.target.value))) })} aria-label="Quantidade que volta" /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="form-grade">
                <Campo rotulo="Motivo"><select className="input" value={motivo} onChange={(ev) => setMotivo(ev.target.value)}>{MOTIVOS.map((m) => <option key={m}>{m}</option>)}</select></Campo>
                <label className="check"><input type="checkbox" checked={defeito || motivo.startsWith("Defeito")} disabled={motivo.startsWith("Defeito")} onChange={(ev) => setDefeito(ev.target.checked)} /> Peça com defeito (não volta para o estoque)</label>
              </div>
              <div className="acoes-dir">
                {venda.data.startsWith(hoje()) && <button className="btn btn-fantasma" onClick={() => setConfirmaCancelar(true)}>Cancelar a venda inteira</button>}
                <button className="btn btn-primario" disabled={!Object.values(qtd).some((q) => q > 0)} onClick={confirmar}><Icone n="trocas" t={16} /> Gerar vale-troca</button>
              </div>
            </div>
          )}
        </Painel>
        <Painel titulo="Vales-troca">
          <Tabela linhas={[...e.vales].reverse()} chave={(v) => v.id} porPagina={8} compacta vazio="Os vales gerados aparecem aqui. Use o código no caixa, em “Vale-troca”."
            colunas={[
              { id: "c", titulo: "Código", render: (v) => <code>{v.codigo}</code> },
              { id: "o", titulo: "Origem", render: (v) => <>{v.origem}<small className="bloco suave">{nomeCliente(e, v.clienteId)}</small></> },
              { id: "s", titulo: "Saldo", render: (v) => (v.saldo > 0 ? brl(v.saldo) : <Selo>usado</Selo>), alinhar: "dir" },
            ]} />
        </Painel>
      </div>
      <Painel titulo="Histórico de trocas">
        <Tabela linhas={[...e.trocas].reverse()} chave={(t) => t.id} vazio="Nenhuma troca registrada."
          colunas={[
            { id: "d", titulo: "Data", render: (t) => dataBR(t.data) },
            { id: "v", titulo: "Venda", render: (t) => e.vendas.find((v) => v.id === t.vendaId)?.numero },
            { id: "i", titulo: "Itens", render: (t) => t.itens.map((i) => `${i.qtd}× ${descSku(e, i.sku)}`).join("; ") },
            { id: "m", titulo: "Motivo", render: (t) => <>{t.motivo}{t.defeito && <Selo tom="laranja">defeito</Selo>}</> },
            { id: "val", titulo: "Vale", render: (t) => <code>{t.valeCodigo}</code> },
            { id: "t", titulo: "Valor", render: (t) => brl(t.itens.reduce((s, i) => s + i.valor, 0)), alinhar: "dir" },
          ]} />
      </Painel>
      {vale && (
        <Modal titulo="Vale-troca gerado" onFechar={() => setVale(null)} largura={380} rodape={<><button className="btn" onClick={() => window.print()}><Icone n="imprimir" t={16} /> Imprimir</button><button className="btn btn-primario" onClick={() => setVale(null)}>Fechar</button></>}>
          <div className="cupom imprimivel c-centro">
            <p><b>{e.empresa.nome}</b></p>
            <p className="c-linha">VALE-TROCA</p>
            <p className="vale-codigo">{vale.codigo}</p>
            <p>Valor: <b>{brl(vale.valor)}</b></p>
            <p className="suave">Use no caixa em qualquer loja da rede.</p>
          </div>
        </Modal>
      )}
      {confirmaCancelar && venda && (
        <Modal titulo={`Cancelar venda ${venda.numero}?`} onFechar={() => setConfirmaCancelar(false)} largura={420}
          rodape={<><button className="btn" onClick={() => setConfirmaCancelar(false)}>Voltar</button><button className="btn btn-perigo" onClick={() => { agir((r) => cancelarVenda(r, venda.id), "Venda cancelada, estoque devolvido e NFC-e cancelada."); setConfirmaCancelar(false); setVendaId(null); }}>Cancelar venda</button></>}>
          <p>Os itens voltam ao estoque, os recebimentos são estornados e a NFC-e {venda.nota.numero} é cancelada.</p>
        </Modal>
      )}
    </>
  );
}
