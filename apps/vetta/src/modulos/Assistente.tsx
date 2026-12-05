import { useEffect, useRef, useState } from "react";
import { useSistema } from "../lib/store";
import { BarrasH, Icone } from "../ui";
import { responder, SUGESTOES, type Resposta } from "../lib/ia";
import { compacto } from "../lib/util";

type Msg = { id: number; de: "eu" | "ia"; texto: string; r?: Resposta; aplicada?: boolean };

export default function Assistente() {
  const { e, loja, agir } = useSistema();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [txt, setTxt] = useState("");
  const [pensando, setPensando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const eRef = useRef(e);
  eRef.current = e;

  const perguntar = (p: string) => {
    const pergunta = p.trim();
    if (!pergunta || pensando) return;
    setTxt("");
    setMsgs((m) => [...m, { id: Date.now(), de: "eu", texto: pergunta }]);
    setPensando(true);
    // pequena pausa só para a conversa ter ritmo
    setTimeout(() => {
      const r = responder(eRef.current, pergunta, loja);
      setMsgs((m) => [...m, { id: Date.now() + 1, de: "ia", texto: r.texto, r }]);
      setPensando(false);
    }, 450);
  };

  useEffect(() => {
    const p = sessionStorage.getItem("vetta-pergunta");
    if (p) { sessionStorage.removeItem("vetta-pergunta"); perguntar(p); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { fim.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, pensando]);

  return (
    <div className="assistente">
      <div className="ia-cabeca">
        <span className="ia-icone"><Icone n="ia" t={22} /></span>
        <div>
          <b>Pergunte em linguagem natural, sem relatórios e sem fórmulas.</b>
          <small>Respostas com os dados do sistema, na hora. Ajustes (como preço) só valem depois que você confirma.</small>
        </div>
      </div>

      <div className="ia-conversa">
        {msgs.length === 0 && (
          <div className="ia-sugestoes">
            <p className="suave">Sugestões por categoria</p>
            <div className="ia-cats">
              {SUGESTOES.map((c) => (
                <div key={c.categoria} className="ia-cat">
                  <h4><Icone n={c.icone} t={16} /> {c.categoria}</h4>
                  {c.perguntas.map((p) => <button key={p} onClick={() => perguntar(p)}>{p}</button>)}
                </div>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m) => (
          <div key={m.id} className={`balao ${m.de}`}>
            {m.de === "ia" && <span className="ia-mini"><Icone n="ia" t={14} /></span>}
            <div className="balao-corpo">
              <p>{m.texto}</p>
              {m.r?.grafico && m.r.grafico.valores.length > 1 && (
                <BarrasH itens={m.r.grafico.rotulos.map((r, i) => ({ rotulo: r, valor: m.r!.grafico!.valores[i] }))} formato={compacto} />
              )}
              {m.r?.tabela && m.r.tabela.linhas.length > 0 && (
                <div className="tabela-rolar">
                  <table className="tabela compacta">
                    <thead><tr>{m.r.tabela.colunas.map((c, i) => <th key={c} className={m.r!.tabela!.alinharDir?.includes(i) ? "dir" : ""}>{c}</th>)}</tr></thead>
                    <tbody>{m.r.tabela.linhas.map((l, k) => <tr key={k}>{l.map((c, i) => <td key={i} className={m.r!.tabela!.alinharDir?.includes(i) ? "dir" : ""}>{c}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              )}
              {(m.r?.acao || m.r?.links) && (
                <div className="balao-acoes">
                  {m.r?.acao && (m.aplicada
                    ? <span className="selo selo-verde">Aplicado</span>
                    : <button className="btn btn-primario btn-mini" onClick={() => {
                        const ok = agir((r) => m.r!.acao!.aplicar(r), m.r!.acao!.feito);
                        void ok; setMsgs((ms) => ms.map((x) => (x.id === m.id ? { ...x, aplicada: true } : x)));
                      }}>{m.r.acao.rotulo}</button>)}
                  {m.r?.links?.map(([rot, rota]) => <a key={rota} className="btn btn-mini" href={`#/${rota}`}>{rot} <Icone n="seta" t={14} /></a>)}
                </div>
              )}
            </div>
          </div>
        ))}
        {pensando && <div className="balao ia"><span className="ia-mini"><Icone n="ia" t={14} /></span><div className="balao-corpo digitando"><i /><i /><i /></div></div>}
        <div ref={fim} />
      </div>

      <form className="ia-entrada" onSubmit={(ev) => { ev.preventDefault(); perguntar(txt); }}>
        <textarea rows={2} value={txt} onChange={(ev) => setTxt(ev.target.value)} placeholder="Ex.: Quais produtos estão há mais de 90 dias sem venda e possuem estoque acima de 10 unidades?"
          onKeyDown={(ev) => { if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); perguntar(txt); } }} aria-label="Pergunta" />
        <button className="btn-enviar" disabled={!txt.trim() || pensando} aria-label="Enviar"><Icone n="enviar" t={18} /></button>
      </form>
      {msgs.length > 0 && <button className="link ia-limpar" onClick={() => setMsgs([])}>Nova conversa</button>}
    </div>
  );
}
