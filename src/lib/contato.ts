import { idiomaAtual, type Idioma } from "./idioma";
/** Contato oficial. O site não coleta nem guarda dados: tudo vira um link para o WhatsApp. */
export const WHATSAPP_NUMERO = "5547999687738";
export const WHATSAPP_EXIBICAO = "(47) 9 9968-7738";
export const EMPRESA = "Ápice";

const LIMITE = 600;

/** Remove caracteres de controle e limita o tamanho antes de montar o link. */
export function limparTexto(texto: string, limite = LIMITE): string {
  return texto
    .normalize("NFC")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, limite);
}

/** Link seguro para o WhatsApp com a mensagem já escrita. */
const SAUDACAO: Record<Idioma, string> = {
  pt: "Olá! Vim pelo site da Ápice e quero um orçamento.",
  en: "Hi! I came from the Ápice website and would like a quote.",
  es: "¡Hola! Vengo del sitio de Ápice y quiero un presupuesto.",
};

const PEDIDO: Record<Idioma, { nome: (n: string) => string; empresa: string; interesse: string }> = {
  pt: { nome: (n) => `Olá! Meu nome é ${n}.`, empresa: "Empresa", interesse: "Tenho interesse em" },
  en: { nome: (n) => `Hi! My name is ${n}.`, empresa: "Company", interesse: "I'm interested in" },
  es: { nome: (n) => `¡Hola! Mi nombre es ${n}.`, empresa: "Empresa", interesse: "Me interesa" },
};

export function linkWhatsApp(mensagem = SAUDACAO[idiomaAtual()]): string {
  const url = new URL(`https://wa.me/${WHATSAPP_NUMERO}`);
  url.searchParams.set("text", limparTexto(mensagem));
  return url.toString();
}

export type Pedido = { nome: string; empresa: string; servico: string; detalhes: string };

export function mensagemPedido(p: Pedido, idioma: Idioma = "pt"): string {
  const t = PEDIDO[idioma];
  const linhas = [
    t.nome(limparTexto(p.nome, 80) || "—"),
    p.empresa && `${t.empresa}: ${limparTexto(p.empresa, 100)}`,
    `${t.interesse}: ${limparTexto(p.servico, 80)}`,
    p.detalhes && `\n${limparTexto(p.detalhes, 400)}`,
  ].filter(Boolean);
  return linhas.join("\n");
}
