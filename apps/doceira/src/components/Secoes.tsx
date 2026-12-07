import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { LOJA, SABORES_ESPECIAIS, SABORES_TRADICIONAIS, produtoPorId } from "../data/catalogo";
import { abrirGaveta, adicionar, useLinhas } from "../lib/carrinho";
import { brl } from "../lib/moeda";
import { COM_MOVIMENTO, gsap, ScrollTrigger } from "../lib/movimento";
import { linkWhatsApp } from "../lib/whatsapp";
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
      <a className="marca" href="#inicio" aria-label={`${LOJA.nome}, início`}>
        <small>Doceira</small>
        <span className="marca-nome">Jefranciele</span>
      </a>
      <nav aria-label="Principal">
        <a href="#cardapio">Cardápio</a>
        <a href="#festa">Monte sua festa</a>
        <a href="#sabores">Sabores</a>
        <a href="#como">Como encomendar</a>
      </nav>
      <button className="sacola" onClick={() => abrirGaveta(true)} aria-label={`Abrir carrinho, ${n} ${n === 1 ? "item" : "itens"}`}>
        <IconeSacola tam={19} />
        <span className="sacola-txt">Pedido</span>
        <span className={"badge" + (n > 0 ? " on" : "")}>{n}</span>
      </button>
    </header>
  );
}

export function Faixa() {
  const trilho = useRef<HTMLDivElement>(null);
  const itens = [...SABORES_TRADICIONAIS, ...SABORES_ESPECIAIS];

  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add(COM_MOVIMENTO, () => {
      // corre sozinha e acelera um pouco com a velocidade da rolagem
      const anda = gsap.to(trilho.current, { xPercent: -50, duration: 70, ease: "none", repeat: -1 });
      const st = ScrollTrigger.create({
        onUpdate: (self) => {
          const v = Math.min(6, 1 + Math.abs(self.getVelocity()) / 400);
          gsap.to(anda, { timeScale: v * (self.direction < 0 ? -1 : 1), duration: 0.25, overwrite: true });
          gsap.to(anda, { timeScale: self.direction < 0 ? -1 : 1, duration: 1.2, delay: 0.25 });
        },
      });
      return () => st.kill();
    });
    return () => mm.revert();
  }, []);

  return (
    <div className="faixa" aria-hidden="true">
      <div className="faixa-trilho" ref={trilho}>
        {[0, 1].map((k) => (
          <div key={k}>
            {itens.map((s) => <span key={s + k}>{s}<i>✻</i></span>)}
          </div>
        ))}
      </div>
    </div>
  );
}

const romano = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];

export function Sabores() {
  const coluna = (titulo: string, preco: string, lista: readonly string[], nota: string) => (
    <div className="carta-col" data-revela>
      <header>
        <h3>{titulo}</h3>
        <span className="preco-kg">{preco}<small>/kg</small></span>
      </header>
      <p className="carta-nota">{nota}</p>
      <ol>
        {lista.map((s, i) => (
          <li key={s}><span className="rom">{romano[i]}.</span>{s}</li>
        ))}
      </ol>
    </div>
  );
  return (
    <section className="sabores" id="sabores">
      <div className="secao">
        <div className="secao-topo">
          <p className="etq"><span>03</span> Sabores de bolo</p>
          <h2 data-titulo>A carta de recheios, <em>do clássico ao gourmet</em></h2>
          <p className="sub" data-revela>Decoração simples inclusa em todos os bolos. Você escolhe o sabor na hora de montar o pedido.</p>
        </div>
        <div className="carta">
          {coluna("Tradicionais", "R$ 70", SABORES_TRADICIONAIS, "Os sabores de sempre, que agradam a festa inteira.")}
          {coluna("Especiais", "R$ 85", SABORES_ESPECIAIS, "Recheios gourmet para quando a ocasião pede mais.")}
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
        <p className="etq"><span>02</span> Monte sua festa</p>
        <h2 data-titulo>Quantas pessoas vão <em>comemorar?</em></h2>
        <p className="sub" data-revela>Arraste e veja qual kit combina com o tamanho da sua festa. É uma estimativa: a gente ajusta com você no WhatsApp.</p>
      </div>
      <div className="festa-caixa" data-revela>
        <div className="festa-controle">
          <div className="pessoas"><b>{pessoas}</b><span>convidados</span></div>
          <p className="festa-dica">Arraste para ajustar</p>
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
  const infos = [
    { t: "Foto de referência", d: "Se puder, envie uma foto do bolo que você sonhou. Seguimos a referência, mas isso não garante um bolo idêntico." },
    { t: "Cancelamento e troca de data", d: "Com 24 horas de antecedência. Depois disso, o sinal não é devolvido." },
    { t: "Entrega", d: `${brl(LOJA.taxaEntregaZonaLeste)} na zona leste. Para outras regiões, a taxa é combinada no WhatsApp.` },
    { t: "Retirada", d: `${LOJA.retirada}.` },
    { t: "Topper personalizado", d: `Deixe o bolo com a sua cara por ${brl(LOJA.topperPreco)}. É só escolher ao montar o bolo.` },
  ];
  return (
    <section className="secao como" id="como">
      <div className="secao-topo">
        <p className="etq"><span>04</span> Como encomendar</p>
        <h2 data-titulo>Do pedido à mesa, <em>em quatro passos</em></h2>
      </div>
      <ol className="passos">
        {passos.map((p) => (
          <li key={p.n} data-revela><span>0{p.n}</span><h3>{p.t}</h3><p>{p.d}</p></li>
        ))}
      </ol>
      <dl className="infos">
        {infos.map((i) => (
          <div key={i.t} data-revela><dt>{i.t}</dt><dd>{i.d}</dd></div>
        ))}
      </dl>
    </section>
  );
}

export function Rodape() {
  const url = linkWhatsApp("Olá, Jefranciele! Vim pelo site e queria fazer uma encomenda.");
  return (
    <footer className="rodape">
      <div className="rodape-chamada" data-revela>
        <p className="etq">Tem uma data especial chegando?</p>
        <h2 data-titulo>Vamos fazer o seu bolo <em>com calma e capricho.</em></h2>
        <div className="rodape-acoes">
          <a className="btn claro" href="#cardapio">Montar meu pedido</a>
          <a className="link-seta" href={url} target="_blank" rel="noopener noreferrer"><IconeWhats tam={18} /> {LOJA.whatsappExibicao}</a>
        </div>
      </div>
      <div className="rodape-base">
        <p className="rodape-marca">Jefranciele</p>
        <div className="rodape-dados">
          <p>{LOJA.slogan}.</p>
          <p>{LOJA.retirada}</p>
          <p>Encomendas com {LOJA.diasAntecedencia} dias de antecedência · sinal de {LOJA.sinalPercentual}%</p>
        </div>
      </div>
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
