import { useMemo, useState } from "react";
import { useSistema } from "../lib/store";
import { Icone, Kpi, Modal, Painel, Selo, Tabela } from "../ui";
import { descSku, nomeCliente, nomeLoja, TODAS } from "../lib/consultas";
import { definirContingencia, transmitirPendentes } from "../lib/acoes";
import { baixarCsv, brl, dataBR, hoje, horaBR, somaDias } from "../lib/util";
import type { StatusNota } from "../lib/tipos";

type Linha = { id: string; tipo: string; numero: number; data: string; valor: number; status: StatusNota; natureza: string; destino: string; lojaId: string; vendaId?: string };

const chave = (l: Linha) => {
  // chave de acesso ilustrativa (44 dígitos), derivada do número
  const base = `41${l.data.slice(2, 4)}${l.data.slice(5, 7)}11222333000181${l.tipo === "NFC-e" ? "65" : "55"}001${String(l.numero).padStart(9, "0")}1${String(l.numero * 7919).padStart(8, "0").slice(-8)}`;
  return (base + "0").slice(0, 44).replace(/(\d{4})/g, "$1 ").trim();
};

export default function Fiscal() {
  const { e, loja, agir } = useSistema();
  const [dias, setDias] = useState(7);
  const [tipo, setTipo] = useState("");
  const [status, setStatus] = useState("");
  const [aberta, setAberta] = useState<Linha | null>(null);
  const linhas = useMemo<Linha[]>(() => {
    const corte = somaDias(hoje(), -dias);
    const vs = e.vendas.filter((v) => v.data >= corte).map((v) => ({
      id: v.id, tipo: v.nota.tipo, numero: v.nota.numero, data: v.data, valor: v.total, status: v.nota.status, vendaId: v.id,
      natureza: v.canal === "loja" ? "Venda ao consumidor" : "Venda online", destino: nomeCliente(e, v.clienteId), lojaId: v.lojaId,
    }));
    const ns = e.notas.filter((n) => n.data >= corte).map((n) => ({ ...n }));
    return [...vs, ...ns].filter((l) => (loja === TODAS || l.lojaId === loja) && (!tipo || l.tipo === tipo) && (!status || l.status === status)).sort((a, b) => b.data.localeCompare(a.data));
  }, [e, loja, dias, tipo, status]);
  const pend = e.vendas.filter((v) => v.nota.status === "contingencia").length + e.notas.filter((n) => n.status === "contingencia").length;
  const venda = aberta?.vendaId ? e.vendas.find((v) => v.id === aberta.vendaId) : undefined;

  return (
    <>
      <div className={`faixa-sefaz ${e.fiscal.contingencia ? "off" : "on"}`}>
        <span className="sinal" />
        <div>
          <b>{e.fiscal.contingencia ? "SEFAZ indisponível: emitindo em contingência" : "SEFAZ disponível: notas autorizadas na hora"}</b>
          <small>{e.fiscal.contingencia ? "As vendas continuam normalmente. As notas são transmitidas quando a conexão voltar." : "Se a SEFAZ cair, o sistema entra em contingência sozinho e o caixa não para."}</small>
        </div>
        <div className="acoes-linha">
          <button className="btn" onClick={() => agir((r) => definirContingencia(r, !r.fiscal.contingencia), e.fiscal.contingencia ? "Conexão com a SEFAZ restabelecida." : "Simulação: SEFAZ fora do ar.")}>
            {e.fiscal.contingencia ? "Simular volta da SEFAZ" : "Simular queda da SEFAZ"}
          </button>
          {pend > 0 && !e.fiscal.contingencia && <button className="btn btn-primario" onClick={() => agir((r) => transmitirPendentes(r), (n) => `${n} nota(s) transmitidas e autorizadas.`)}>Transmitir {pend} pendentes</button>}
        </div>
      </div>
      <div className="kpis">
        <Kpi rotulo="NFC-e no período" valor={linhas.filter((l) => l.tipo === "NFC-e").length} />
        <Kpi rotulo="NF-e no período" valor={linhas.filter((l) => l.tipo === "NF-e").length} />
        <Kpi rotulo="Em contingência" valor={pend} tom={pend ? "vermelho" : "verde"} />
        <Kpi rotulo="Valor autorizado" valor={brl(linhas.filter((l) => l.status === "autorizada").reduce((s, l) => s + l.valor, 0))} tom="roxo" />
      </div>
      <Painel titulo="Notas fiscais" acao={<button className="btn" onClick={() => baixarCsv("notas.csv", [["Tipo", "Número", "Data", "Natureza", "Destinatário", "Valor", "Situação", "Chave"], ...linhas.map((l) => [l.tipo, l.numero, dataBR(l.data), l.natureza, l.destino, l.valor, l.status, chave(l).replace(/ /g, "")])])}><Icone n="baixar" t={16} /> CSV para a contabilidade</button>}>
        <div className="filtros">
          <select className="input" value={dias} onChange={(ev) => setDias(Number(ev.target.value))}><option value={1}>Hoje e ontem</option><option value={7}>7 dias</option><option value={30}>30 dias</option></select>
          <select className="input" value={tipo} onChange={(ev) => setTipo(ev.target.value)}><option value="">NF-e e NFC-e</option><option>NFC-e</option><option>NF-e</option></select>
          <select className="input" value={status} onChange={(ev) => setStatus(ev.target.value)}><option value="">Qualquer situação</option><option value="autorizada">Autorizada</option><option value="contingencia">Contingência</option><option value="cancelada">Cancelada</option></select>
        </div>
        <Tabela linhas={linhas} chave={(l) => l.id} porPagina={15} onLinha={setAberta}
          colunas={[
            { id: "t", titulo: "Modelo", render: (l) => <Selo tom={l.tipo === "NFC-e" ? "azul" : "roxo"}>{l.tipo}</Selo> },
            { id: "n", titulo: "Número", valor: (l) => l.numero },
            { id: "d", titulo: "Emissão", valor: (l) => l.data, render: (l) => `${dataBR(l.data)} ${horaBR(l.data)}` },
            { id: "nat", titulo: "Natureza", valor: (l) => l.natureza, render: (l) => <>{l.natureza}<small className="bloco suave">{l.destino} · {nomeLoja(e, l.lojaId)}</small></> },
            { id: "v", titulo: "Valor", valor: (l) => l.valor, render: (l) => brl(l.valor), alinhar: "dir" },
            { id: "s", titulo: "Situação", render: (l) => <Selo tom={l.status === "autorizada" ? "verde" : l.status === "contingencia" ? "laranja" : "vermelho"}>{l.status === "contingencia" ? "contingência" : l.status}</Selo> },
          ]} />
      </Painel>
      {aberta && (
        <Modal titulo={`${aberta.tipo} nº ${aberta.numero}`} onFechar={() => setAberta(null)} largura={560} rodape={<button className="btn" onClick={() => window.print()}><Icone n="imprimir" t={16} /> Imprimir DANFE</button>}>
          <div className="danfe imprimivel">
            <p><b>{e.empresa.nome}</b> · CNPJ {e.empresa.cnpj} · {nomeLoja(e, aberta.lojaId)}</p>
            <p>{aberta.natureza} · série {e.fiscal.serie} · emitida em {dataBR(aberta.data)} {horaBR(aberta.data)}</p>
            <p>Destinatário: {aberta.destino}</p>
            {venda && (
              <table className="tabela compacta"><tbody>
                {venda.itens.map((i) => <tr key={i.sku}><td>{i.qtd}× {descSku(e, i.sku)}</td><td className="dir">{brl((i.preco - i.desconto) * i.qtd)}</td></tr>)}
              </tbody></table>
            )}
            <p className="dir"><b>Valor total: {brl(aberta.valor)}</b></p>
            <p className="chave">Chave de acesso<br /><code>{chave(aberta)}</code></p>
            <p className="suave">Demonstração: a chave é ilustrativa e a nota não tem valor fiscal. Na versão de produção, a emissão é feita por um emissor homologado com certificado digital A1.</p>
          </div>
        </Modal>
      )}
    </>
  );
}
