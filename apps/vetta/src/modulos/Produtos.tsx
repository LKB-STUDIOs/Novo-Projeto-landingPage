import { useMemo, useState } from "react";
import { ir, useRota, useSistema } from "../lib/store";
import { Abas, Campo, CampoValor, Icone, Kpi, Modal, Painel, Selo, Tabela, Vazio } from "../ui";
import type { Produto } from "../lib/tipos";
import { abaixoMinimo, descSku, estoqueProduto, nomeLoja, skusDe, TODAS, ultimaVenda } from "../lib/consultas";
import { ajustarEstoque, devolverAoFornecedor, salvarProduto, transferir } from "../lib/acoes";
import { baixarCsv, brl, contem, dataBR, diasEntre, ean, hoje, num, pct, uid } from "../lib/util";
import { sku, partesSku } from "../lib/semente";

type Aba = "catalogo" | "transferencias" | "defeitos";

export default function Produtos() {
  const rota = useRota();
  const aba = (["catalogo", "transferencias", "defeitos"].includes(rota[1]) ? rota[1] : "catalogo") as Aba;
  const novo = rota[1] === "novo";
  return (
    <>
      <Abas abas={[["catalogo", "Catálogo e estoque"], ["transferencias", "Transferências"], ["defeitos", "Peças com defeito"]]} ativa={aba} onChange={(a) => ir(`produtos/${a}`)} />
      {aba === "catalogo" && <Catalogo />}
      {aba === "transferencias" && <Transferencias />}
      {aba === "defeitos" && <Defeitos />}
      {novo && <EditorProduto onFechar={() => ir("produtos")} />}
    </>
  );
}

function Catalogo() {
  const { e, loja } = useSistema();
  const [b, setB] = useState("");
  const [cat, setCat] = useState("");
  const [filtro, setFiltro] = useState<"" | "minimo" | "zerado" | "parado">("");
  const [aberto, setAberto] = useState<Produto | null>(null);
  const [editando, setEditando] = useState<Produto | null>(null);
  const ult = useMemo(() => ultimaVenda(e), [e]);
  const cats = [...new Set(e.produtos.map((p) => p.categoria))];
  const linhas = useMemo(() => e.produtos.filter((p) => p.ativo).map((p) => ({ p, est: estoqueProduto(e, p, loja), ult: ult.get(p.id) })), [e, loja, ult]);
  const nLojas = loja === TODAS ? e.lojas.length : 1;
  const filtradas = linhas.filter(({ p, est, ult: u }) =>
    (!b || contem(p.nome, b) || contem(p.ref, b) || contem(p.marca, b)) && (!cat || p.categoria === cat) &&
    (filtro === "" || (filtro === "minimo" && est < p.estoqueMin * nLojas) || (filtro === "zerado" && est === 0) || (filtro === "parado" && (!u || diasEntre(u, hoje()) > 60))));
  const valorEstoque = linhas.reduce((s, x) => s + x.est * x.p.custo, 0);
  const pecasTot = linhas.reduce((s, x) => s + x.est, 0);
  const minimo = abaixoMinimo(e, loja);

  return (
    <>
      <div className="kpis">
        <Kpi rotulo="Produtos ativos" valor={num(linhas.length)} detalhe={`${num(linhas.reduce((s, x) => s + skusDe(x.p).length, 0))} itens de grade`} />
        <Kpi rotulo="Peças em estoque" valor={num(pecasTot)} detalhe={nomeLoja(e, loja)} />
        <Kpi rotulo="Valor do estoque (custo)" valor={brl(valorEstoque)} tom="roxo" />
        <Kpi rotulo="Abaixo do mínimo" valor={num(minimo.length)} detalhe="Veja a sugestão de compra" tom={minimo.length ? "laranja" : "verde"} onClick={() => ir("compras/sugestao")} />
      </div>
      <Painel titulo="Produtos" acao={<>
        <button className="btn" onClick={() => baixarCsv("produtos.csv", [["Referência", "Produto", "Categoria", "Marca", "Custo", "Preço", "Estoque"], ...filtradas.map(({ p, est }) => [p.ref, p.nome, p.categoria, p.marca, p.custo, p.preco, est])])}><Icone n="baixar" t={16} /> CSV</button>
        <a className="btn btn-primario" href="#/produtos/novo"><Icone n="mais" t={16} /> Novo produto</a>
      </>}>
        <div className="filtros">
          <input className="input" placeholder="Buscar por nome, referência ou marca" value={b} onChange={(ev) => setB(ev.target.value)} />
          <select className="input" value={cat} onChange={(ev) => setCat(ev.target.value)}><option value="">Todas as categorias</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
          <select className="input" value={filtro} onChange={(ev) => setFiltro(ev.target.value as typeof filtro)}>
            <option value="">Qualquer situação</option><option value="minimo">Abaixo do mínimo</option><option value="zerado">Sem estoque</option><option value="parado">Sem venda há 60+ dias</option>
          </select>
        </div>
        <Tabela linhas={filtradas} chave={(x) => x.p.id} onLinha={(x) => setAberto(x.p)} ordemInicial={["nome", "asc"]}
          colunas={[
            { id: "ref", titulo: "Ref.", valor: (x) => x.p.ref, render: (x) => <span className="nowrap">{x.p.ref}</span> },
            { id: "nome", titulo: "Produto", valor: (x) => x.p.nome, render: (x) => <><b>{x.p.nome}</b><small className="bloco suave">{x.p.marca} · {x.p.colecao}{x.p.publicado && " · online"}</small></> },
            { id: "cat", titulo: "Categoria", valor: (x) => x.p.categoria },
            { id: "preco", titulo: "Preço", valor: (x) => x.p.preco, render: (x) => brl(x.p.preco), alinhar: "dir" },
            { id: "margem", titulo: "Margem", valor: (x) => 1 - x.p.custo / x.p.preco, render: (x) => pct(1 - x.p.custo / x.p.preco, 0), alinhar: "dir" },
            { id: "est", titulo: "Estoque", valor: (x) => x.est, alinhar: "dir", render: (x) => (
              <>{num(x.est)} {x.est === 0 ? <Selo tom="vermelho">zerado</Selo> : x.est < x.p.estoqueMin * nLojas ? <Selo tom="amarelo">baixo</Selo> : null}</>
            ) },
            { id: "ult", titulo: "Última venda", valor: (x) => x.ult ?? "", render: (x) => (x.ult ? <>{dataBR(x.ult)}{diasEntre(x.ult, hoje()) > 60 && <Selo tom="laranja">parado</Selo>}</> : "—") },
          ]} />
      </Painel>
      {aberto && <DetalheProduto produto={aberto} onFechar={() => setAberto(null)} onEditar={() => { setEditando(aberto); setAberto(null); }} />}
      {editando && <EditorProduto produto={editando} onFechar={() => setEditando(null)} />}
    </>
  );
}

function DetalheProduto({ produto, onFechar, onEditar }: { produto: Produto; onFechar: () => void; onEditar: () => void }) {
  const { e, loja, agir } = useSistema();
  const [lojaGrade, setLojaGrade] = useState(loja === TODAS ? e.lojas[0].id : loja);
  const [ajuste, setAjuste] = useState<string | null>(null);
  const [novoValor, setNovoValor] = useState(0);
  const p = e.produtos.find((x) => x.id === produto.id) ?? produto;
  return (
    <Modal titulo={<>{p.nome} <small className="suave">{p.ref}</small></>} onFechar={onFechar} largura={860}
      rodape={<><button className="btn" onClick={() => ir("produtos/transferencias")}>Transferir entre lojas</button><button className="btn btn-primario" onClick={onEditar}><Icone n="editar" t={16} /> Editar produto</button></>}>
      <div className="detalhe-prod">
        <dl className="dl-grade">
          <div><dt>Categoria</dt><dd>{p.categoria}</dd></div>
          <div><dt>Marca</dt><dd>{p.marca}</dd></div>
          <div><dt>Coleção</dt><dd>{p.colecao}</dd></div>
          <div><dt>Custo</dt><dd>{brl(p.custo)}</dd></div>
          <div><dt>Preço</dt><dd>{brl(p.preco)}</dd></div>
          <div><dt>Markup</dt><dd>{num(p.preco / p.custo, 2)}</dd></div>
          <div><dt>Mínimo / máximo por loja</dt><dd>{p.estoqueMin} / {p.estoqueMax}</dd></div>
          <div><dt>NCM</dt><dd>{p.ncm}</dd></div>
        </dl>
        <div className="por-loja">
          {e.lojas.map((l) => (
            <button key={l.id} className={`chip ${lojaGrade === l.id ? "ativo" : ""}`} onClick={() => setLojaGrade(l.id)}>
              {l.nome}: <b>{estoqueProduto(e, p, l.id)}</b>
            </button>
          ))}
        </div>
        <div className="grade-rolar">
          <table className="grade-tab">
            <thead><tr><th>Cor \ Tam.</th>{p.tamanhos.map((t) => <th key={t}>{t}</th>)}<th>Total</th></tr></thead>
            <tbody>
              {p.cores.map((c) => (
                <tr key={c}>
                  <th>{c}</th>
                  {p.tamanhos.map((t) => {
                    const s = sku(p.id, c, t);
                    const q = e.estoque[lojaGrade]?.[s] ?? 0;
                    return <td key={t}><button className={`celula ${q === 0 ? "zerada" : q <= 1 ? "pouca" : ""}`} title={`Ajustar ${c} ${t} · EAN ${ean(s)}`} onClick={() => { setAjuste(s); setNovoValor(q); }}><b>{q}</b></button></td>;
                  })}
                  <td className="dir"><b>{p.tamanhos.reduce((a, t) => a + (e.estoque[lojaGrade]?.[sku(p.id, c, t)] ?? 0), 0)}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="suave">Clique em uma célula para fazer um ajuste de inventário.</p>
      </div>
      {ajuste && (
        <Modal titulo="Ajuste de estoque" onFechar={() => setAjuste(null)} largura={380}
          rodape={<button className="btn btn-primario" onClick={() => { agir((r) => ajustarEstoque(r, lojaGrade, ajuste, novoValor), "Estoque ajustado."); setAjuste(null); }}>Salvar</button>}>
          <p>{descSku(e, ajuste)} · {nomeLoja(e, lojaGrade)}</p>
          <Campo rotulo="Quantidade contada"><input className="input" type="number" min={0} value={novoValor} onChange={(ev) => setNovoValor(Number(ev.target.value))} /></Campo>
        </Modal>
      )}
    </Modal>
  );
}

function EditorProduto({ produto, onFechar }: { produto?: Produto; onFechar: () => void }) {
  const { e, agir } = useSistema();
  const [p, setP] = useState<Produto>(produto ?? {
    id: uid("p"), ref: "", nome: "", categoria: "Tênis", marca: "", colecao: "Verão 2026", custo: 0, preco: 0, cores: [], tamanhos: [],
    estoqueMin: 6, estoqueMax: 20, ncm: "6403.99.90", publicado: true, ativo: true, criadoEm: hoje(),
  });
  const [cores, setCores] = useState(p.cores.join(", "));
  const [tams, setTams] = useState(p.tamanhos.join(", "));
  const cats = [...new Set(e.produtos.map((x) => x.categoria))];
  const salvar = () => {
    const final = { ...p, ref: p.ref || `NOV-${Math.floor(Math.random() * 9000 + 1000)}`, cores: cores.split(",").map((x) => x.trim()).filter(Boolean), tamanhos: tams.split(",").map((x) => x.trim()).filter(Boolean) };
    const ok = agir((r) => salvarProduto(r, final), produto ? "Produto atualizado." : "Produto cadastrado.");
    if (ok !== undefined) onFechar();
  };
  const margem = p.preco > 0 ? 1 - p.custo / p.preco : 0;
  return (
    <Modal titulo={produto ? "Editar produto" : "Novo produto"} onFechar={onFechar} largura={680}
      rodape={<><button className="btn" onClick={onFechar}>Cancelar</button><button className="btn btn-primario" onClick={salvar}>Salvar</button></>}>
      <div className="form-grade">
        <Campo rotulo="Nome" largo><input className="input" value={p.nome} onChange={(ev) => setP({ ...p, nome: ev.target.value })} /></Campo>
        <Campo rotulo="Referência"><input className="input" value={p.ref} placeholder="Automática" onChange={(ev) => setP({ ...p, ref: ev.target.value })} /></Campo>
        <Campo rotulo="Categoria"><input className="input" list="cats" value={p.categoria} onChange={(ev) => setP({ ...p, categoria: ev.target.value })} /><datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist></Campo>
        <Campo rotulo="Marca"><input className="input" value={p.marca} onChange={(ev) => setP({ ...p, marca: ev.target.value })} /></Campo>
        <Campo rotulo="Coleção"><input className="input" value={p.colecao} onChange={(ev) => setP({ ...p, colecao: ev.target.value })} /></Campo>
        <Campo rotulo="Custo (R$)"><CampoValor className="input" valor={p.custo} onChange={(v) => setP({ ...p, custo: v })} /></Campo>
        <Campo rotulo="Preço de venda (R$)" dica={p.preco ? `Margem ${pct(margem, 0)} · markup ${num(p.custo ? p.preco / p.custo : 0, 2)}` : undefined}><CampoValor className="input" valor={p.preco} onChange={(v) => setP({ ...p, preco: v })} /></Campo>
        <Campo rotulo="Cores (separe por vírgula)" largo><input className="input" value={cores} onChange={(ev) => setCores(ev.target.value)} placeholder="Preto, Branco" /></Campo>
        <Campo rotulo="Tamanhos (separe por vírgula)" largo><input className="input" value={tams} onChange={(ev) => setTams(ev.target.value)} placeholder="34, 35, 36, 37" /></Campo>
        <Campo rotulo="Estoque mínimo por loja"><input className="input" type="number" value={p.estoqueMin} onChange={(ev) => setP({ ...p, estoqueMin: Number(ev.target.value) })} /></Campo>
        <Campo rotulo="Estoque máximo por loja"><input className="input" type="number" value={p.estoqueMax} onChange={(ev) => setP({ ...p, estoqueMax: Number(ev.target.value) })} /></Campo>
        <Campo rotulo="NCM"><input className="input" value={p.ncm} onChange={(ev) => setP({ ...p, ncm: ev.target.value })} /></Campo>
        <label className="check"><input type="checkbox" checked={p.publicado} onChange={(ev) => setP({ ...p, publicado: ev.target.checked })} /> Vender também online (loja virtual e catálogo)</label>
        {produto && <label className="check"><input type="checkbox" checked={!p.ativo} onChange={(ev) => setP({ ...p, ativo: !ev.target.checked })} /> Inativar produto</label>}
      </div>
    </Modal>
  );
}

function Transferencias() {
  const { e, agir } = useSistema();
  const [de, setDe] = useState(e.lojas[0].id);
  const [para, setPara] = useState(e.lojas[1].id);
  const [prodId, setProdId] = useState("");
  const [qtd, setQtd] = useState<Record<string, number>>({});
  const p = e.produtos.find((x) => x.id === prodId);
  const enviar = () => {
    const r = agir((x) => transferir(x, de, para, Object.entries(qtd).map(([s, q]) => ({ sku: s, qtd: q }))), "Transferência registrada e NF-e emitida.");
    if (r !== undefined) setQtd({});
  };
  return (
    <div className="duas-colunas">
      <Painel titulo="Nova transferência">
        <div className="form-grade">
          <Campo rotulo="Sai da loja"><select className="input" value={de} onChange={(ev) => setDe(ev.target.value)}>{e.lojas.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</select></Campo>
          <Campo rotulo="Vai para"><select className="input" value={para} onChange={(ev) => setPara(ev.target.value)}>{e.lojas.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</select></Campo>
          <Campo rotulo="Produto" largo>
            <select className="input" value={prodId} onChange={(ev) => { setProdId(ev.target.value); setQtd({}); }}>
              <option value="">Escolha…</option>
              {e.produtos.filter((x) => x.ativo).map((x) => <option key={x.id} value={x.id}>{x.nome} ({estoqueProduto(e, x, de)} na origem)</option>)}
            </select>
          </Campo>
        </div>
        {p && (
          <div className="grade-rolar">
            <table className="grade-tab">
              <thead><tr><th>Cor \ Tam.</th>{p.tamanhos.map((t) => <th key={t}>{t}</th>)}</tr></thead>
              <tbody>
                {p.cores.map((c) => (
                  <tr key={c}><th>{c}</th>
                    {p.tamanhos.map((t) => {
                      const s = sku(p.id, c, t);
                      const disp = e.estoque[de]?.[s] ?? 0;
                      return <td key={t}><input className="input-grade" type="number" min={0} max={disp} disabled={!disp} value={qtd[s] ?? ""} placeholder={String(disp)} onChange={(ev) => setQtd({ ...qtd, [s]: Math.min(disp, Number(ev.target.value)) })} title={`Disponível: ${disp}`} /></td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="acoes-dir"><button className="btn btn-primario" onClick={enviar} disabled={!p}>Transferir e emitir NF-e</button></div>
      </Painel>
      <Painel titulo="Histórico">
        {e.transferencias.length ? (
          <ul className="lista-simples">
            {[...e.transferencias].reverse().map((t) => (
              <li key={t.id}><span><b>{nomeLoja(e, t.de)} → {nomeLoja(e, t.para)}</b><small>{dataBR(t.data)} · NF-e {t.nota} · {t.itens.reduce((s, i) => s + i.qtd, 0)} peças</small></span></li>
            ))}
          </ul>
        ) : <Vazio>Nenhuma transferência ainda.</Vazio>}
      </Painel>
    </div>
  );
}

function Defeitos() {
  const { e, agir } = useSistema();
  const linhas = Object.entries(e.defeitos).flatMap(([l, m]) => Object.entries(m).map(([s, q]) => ({ l, s, q })));
  return (
    <Painel titulo="Peças com defeito separadas da venda" info="Vêm das trocas marcadas como defeito. Não entram no estoque vendável.">
      <Tabela linhas={linhas} chave={(x) => x.l + x.s} vazio="Nenhuma peça com defeito. As trocas marcadas como defeito aparecem aqui."
        colunas={[
          { id: "loja", titulo: "Loja", render: (x) => nomeLoja(e, x.l) },
          { id: "item", titulo: "Item", render: (x) => descSku(e, x.s) },
          { id: "marca", titulo: "Fornecedor/marca", render: (x) => e.produtos.find((p) => p.id === partesSku(x.s).produtoId)?.marca },
          { id: "q", titulo: "Qtd", render: (x) => x.q, alinhar: "dir" },
          { id: "a", titulo: "", render: (x) => <button className="btn btn-mini" onClick={() => agir((r) => devolverAoFornecedor(r, x.l, x.s), "Devolvido ao fornecedor.")}>Devolver ao fornecedor</button> },
        ]} />
    </Painel>
  );
}
