/*
 * Agendamento de conversa com a Ápice. O site não tem servidor: o visitante escolhe
 * dia e horário aqui e envia o pedido pronto pelo WhatsApp, onde a equipe confirma.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router";
import "../atendente/atendente.css";
import { agoraEm, horariosLivres, proximosDias } from "../../lib/atendente/agenda";
import { CONFIG } from "../../lib/atendente/config";
import { limparTexto, linkWhatsApp } from "../../lib/contato";
import { useIdioma } from "../../lib/idioma";

const T = {
  pt: {
    voltar: "← Voltar", titulo: "Agende uma conversa com a gente", sub: (n: number) => `São ${n} minutos para entender o que você precisa. Horários de Brasília.`,
    servico: "Sobre o que vamos conversar?", dia: "Escolha o dia", hora: "Escolha o horário", nome: "Seu nome", enviar: "Pedir este horário no WhatsApp", falta: "Escolha o dia, o horário e informe seu nome.",
    aviso: "O horário fica reservado só depois que a equipe confirmar pelo WhatsApp. Nada fica salvo neste site.", semDias: "Sem horários abertos no momento. Chame a gente pelo WhatsApp.",
    mensagem: (nome: string, servico: string, dia: string, hora: string) => `Olá! Meu nome é ${nome}. Quero agendar uma conversa sobre ${servico}, ${dia}, às ${hora} (horário de Brasília). Pode confirmar?`,
    servicos: { site: "Site ou landing page", sistema: "Sistema de gestão", atendimento: "Atendimento e automação" } as Record<string, string>,
    local: "pt-BR",
  },
  en: {
    voltar: "← Back", titulo: "Book a call with us", sub: (n: number) => `${n} minutes to understand what you need. Times are in Brasília time (UTC−3).`,
    servico: "What shall we talk about?", dia: "Pick a day", hora: "Pick a time", nome: "Your name", enviar: "Request this time on WhatsApp", falta: "Pick a day, a time and tell us your name.",
    aviso: "The time is only booked once our team confirms it on WhatsApp. Nothing is saved on this site.", semDias: "No open times right now. Message us on WhatsApp.",
    mensagem: (nome: string, servico: string, dia: string, hora: string) => `Hi! My name is ${nome}. I'd like to book a call about ${servico} on ${dia} at ${hora} (Brasília time). Can you confirm?`,
    servicos: { site: "Website or landing page", sistema: "Management system", atendimento: "Customer service and automation" } as Record<string, string>,
    local: "en-US",
  },
  es: {
    voltar: "← Volver", titulo: "Agenda una conversación con nosotros", sub: (n: number) => `Son ${n} minutos para entender lo que necesitas. Hora de Brasilia (UTC−3).`,
    servico: "¿De qué vamos a hablar?", dia: "Elige el día", hora: "Elige la hora", nome: "Tu nombre", enviar: "Pedir este horario por WhatsApp", falta: "Elige el día, la hora e indica tu nombre.",
    aviso: "El horario queda reservado solo cuando el equipo lo confirme por WhatsApp. Nada se guarda en este sitio.", semDias: "No hay horarios disponibles ahora. Escríbenos por WhatsApp.",
    mensagem: (nome: string, servico: string, dia: string, hora: string) => `¡Hola! Mi nombre es ${nome}. Quiero agendar una conversación sobre ${servico}, el ${dia}, a las ${hora} (hora de Brasilia). ¿Pueden confirmar?`,
    servicos: { site: "Sitio web o landing page", sistema: "Sistema de gestión", atendimento: "Atención y automatización" } as Record<string, string>,
    local: "es",
  },
};

export default function Agendar() {
  const t = T[useIdioma()];
  const [servico, setServico] = useState(CONFIG.servicos[0]!.id);
  const [data, setData] = useState("");
  const [hora, setHora] = useState("");
  const [nome, setNome] = useState("");

  useEffect(() => { document.title = `${t.titulo} — Ápice`; }, [t]);

  const agora = agoraEm();
  const dias = proximosDias(CONFIG, [], agora, 10);
  const horarios = data ? horariosLivres(CONFIG, [], data, agora) : [];
  const dia = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(t.local, { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC" });
  const nomeLimpo = limparTexto(nome, 60);
  const pronto = nomeLimpo.length >= 2 && horarios.includes(hora);

  return (
    <main className="at-pagina at-agendar">
      <header className="at-topo">
        <Link to="/">{t.voltar}</Link>
        <h1>{t.titulo}</h1>
        <p>{t.sub(CONFIG.duracao)}</p>
      </header>

      {!dias.length ? <p>{t.semDias}</p> : (
        <div className="at-cartao">
          <fieldset>
            <legend>{t.servico}</legend>
            {CONFIG.servicos.map((s) => (
              <button key={s.id} type="button" aria-pressed={servico === s.id} onClick={() => setServico(s.id)}>{t.servicos[s.id] ?? s.nome}</button>
            ))}
          </fieldset>
          <fieldset>
            <legend>{t.dia}</legend>
            {dias.map((d) => (
              <button key={d} type="button" aria-pressed={data === d} onClick={() => { setData(d); setHora(""); }}>{dia(d)}</button>
            ))}
          </fieldset>
          {data && (
            <fieldset>
              <legend>{t.hora}</legend>
              {horarios.map((h) => (
                <button key={h} type="button" aria-pressed={hora === h} onClick={() => setHora(h)}>{h}</button>
              ))}
            </fieldset>
          )}
          <label>
            {t.nome}
            <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} autoComplete="name" />
          </label>
          {pronto ? (
            <a className="at-enviar" href={linkWhatsApp(t.mensagem(nomeLimpo, t.servicos[servico]!, dia(data), hora))} target="_blank" rel="noopener noreferrer">
              {t.enviar}
            </a>
          ) : (
            <p className="at-falta">{t.falta}</p>
          )}
        </div>
      )}
      <p className="at-nota">{t.aviso}</p>
    </main>
  );
}
