import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import "./atendente.css";
import { agoraEm } from "../../lib/atendente/agenda";
import { conversar, dataCurta, type Saida, type Sessao } from "../../lib/atendente/conversa";
import { linkWhatsApp } from "../../lib/contato";
import { agendaInicial, CLIENTE, NEGOCIOS, sugestoes } from "./demo";

type Balao = { de: "cliente" | "atendente"; texto: string; hora: string };

const PASSOS = [
  ["Responde na hora", "O cliente manda mensagem a qualquer hora e é atendido em segundos."],
  ["Mostra só horário livre", "Ele escolhe serviço, dia e horário. Nada de marcar dois no mesmo lugar."],
  ["Deixa na agenda", "Confirmou, está marcado. Remarcar e cancelar também é pela conversa."],
];

export default function Atendente() {
  const [negocio, setNegocio] = useState(NEGOCIOS[0]!);
  const [rodada, setRodada] = useState(0);
  useEffect(() => { document.title = "Atendente de WhatsApp: demonstração — Ápice"; }, []);

  return (
    <main className="at-pagina">
      <header className="at-topo">
        <Link to="/">← Voltar</Link>
        <p className="at-selo">Demonstração</p>
        <h1>Seu cliente chama no WhatsApp e já sai com horário marcado</h1>
        <p>Teste como se você fosse o cliente. Escolha um tipo de negócio:</p>
        <div className="at-ramos" role="group" aria-label="Tipo de negócio">
          {NEGOCIOS.map((n) => (
            <button key={n.id} type="button" aria-pressed={n === negocio} onClick={() => setNegocio(n)}>{n.ramo}</button>
          ))}
        </div>
      </header>

      {/* a chave nova zera a conversa inteira, inclusive o que estava por responder */}
      <Simulacao key={`${negocio.id}-${rodada}`} cfg={negocio.cfg} recomecar={() => setRodada((r) => r + 1)} />

      <section className="at-passos" aria-label="Como funciona">
        {PASSOS.map(([titulo, texto], i) => (
          <article key={titulo}>
            <span>{i + 1}</span>
            <h2>{titulo}</h2>
            <p>{texto}</p>
          </article>
        ))}
      </section>

      <section className="at-contratar">
        <h2>Quer esse atendimento no seu negócio?</h2>
        <a href={linkWhatsApp("Olá! Vi a demonstração do atendente de WhatsApp e quero saber mais sobre o plano.")} target="_blank" rel="noopener noreferrer">
          Falar sobre o plano
        </a>
        <p>Isto é uma simulação: os negócios e clientes são fictícios e nada é enviado nem salvo. A versão real usa a API oficial do WhatsApp, que é paga à Meta.</p>
      </section>
    </main>
  );
}

function Simulacao({ cfg, recomecar }: { cfg: (typeof NEGOCIOS)[number]["cfg"]; recomecar: () => void }) {
  const [sessao, setSessao] = useState<Sessao>({ etapa: "inicio" });
  const [agenda, setAgenda] = useState(() => agendaInicial(cfg, agoraEm()));
  const [baloes, setBaloes] = useState<Balao[]>([]);
  const [resposta, setResposta] = useState<Saida | null>(null);
  const [auto, setAuto] = useState(false);
  const [texto, setTexto] = useState("");
  const mensagens = useRef<HTMLDivElement>(null);
  const opcoes = sugestoes(cfg, sessao, agenda, agoraEm());

  function enviar(msg: string, rotulo = msg) {
    if (resposta || !msg.trim()) return;
    const agora = agoraEm();
    setResposta(conversar(cfg, sessao, agenda, { telefone: CLIENTE, texto: msg.trim(), agora, novoId: crypto.randomUUID() }));
    setBaloes((b) => [...b, { de: "cliente", texto: rotulo.trim(), hora: agora.hora }]);
    setTexto("");
  }

  // o atendente "digita" por um instante, como numa conversa de verdade
  useEffect(() => {
    if (!resposta) return;
    const t = setTimeout(() => {
      setSessao(resposta.sessao);
      setAgenda(resposta.marcacoes);
      setBaloes((b) => [...b, { de: "atendente", texto: resposta.resposta, hora: agoraEm().hora }]);
      setResposta(null);
      if (resposta.marcacoes.some((m) => m.telefone === CLIENTE)) setAuto(false);
    }, 900);
    return () => clearTimeout(t);
  }, [resposta]);

  // modo automático: responde sozinho com a primeira sugestão até marcar
  useEffect(() => {
    if (!auto || resposta) return;
    const proxima = opcoes[0]!;
    const t = setTimeout(() => enviar(proxima.texto, proxima.rotulo), baloes.length ? 1100 : 0);
    return () => clearTimeout(t);
  });

  useEffect(() => {
    const el = mensagens.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [baloes, resposta]);

  const marcado = agenda.some((m) => m.telefone === CLIENTE);
  const ordenada = [...agenda].sort((a, b) => `${a.data} ${a.hora}`.localeCompare(`${b.data} ${b.hora}`));

  return (
    <div className="at-grade">
      <section className="at-telefone" aria-label="Conversa de demonstração">
        <div className="at-contato">
          <span className="at-avatar" aria-hidden="true">{cfg.empresa[0]}</span>
          <div>
            <strong>{cfg.empresa}</strong>
            <small>{resposta ? "digitando…" : "online"}</small>
          </div>
        </div>

        <div className="at-mensagens" role="log" aria-live="polite" ref={mensagens}>
          {!baloes.length && <p className="at-aviso">Mande a primeira mensagem ou assista a um exemplo.</p>}
          {baloes.map((b, i) => (
            <p key={i} className={`at-balao at-${b.de}`}>
              {b.texto}
              <time>{b.hora}{b.de === "cliente" && " ✓✓"}</time>
            </p>
          ))}
          {resposta && <p className="at-balao at-atendente at-digitando" aria-hidden="true"><i /><i /><i /></p>}
        </div>

        <div className="at-sugestoes">
          {!baloes.length && <button type="button" className="at-play" onClick={() => setAuto(true)} disabled={auto}>▶ Assistir exemplo</button>}
          {!auto && !resposta && opcoes.map((o) => (
            <button key={o.rotulo} type="button" onClick={() => enviar(o.texto, o.rotulo)}>{o.rotulo}</button>
          ))}
        </div>

        <form onSubmit={(e: FormEvent) => { e.preventDefault(); setAuto(false); enviar(texto); }}>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Mensagem" aria-label="Mensagem" maxLength={500} />
          <button type="submit" aria-label="Enviar">➤</button>
        </form>
      </section>

      <aside className="at-agenda">
        <h2>Agenda do negócio</h2>
        <p className={marcado ? "at-status at-ok" : "at-status"} role="status">
          {marcado ? "Novo horário marcado pelo WhatsApp" : "É aqui que o horário aparece"}
        </p>
        <ul>
          {ordenada.map((m) => (
            <li key={m.id} className={m.telefone === CLIENTE ? "at-novo" : undefined}>
              <strong>{dataCurta(m.data)} · {m.hora}</strong>
              <span>{m.nome} · {cfg.servicos.find((x) => x.id === m.servico)?.nome}</span>
            </li>
          ))}
        </ul>
        <button type="button" onClick={recomecar}>Recomeçar</button>
      </aside>
    </div>
  );
}
