import { useEffect, useMemo, useRef, useState } from "react";
import { useSistema } from "../lib/store";
import { CampoValor, Campo, Icone, Modal, Selo } from "../ui";
import type { FormaPagamento, ItemVenda, Pagamento, Produto, Venda } from "../lib/tipos";
import { bloqueado, descSku, estoqueSku, limiteUsado, nomeCliente, nomeVendedor, produtoDe, TODAS } from "../lib/consultas";
import { registrarVenda } from "../lib/acoes";
import { brl, contem, dataBR, ean, formataCpf, horaBR, r2, semAcento } from "../lib/util";
import { sku } from "../lib/semente";

const FORMAS: [FormaPagamento, string][] = [
  ["dinheiro", "Dinheiro"], ["pix", "Pix"], ["debito", "Débito"], ["credito", "Crédito"], ["crediario", "Crediário"], ["vale", "Vale-troca"],
];

export default function Pdv() {
  const { e, loja, setLoja, agir } = useSistema();
  const lojaPdv = loja === TODAS ? e.lojas[0].id : loja;
  const vendedores = e.vendedores.filter((v) => v.lojaId === lojaPdv && v.ativo && v.id !== "v9");
  const [vendedorId, setVendedorId] = useState(vendedores[0]?.id ?? "");
  const [clienteId, setClienteId] = useState<string | undefined>();
  const [itens, setItens] = useState<ItemVenda[]>([]);
  const [descontoTotal, setDescontoTotal] = useState(0);
  const [busca, setBusca] = useState("");
  const [grade, setGrade] = useState<Produto | null>(null);
  const [pagando, setPagando] = useState(false);
  const [escolhendoCliente, setEscolhendoCliente] = useState(false);
  const [cupom, setCupom] = useState<Venda | null>(null);
  const buscaRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (!vendedores.some((v) => v.id === vendedorId)) setVendedorId(vendedores[0]?.id ?? ""); }, [lojaPdv]); // eslint-disable-line

  const bruto = r2(itens.reduce((s, i) => s + (i.preco - i.desconto) * i.qtd, 0));
  const total = r2(Math.max(0, bruto - descontoTotal));
  const qtdPecas = itens.reduce((s, i) => s + i.qtd, 0);

  // atalhos de teclado do caixa
  useEffect(() => {
    const f = (ev: KeyboardEvent) => {
      if (document.querySelector(".modal")) return;
      if (ev.key === "F2") { ev.preventDefault(); buscaRef.current?.focus(); }
      if (ev.key === "F4") { ev.preventDefault(); setEscolhendoCliente(true); }
      if (ev.key === "F9" && itens.length) { ev.preventDefault(); setPagando(true); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [itens.length]);

  const resultados = useMemo(() => {
    const b = busca.trim();
    if (!b) return [];
    return e.produtos.filter((p) => p.ativo && (contem(p.nome, b) || contem(p.ref, b) || contem(p.marca, b) || contem(p.categoria, b))).slice(0, 8);
  }, [busca, e.produtos]);

  const adicionar = (s: string, qtd = 1) => {
    const p = produtoDe(e, s)!;
    setItens((atual) => {
      const i = atual.findIndex((x) => x.sku === s);
      if (i >= 0) return atual.map((x, k) => (k === i ? { ...x, qtd: x.qtd + qtd } : x));
      return [...atual, { sku: s, qtd, preco: p.preco, desconto: 0 }];
    });
  };

  const buscar = (ev: React.FormEvent) => {
    ev.preventDefault();
    const b = busca.trim();
    // leitura de código de barras: EAN completo adiciona direto
    if (/^\d{13}$/.test(b)) {
      for (const p of e.produtos) for (const c of p.cores) for (const t of p.tamanhos) {
        const s = sku(p.id, c, t);
        if (ean(s) === b) { adicionar(s); setBusca(""); return; }
      }
    }
    if (resultados.length === 1) { setGrade(resultados[0]); setBusca(""); }
  };

  const limpar = () => { setItens([]); setDescontoTotal(0); setClienteId(undefined); };

  const finalizar = (pagamentos: Pagamento[]) => {
    const v = agir((r) => registrarVenda(r, { lojaId: lojaPdv, vendedorId, clienteId, itens, desconto: descontoTotal, pagamentos }), (x) => `Venda ${x.numero} concluída.`);
    if (v) { setPagando(false); setCupom(v); limpar(); }
  };

  const cliente = e.clientes.find((c) => c.id === clienteId);

  return (
    <div className="pdv">
      <div className="pdv-esq">
        <div className="pdv-barra">
          <label className="campo-inline">Loja
            <select value={lojaPdv} onChange={(ev) => setLoja(ev.target.value)}>
              {e.lojas.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
            </select>
          </label>
          <label className="campo-inline">Vendedor
            <select value={vendedorId} onChange={(ev) => setVendedorId(ev.target.value)}>
              {vendedores.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}
            </select>
          </label>
          <button className={`btn ${cliente ? "btn-cliente" : ""}`} onClick={() => setEscolhendoCliente(true)}>
            <Icone n="clientes" t={16} /> {cliente ? cliente.nome : "Identificar cliente"} <kbd>F4</kbd>
          </button>
        </div>

        <form className="pdv-busca" onSubmit={buscar}>
          <Icone n="busca" />
          <input ref={buscaRef} autoFocus value={busca} onChange={(ev) => setBusca(ev.target.value)} placeholder="Nome, referência, marca ou código de barras" aria-label="Buscar produto" />
          <kbd>F2</kbd>
          {resultados.length > 0 && (
            <ul className="pdv-resultados">
              {resultados.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => { setGrade(p); setBusca(""); }}>
                    <span><b>{p.nome}</b><small>{p.ref} · {p.marca} · {p.cores.length} cores × {p.tamanhos.length} tamanhos</small></span>
                    <span className="preco">{brl(p.preco)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </form>

        <div className="pdv-itens">
          {itens.length === 0 ? (
            <div className="pdv-vazio">
              <Icone n="pdv" t={40} />
              <p>Busque um produto ou leia o código de barras.</p>
              <div className="sugestoes-rapidas">
                {e.produtos.slice(0, 6).map((p) => <button key={p.id} className="chip" onClick={() => setGrade(p)}>{p.nome}</button>)}
              </div>
            </div>
          ) : (
            <table className="tabela">
              <thead><tr><th>Item</th><th className="centro">Qtd</th><th className="dir">Unitário</th><th className="dir">Desconto</th><th className="dir">Total</th><th /></tr></thead>
              <tbody>
                {itens.map((i, k) => {
                  const est = estoqueSku(e, i.sku, lojaPdv);
                  return (
                    <tr key={i.sku}>
                      <td>{descSku(e, i.sku)}<small className="bloco suave">{ean(i.sku)} · estoque {est}{est - i.qtd < 0 && <Selo tom="vermelho">sem saldo</Selo>}</small></td>
                      <td className="centro">
                        <div className="qtd">
                          <button onClick={() => setItens(itens.map((x, j) => (j === k ? { ...x, qtd: Math.max(1, x.qtd - 1) } : x)))} aria-label="Menos">−</button>
                          <span>{i.qtd}</span>
                          <button onClick={() => setItens(itens.map((x, j) => (j === k ? { ...x, qtd: x.qtd + 1 } : x)))} aria-label="Mais">+</button>
                        </div>
                      </td>
                      <td className="dir">{brl(i.preco)}</td>
                      <td className="dir">
                        <select className="sel-mini" value={i.desconto ? Math.round((i.desconto / i.preco) * 100) : 0} onChange={(ev) => setItens(itens.map((x, j) => (j === k ? { ...x, desconto: r2((x.preco * Number(ev.target.value)) / 100) } : x)))}>
                          {[0, 5, 10, 15, 20].map((d) => <option key={d} value={d}>{d}%</option>)}
                        </select>
                      </td>
                      <td className="dir"><b>{brl((i.preco - i.desconto) * i.qtd)}</b></td>
                      <td><button className="btn-icone" onClick={() => setItens(itens.filter((_, j) => j !== k))} aria-label="Remover item"><Icone n="lixo" t={16} /></button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <aside className="pdv-dir">
        <div className="pdv-total">
          <span>Total a pagar</span>
          <strong>{brl(total)}</strong>
          <small>{qtdPecas} {qtdPecas === 1 ? "peça" : "peças"}{descontoTotal > 0 && ` · desconto ${brl(descontoTotal)}`}</small>
        </div>
        <dl className="pdv-resumo">
          <div><dt>Subtotal</dt><dd>{brl(bruto)}</dd></div>
          <div><dt>Desconto no total</dt><dd><CampoValor className="input-mini" valor={descontoTotal} onChange={(v) => setDescontoTotal(Math.min(v, bruto))} aria-label="Desconto no total" placeholder="0,00" /></dd></div>
          <div><dt>Cliente</dt><dd>{cliente ? <>{cliente.nome}<small className="bloco">{cliente.cpf}</small></> : "Consumidor"}</dd></div>
        </dl>
        <button className="btn btn-primario btn-grande" disabled={!itens.length} onClick={() => setPagando(true)}>Receber <kbd>F9</kbd></button>
        <button className="btn btn-fantasma" disabled={!itens.length} onClick={limpar}>Cancelar venda</button>
        <UltimasVendas lojaId={lojaPdv} onVer={setCupom} />
      </aside>

      {grade && <ModalGrade produto={grade} lojaId={lojaPdv} onFechar={() => setGrade(null)} onAdicionar={(s, q) => { adicionar(s, q); }} />}
      {escolhendoCliente && <ModalCliente onFechar={() => setEscolhendoCliente(false)} onEscolher={(id) => { setClienteId(id); setEscolhendoCliente(false); }} />}
      {pagando && <ModalPagamento total={total} clienteId={clienteId} onFechar={() => setPagando(false)} onConcluir={finalizar} />}
      {cupom && <Cupom venda={cupom} onFechar={() => { setCupom(null); buscaRef.current?.focus(); }} />}
    </div>
  );
}

function UltimasVendas({ lojaId, onVer }: { lojaId: string; onVer: (v: Venda) => void }) {
  const { e } = useSistema();
  const ult = e.vendas.filter((v) => v.lojaId === lojaId && v.canal === "loja").slice(-5).reverse();
  return (
    <div className="ultimas">
      <h4>Últimas vendas</h4>
      {ult.map((v) => (
        <button key={v.id} onClick={() => onVer(v)}>
          <span>Nº {v.numero} · {horaBR(v.data)}{v.cancelada && <Selo tom="vermelho">cancelada</Selo>}</span><b>{brl(v.total)}</b>
        </button>
      ))}
    </div>
  );
}

export function ModalGrade({ produto, lojaId, onFechar, onAdicionar }: { produto: Produto; lojaId: string; onFechar: () => void; onAdicionar: (sku: string, qtd: number) => void }) {
  const { e } = useSistema();
  const [qtd, setQtd] = useState<Record<string, number>>({});
  const totalSel = Object.values(qtd).reduce((a, b) => a + b, 0);
  return (
    <Modal titulo={<>{produto.nome} <small className="suave">{produto.ref} · {brl(produto.preco)}</small></>} onFechar={onFechar} largura={760}
      rodape={<>
        <span className="suave">Clique na célula para somar. Números = estoque nesta loja; entre parênteses, nas outras.</span>
        <button className="btn btn-primario" disabled={!totalSel} onClick={() => { Object.entries(qtd).forEach(([s, q]) => q && onAdicionar(s, q)); onFechar(); }}>Adicionar {totalSel || ""}</button>
      </>}>
      <div className="grade-rolar">
        <table className="grade-tab">
          <thead><tr><th>Cor \ Tam.</th>{produto.tamanhos.map((t) => <th key={t}>{t}</th>)}</tr></thead>
          <tbody>
            {produto.cores.map((c) => (
              <tr key={c}>
                <th>{c}</th>
                {produto.tamanhos.map((t) => {
                  const s = sku(produto.id, c, t);
                  const aqui = e.estoque[lojaId]?.[s] ?? 0;
                  const outras = e.lojas.filter((l) => l.id !== lojaId).reduce((a, l) => a + (e.estoque[l.id]?.[s] ?? 0), 0);
                  const sel = qtd[s] ?? 0;
                  return (
                    <td key={t}>
                      <button className={`celula ${aqui === 0 ? "zerada" : aqui <= 1 ? "pouca" : ""} ${sel ? "marcada" : ""}`}
                        onClick={() => setQtd({ ...qtd, [s]: sel + 1 })}
                        onContextMenu={(ev) => { ev.preventDefault(); setQtd({ ...qtd, [s]: Math.max(0, sel - 1) }); }}
                        title={`${c} ${t}: ${aqui} aqui, ${outras} nas outras lojas`}>
                        <b>{aqui}</b><small>({outras})</small>{sel > 0 && <em>+{sel}</em>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalSel > 0 && <button className="btn btn-fantasma" onClick={() => setQtd({})}>Limpar seleção</button>}
    </Modal>
  );
}

function ModalCliente({ onFechar, onEscolher }: { onFechar: () => void; onEscolher: (id?: string) => void }) {
  const { e } = useSistema();
  const [b, setB] = useState("");
  const lista = e.clientes.filter((c) => !b || contem(c.nome, b) || c.cpf.replace(/\D/g, "").includes(b.replace(/\D/g, "") || "§") || c.telefone.includes(b)).slice(0, 8);
  return (
    <Modal titulo="Identificar cliente" onFechar={onFechar} rodape={<><a className="link" href="#/clientes/novo">Cadastrar novo cliente</a><button className="btn" onClick={() => onEscolher(undefined)}>Vender sem identificar</button></>}>
      <input className="input" placeholder="Nome, CPF ou telefone" value={b} onChange={(ev) => setB(ev.target.value)} />
      <ul className="lista-escolha">
        {lista.map((c) => {
          const bloq = bloqueado(e, c.id);
          return (
            <li key={c.id}>
              <button onClick={() => onEscolher(c.id)}>
                <span><b>{c.nome}</b><small>{c.cpf} · {c.telefone}</small></span>
                <span className="dir">{bloq ? <Selo tom="vermelho">crediário bloqueado</Selo> : <small>Disponível {brl(c.limite - limiteUsado(e, c.id))}</small>}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

function ModalPagamento({ total, clienteId, onFechar, onConcluir }: { total: number; clienteId?: string; onFechar: () => void; onConcluir: (p: Pagamento[]) => void }) {
  const { e } = useSistema();
  const [pags, setPags] = useState<Pagamento[]>([]);
  const pago = r2(pags.reduce((s, p) => s + p.valor, 0));
  const falta = r2(Math.max(0, total - pago));
  const troco = r2(Math.max(0, pago - total));
  const [forma, setForma] = useState<FormaPagamento>("pix");
  const [valor, setValor] = useState(total);
  const [parcelas, setParcelas] = useState(1);
  const [vale, setVale] = useState("");
  useEffect(() => { setValor(falta); }, [falta]);

  const limiteDisp = clienteId ? e.clientes.find((c) => c.id === clienteId)!.limite - limiteUsado(e, clienteId) : 0;
  const valeObj = e.vales.find((v) => semAcento(v.codigo) === semAcento(vale.trim()));
  const aviso =
    forma === "crediario" && !clienteId ? "Identifique o cliente para vender no crediário." :
    forma === "crediario" && clienteId && bloqueado(e, clienteId) ? "Cliente com atraso acima de 30 dias: crediário bloqueado." :
    forma === "crediario" && valor > limiteDisp + 0.009 ? `Limite disponível: ${brl(limiteDisp)}.` :
    forma === "vale" && vale && !valeObj ? "Vale não encontrado." :
    forma === "vale" && valeObj && valeObj.saldo < valor ? `Saldo do vale: ${brl(valeObj.saldo)}.` :
    forma !== "dinheiro" && valor > falta + 0.009 ? "Só o dinheiro pode passar do total (para troco)." : "";

  const incluir = () => {
    if (aviso || valor <= 0) return;
    const p: Pagamento = { forma, valor: r2(valor) };
    if (forma === "credito" || forma === "crediario") p.parcelas = parcelas;
    if (forma === "vale") p.vale = valeObj!.codigo;
    const novo = [...pags, p];
    setPags(novo);
    setParcelas(1);
    setVale("");
  };

  return (
    <Modal titulo="Receber pagamento" onFechar={onFechar} largura={620}
      rodape={<>
        <button className="btn" onClick={onFechar}>Voltar</button>
        <button className="btn btn-primario" disabled={falta > 0} onClick={() => onConcluir(pags)}>Concluir venda e emitir NFC-e</button>
      </>}>
      <div className="pag-topo">
        <div><span>Total</span><b>{brl(total)}</b></div>
        <div><span>Pago</span><b>{brl(pago)}</b></div>
        <div className={falta ? "falta" : "ok"}><span>{troco ? "Troco" : "Falta"}</span><b>{brl(troco || falta)}</b></div>
      </div>
      {falta > 0 && (
        <>
          <div className="formas">
            {FORMAS.map(([f, rot]) => <button key={f} className={forma === f ? "ativa" : ""} onClick={() => { setForma(f); setParcelas(1); }}>{rot}</button>)}
          </div>
          <div className="pag-linha">
            <Campo rotulo="Valor"><CampoValor className="input" valor={valor} onChange={setValor} onKeyDown={(ev) => ev.key === "Enter" && incluir()} /></Campo>
            {(forma === "credito" || forma === "crediario") && (
              <Campo rotulo="Parcelas">
                <select className="input" value={parcelas} onChange={(ev) => setParcelas(Number(ev.target.value))}>
                  {Array.from({ length: forma === "credito" ? 6 : 5 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}× de {brl(valor / n)}</option>)}
                </select>
              </Campo>
            )}
            {forma === "vale" && <Campo rotulo="Código do vale"><input className="input" value={vale} onChange={(ev) => setVale(ev.target.value.toUpperCase())} placeholder="VT-XXXXX" /></Campo>}
            <button className="btn btn-primario" disabled={!!aviso || valor <= 0} onClick={incluir}>Incluir</button>
          </div>
          {forma === "pix" && <p className="suave"><Icone n="qr" t={14} /> O QR Code do Pix aparece no terminal da loja. Confirme aqui quando o cliente pagar.</p>}
          {aviso && <p className="erro-campo">{aviso}</p>}
        </>
      )}
      {pags.length > 0 && (
        <ul className="pags">
          {pags.map((p, i) => (
            <li key={i}>
              <span>{FORMAS.find((f) => f[0] === p.forma)?.[1]}{p.parcelas && p.parcelas > 1 ? ` ${p.parcelas}×` : ""}{p.vale ? ` ${p.vale}` : ""}</span>
              <b>{brl(p.valor)}</b>
              <button className="btn-icone" onClick={() => setPags(pags.filter((_, j) => j !== i))} aria-label="Remover pagamento"><Icone n="x" t={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

export function Cupom({ venda, onFechar }: { venda: Venda; onFechar: () => void }) {
  const { e } = useSistema();
  const loja = e.lojas.find((l) => l.id === venda.lojaId)!;
  const parc = e.parcelas.filter((p) => p.vendaId === venda.id);
  return (
    <Modal titulo={`Venda nº ${venda.numero}`} onFechar={onFechar} largura={420}
      rodape={<><button className="btn" onClick={() => window.print()}><Icone n="imprimir" t={16} /> Imprimir</button><button className="btn btn-primario" onClick={onFechar}>Nova venda</button></>}>
      <div className="cupom imprimivel">
        <p className="c-centro"><b>{e.empresa.nome}</b><br />{loja.nome} · {loja.cidade}<br />CNPJ {e.empresa.cnpj}</p>
        <p className="c-centro c-linha">{venda.nota.tipo} nº {venda.nota.numero} · série {e.fiscal.serie}<br />{dataBR(venda.data)} {horaBR(venda.data)}
          {venda.nota.status === "contingencia" && <><br /><b>EMITIDA EM CONTINGÊNCIA</b></>}
          {venda.cancelada && <><br /><b>VENDA CANCELADA</b></>}
        </p>
        <table>
          <tbody>
            {venda.itens.map((i) => (
              <tr key={i.sku}><td>{i.qtd}× {descSku(e, i.sku)}{i.desconto > 0 && <small> (desc. {brl(i.desconto * i.qtd)})</small>}</td><td>{brl((i.preco - i.desconto) * i.qtd)}</td></tr>
            ))}
            {venda.desconto > 0 && <tr><td>Desconto no total</td><td>−{brl(venda.desconto)}</td></tr>}
            <tr className="c-total"><td>TOTAL</td><td>{brl(venda.total)}</td></tr>
            {venda.pagamentos.map((p, k) => <tr key={k}><td>{FORMAS.find((f) => f[0] === p.forma)?.[1] ?? "Link de pagamento"}{p.parcelas && p.parcelas > 1 ? ` ${p.parcelas}×` : ""}</td><td>{brl(p.valor)}</td></tr>)}
            {venda.troco ? <tr><td>Troco</td><td>{brl(venda.troco)}</td></tr> : null}
          </tbody>
        </table>
        {parc.length > 0 && (
          <div className="c-linha">
            <b>Carnê do crediário</b>
            {parc.map((p) => <div key={p.id} className="c-parc"><span>{p.n}/{p.de} · vence {dataBR(p.vencimento)}</span><span>{brl(p.valor)}</span></div>)}
          </div>
        )}
        <p className="c-centro c-linha">Cliente: {nomeCliente(e, venda.clienteId)}{venda.clienteId ? ` · ${formataCpf(e.clientes.find((c) => c.id === venda.clienteId)?.cpf ?? "")}` : ""}<br />Vendedor: {nomeVendedor(e, venda.vendedorId)}</p>
        <p className="c-centro suave">Documento de demonstração, sem valor fiscal.</p>
      </div>
    </Modal>
  );
}
