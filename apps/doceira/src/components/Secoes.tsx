import { useEffect, useState } from "react";
import { LOJA, SABORES_ESPECIAIS, SABORES_TRADICIONAIS, produtoPorId } from "../data/catalogo";
import { abrirGaveta, adicionar, useLinhas } from "../lib/carrinho";
import { brl } from "../lib/moeda";
import { IconeSacola, IconeWhats } from "./Icones";

export function Cabecalho() {
  const linhas = useLinhas();
  const [fundo, setFundo] = useState(false);
  useEffect(() => {
    const f = () => setFundo(window.scrollY > 40);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  const n = linhas.length;
  return (
    <header className={"cab" + (fundo ? " fundo" : "")}>
      <a className="marca" href="#historia" aria-label={LOJA.nome}>
        <span className="marca-nome">Doceira <em>Jefranciele</em></span>
      </a>
      <nav aria-label="Principal">
        <a href="#cardapio">Cardápio</a>
        <a href="#festa">Monte sua festa</a>
        <a href="#sabores">Sabores</a>
        <a href="#como">Como encomendar</a>
      </nav>
      <button className="sacola" onClick={() => abrirGaveta(true)} aria-label={`Abrir carrinho, ${n} ${n === 1 ? "item" : "itens"}`}>
        <IconeSacola />
        <span className="sacola-txt">Carrinho</span>
        {n > 0 && <span className="badge">{n}</span>}
      </button>
    </header>
  );
}

export function Faixa() {
  const itens = [...SABORES_TRADICIONAIS, ...SABORES_ESPECIAIS];
  return (
    <div className="faixa" aria-hidden="true">
      <div className="faixa-trilho">
        {[0, 1].map((k) => (
          <div key={k}>
            {itens.map((s) => <span key={s + k}>{s} <i>✦</i></span>)}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Sabores() {
  return (
    <section className="secao sabores" id="sabores">
      <div className="secao-topo">
        <p className="etq">Sabores de bolo</p>
        <h2>Do clássico ao <em>gourmet</em></h2>
        <p className="sub">Decoração simples inclusa em todos. Escolha o sabor na hora de montar o seu bolo.</p>
      </div>
      <div className="duas-col">
        <div className="painel trad">
          <h3>Tradicionais <span>R$ 70/kg</span></h3>
          <ul>{SABORES_TRADICIONAIS.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
        <div className="painel esp">
          <h3>Especiais <span>R$ 85/kg</span></h3>
          <ul>{SABORES_ESPECIAIS.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      </div>
    </section>
  );
}

/* ---------- Monte sua festa ---------- */

const KITS = [
  { id: "kit-01", cap: 12 },
  { id: "kit-03", cap: 25 },
  { id: "kit-04", cap: 50 },
] as const;

function sugestao(convidados: number) {
  const out: { id: string; qtd: number }[] = [];
  let resto = convidados;
  const grandes = Math.floor(resto / 50);
  if (grandes) out.push({ id: "kit-04", qtd: grandes });
  resto -= grandes * 50;
  if (resto > 0) {
    const k = KITS.find((x) => x.cap >= resto) ?? KITS[2];
    out.push({ id: k.id, qtd: 1 });
  }
  return out;
}

export function Festa() {
  const [pessoas, setPessoas] = useState(30);
  const [ok, setOk] = useState(false);
  const itens = sugestao(pessoas).map(({ id, qtd }) => ({ p: produtoPorId(id)!, qtd }));
  const total = itens.reduce((s, i) => s + (i.p.modo === "kit" ? i.p.preco * i.qtd : 0), 0);

  useEffect(() => setOk(false), [pessoas]);

  function adicionarTudo() {
    itens.forEach(({ p, qtd }) => adicionar({ produtoId: p.id, qtd }));
    setOk(true);
    abrirGaveta(true);
  }

  return (
    <section className="secao festa" id="festa">
      <div className="secao-topo">
        <p className="etq">Monte sua festa</p>
        <h2>Quantas pessoas vão <em>comemorar?</em></h2>
        <p className="sub">Arraste e veja qual kit combina com o tamanho da sua festa. É uma estimativa: a gente ajusta com você no WhatsApp.</p>
      </div>
      <div className="festa-caixa">
        <div className="festa-controle">
          <div className="pessoas"><b>{pessoas}</b><span>convidados</span></div>
          <input type="range" min={5} max={200} step={5} value={pessoas} onChange={(e) => setPessoas(+e.target.value)} aria-label="Número de convidados" />
          <div className="regua"><span>5</span><span>100</span><span>200</span></div>
        </div>
        <div className="festa-sugestao">
          <p className="etq">Nossa sugestão</p>
          {itens.map(({ p, qtd }) => (
            <div className="sug" key={p.id}>
              <img src={`img/${p.foto}.webp`} alt="" width={72} height={72} />
              <div>
                <b>{qtd > 1 ? `${qtd}× ` : ""}{p.nome}</b>
                {p.modo === "kit" && <small>{p.itens.join(" · ")}</small>}
              </div>
              <strong>{p.modo === "kit" ? brl(p.preco * qtd) : ""}</strong>
            </div>
          ))}
          <div className="sug-total"><span>Total estimado</span><strong>{brl(total)}</strong></div>
          <button className="btn" onClick={adicionarTudo}>{ok ? "Adicionado ✓" : "Adicionar ao carrinho"}</button>
        </div>
      </div>
    </section>
  );
}

/* ---------- Como encomendar ---------- */

export function Como() {
  const passos = [
    { n: "1", t: "Monte o pedido", d: "Escolha os itens, sabores e tamanhos aqui no site." },
    { n: "2", t: "Envie pelo WhatsApp", d: `O pedido vai pronto para a conversa. Peça com ${LOJA.diasAntecedencia} dias de antecedência.` },
    { n: "3", t: `Sinal de ${LOJA.sinalPercentual}%`, d: "Reservamos sua data assim que o sinal é combinado." },
    { n: "4", t: "Retire ou receba", d: `Os outros ${100 - LOJA.sinalPercentual}% você paga no dia da encomenda.` },
  ];
  return (
    <section className="secao como" id="como">
      <div className="secao-topo">
        <p className="etq">Como encomendar</p>
        <h2>Simples, <em>do jeitinho</em> que você precisa</h2>
      </div>
      <ol className="passos">
        {passos.map((p) => (
          <li key={p.n}><span>{p.n}</span><h3>{p.t}</h3><p>{p.d}</p></li>
        ))}
      </ol>
      <div className="infos">
        <div className="info"><h3>📸 Foto de referência</h3><p>Se possível, envie uma foto do bolo que você sonhou. Seguimos a referência, mas isso não garante que o bolo saia igual.</p></div>
        <div className="info"><h3>🕒 Cancelamento e mudança de data</h3><p>Devem ser feitos com 24 horas de antecedência. Caso contrário, o valor do sinal não será devolvido.</p></div>
        <div className="info"><h3>🛵 Entrega</h3><p>{brl(LOJA.taxaEntregaZonaLeste)} na zona leste. Para as demais regiões, confirmamos o valor da taxa no WhatsApp.</p></div>
        <div className="info"><h3>📍 Retirada</h3><p>{LOJA.retirada}.</p></div>
        <div className="info"><h3>🎀 Topper personalizado</h3><p>Deixe o bolo com a sua cara por apenas {brl(LOJA.topperPreco)}. Escolha ao montar o bolo.</p></div>
      </div>
    </section>
  );
}

export function Rodape() {
  const url = `https://wa.me/${LOJA.whatsappNumero}?text=${encodeURIComponent("Olá! Vim pelo site da Doceira Jefranciele.")}`;
  return (
    <footer className="rodape">
      <div>
        <p className="marca-nome grande">Doceira <em>Jefranciele</em></p>
        <p>{LOJA.slogan}. Doces para festas, bolos e salgados por encomenda.</p>
        <p className="peq">{LOJA.retirada}</p>
      </div>
      <a className="btn whats" href={url} target="_blank" rel="noopener noreferrer">
        <IconeWhats /> {LOJA.whatsappExibicao}
      </a>
    </footer>
  );
}

export function BotaoFlutuante() {
  const linhas = useLinhas();
  if (linhas.length === 0) return null;
  return (
    <button className="flutuante" onClick={() => abrirGaveta(true)} aria-label={`Abrir carrinho, ${linhas.length} itens`}>
      <IconeSacola /> <span className="badge">{linhas.length}</span>
    </button>
  );
}
