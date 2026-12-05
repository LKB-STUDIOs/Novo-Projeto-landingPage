import { useMemo, useState } from "react";
import { ir, useRota, useSistema } from "../lib/store";
import { Abas, Campo, CampoValor, Icone, Kpi, Medidor, Modal, Painel, Selo, Tabela } from "../ui";
import type { Cliente } from "../lib/tipos";
import { atrasadas, bloqueado, emAberto, inadimplentes, limiteUsado, nomeLoja, somaVendas, TODAS, valorAtualizado } from "../lib/consultas";
import { receberParcela, salvarCliente } from "../lib/acoes";
import { brl, contem, cpfValido, dataBR, diasEntre, formataCpf, hoje, MESES_LONGOS, num, uid } from "../lib/util";
import { Cupom } from "./Pdv";

type Aba = "lista" | "inadimplencia" | "aniversariantes";

export default function Clientes() {
  const rota = useRota();
  const aba = (["lista", "inadimplencia", "aniversariantes"].includes(rota[1]) ? rota[1] : "lista") as Aba;
  return (
    <>
      <Abas abas={[["lista", "Clientes"], ["inadimplencia", "Crediário e inadimplência"], ["aniversariantes", "Aniversariantes"]]} ativa={aba} onChange={(a) => ir(`clientes/${a}`)} />
      {aba === "lista" && <Lista />}
      {aba === "inadimplencia" && <Inadimplencia />}
      {aba === "aniversariantes" && <Aniversariantes />}
      {rota[1] === "novo" && <EditorCliente onFechar={() => history.back()} />}
    </>
  );
}

function Lista() {
  const { e } = useSistema();
  const [b, setB] = useState("");
  const [aberto, setAberto] = useState<string | null>(null);
  const compras = useMemo(() => {
    const m = new Map<string, { n: number; total: number; ult: string }>();
    for (const v of e.vendas) if (v.clienteId && !v.cancelada) {
      const x = m.get(v.clienteId) ?? { n: 0, total: 0, ult: "" };
      x.n++; x.total += v.total; if (v.data > x.ult) x.ult = v.data;
      m.set(v.clienteId, x);
    }
    return m;
  }, [e.vendas]);
  const lista = e.clientes.filter((c) => !b || contem(c.nome, b) || c.cpf.includes(b) || c.telefone.includes(b));
  const abertoTotal = emAberto(e).reduce((s, p) => s + p.valor, 0);
  const atrasoTotal = atrasadas(e).reduce((s, p) => s + p.valor, 0);
  return (
    <>
      <div className="kpis">
        <Kpi rotulo="Clientes cadastrados" valor={num(e.clientes.length)} />
        <Kpi rotulo="Carteira do crediário" valor={brl(abertoTotal)} detalhe="Parcelas a receber" tom="roxo" />
        <Kpi rotulo="Em atraso" valor={brl(atrasoTotal)} detalhe={`${num((atrasoTotal / Math.max(1, abertoTotal)) * 100, 1)}% da carteira`} tom="vermelho" onClick={() => ir("clientes/inadimplencia")} />
        <Kpi rotulo="Crediário bloqueado" valor={num(e.clientes.filter((c) => bloqueado(e, c.id)).length)} detalhe="Atraso acima de 30 dias" />
      </div>
      <Painel titulo="Clientes" acao={<a className="btn btn-primario" href="#/clientes/novo"><Icone n="mais" t={16} /> Novo cliente</a>}>
        <div className="filtros"><input className="input" placeholder="Nome, CPF ou telefone" value={b} onChange={(ev) => setB(ev.target.value)} /></div>
        <Tabela linhas={lista} chave={(c) => c.id} onLinha={(c) => setAberto(c.id)} ordemInicial={["nome", "asc"]}
          colunas={[
            { id: "nome", titulo: "Nome", valor: (c) => c.nome, render: (c) => <><b>{c.nome}</b><small className="bloco suave">{c.cpf}</small></> },
            { id: "tel", titulo: "Telefone", valor: (c) => c.telefone },
            { id: "cid", titulo: "Cidade", valor: (c) => c.cidade },
            { id: "comp", titulo: "Compras", valor: (c) => compras.get(c.id)?.total ?? 0, render: (c) => <>{brl(compras.get(c.id)?.total ?? 0)}<small className="bloco suave">{compras.get(c.id)?.n ?? 0} compras</small></>, alinhar: "dir" },
            { id: "lim", titulo: "Limite usado", valor: (c) => limiteUsado(e, c.id) / c.limite, render: (c) => { const u = limiteUsado(e, c.id); return <span className="lim"><Medidor valor={u} max={c.limite} tom={u / c.limite > 0.85 ? "vermelho" : u / c.limite > 0.6 ? "amarelo" : "verde"} /><small>{brl(u)} de {brl(c.limite)}</small></span>; } },
            { id: "sit", titulo: "Situação", render: (c) => bloqueado(e, c.id) ? <Selo tom="vermelho">bloqueado</Selo> : atrasadas(e, c.id).length ? <Selo tom="amarelo">em atraso</Selo> : <Selo tom="verde">em dia</Selo> },
          ]} />
      </Painel>
      {aberto && <FichaCliente id={aberto} onFechar={() => setAberto(null)} />}
    </>
  );
}

export function FichaCliente({ id, onFechar }: { id: string; onFechar: () => void }) {
  const { e, agir, avisar } = useSistema();
  const c = e.clientes.find((x) => x.id === id)!;
  const [editando, setEditando] = useState(false);
  const [cupom, setCupom] = useState<string | null>(null);
  const parcelas = emAberto(e, id).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const vendas = e.vendas.filter((v) => v.clienteId === id).slice(-12).reverse();
  const usado = limiteUsado(e, id);
  const atr = atrasadas(e, id);
  const copiarCobranca = () => {
    const tot = atr.reduce((s, p) => s + valorAtualizado(p).valor, 0);
    const msg = `Olá, ${c.nome.split(" ")[0]}! Aqui é da ${e.empresa.nome}. Identificamos ${atr.length} parcela(s) em aberto no crediário, total atualizado de ${brl(tot)}. Podemos te ajudar a regularizar? Aceitamos Pix e cartão.`;
    navigator.clipboard?.writeText(msg).then(() => avisar("Mensagem de cobrança copiada."), () => avisar("Não foi possível copiar.", "erro"));
  };
  return (
    <Modal titulo={c.nome} onFechar={onFechar} largura={820}
      rodape={<>
        {atr.length > 0 && <button className="btn" onClick={copiarCobranca}>Copiar mensagem de cobrança</button>}
        <button className="btn btn-primario" onClick={() => setEditando(true)}><Icone n="editar" t={16} /> Editar cadastro</button>
      </>}>
      <dl className="dl-grade">
        <div><dt>CPF</dt><dd>{c.cpf}</dd></div>
        <div><dt>Telefone</dt><dd>{c.telefone}</dd></div>
        <div><dt>Cidade</dt><dd>{c.cidade}</dd></div>
        <div><dt>Nascimento</dt><dd>{dataBR(c.nascimento)}</dd></div>
        <div><dt>Cliente desde</dt><dd>{dataBR(c.criadoEm)}</dd></div>
        <div><dt>Limite de crédito</dt><dd>{brl(c.limite)}</dd></div>
        <div><dt>Disponível</dt><dd className={c.limite - usado < 0 ? "neg" : "pos"}>{brl(c.limite - usado)}</dd></div>
        <div><dt>Situação</dt><dd>{bloqueado(e, id) ? <Selo tom="vermelho">crediário bloqueado</Selo> : atr.length ? <Selo tom="amarelo">em atraso</Selo> : <Selo tom="verde">em dia</Selo>}</dd></div>
      </dl>
      <h4 className="subtitulo">Parcelas em aberto</h4>
      <Tabela linhas={parcelas} chave={(p) => p.id} porPagina={6} compacta vazio="Nenhuma parcela em aberto."
        colunas={[
          { id: "p", titulo: "Parcela", render: (p) => `${p.n}/${p.de}` },
          { id: "v", titulo: "Venda", render: (p) => e.vendas.find((v) => v.id === p.vendaId)?.numero },
          { id: "venc", titulo: "Vencimento", render: (p) => <>{dataBR(p.vencimento)}{p.vencimento < hoje() && <Selo tom="vermelho">{diasEntre(p.vencimento, hoje())} dias</Selo>}</> },
          { id: "val", titulo: "Valor", render: (p) => brl(p.valor), alinhar: "dir" },
          { id: "atu", titulo: "Atualizado", render: (p) => { const a = valorAtualizado(p); return <span title={a.atraso ? `Multa ${brl(a.multa)} + juros ${brl(a.juros)}` : ""}>{brl(a.valor)}</span>; }, alinhar: "dir" },
          { id: "a", titulo: "", render: (p) => <button className="btn btn-mini" onClick={() => agir((r) => receberParcela(r, p.id), (v) => `Parcela recebida: ${brl(v)}.`)}>Receber</button> },
        ]} />
      <h4 className="subtitulo">Últimas compras</h4>
      <ul className="lista-simples">
        {vendas.map((v) => (
          <li key={v.id}><button className="linha-botao" onClick={() => setCupom(v.id)}><span>Nº {v.numero} · {dataBR(v.data)} · {nomeLoja(e, v.lojaId)}{v.cancelada && <Selo tom="vermelho">cancelada</Selo>}</span><b>{brl(v.total)}</b></button></li>
        ))}
        {!vendas.length && <li className="suave">Sem compras registradas.</li>}
      </ul>
      <p className="suave">Total comprado: {brl(somaVendas(e.vendas.filter((v) => v.clienteId === id && !v.cancelada)))}</p>
      {editando && <EditorCliente cliente={c} onFechar={() => setEditando(false)} />}
      {cupom && <Cupom venda={e.vendas.find((v) => v.id === cupom)!} onFechar={() => setCupom(null)} />}
    </Modal>
  );
}

function EditorCliente({ cliente, onFechar }: { cliente?: Cliente; onFechar: () => void }) {
  const { agir } = useSistema();
  const [c, setC] = useState<Cliente>(cliente ?? { id: uid("c"), nome: "", cpf: "", telefone: "", cidade: "Londrina", nascimento: "", limite: 500, criadoEm: hoje() });
  const cpfOk = cpfValido(c.cpf);
  const salvar = () => {
    if (!cpfOk) return;
    const r = agir((x) => salvarCliente(x, c), cliente ? "Cadastro atualizado." : "Cliente cadastrado.");
    if (r !== undefined) onFechar();
  };
  return (
    <Modal titulo={cliente ? "Editar cliente" : "Novo cliente"} onFechar={onFechar} largura={600}
      rodape={<><button className="btn" onClick={onFechar}>Cancelar</button><button className="btn btn-primario" disabled={!cpfOk || !c.nome.trim()} onClick={salvar}>Salvar</button></>}>
      <div className="form-grade">
        <Campo rotulo="Nome completo" largo><input className="input" value={c.nome} onChange={(ev) => setC({ ...c, nome: ev.target.value })} /></Campo>
        <Campo rotulo="CPF" dica={c.cpf && !cpfOk ? "CPF inválido" : undefined}><input className="input" value={c.cpf} onChange={(ev) => setC({ ...c, cpf: formataCpf(ev.target.value) })} inputMode="numeric" /></Campo>
        <Campo rotulo="Telefone"><input className="input" value={c.telefone} onChange={(ev) => setC({ ...c, telefone: ev.target.value })} /></Campo>
        <Campo rotulo="Cidade"><input className="input" value={c.cidade} onChange={(ev) => setC({ ...c, cidade: ev.target.value })} /></Campo>
        <Campo rotulo="Nascimento"><input className="input" type="date" value={c.nascimento} onChange={(ev) => setC({ ...c, nascimento: ev.target.value })} /></Campo>
        <Campo rotulo="Limite de crédito (R$)"><CampoValor className="input" valor={c.limite} onChange={(v) => setC({ ...c, limite: v })} /></Campo>
        <Campo rotulo="Observações" largo><textarea className="input" rows={2} value={c.obs ?? ""} onChange={(ev) => setC({ ...c, obs: ev.target.value })} /></Campo>
      </div>
    </Modal>
  );
}

function Inadimplencia() {
  const { e, loja } = useSistema();
  const [aberto, setAberto] = useState<string | null>(null);
  const lista = inadimplentes(e, loja);
  const faixas = [[1, 30], [31, 60], [61, 90], [91, 9999]].map(([a, b]) => ({
    rot: b > 999 ? "mais de 90 dias" : `${a} a ${b} dias`,
    v: atrasadas(e).filter((p) => (loja === TODAS || p.lojaId === loja) && diasEntre(p.vencimento, hoje()) >= a && diasEntre(p.vencimento, hoje()) <= b).reduce((s, p) => s + p.valor, 0),
  }));
  return (
    <>
      <div className="kpis">
        {faixas.map((f, i) => <Kpi key={f.rot} rotulo={`Atraso de ${f.rot}`} valor={brl(f.v)} tom={i >= 2 ? "vermelho" : i === 1 ? "laranja" : undefined} />)}
      </div>
      <Painel titulo="Clientes em atraso" info={`Valor atualizado com multa de 2% e juros de 1% ao mês, pró-rata. ${nomeLoja(e, loja)}.`}>
        <Tabela linhas={lista} chave={(x) => x.cliente.id} onLinha={(x) => setAberto(x.cliente.id)} ordemInicial={["total", "desc"]}
          colunas={[
            { id: "n", titulo: "Cliente", valor: (x) => x.cliente.nome, render: (x) => <><b>{x.cliente.nome}</b><small className="bloco suave">{x.cliente.telefone}</small></> },
            { id: "p", titulo: "Parcelas", valor: (x) => x.parcelas, alinhar: "dir" },
            { id: "m", titulo: "Maior atraso", valor: (x) => x.maiorAtraso, render: (x) => <Selo tom={x.maiorAtraso > 60 ? "vermelho" : x.maiorAtraso > 30 ? "laranja" : "amarelo"}>{x.maiorAtraso} dias</Selo> },
            { id: "total", titulo: "Total atualizado", valor: (x) => x.total, render: (x) => <b>{brl(x.total)}</b>, alinhar: "dir" },
          ]} />
      </Painel>
      {aberto && <FichaCliente id={aberto} onFechar={() => setAberto(null)} />}
    </>
  );
}

function Aniversariantes() {
  const { e } = useSistema();
  const [mes, setMes] = useState(new Date().getMonth());
  const lista = e.clientes.filter((c) => Number(c.nascimento.slice(5, 7)) - 1 === mes).sort((a, b) => a.nascimento.slice(8).localeCompare(b.nascimento.slice(8)));
  return (
    <Painel titulo="Aniversariantes" acao={<select className="input" value={mes} onChange={(ev) => setMes(Number(ev.target.value))}>{MESES_LONGOS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select>}>
      <Tabela linhas={lista} chave={(c) => c.id} vazio="Nenhum aniversariante no mês."
        colunas={[
          { id: "d", titulo: "Dia", render: (c) => c.nascimento.slice(8) },
          { id: "n", titulo: "Cliente", render: (c) => c.nome },
          { id: "t", titulo: "Telefone", render: (c) => c.telefone },
          { id: "i", titulo: "Idade", render: (c) => `${new Date().getFullYear() - Number(c.nascimento.slice(0, 4))} anos` },
        ]} />
      <p className="suave">Dica: aproveite a lista para enviar um cupom de aniversário.</p>
    </Painel>
  );
}
