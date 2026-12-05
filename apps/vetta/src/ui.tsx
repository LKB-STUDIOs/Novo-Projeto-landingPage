import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { num } from "./lib/util";

// ---------- ícones (traço 2px, 24×24) ----------
const P: Record<string, string> = {
  inicio: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  pdv: "M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20.5 8H6.2M9 20.5h.01M17 20.5h.01",
  estoque: "M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8",
  compras: "M3 6h11v10H3zM14 9h4l3 3v4h-7zM6.5 19.5a1.5 1.5 0 1 0 0-.01M17.5 19.5a1.5 1.5 0 1 0 0-.01",
  clientes: "M16 20v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V20M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M22 20v-1.5a4 4 0 0 0-3-3.9M16 4.1a3.5 3.5 0 0 1 0 6.8",
  financeiro: "M3 7h18v12H3zM3 7l2-3h14l2 3M16 13h2",
  trocas: "M4 9a8 8 0 0 1 14-3l2 2M20 4v4h-4M20 15a8 8 0 0 1-14 3l-2-2M4 20v-4h4",
  fiscal: "M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M9 13h6M9 17h6",
  digitais: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18",
  relatorios: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  ia: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z",
  config: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1",
  busca: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M21 21l-4.3-4.3",
  sino: "M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0",
  mais: "M12 5v14M5 12h14",
  x: "M18 6 6 18M6 6l12 12",
  ok: "M20 6 9 17l-5-5",
  imprimir: "M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z",
  baixar: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3",
  menu: "M4 6h16M4 12h16M4 18h16",
  alerta: "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0M12 9v4M12 17h.01",
  seta: "M5 12h14M13 6l6 6-6 6",
  lixo: "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6",
  editar: "M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z",
  loja: "M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6",
  calendario: "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4",
  enviar: "m22 2-7 20-4-9-9-4zM22 2 11 13",
  qr: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2",
  link: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
  sol: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
  lua: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8",
  sair: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  etiqueta: "M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8M7.5 7.5h.01",
};
export function Icone({ n, t = 18 }: { n: keyof typeof P | string; t?: number }) {
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="ico">
      <path d={P[n] ?? P.alerta} />
    </svg>
  );
}

// ---------- estrutura ----------
export function Painel({ titulo, acao, children, className = "", info }: { titulo?: ReactNode; acao?: ReactNode; children: ReactNode; className?: string; info?: string }) {
  return (
    <section className={`painel ${className}`}>
      {(titulo || acao) && (
        <header className="painel-topo">
          <h2>{titulo}{info && <span className="info" title={info}>i</span>}</h2>
          {acao && <div className="painel-acao">{acao}</div>}
        </header>
      )}
      <div className="painel-corpo">{children}</div>
    </section>
  );
}

export function Kpi({ rotulo, valor, detalhe, tom, onClick }: { rotulo: string; valor: ReactNode; detalhe?: ReactNode; tom?: "roxo" | "laranja" | "verde" | "vermelho" | "cinza"; onClick?: () => void }) {
  const C = onClick ? "button" : "div";
  return (
    <C className={`kpi ${tom ? "kpi-" + tom : ""}`} onClick={onClick} type={onClick ? "button" : undefined}>
      <span className="kpi-rotulo">{rotulo}</span>
      <strong className="kpi-valor">{valor}</strong>
      {detalhe && <span className="kpi-detalhe">{detalhe}</span>}
    </C>
  );
}

export function Selo({ tom = "cinza", children }: { tom?: "verde" | "amarelo" | "vermelho" | "azul" | "roxo" | "cinza" | "laranja"; children: ReactNode }) {
  return <span className={`selo selo-${tom}`}>{children}</span>;
}

export function Abas<T extends string>({ abas, ativa, onChange }: { abas: [T, string][]; ativa: T; onChange: (a: T) => void }) {
  return (
    <div className="abas" role="tablist">
      {abas.map(([id, rot]) => (
        <button key={id} role="tab" aria-selected={ativa === id} className={ativa === id ? "ativa" : ""} onClick={() => onChange(id)}>{rot}</button>
      ))}
    </div>
  );
}

export function Modal({ titulo, onFechar, children, largura = 560, rodape }: { titulo: ReactNode; onFechar: () => void; children: ReactNode; largura?: number; rodape?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = (ev: KeyboardEvent) => ev.key === "Escape" && onFechar();
    window.addEventListener("keydown", f);
    const foco = ref.current?.querySelector<HTMLElement>("input,select,textarea,button:not(.modal-x)");
    foco?.focus();
    return () => window.removeEventListener("keydown", f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="modal-fundo" onMouseDown={(ev) => ev.target === ev.currentTarget && onFechar()}>
      <div className="modal" style={{ maxWidth: largura }} role="dialog" aria-modal="true" ref={ref}>
        <header className="modal-topo">
          <h3>{titulo}</h3>
          <button className="modal-x btn-icone" onClick={onFechar} aria-label="Fechar"><Icone n="x" /></button>
        </header>
        <div className="modal-corpo">{children}</div>
        {rodape && <footer className="modal-rodape">{rodape}</footer>}
      </div>
    </div>
  );
}

export function Campo({ rotulo, children, dica, largo }: { rotulo: string; children: ReactNode; dica?: string; largo?: boolean }) {
  return (
    <label className={`campo ${largo ? "campo-largo" : ""}`}>
      <span>{rotulo}</span>
      {children}
      {dica && <small>{dica}</small>}
    </label>
  );
}

/** campo de dinheiro: aceita vírgula */
export function CampoValor({ valor, onChange, ...rest }: { valor: number; onChange: (v: number) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  const [txt, setTxt] = useState(valor ? num(valor, 2) : "");
  const ult = useRef(valor);
  useEffect(() => {
    if (Math.abs(valor - ult.current) > 0.001) { setTxt(valor ? num(valor, 2) : ""); ult.current = valor; }
  }, [valor]);
  return (
    <input {...rest} inputMode="decimal" value={txt} onChange={(ev) => {
      setTxt(ev.target.value);
      const v = Number(ev.target.value.replace(/\./g, "").replace(",", ".")) || 0;
      ult.current = v;
      onChange(v);
    }} />
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <div className="vazio">{children}</div>;
}

// ---------- tabela com ordenação e paginação ----------
export type Coluna<T> = { id: string; titulo: ReactNode; valor?: (l: T) => string | number; render?: (l: T) => ReactNode; alinhar?: "dir" | "centro"; largura?: number | string };
export function Tabela<T>({ colunas, linhas, chave, porPagina = 12, ordemInicial, onLinha, vazio = "Nada por aqui.", compacta }: {
  colunas: Coluna<T>[]; linhas: T[]; chave: (l: T) => string; porPagina?: number; ordemInicial?: [string, "asc" | "desc"]; onLinha?: (l: T) => void; vazio?: string; compacta?: boolean;
}) {
  const [ordem, setOrdem] = useState<[string, "asc" | "desc"] | undefined>(ordemInicial);
  const [pag, setPag] = useState(0);
  const ordenadas = useMemo(() => {
    if (!ordem) return linhas;
    const c = colunas.find((x) => x.id === ordem[0]);
    if (!c?.valor) return linhas;
    const f = c.valor;
    return [...linhas].sort((a, b) => {
      const x = f(a), y = f(b);
      const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "pt-BR");
      return ordem[1] === "asc" ? r : -r;
    });
  }, [linhas, ordem, colunas]);
  const total = Math.max(1, Math.ceil(ordenadas.length / porPagina));
  const p = Math.min(pag, total - 1);
  const vis = ordenadas.slice(p * porPagina, (p + 1) * porPagina);
  return (
    <div className="tabela-caixa">
      <div className="tabela-rolar">
        <table className={`tabela ${compacta ? "compacta" : ""}`}>
          <thead>
            <tr>
              {colunas.map((c) => (
                <th key={c.id} className={c.alinhar} style={{ width: c.largura }}>
                  {c.valor ? (
                    <button className="th-ordem" onClick={() => setOrdem(ordem?.[0] === c.id ? [c.id, ordem[1] === "asc" ? "desc" : "asc"] : [c.id, "desc"])}>
                      {c.titulo}{ordem?.[0] === c.id ? (ordem[1] === "asc" ? " ▲" : " ▼") : ""}
                    </button>
                  ) : c.titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {vis.map((l) => (
              <tr key={chave(l)} onClick={onLinha ? () => onLinha(l) : undefined} className={onLinha ? "clicavel" : ""}>
                {colunas.map((c) => <td key={c.id} className={c.alinhar}>{c.render ? c.render(l) : c.valor?.(l)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {!linhas.length && <Vazio>{vazio}</Vazio>}
      </div>
      {total > 1 && (
        <div className="paginacao">
          <span>{num(ordenadas.length)} registros</span>
          <button disabled={p === 0} onClick={() => setPag(p - 1)}>‹</button>
          <span>{p + 1} de {total}</span>
          <button disabled={p >= total - 1} onClick={() => setPag(p + 1)}>›</button>
        </div>
      )}
    </div>
  );
}

// ---------- gráficos em SVG ----------
/** largura real do gráfico: o texto dos eixos não estica junto com o desenho */
function useLargura(padrao = 640) {
  const ref = useRef<HTMLDivElement>(null);
  const [l, setL] = useState(padrao);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([x]) => setL(Math.max(280, Math.round(x.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, l] as const;
}
const escala = (max: number) => {
  if (max <= 0) return { topo: 1, passos: [0, 1] };
  const bruto = max / 4;
  const mag = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= bruto)!;
  const topo = Math.ceil(max / passo) * passo;
  return { topo, passos: Array.from({ length: Math.round(topo / passo) + 1 }, (_, i) => i * passo) };
};
const curto = (v: number) => (v >= 1e6 ? `${num(v / 1e6, 1)}mi` : v >= 1e3 ? `${num(v / 1e3, v >= 1e4 ? 0 : 1)}mil` : num(v));

type Dica = { x: number; y: number; html: ReactNode } | null;
function DicaFlutuante({ d }: { d: Dica }) {
  if (!d) return null;
  return <div className="dica" style={{ left: d.x, top: d.y }}>{d.html}</div>;
}

/** barras verticais; uma ou mais séries lado a lado */
export function Barras({ rotulos, series, formato = curto, altura = 220 }: {
  rotulos: string[]; series: { nome: string; cor: string; valores: number[] }[]; formato?: (v: number) => string; altura?: number;
}) {
  const [dica, setDica] = useState<Dica>(null);
  const [caixa, L] = useLargura();
  const A = altura, mE = 44, mB = 26, mT = 10;
  const max = Math.max(0, ...series.flatMap((s) => s.valores));
  const { topo, passos } = escala(max);
  const larguraGrupo = (L - mE) / rotulos.length;
  const gap = 2;
  const bw = Math.min(34, (larguraGrupo * 0.72 - gap * (series.length - 1)) / series.length);
  const y = (v: number) => mT + (A - mT - mB) * (1 - v / topo);
  const passoRot = Math.ceil(rotulos.length / Math.max(3, Math.floor(L / 56)));
  return (
    <div className="grafico" ref={caixa} onMouseLeave={() => setDica(null)}>
      {series.length > 1 && <Legenda itens={series.map((s) => [s.nome, s.cor])} />}
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={series.map((s) => s.nome).join(", ")}>
        {passos.map((p) => (
          <g key={p}>
            <line x1={mE} x2={L} y1={y(p)} y2={y(p)} className="grade" />
            <text x={mE - 6} y={y(p) + 4} className="eixo" textAnchor="end">{curto(p)}</text>
          </g>
        ))}
        {rotulos.map((r, i) => {
          const x0 = mE + i * larguraGrupo + (larguraGrupo - (bw * series.length + gap * (series.length - 1))) / 2;
          return (
            <g key={r + i}>
              {series.map((s, k) => {
                const v = s.valores[i] ?? 0;
                const h = Math.max(0, y(0) - y(v));
                const x = x0 + k * (bw + gap);
                const raio = Math.min(4, bw / 2, h);
                return h > 0 ? (
                  <path key={s.nome} fill={s.cor} d={`M${x},${y(0)} V${y(v) + raio} Q${x},${y(v)} ${x + raio},${y(v)} H${x + bw - raio} Q${x + bw},${y(v)} ${x + bw},${y(v) + raio} V${y(0)} Z`} />
                ) : null;
              })}
              <rect x={mE + i * larguraGrupo} y={mT} width={larguraGrupo} height={A - mT - mB} fill="transparent"
                onMouseMove={(ev) => {
                  const b = caixa.current!.getBoundingClientRect();
                  setDica({ x: ev.clientX - b.left, y: ev.clientY - b.top, html: (
                    <>
                      <b>{r}</b>
                      {series.map((s) => <span key={s.nome}><i style={{ background: s.cor }} />{s.nome}: {formato(s.valores[i] ?? 0)}</span>)}
                    </>
                  ) });
                }} />
              {i % passoRot === 0 && <text x={mE + i * larguraGrupo + larguraGrupo / 2} y={A - 8} className="eixo" textAnchor="middle">{r}</text>}
            </g>
          );
        })}
        <line x1={mE} x2={L} y1={y(0)} y2={y(0)} className="base" />
      </svg>
      <DicaFlutuante d={dica} />
    </div>
  );
}

/** linhas com cursor (crosshair) */
export function Linhas({ rotulos, series, formato = curto, altura = 220, zero = true }: {
  rotulos: string[]; series: { nome: string; cor: string; valores: number[]; tracejado?: boolean }[]; formato?: (v: number) => string; altura?: number; zero?: boolean;
}) {
  const [i, setI] = useState<number | null>(null);
  const [caixa, L] = useLargura();
  const gid = useId().replace(/:/g, "");
  const A = altura, mE = 48, mB = 26, mT = 10;
  const todos = series.flatMap((s) => s.valores);
  const minV = zero ? Math.min(0, ...todos) : Math.min(...todos);
  const { topo, passos } = escala(Math.max(...todos) - minV);
  const base = zero ? Math.min(0, minV) : Math.floor(minV / (passos[1] || 1)) * (passos[1] || 1);
  const x = (k: number) => mE + ((L - mE - 8) * k) / Math.max(1, rotulos.length - 1);
  const y = (v: number) => mT + (A - mT - mB) * (1 - (v - base) / (topo || 1));
  const passoRot = Math.ceil(rotulos.length / Math.max(3, Math.floor(L / 64)));
  return (
    <div className="grafico" ref={caixa} onMouseLeave={() => setI(null)}>
      {series.length > 1 && <Legenda itens={series.map((s) => [s.nome, s.cor])} />}
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={series.map((s) => s.nome).join(", ")}
        onMouseMove={(ev) => {
          const b = (ev.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((ev.clientX - b.left) / b.width) * L;
          setI(Math.max(0, Math.min(rotulos.length - 1, Math.round(((px - mE) / (L - mE - 8)) * (rotulos.length - 1)))));
        }}>
        <defs>
          <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={series[0]?.cor} stopOpacity=".18" /><stop offset="1" stopColor={series[0]?.cor} stopOpacity="0" /></linearGradient>
        </defs>
        {passos.map((p) => (
          <g key={p}>
            <line x1={mE} x2={L} y1={y(p + base)} y2={y(p + base)} className="grade" />
            <text x={mE - 6} y={y(p + base) + 4} className="eixo" textAnchor="end">{curto(p + base)}</text>
          </g>
        ))}
        {base < 0 && <line x1={mE} x2={L} y1={y(0)} y2={y(0)} className="base" />}
        {series[0] && series.length === 1 && (
          <path d={`M${x(0)},${y(Math.max(base, 0))} ` + series[0].valores.map((v, k) => `L${x(k)},${y(v)}`).join(" ") + ` L${x(series[0].valores.length - 1)},${y(Math.max(base, 0))} Z`} fill={`url(#${gid})`} />
        )}
        {series.map((s) => (
          <path key={s.nome} d={s.valores.map((v, k) => `${k ? "L" : "M"}${x(k)},${y(v)}`).join(" ")} fill="none" stroke={s.cor} strokeWidth={2} strokeDasharray={s.tracejado ? "5 4" : undefined} strokeLinejoin="round" />
        ))}
        {rotulos.map((r, k) => k % passoRot === 0 && <text key={k} x={x(k)} y={A - 8} className="eixo" textAnchor="middle">{r}</text>)}
        {i !== null && (
          <g>
            <line x1={x(i)} x2={x(i)} y1={mT} y2={A - mB} className="cursor" />
            {series.map((s) => <circle key={s.nome} cx={x(i)} cy={y(s.valores[i])} r={4.5} fill={s.cor} className="ponto" />)}
          </g>
        )}
      </svg>
      {i !== null && caixa.current && (
        <DicaFlutuante d={{ x: (x(i) / L) * caixa.current.clientWidth, y: 30, html: (
          <>
            <b>{rotulos[i]}</b>
            {series.map((s) => <span key={s.nome}><i style={{ background: s.cor }} />{s.nome}: {formato(s.valores[i])}</span>)}
          </>
        ) }} />
      )}
    </div>
  );
}

/** barras horizontais com rótulo direto (ranking) */
export function BarrasH({ itens, formato = curto, cor = "var(--serie-1)" }: { itens: { rotulo: string; valor: number; extra?: string; cor?: string }[]; formato?: (v: number) => string; cor?: string }) {
  const max = Math.max(1, ...itens.map((i) => i.valor));
  return (
    <div className="barras-h">
      {itens.map((i) => (
        <div className="bh-linha" key={i.rotulo} title={`${i.rotulo}: ${formato(i.valor)}`}>
          <span className="bh-rotulo">{i.rotulo}</span>
          <span className="bh-trilho"><span className="bh-barra" style={{ width: `${(i.valor / max) * 100}%`, background: i.cor ?? cor }} /></span>
          <span className="bh-valor">{formato(i.valor)}{i.extra && <small>{i.extra}</small>}</span>
        </div>
      ))}
    </div>
  );
}

export function Legenda({ itens }: { itens: [string, string][] }) {
  return (
    <div className="legenda">
      {itens.map(([n, c]) => <span key={n}><i style={{ background: c }} />{n}</span>)}
    </div>
  );
}

/** medidor simples (barra de progresso) */
export function Medidor({ valor, max, tom }: { valor: number; max: number; tom?: "verde" | "amarelo" | "vermelho" }) {
  const p = Math.max(0, Math.min(1, max ? valor / max : 0));
  return <span className={`medidor ${tom ? "m-" + tom : ""}`}><span style={{ width: `${p * 100}%` }} /></span>;
}
