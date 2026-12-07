import { useEffect, useRef, useState } from "react";
import { LOJA, PESOS_BOLO, SABORES_TRADICIONAIS, type Produto } from "../data/catalogo";
import { abrirGaveta, adicionar } from "../lib/carrinho";
import { brl } from "../lib/moeda";

const kgTxt = (kg: number) => `${String(kg).replace(".", ",")} kg`;

export function ProdutoModal({ produto, onFechar }: { produto: Produto; onFechar: () => void }) {
  const p = produto;
  const ref = useRef<HTMLDivElement>(null);

  const [sabor, setSabor] = useState<string>(p.modo === "bolo" ? "" : "");
  const [kg, setKg] = useState<number>(2);
  const [topper, setTopper] = useState(false);
  const [texto, setTexto] = useState("");
  const [varId, setVarId] = useState<string>("variantes" in p ? p.variantes[0].id : "");
  const [qtd, setQtd] = useState<number>(p.modo === "unidade" ? p.min : 1);
  const [erro, setErro] = useState("");

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", tecla);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", tecla);
      anterior?.focus?.();
    };
  }, [onFechar]);

  const variante = "variantes" in p ? p.variantes.find((v) => v.id === varId) : undefined;
  const passo = p.modo === "unidade" ? p.passo : 1;
  const minimo = p.modo === "unidade" ? p.min : 1;

  const unit =
    p.modo === "bolo" ? p.precoKg * kg + (topper ? LOJA.topperPreco : 0) : p.modo === "kit" ? p.preco : (variante?.preco ?? 0);
  const total = Math.round(unit * qtd * 100) / 100;

  const muda = (d: number) => setQtd((q) => Math.max(minimo, Math.min(999, q + d * passo)));

  function confirmar() {
    if (p.modo === "bolo" && !sabor) return setErro("Escolha o sabor do bolo.");
    adicionar({
      produtoId: p.id,
      varId: "variantes" in p ? varId : undefined,
      qtd,
      sabor: sabor || undefined,
      kg: p.modo === "bolo" ? kg : undefined,
      topper: p.modo === "bolo" ? topper : undefined,
      texto: p.modo === "bolo" && topper ? texto.trim().slice(0, 40) || undefined : undefined,
    });
    onFechar();
    abrirGaveta(true);
  }

  return (
    <div className="veu" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={p.nome} tabIndex={-1} ref={ref}>
        <button className="fechar" onClick={onFechar} aria-label="Fechar">×</button>
        <div className="modal-foto">
          {p.fotos && p.fotos.length > 1 ? (
            <span className="trio grande">
              {p.fotos.map((f) => <img key={f} src={`img/${f}.webp`} alt="" width={320} height={320} />)}
            </span>
          ) : (
            <img src={`img/${p.foto}.webp`} alt={p.nome} width={420} height={420} />
          )}
        </div>
        <div className="modal-corpo">
          <h3>{p.nome}</h3>
          <p className="desc">{p.desc}</p>

          {p.modo === "kit" && (
            <ul className="itens">
              {p.itens.map((i) => <li key={i}>{i}</li>)}
              <li className="cap">{p.capacidade} (estimativa)</li>
            </ul>
          )}

          {p.modo === "bolo" && (
            <>
              <fieldset>
                <legend>Sabor</legend>
                <div className="fichas">
                  {p.sabores.map((s) => (
                    <button key={s} className={"ficha" + (sabor === s ? " on" : "")} aria-pressed={sabor === s} onClick={() => { setSabor(s); setErro(""); }}>
                      {s}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>Tamanho</legend>
                <div className="fichas">
                  {PESOS_BOLO.map((k) => (
                    <button key={k} className={"ficha" + (kg === k ? " on" : "")} aria-pressed={kg === k} onClick={() => setKg(k)}>
                      {kgTxt(k)}
                    </button>
                  ))}
                </div>
                <small>Acima de 5 kg? Chame no WhatsApp que a gente calcula.</small>
              </fieldset>
              <label className="check">
                <input type="checkbox" checked={topper} onChange={(e) => setTopper(e.target.checked)} />
                Topper personalizado <b>+ {brl(LOJA.topperPreco)}</b>
              </label>
              {topper && (
                <input className="campo" placeholder="Texto do topper (ex.: Parabéns, Ana! 7 anos)" maxLength={40} value={texto} onChange={(e) => setTexto(e.target.value)} />
              )}
            </>
          )}

          {p.modo === "kit" && (
            <fieldset>
              <legend>Sabor do bolo <span>(opcional)</span></legend>
              <div className="fichas">
                {SABORES_TRADICIONAIS.map((s) => (
                  <button key={s} className={"ficha" + (sabor === s ? " on" : "")} aria-pressed={sabor === s} onClick={() => setSabor(sabor === s ? "" : s)}>
                    {s}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {(p.modo === "unidade" || p.modo === "fixo") && p.variantes.length > 1 && (
            <fieldset>
              <legend>{p.modo === "fixo" ? "Sabor" : "Escolha"}</legend>
              <div className="fichas">
                {p.variantes.map((v) => (
                  <button key={v.id} className={"ficha" + (varId === v.id ? " on" : "")} aria-pressed={varId === v.id} onClick={() => setVarId(v.id)}>
                    {v.nome}
                    <small>{p.modo === "unidade" && p.rotuloPreco.includes("cento") ? `${brl(v.preco * 100)}/cento` : brl(v.preco)}</small>
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {p.modo !== "bolo" && (
            <div className="qtd-linha">
              <span>Quantidade{p.modo === "unidade" ? ` (de ${passo} em ${passo})` : ""}</span>
              <div className="stepper">
                <button onClick={() => muda(-1)} disabled={qtd <= minimo} aria-label="Diminuir">−</button>
                <output>{qtd}</output>
                <button onClick={() => muda(1)} aria-label="Aumentar">+</button>
              </div>
            </div>
          )}

          <p className="nota">{p.nota}</p>
          {erro && <p className="erro" role="alert">{erro}</p>}

          <div className="modal-rodape">
            <div>
              <small>Total</small>
              <strong>{brl(total)}</strong>
            </div>
            <button className="btn" onClick={confirmar}>Adicionar ao carrinho</button>
          </div>
        </div>
      </div>
    </div>
  );
}
