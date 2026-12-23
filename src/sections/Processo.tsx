import { useIdioma } from "../lib/idioma";
const T = {
  pt: {
    titulo: "Como trabalhamos", etapa: "Etapa",
    etapas: [
      ["Descoberta", "Entendemos seu processo, seus clientes e onde o digital gera mais resultado."],
      ["Design", "Protótipos navegáveis antes de qualquer linha de código. Você aprova cada tela."],
      ["Código e entrega", "Desenvolvimento, publicação, segurança e suporte. Seu projeto no ar e evoluindo."],
    ],
    jornada: "Jornada do projeto", reuniao: "reunião 01", passos: ["Dores", "Requisitos", "Software", "Entrega"],
    dor: "Dor", dorTexto: "Planilhas soltas e retrabalho", objetivo: "Objetivo", objetivoTexto: "Sistema web integrado", ideia: "Ideia", ideiaTexto: "Dashboard com indicadores",
    checks: ["Dores e objetivos mapeados", "Requisitos e integrações", "Escopo, prazo e entrega definidos"],
    marca: "Sua Marca", contato: "Contato", h1a: "Seu site, do jeito", h1b: "que você aprovou.", texto: "Cada tela desenhada antes de virar código.", saber: "Quero saber mais", aprovado: "✓ Aprovado pelo cliente",
    publicado: "✓ Publicado · site no ar em 38s", pedidos: "Pedidos de hoje",
  },
  en: {
    titulo: "How we work", etapa: "Step",
    etapas: [
      ["Discovery", "We learn your process, your customers and where digital brings the best results."],
      ["Design", "Clickable prototypes before a single line of code. You approve every screen."],
      ["Code and delivery", "Development, publishing, security and support. Your project live and evolving."],
    ],
    jornada: "Project journey", reuniao: "meeting 01", passos: ["Pains", "Specs", "Software", "Delivery"],
    dor: "Pain", dorTexto: "Scattered spreadsheets and rework", objetivo: "Goal", objetivoTexto: "Integrated web system", ideia: "Idea", ideiaTexto: "Dashboard with key metrics",
    checks: ["Pains and goals mapped", "Requirements and integrations", "Scope, deadline and delivery set"],
    marca: "Your Brand", contato: "Contact", h1a: "Your website, just as", h1b: "you approved it.", texto: "Every screen designed before it becomes code.", saber: "Learn more", aprovado: "✓ Approved by the client",
    publicado: "✓ Published · site live in 38s", pedidos: "Today's orders",
  },
  es: {
    titulo: "Cómo trabajamos", etapa: "Etapa",
    etapas: [
      ["Descubrimiento", "Entendemos tu proceso, tus clientes y dónde lo digital genera más resultado."],
      ["Diseño", "Prototipos navegables antes de cualquier línea de código. Tú apruebas cada pantalla."],
      ["Código y entrega", "Desarrollo, publicación, seguridad y soporte. Tu proyecto en línea y evolucionando."],
    ],
    jornada: "Recorrido del proyecto", reuniao: "reunión 01", passos: ["Dolores", "Requisitos", "Software", "Entrega"],
    dor: "Dolor", dorTexto: "Planillas sueltas y retrabajo", objetivo: "Objetivo", objetivoTexto: "Sistema web integrado", ideia: "Idea", ideiaTexto: "Panel con indicadores",
    checks: ["Dolores y objetivos mapeados", "Requisitos e integraciones", "Alcance, plazo y entrega definidos"],
    marca: "Tu Marca", contato: "Contacto", h1a: "Tu sitio, tal como", h1b: "lo aprobaste.", texto: "Cada pantalla diseñada antes de ser código.", saber: "Quiero saber más", aprovado: "✓ Aprobado por el cliente",
    publicado: "✓ Publicado · sitio en línea en 38s", pedidos: "Pedidos de hoy",
  },
};

/*
 * Ilustração de cada etapa: o que o cliente recebe naquela fase.
 * Os elementos com a classe "rv" entram em sequência conforme a página rola (Home.tsx).
 */

/** 01 · Descoberta: a jornada do projeto, das dores do cliente até a entrega, e as anotações da reunião. */
function Mapeamento() {
  const t = T[useIdioma()];
  const passos = t.passos;
  return (
    <div className="ilus quadro" aria-hidden="true">
      <div className="ilus-topo"><span>{t.jornada}</span><i>{t.reuniao}</i></div>
      <div className="fluxo">
        {passos.map((p, i) => (
          <div className="fluxo-item rv" key={p}>
            <b>{p}</b>
            {i < passos.length - 1 && <span className="fluxo-seta" />}
          </div>
        ))}
      </div>
      <div className="postits">
        <div className="postit dor rv"><small>{t.dor}</small>{t.dorTexto}</div>
        <div className="postit obj rv"><small>{t.objetivo}</small>{t.objetivoTexto}</div>
        <div className="postit ideia rv"><small>{t.ideia}</small>{t.ideiaTexto}</div>
      </div>
      <ul className="checklist">
        {t.checks.map((c) => <li className="rv" key={c}>{c}</li>)}
      </ul>
    </div>
  );
}

/** 02 · Design: rascunho em cinza que ganha cor e vira tela aprovada. */
function Prototipo() {
  const t = T[useIdioma()];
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
          <div className="c-nav"><b>{t.marca}</b><span /><span /><span /><em>{t.contato}</em></div>
          <strong className="c-h1">{t.h1a}<br />{t.h1b}</strong>
          <p className="c-txt">{t.texto}</p>
          <span className="c-btn">{t.saber}</span>
          <div className="c-cards"><span /><span /><span /></div>
        </div>
      </div>
      <div className="selo rv">{t.aprovado}</div>
    </div>
  );
}

/** 03 · Código e entrega: código sendo escrito, publicação e o site no celular. */
function Entrega() {
  const t = T[useIdioma()];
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
          <span className="rv ok">{t.publicado}</span>
        </div>
      </div>
      <div className="celular rv">
        <div className="cel-tela">
          <span className="cel-nav" />
          <strong>{t.pedidos}</strong>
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
  const t = T[useIdioma()];
  return (
    <section className="processo" aria-label={t.titulo}>
      <div className="processo-pin">
        <p className="eyebrow processo-eyebrow">{t.titulo}</p>
        <div className="processo-trilha">
        <div className="processo-barra" aria-hidden="true"><span /></div>
        <ol className="processo-etapas">
          {t.etapas.map(([nome, d], i) => {
            const Ilustracao = ILUSTRACOES[i]!;
            return (
              <li className="etapa" key={nome}>
                <div className="etapa-texto">
                  <p className="eyebrow">{t.etapa} 0{i + 1}</p>
                  <h2>{nome}</h2>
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
