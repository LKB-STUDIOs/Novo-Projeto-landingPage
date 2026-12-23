/*
 * Dados da demonstração: negócios fictícios, agenda já com alguns clientes
 * e as respostas rápidas que aparecem embaixo da conversa.
 */
import { horariosLivres, marcacaoFutura, proximosDias, type Marcacao, type Momento } from "../../lib/atendente/agenda";
import { CONFIG, type Config } from "../../lib/atendente/config";
import { dataCurta, type Sessao } from "../../lib/atendente/conversa";

export const CLIENTE = "cliente-demo";

const negocio = (empresa: string, duracao: number, diasSemana: number[], servicos: string[]): Config => ({
  ...CONFIG,
  empresa,
  duracao,
  diasSemana,
  servicos: servicos.map((nome, i) => ({ id: `servico-${i + 1}`, nome })),
  contatoHumano: "(aqui vai o contato da sua equipe)",
});

export const NEGOCIOS = [
  { id: "barbearia", ramo: "Barbearia", cfg: negocio("Barbearia Navalha", 30, [1, 2, 3, 4, 5, 6], ["Corte", "Barba", "Corte e barba"]) },
  { id: "clinica", ramo: "Clínica", cfg: negocio("Clínica Sorriso", 60, [1, 2, 3, 4, 5], ["Avaliação", "Limpeza", "Clareamento"]) },
  { id: "estetica", ramo: "Estética", cfg: negocio("Studio Bela", 60, [2, 3, 4, 5, 6], ["Limpeza de pele", "Design de sobrancelhas", "Massagem"]) },
];

export function agendaInicial(cfg: Config, agora: Momento): Marcacao[] {
  const nomes = ["Carlos", "Fernanda", "João", "Patrícia", "Rafael", "Aline"];
  const agenda: Marcacao[] = [];
  for (const data of proximosDias(cfg, [], agora, 3)) {
    const livres = horariosLivres(cfg, [], data, agora);
    for (const i of [1, 4]) {
      const hora = livres[i];
      if (!hora) continue;
      const n = agenda.length;
      agenda.push({ id: `exemplo-${n}`, telefone: `exemplo-${n}`, nome: nomes[n % nomes.length]!, servico: cfg.servicos[n % cfg.servicos.length]!.id, data, hora });
    }
  }
  return agenda;
}

export type Sugestao = { rotulo: string; texto: string };
const s = (rotulo: string, texto = rotulo): Sugestao => ({ rotulo, texto });

/** A primeira sugestão de cada etapa sempre avança: é a que o modo automático usa. */
export function sugestoes(cfg: Config, sessao: Sessao, agenda: Marcacao[], agora: Momento): Sugestao[] {
  const outras = agenda.filter((m) => m.id !== sessao.trocando);
  switch (sessao.etapa) {
    case "inicio":
      return marcacaoFutura(agenda, CLIENTE, agora)
        ? [s("Remarcar", "remarcar"), s("Cancelar", "cancelar")]
        : [s("Oi, quero marcar um horário")];
    case "servico":
      return cfg.servicos.map((x, i) => s(x.nome, String(i + 1)));
    case "dia":
      return proximosDias(cfg, outras, agora, 4).map((d) => s(dataCurta(d), `${d.slice(8, 10)}/${d.slice(5, 7)}`));
    case "horario":
      return [...horariosLivres(cfg, outras, sessao.data!, agora).slice(0, 5).map((h) => s(h)), s("Outro dia", "outro dia")];
    case "nome":
      return [s("Marina")];
    case "confirmar":
    case "cancelar":
      return [s("Sim", "sim"), s("Não", "não")];
    case "temHorario":
      return [s("Manter", "1"), s("Remarcar", "2"), s("Cancelar", "3")];
  }
}
