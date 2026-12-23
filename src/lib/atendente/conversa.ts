/*
 * A conversa: recebe o texto do cliente e devolve a resposta, o novo estado e a agenda.
 * Não usa IA nem rede: responde na hora, sem custo por mensagem e sem inventar horário.
 */
import {
  diaDaSemana, horariosLivres, marcacaoFutura, proximosDias, somarDias,
  type Marcacao, type Momento,
} from "./agenda.ts";
import type { Config } from "./config.ts";

export type Sessao = {
  etapa: "inicio" | "servico" | "dia" | "horario" | "nome" | "confirmar" | "temHorario" | "cancelar";
  servico?: string;
  data?: string;
  hora?: string;
  nome?: string;
  /** remarcação: o horário antigo só é solto quando o novo é confirmado */
  trocando?: string;
};

export type Entrada = { telefone: string; texto: string; agora: Momento; novoId: string };
export type Saida = { resposta: string; sessao: Sessao; marcacoes: Marcacao[] };

const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const semAcento = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

export const dataCurta = (data: string) => `${SEMANA[diaDaSemana(data)]}, ${data.slice(8, 10)}/${data.slice(5, 7)}`;

/** Entende "hoje", "amanhã", "sexta", "28/12" e "dia 28". */
export function lerData(texto: string, hoje: string): string | undefined {
  const t = semAcento(texto);
  if (/\bdepois de amanha\b/.test(t)) return somarDias(hoje, 2);
  if (/\bamanha\b/.test(t)) return somarDias(hoje, 1);
  if (/\bhoje\b/.test(t)) return hoje;

  const barra = t.match(/\b(\d{1,2})\/(\d{1,2})\b/);
  const solto = t.match(/\bdia (\d{1,2})\b/);
  if (barra || solto) {
    const dia = Number((barra ?? solto)![1]);
    const mes = barra ? Number(barra[2]) : undefined;
    // procura a próxima data do calendário que bate com o dia (e o mês, se veio)
    for (let i = 0; i < 366; i++) {
      const d = somarDias(hoje, i);
      if (Number(d.slice(8, 10)) === dia && (mes === undefined || Number(d.slice(5, 7)) === mes)) return d;
    }
    return undefined;
  }

  const semana = SEMANA.findIndex((s) => new RegExp(`\\b${semAcento(s)}(-feira)?\\b`).test(t));
  if (semana < 0) return undefined;
  for (let i = 0; i < 7; i++) {
    const d = somarDias(hoje, i);
    if (diaDaSemana(d) === semana) return d;
  }
  return undefined;
}

/** Entende "14h", "14:30", "14h30" e "às 14". Com `solto`, aceita só o número. */
export function lerHora(texto: string, solto = false): string | undefined {
  const t = semAcento(texto);
  const m =
    t.match(/\b(\d{1,2})\s*[:h]\s*(\d{2})\b/) ??
    t.match(/\b(\d{1,2})\s*(?:h|hs|horas?)\b/) ??
    t.match(/\bas (\d{1,2})\b(?!\/)/) ??
    (solto ? t.match(/^(\d{1,2})$/) : null);
  if (!m) return undefined;
  const h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  return h < 24 && min < 60 ? `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}` : undefined;
}

const lista = (itens: string[]) => itens.map((x, i) => `${i + 1}. ${x}`).join("\n");

export function conversar(cfg: Config, sessao: Sessao, marcacoes: Marcacao[], e: Entrada): Saida {
  const t = semAcento(e.texto);
  const s: Sessao = { ...sessao };
  const atual = marcacaoFutura(marcacoes, e.telefone, e.agora);
  // o horário que está sendo trocado não pode bloquear o próprio cliente
  const outras = () => marcacoes.filter((m) => m.id !== s.trocando);

  const nomeServico = (id?: string) => cfg.servicos.find((x) => x.id === id)?.nome ?? "";
  const resumo = (m: { servico?: string; data?: string; hora?: string }) =>
    `${nomeServico(m.servico)}\n${dataCurta(m.data!)} às ${m.hora}`;
  const sair = (resposta: string, nova: Sessao = s, agenda = marcacoes): Saida => ({ resposta, sessao: nova, marcacoes: agenda });

  const pedirServico = (antes = "") => {
    s.etapa = "servico";
    return sair(`${antes}Qual serviço você procura?\n${lista(cfg.servicos.map((x) => x.nome))}\n\nResponda com o número.`);
  };

  /** Vai para a próxima informação que falta, aproveitando o que o cliente já disse. */
  const avancar = (antes = ""): Saida => {
    if (!s.servico) return pedirServico(antes);
    if (s.data && !horariosLivres(cfg, outras(), s.data, e.agora).length) {
      antes += `Não tenho horário em ${dataCurta(s.data)}. `;
      s.data = s.hora = undefined;
    }
    if (!s.data) {
      const dias = proximosDias(cfg, outras(), e.agora);
      if (!dias.length) return sair(`${antes}A agenda está cheia no momento. Fale com a equipe: ${cfg.contatoHumano}`, { etapa: "inicio" });
      s.etapa = "dia";
      return sair(`${antes}Qual dia fica melhor?\n${lista(dias.map(dataCurta))}\n\nResponda com o número ou escreva a data (ex.: 05/01).`);
    }
    const livres = horariosLivres(cfg, outras(), s.data, e.agora);
    if (s.hora && !livres.includes(s.hora)) {
      antes += `${s.hora} não está disponível. `;
      s.hora = undefined;
    }
    if (!s.hora) {
      s.etapa = "horario";
      return sair(`${antes}Horários livres em ${dataCurta(s.data)}:\n${livres.join(" · ")}\n\nQual você prefere? (ou "outro dia")`);
    }
    if (!s.nome) {
      s.etapa = "nome";
      return sair(`${antes}Qual é o seu nome?`);
    }
    s.etapa = "confirmar";
    return sair(`${antes}Confira, ${s.nome}:\n\n${resumo(s)}\n\nPosso confirmar? (sim / não)`);
  };

  const menuComHorario = (m: Marcacao) =>
    sair(`Você já tem um horário marcado:\n\n${resumo(m)}\n\n1. Manter\n2. Remarcar\n3. Cancelar\n4. Falar com uma pessoa`, { etapa: "temHorario" });

  const comecar = (): Saida => {
    if (atual) return menuComHorario(atual);
    const nova: Sessao = { etapa: "servico", data: lerData(e.texto, e.agora.data), hora: lerHora(e.texto) };
    Object.assign(s, { servico: undefined, nome: undefined, trocando: undefined }, nova);
    return pedirServico(`Olá! Aqui é o atendimento da ${cfg.empresa}. Posso deixar seu horário marcado agora mesmo.\n\n`);
  };

  // comandos que valem em qualquer etapa
  if (/\b(atendente|humano|pessoa|alguem)\b/.test(t) || (s.etapa === "temHorario" && t === "4")) {
    return sair(`Claro. Fale direto com a equipe: ${cfg.contatoHumano}`, { etapa: "inicio" });
  }
  if (atual && (/\b(remarcar|reagendar|trocar)\b/.test(t) || (s.etapa === "temHorario" && t === "2"))) {
    Object.assign(s, { servico: atual.servico, nome: atual.nome, trocando: atual.id, data: lerData(e.texto, e.agora.data), hora: lerHora(e.texto) });
    return avancar("Vamos remarcar. Seu horário atual continua guardado até você confirmar o novo.\n\n");
  }
  if (/\b(cancelar|cancela|desmarcar)\b/.test(t) || (s.etapa === "temHorario" && t === "3")) {
    if (!atual) return sair('Tudo bem, não marquei nada. É só mandar um "oi" quando quiser.', { etapa: "inicio" });
    return sair(`Cancelar este horário?\n\n${resumo(atual)}\n\n(sim / não)`, { etapa: "cancelar" });
  }
  if (/^(menu|recomecar|voltar|inicio)$/.test(t)) return comecar();

  const sim = /^(sim|s|isso|pode|confirmo|confirmar|confirmado|ok)\b/.test(t);
  const nao = /^(nao|n)\b/.test(t);
  const numero = /^\d+$/.test(t) ? Number(t) : 0;

  switch (s.etapa) {
    case "inicio":
      return comecar();

    case "temHorario":
      if (!atual) return comecar();
      if (t === "1" || sim) return sair(`Combinado, até ${dataCurta(atual.data)} às ${atual.hora}!`, { etapa: "inicio" });
      return menuComHorario(atual);

    case "cancelar":
      if (!atual) return comecar();
      if (sim) return sair('Cancelado. Quando quiser marcar de novo, é só chamar.', { etapa: "inicio" }, marcacoes.filter((m) => m.id !== atual.id));
      if (nao) return sair(`Mantido: ${dataCurta(atual.data)} às ${atual.hora}.`, { etapa: "inicio" });
      return sair("Responda sim ou não, por favor.");

    case "servico": {
      const escolhido = cfg.servicos[numero - 1] ?? cfg.servicos.find((x) => t.includes(semAcento(x.nome)) || t.includes(x.id));
      s.data = lerData(e.texto, e.agora.data) ?? s.data;
      s.hora = lerHora(e.texto) ?? s.hora;
      if (!escolhido) return pedirServico("Não entendi. ");
      s.servico = escolhido.id;
      return avancar();
    }

    case "dia": {
      const data = proximosDias(cfg, outras(), e.agora)[numero - 1] ?? lerData(e.texto, e.agora.data);
      s.hora = lerHora(e.texto) ?? s.hora;
      if (!data) return avancar("Não entendi a data. ");
      s.data = data;
      return avancar();
    }

    case "horario": {
      const data = lerData(e.texto, e.agora.data);
      const hora = lerHora(e.texto, true);
      if (/outro dia/.test(t)) { s.data = data; s.hora = hora; return avancar(); }
      if (data) s.data = data;
      s.hora = hora;
      return avancar(data || hora ? "" : "Não entendi o horário. ");
    }

    case "nome": {
      const nome = e.texto.replace(/^\s*(meu nome é|me chamo|sou [oa])\s+/i, "").replace(/[^\p{L}\p{M}' .-]/gu, "").trim().slice(0, 60);
      if (nome.length < 2) return sair("Pode me dizer seu nome?");
      s.nome = nome;
      return avancar();
    }

    case "confirmar": {
      if (nao) { s.data = s.hora = undefined; return avancar("Sem problema, vamos escolher de novo. "); }
      if (!sim) return sair("Responda sim para confirmar ou não para escolher outro horário.");
      if (atual && atual.id !== s.trocando) return menuComHorario(atual);
      // alguém pode ter pego o horário enquanto o cliente respondia
      if (!horariosLivres(cfg, outras(), s.data!, e.agora).includes(s.hora!)) return avancar("Esse horário acabou de ser preenchido. ");
      const nova: Marcacao = { id: e.novoId, telefone: e.telefone, nome: s.nome!, servico: s.servico!, data: s.data!, hora: s.hora! };
      return sair(
        `Marcado! ✅\n\n${resumo(nova)}\n\nSe precisar, escreva "remarcar" ou "cancelar".`,
        { etapa: "inicio" },
        [...outras(), nova],
      );
    }
  }
}
