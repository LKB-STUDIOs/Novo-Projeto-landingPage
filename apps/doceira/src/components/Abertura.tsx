import { useLayoutEffect, useRef } from "react";
import { LOJA } from "../data/catalogo";
import { linkWhatsApp } from "../lib/whatsapp";
import { brl } from "../lib/moeda";
import { COM_MOVIMENTO, fontesProntas, gsap, SplitText } from "../lib/movimento";
import { IconeWhats } from "./Icones";

const GIRO = "feito por encomenda · bolos · doces · salgados · ";

export function Abertura() {
  const raiz = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const q = gsap.utils.selector(el);
    const mm = gsap.matchMedia();
    let vivo = true;

    mm.add(COM_MOVIMENTO, () => {
      let split: SplitText | undefined;
      // o selo gira sempre, devagar, como um carimbo de confeitaria
      gsap.to(q(".selo-giro"), { rotation: 360, duration: 40, ease: "none", repeat: -1 });

      fontesProntas().then(() => {
        if (!vivo) return;
        split = SplitText.create(q(".ab-titulo"), { type: "lines,words", mask: "lines" });
        const tl = gsap.timeline({ defaults: { ease: "expo.out", duration: 1.3 } });
        tl.set(q("[data-in]"), { autoAlpha: 1 })
          .from(q(".ab-arco"), { scaleY: 0, transformOrigin: "50% 100%", duration: 1.6 }, 0)
          .from(q(".ab-sobre .traco"), { scaleX: 0, transformOrigin: "0 50%" }, 0.15)
          .from(q(".ab-sobre span"), { autoAlpha: 0, x: -12 }, 0.25)
          .from(split.lines, { yPercent: 110, stagger: 0.1 }, 0.2)
          .from(q(".ab-lead, .ab-acoes"), { autoAlpha: 0, y: 24, stagger: 0.1, duration: 1.1 }, 0.65)
          .from(q(".ab-fatos > div"), { autoAlpha: 0, y: 18, stagger: 0.08, duration: 1 }, 0.85)
          .from(q(".prato"), { autoAlpha: 0, scale: 0.7, rotation: -40, stagger: 0.12, duration: 1.6 }, 0.3)
          .from(q(".selo"), { autoAlpha: 0, scale: 0.4, duration: 1.2, ease: "back.out(1.6)" }, 1)
          .from(q(".etiqueta"), { autoAlpha: 0, rotation: -24, y: -20, transformOrigin: "50% 0", duration: 1.8, ease: "elastic.out(1, 0.45)" }, 1.05);
      });

      // a mesa acompanha o mouse com calma: cada prato numa profundidade
      const pratos = q(".prato").map((p, i) => ({
        x: gsap.quickTo(p, "x", { duration: 1.2, ease: "power3" }),
        y: gsap.quickTo(p, "y", { duration: 1.2, ease: "power3" }),
        f: [18, 34, 26][i] ?? 20,
      }));
      const mexe = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        const nx = e.clientX / window.innerWidth - 0.5;
        const ny = e.clientY / window.innerHeight - 0.5;
        pratos.forEach((p) => {
          p.x(nx * p.f);
          p.y(ny * p.f);
        });
      };
      window.addEventListener("pointermove", mexe, { passive: true });

      // ao rolar, a mesa se afasta devagar e o texto sobe um pouco mais rápido
      gsap.to(q(".ab-mesa"), {
        yPercent: 12,
        ease: "none",
        scrollTrigger: { trigger: el, start: "top top", end: "bottom top", scrub: true },
      });

      return () => {
        window.removeEventListener("pointermove", mexe);
        split?.revert();
      };
    });

    return () => {
      vivo = false;
      mm.revert();
    };
  }, []);

  const whats = linkWhatsApp("Olá, Jefranciele! Vim pelo site e queria fazer uma encomenda.");

  return (
    <section className="abertura" id="inicio" ref={raiz}>
      <div className="ab-texto">
        <p className="ab-sobre" data-in>
          <i className="traco" aria-hidden="true" />
          <span>Confeitaria artesanal · Jardim Iririú</span>
        </p>
        <h1 className="ab-titulo" data-in>
          Bolos feitos à mão para os dias <em>que ficam na memória.</em>
        </h1>
        <p className="ab-lead" data-in>
          Bolos, kits de festa, docinhos e salgados, tudo por encomenda. Escolha no cardápio, ajuste do seu jeito e
          envie o pedido pronto pelo WhatsApp.
        </p>
        <div className="ab-acoes" data-in>
          <a className="btn" href="#cardapio">Ver o cardápio</a>
          <a className="link-seta" href={whats} target="_blank" rel="noopener noreferrer">
            <IconeWhats tam={18} /> Falar com a Jefranciele
          </a>
        </div>
        <dl className="ab-fatos" data-in>
          <div>
            <dt>{LOJA.diasAntecedencia} dias</dt>
            <dd>de antecedência para encomendar</dd>
          </div>
          <div>
            <dt>{brl(70).replace(",00", "")}<small>/kg</small></dt>
            <dd>bolo tradicional, decoração inclusa</dd>
          </div>
          <div>
            <dt>{brl(LOJA.taxaEntregaZonaLeste).replace(",00", "")}</dt>
            <dd>entrega na zona leste</dd>
          </div>
        </dl>
      </div>

      <div className="ab-mesa" aria-hidden="true">
        <div className="ab-arco" data-in />
        <div className="prato p1" data-in><img src="img/bolo-morango.webp" alt="" width={640} height={640} /></div>
        <div className="prato p2" data-in><img src="img/cupcakes.webp" alt="" width={640} height={640} /></div>
        <div className="prato p3" data-in><img src="img/copinhos.webp" alt="" width={640} height={640} /></div>
        <div className="selo" data-in>
          <svg className="selo-giro" viewBox="0 0 200 200">
            <defs>
              <path id="circulo" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" />
            </defs>
            <text>
              <textPath href="#circulo" textLength="488">{GIRO.toUpperCase()}</textPath>
            </text>
          </svg>
          <span className="selo-miolo">J</span>
        </div>
        <div className="etiqueta" data-in>
          <span className="furo" />
          <small>Especial</small>
          <b>Ninho com morango</b>
          <span>{brl(85).replace(",00", "")} o quilo</span>
        </div>
      </div>
    </section>
  );
}
