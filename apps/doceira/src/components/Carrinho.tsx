import { useEffect, useMemo, useRef, useState } from "react";
import { LOJA, produtoPorId } from "../data/catalogo";
import {
  abrirGaveta, avisosDeMinimo, dataMinima, descricaoLinha, limpar, mudarQtd, precoUnitario, remover, totalLinha,
  useGaveta, useLinhas, type Linha,
} from "../lib/carrinho";
import { brl } from "../lib/moeda";
import { IconeWhats } from "./Icones";
import { linkWhatsApp, mensagemPedido, totais, type DadosPedido } from "../lib/whatsapp";

const kgTxt = (kg: number) => `${String(kg).replace(".", ",")} kg`;

function titulo(l: Linha) {
  const { p, v } = descricaoLinha(l);
  if (p.modo === "bolo") return `${p.nome} ${kgTxt(l.kg ?? 1)}`;
  if (v && "variantes" in p && p.variantes.length > 1) return `${p.nome} · ${v.nome}`;
  return p.nome;
}
function detalhes(l: Linha) {
  const out: string[] = [];
  if (l.sabor) out.push(`Sabor: ${l.sabor}`);
  if (l.topper) out.push(`Topper${l.texto ? `: “${l.texto}”` : ""}`);
  return out.join(" · ");
}

export function Carrinho() {
  const aberto = useGaveta();
  const linhas = useLinhas();
  const ref = useRef<HTMLElement>(null);
  const [etapa, setEtapa] = useState<"itens" | "dados" | "enviado">("itens");
  const [d, setD] = useState<DadosPedido>({ nome: "", entrega: "retirada", zona: "leste", endereco: "", data: "", horario: "", obs: "" });
  const [tentou, setTentou] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && abrirGaveta(false);
    window.addEventListener("keydown", tecla);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  // ao reabrir a gaveta depois de um envio, volta para a lista de itens
  const estavaAberto = useRef(aberto);
  useEffect(() => {
    if (aberto && !estavaAberto.current && etapa === "enviado" && linhas.length > 0) setEtapa("itens");
    estavaAberto.current = aberto;
  }, [aberto, etapa, linhas.length]);

  const avisos = useMemo(() => avisosDeMinimo(linhas), [linhas]);
  const t = totais(linhas, d);
  const min = dataMinima();

  const erros = {
    nome: d.nome.trim().length < 2 ? "Informe seu nome." : "",
    data: !d.data ? "Escolha a data." : d.data < min ? `A data mais próxima é ${min.split("-").reverse().join("/")}.` : "",
    endereco: d.entrega === "entrega" && d.endereco.trim().length < 6 ? "Informe o endereço de entrega." : "",
  };
  const valido = !erros.nome && !erros.data && !erros.endereco && avisos.length === 0 && linhas.length > 0;

  const urlPedido = valido ? linkWhatsApp(mensagemPedido(linhas, d)) : undefined;
  const faltando = [erros.nome && "nome", erros.data && "data", erros.endereco && "endereço"].filter(Boolean) as string[];

  /** Leva o cliente até o primeiro campo com problema (no celular o erro pode estar fora da tela). */
  function mostrarErro() {
    setTentou(true);
    setTimeout(() => {
      const campo = ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      campo?.scrollIntoView({ block: "center", behavior: "smooth" });
      campo?.focus({ preventScroll: true });
    }, 0);
  }

  /**
   * O envio é um link de verdade (<a href>), não window.open: o Safari do iPhone e os navegadores
   * de dentro do Instagram/Facebook bloqueiam window.open, mas sempre seguem um link tocado.
   * A troca de etapa espera o toque terminar, senão o link sai da tela antes de navegar.
   */
  function aoTocarEnviar(e: React.MouseEvent<HTMLAnchorElement>) {
    if (!valido) {
      e.preventDefault();
      mostrarErro();
      return;
    }
    setTimeout(() => setEtapa("enviado"), 400);
  }

  function enviar() {
    if (!valido || !urlPedido) return mostrarErro();
    window.location.href = urlPedido;
    setTimeout(() => setEtapa("enviado"), 400);
  }

  const set = <K extends keyof DadosPedido>(k: K, v: DadosPedido[K]) => setD((x) => ({ ...x, [k]: v }));

  return (
    <>
      <div className={"veu gaveta-veu" + (aberto ? " on" : "")} onMouseDown={() => abrirGaveta(false)} aria-hidden={!aberto} />
      <aside className={"gaveta" + (aberto ? " on" : "")} role="dialog" aria-modal="true" aria-label="Carrinho" aria-hidden={!aberto} tabIndex={-1} ref={ref}>
        <header>
          <h2>{etapa === "dados" ? "Finalizar pedido" : "Seu carrinho"}</h2>
          <button className="fechar estatico" onClick={() => abrirGaveta(false)} aria-label="Fechar carrinho">×</button>
        </header>

        {etapa === "enviado" ? (
          <div className="vazio">
            <div className="grande" aria-hidden="true">✉</div>
            <h3>Pedido enviado para o WhatsApp!</h3>
            <p>Continue a conversa por lá: a {LOJA.nome} confirma a data e passa os dados para o sinal de {LOJA.sinalPercentual}%.</p>
            <button className="btn" onClick={() => { limpar(); setEtapa("itens"); abrirGaveta(false); }}>Concluir e limpar carrinho</button>
            <button className="link" onClick={() => setEtapa("dados")}>Voltar e editar</button>
          </div>
        ) : linhas.length === 0 ? (
          <div className="vazio">
            <div className="grande" aria-hidden="true">✻</div>
            <h3>Seu carrinho está vazio</h3>
            <p>Escolha um bolo, um kit ou uns docinhos no cardápio.</p>
            <a className="btn" href="#cardapio" onClick={() => abrirGaveta(false)}>Ver cardápio</a>
          </div>
        ) : etapa === "itens" ? (
          <>
            <ul className="linhas">
              {linhas.map((l) => {
                const p = produtoPorId(l.produtoId)!;
                const passo = p.modo === "unidade" ? p.passo : 1;
                const minimo = p.modo === "unidade" ? p.min : 1;
                return (
                  <li key={l.key}>
                    <img src={`img/${p.foto}.webp`} alt="" width={64} height={64} />
                    <div>
                      <b>{titulo(l)}</b>
                      {detalhes(l) && <small>{detalhes(l)}</small>}
                      <small>{brl(precoUnitario(l))}{p.modo === "unidade" ? " cada" : ""}</small>
                      <div className="stepper pequeno">
                        {p.modo === "bolo" ? (
                          <span className="uni">1 bolo</span>
                        ) : (
                          <>
                            <button onClick={() => (l.qtd - passo < minimo ? remover(l.key) : mudarQtd(l.key, l.qtd - passo))} aria-label="Diminuir">−</button>
                            <output>{l.qtd}</output>
                            <button onClick={() => mudarQtd(l.key, l.qtd + passo)} aria-label="Aumentar">+</button>
                          </>
                        )}
                        <button className="link" onClick={() => remover(l.key)}>remover</button>
                      </div>
                    </div>
                    <strong>{brl(totalLinha(l))}</strong>
                  </li>
                );
              })}
            </ul>
            <footer>
              {avisos.map((a) => <p className="erro" key={a} role="alert">{a}</p>)}
              <div className="linha-total"><span>Subtotal</span><strong>{brl(t.sub)}</strong></div>
              <small>Entrega e data na próxima etapa. Encomendas com {LOJA.diasAntecedencia} dias de antecedência.</small>
              <button className="btn grande" disabled={avisos.length > 0} onClick={() => setEtapa("dados")}>Continuar</button>
              <button className="link" onClick={limpar}>Esvaziar carrinho</button>
            </footer>
          </>
        ) : (
          <>
            <form className="dados" onSubmit={(e) => { e.preventDefault(); enviar(); }} noValidate>
              <label>
                Seu nome
                <input className="campo" value={d.nome} maxLength={80} autoComplete="name" onChange={(e) => set("nome", e.target.value)} aria-invalid={tentou && !!erros.nome} />
                {tentou && erros.nome && <span className="erro">{erros.nome}</span>}
              </label>
              <div className="duas">
                <label>
                  Data da encomenda
                  <input className="campo" type="date" min={min} value={d.data} onChange={(e) => set("data", e.target.value)} aria-invalid={tentou && !!erros.data} />
                  {tentou && erros.data ? <span className="erro">{erros.data}</span> : <small>A partir de {min.split("-").reverse().join("/")}</small>}
                </label>
                <label>
                  Horário <span className="opc">(opcional)</span>
                  <input className="campo" type="time" value={d.horario} onChange={(e) => set("horario", e.target.value)} />
                </label>
              </div>
              <fieldset>
                <legend>Como você quer receber?</legend>
                <div className="opcoes">
                  <label className={"opcao" + (d.entrega === "retirada" ? " on" : "")}>
                    <input type="radio" name="ent" checked={d.entrega === "retirada"} onChange={() => set("entrega", "retirada")} />
                    <b>Retirada</b><small>Grátis · {LOJA.retirada}</small>
                  </label>
                  <label className={"opcao" + (d.entrega === "entrega" ? " on" : "")}>
                    <input type="radio" name="ent" checked={d.entrega === "entrega"} onChange={() => set("entrega", "entrega")} />
                    <b>Entrega</b><small>{brl(LOJA.taxaEntregaZonaLeste)} na zona leste</small>
                  </label>
                </div>
              </fieldset>
              {d.entrega === "entrega" && (
                <>
                  <div className="opcoes">
                    <label className={"opcao" + (d.zona === "leste" ? " on" : "")}>
                      <input type="radio" name="zona" checked={d.zona === "leste"} onChange={() => set("zona", "leste")} />
                      <b>Zona leste</b><small>{brl(LOJA.taxaEntregaZonaLeste)}</small>
                    </label>
                    <label className={"opcao" + (d.zona === "outra" ? " on" : "")}>
                      <input type="radio" name="zona" checked={d.zona === "outra"} onChange={() => set("zona", "outra")} />
                      <b>Outra região</b><small>Taxa a confirmar</small>
                    </label>
                  </div>
                  <label>
                    Endereço de entrega
                    <input className="campo" value={d.endereco} maxLength={160} autoComplete="street-address" onChange={(e) => set("endereco", e.target.value)} aria-invalid={tentou && !!erros.endereco} placeholder="Rua, número, bairro" />
                    {tentou && erros.endereco && <span className="erro">{erros.endereco}</span>}
                  </label>
                </>
              )}
              <label>
                Observações <span className="opc">(opcional)</span>
                <textarea className="campo" rows={3} maxLength={300} value={d.obs} onChange={(e) => set("obs", e.target.value)} placeholder="Tema da festa, alergias, foto de referência (envie no WhatsApp)…" />
              </label>
            </form>
            <footer>
              {avisos.map((a) => <p className="erro" key={a} role="alert">{a}</p>)}
              <div className="linha-total"><span>Subtotal</span><span>{brl(t.sub)}</span></div>
              {d.entrega === "entrega" && (
                <div className="linha-total"><span>Entrega</span><span>{t.taxa === "consultar" ? "a confirmar" : brl(t.taxa as number)}</span></div>
              )}
              <div className="linha-total forte"><span>Total</span><strong>{brl(t.total)}</strong></div>
              <small>Sinal de {LOJA.sinalPercentual}% ({brl(t.sinal)}) para reservar a data. Os outros {100 - LOJA.sinalPercentual}% ({brl(t.resto)}) no dia da encomenda.</small>
              {tentou && faltando.length > 0 && (
                <p className="erro" role="alert">Falta preencher: {faltando.join(", ")}.</p>
              )}
              <a
                className="btn grande whats"
                href={urlPedido ?? "#"}
                target="_blank"
                rel="noopener noreferrer"
                onClick={aoTocarEnviar}
              >
                <IconeWhats />
                Enviar pedido no WhatsApp
              </a>
              <button className="link" onClick={() => setEtapa("itens")}>← Voltar aos itens</button>
            </footer>
          </>
        )}
      </aside>
    </>
  );
}
