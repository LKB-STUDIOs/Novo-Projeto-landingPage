const ETAPAS = [
  ["Descoberta", "Entendemos seu processo, seus clientes e onde o digital gera mais resultado."],
  ["Design", "Protótipos navegáveis antes de qualquer linha de código. Você aprova cada tela."],
  ["Código e entrega", "Desenvolvimento, publicação, segurança e suporte. Seu projeto no ar e evoluindo."],
] as const;

/*
 * Ilustração de cada etapa: o que o cliente recebe naquela fase.
 * Os elementos com a classe "rv" entram em sequência conforme a página rola (Home.tsx).
 */

/** 01 · Descoberta: a jornada do projeto, das dores do cliente até a entrega, e as anotações da reunião. */
function Mapeamento() {
  const passos = ["Dores", "Requisitos", "Software", "Entrega"];
  return (
    <div className="ilus quadro" aria-hidden="true">
      <div className="ilus-topo"><span>Jornada do projeto</span><i>reunião 01</i></div>
      <div className="fluxo">
        {passos.map((p, i) => (
          <div className="fluxo-item rv" key={p}>
            <b>{p}</b>
            {i < passos.length - 1 && <span className="fluxo-seta" />}
          </div>
        ))}
      </div>
      <div className="postits">
        <div className="postit dor rv"><small>Dor</small>Planilhas soltas e retrabalho</div>
        <div className="postit obj rv"><small>Objetivo</small>Sistema web integrado</div>
        <div className="postit ideia rv"><small>Ideia</small>Dashboard com indicadores</div>
      </div>
      <ul className="checklist">
        <li className="rv">Dores e objetivos mapeados</li>
        <li className="rv">Requisitos e integrações</li>
        <li className="rv">Escopo, prazo e entrega definidos</li>
      </ul>
    </div>
  );
}

/** 02 · Design: rascunho em cinza que ganha cor e vira tela aprovada. */
function Prototipo() {
  return (
    <div className="ilus janela" aria-hidden="true">
      <div className="janela-barra"><i /><i /><i /><span>prototipo.apice</span></div>
      <div className="tela">
        {/* camada 1: wireframe */}
        <div className="tela-wire">
          <span className="w w-nav" /><span className="w w-h1" /><span className="w w-h2" />
          <span className="w w-txt" /><span className="w w-btn" />
          <div className="w-cards"><span className="w" /><span className="w" /><span className="w" /></div>
        </div>
        {/* camada 2: a mesma tela com cor, entra por cima */}
        <div className="tela-cor">
          <div className="c-nav"><b>Sua Marca</b><span /><span /><span /><em>Contato</em></div>
          <strong className="c-h1">Seu site, do jeito<br />que você aprovou.</strong>
          <p className="c-txt">Cada tela desenhada antes de virar código.</p>
          <span className="c-btn">Quero saber mais</span>
          <div className="c-cards"><span /><span /><span /></div>
        </div>
      </div>
      <div className="selo rv">✓ Aprovado pelo cliente</div>
    </div>
  );
}

/** 03 · Código e entrega: código sendo escrito, publicação e o site no celular. */
function Entrega() {
  const linhas = [
    ["kw", "export function", "fn", " Pedidos", "tx", "() {"],
    ["tx", "  const ", "fn", "dados", "tx", " = useApi(\"/pedidos\");"],
    ["tx", "  return ", "kw", "<Painel", "tx", " itens={dados} />;"],
    ["tx", "}", "", "", "", ""],
  ];
  return (
    <div className="ilus entrega" aria-hidden="true">
      <div className="janela codigo">
        <div className="janela-barra"><i /><i /><i /><span>painel.tsx</span></div>
        <pre>
          {linhas.map((l, i) => (
            <span className="linha rv" key={i}>
              <em>{i + 1}</em>
              {[0, 2, 4].map((k) => l[k + 1] && <span key={k} className={l[k]}>{l[k + 1]}</span>)}
            </span>
          ))}
        </pre>
        <div className="terminal">
          <span className="rv">$ npm run deploy</span>
          <span className="rv ok">✓ Publicado · site no ar em 38s</span>
        </div>
      </div>
      <div className="celular rv">
        <div className="cel-tela">
          <span className="cel-nav" />
          <strong>Pedidos de hoje</strong>
          <div className="cel-kpis"><b>128</b><b>96%</b></div>
          <span className="cel-barra"><i style={{ width: "72%" }} /></span>
          <span className="cel-barra"><i style={{ width: "48%" }} /></span>
          <span className="cel-barra"><i style={{ width: "86%" }} /></span>
        </div>
      </div>
    </div>
  );
}

const ILUSTRACOES = [Mapeamento, Prototipo, Entrega];

export function Processo() {
  return (
    <section className="processo" aria-label="Como trabalhamos">
      <div className="processo-pin">
        <p className="eyebrow processo-eyebrow">Como trabalhamos</p>
        <div className="processo-trilha">
        <div className="processo-barra" aria-hidden="true"><span /></div>
        <ol className="processo-etapas">
          {ETAPAS.map(([t, d], i) => {
            const Ilustracao = ILUSTRACOES[i]!;
            return (
              <li className="etapa" key={t}>
                <div className="etapa-texto">
                  <p className="eyebrow">Etapa 0{i + 1}</p>
                  <h2>{t}</h2>
                  <p>{d}</p>
                </div>
                <div className="etapa-visual">
                  <Ilustracao />
                </div>
              </li>
            );
          })}
        </ol>
        </div>
      </div>
    </section>
  );
}
