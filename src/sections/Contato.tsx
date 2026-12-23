import { useIdioma } from "../lib/idioma";
import { Link } from "react-router";
import { motion } from "motion/react";
import { useId, useState, type FormEvent } from "react";
import { Magnetico } from "../components/Magnetico";
import { IconeWhats } from "../components/Icones";
import { registrarContato } from "../lib/metricas";
import { linkWhatsApp, mensagemPedido, WHATSAPP_EXIBICAO } from "../lib/contato";

const T = {
  pt: { agendar: "Agendar um horário com a gente", servicos: ["Site", "Landing page", "Loja virtual", "Sistema", "Automação / IA", "Ainda não sei"], a: "Vamos construir", b: "o seu?", precisa: "O que você precisa?", nome: "Seu nome", nomeDica: "Como podemos te chamar?", empresa: "Empresa", opcional: "(opcional)", empresaDica: "Nome do negócio", conte: "Conte um pouco", conteDica: "Ex.: quero um site para minha clínica com agendamento", enviar: "Enviar pelo WhatsApp", privacidade: "Seus dados não ficam salvos neste site: o botão só abre o WhatsApp com a mensagem pronta para você enviar.", previa: "Prévia da mensagem", direto: "Prefere ligar ou chamar direto?" },
  en: { agendar: "Book a time with us", servicos: ["Website", "Landing page", "Online store", "System", "Automation / AI", "Not sure yet"], a: "Shall we build", b: "yours?", precisa: "What do you need?", nome: "Your name", nomeDica: "What should we call you?", empresa: "Company", opcional: "(optional)", empresaDica: "Business name", conte: "Tell us a bit more", conteDica: "E.g. I want a website with booking for my clinic", enviar: "Send on WhatsApp", privacidade: "Your data isn't saved on this site: the button only opens WhatsApp with the message ready for you to send.", previa: "Message preview", direto: "Prefer to call or message us directly?" },
  es: { agendar: "Agendar un horario con nosotros", servicos: ["Sitio web", "Landing page", "Tienda online", "Sistema", "Automatización / IA", "Aún no lo sé"], a: "¿Construimos", b: "el tuyo?", precisa: "¿Qué necesitas?", nome: "Tu nombre", nomeDica: "¿Cómo te llamamos?", empresa: "Empresa", opcional: "(opcional)", empresaDica: "Nombre del negocio", conte: "Cuéntanos un poco", conteDica: "Ej.: quiero un sitio para mi clínica con reservas", enviar: "Enviar por WhatsApp", privacidade: "Tus datos no se guardan en este sitio: el botón solo abre WhatsApp con el mensaje listo para que lo envíes.", previa: "Vista previa del mensaje", direto: "¿Prefieres llamar o escribir directo?" },
};

export function Contato() {
  const idioma = useIdioma();
  const t = T[idioma];
  const id = useId();
  const [nome, setNome] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [servico, setServico] = useState(0);
  const [detalhes, setDetalhes] = useState("");

  const mensagem = mensagemPedido({ nome, empresa, servico: t.servicos[servico]!, detalhes }, idioma);

  // os dados do formulário não vão a servidor nenhum: o botão só abre o WhatsApp com a mensagem pronta
  const abrir = (e: FormEvent) => {
    e.preventDefault();
    registrarContato();
    window.open(linkWhatsApp(mensagem), "_blank", "noopener,noreferrer");
  };

  return (
    <section className="contato" id="contato">
      <h2 className="contato-titulo">
        {t.a} <br />
        <span className="destaque">{t.b}</span>
      </h2>
      <div className="contato-grade">
        <form className="contato-form" onSubmit={abrir} aria-describedby={`${id}-priv`}>
          <fieldset className="contato-servicos">
            <legend>{t.precisa}</legend>
            {t.servicos.map((s, i) => (
              <label key={s} className={servico === i ? "on" : ""}>
                <input type="radio" name="servico" value={s} checked={servico === i} onChange={() => setServico(i)} />
                {s}
              </label>
            ))}
          </fieldset>
          <div className="contato-campos">
            <label>
              {t.nome}
              <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} autoComplete="name" placeholder={t.nomeDica} />
            </label>
            <label>
              <span>{t.empresa} <small>{t.opcional}</small></span>
              <input value={empresa} onChange={(e) => setEmpresa(e.target.value)} maxLength={100} autoComplete="organization" placeholder={t.empresaDica} />
            </label>
            <label className="inteiro">
              <span>{t.conte} <small>{t.opcional}</small></span>
              <textarea value={detalhes} onChange={(e) => setDetalhes(e.target.value)} maxLength={400} rows={3} placeholder={t.conteDica} />
            </label>
          </div>
          <button className="btn btn-zap" type="submit">
            <IconeWhats /> {t.enviar}
          </button>
          <p className="contato-priv" id={`${id}-priv`}>
            {t.privacidade}
          </p>
        </form>
        <aside className="contato-previa" aria-live="polite">
          <p className="eyebrow">{t.previa}</p>
          <div className="balao">
            {/* troca o texto no lugar (sem empilhar a versão antiga), só com um leve brilho */}
            <motion.pre key={mensagem} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }}>
              {mensagem}
            </motion.pre>
          </div>
          <Link className="btn btn-fantasma" to="/agendar">{t.agendar}</Link>
          <p className="contato-direto">
            {t.direto}
            <Magnetico className="contato-numero" href={linkWhatsApp()} target="_blank" rel="noopener noreferrer">
              {WHATSAPP_EXIBICAO}
            </Magnetico>
          </p>
        </aside>
      </div>
    </section>
  );
}
