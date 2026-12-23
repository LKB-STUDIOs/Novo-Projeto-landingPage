/*
 * Tudo o que muda de um negócio para outro fica aqui: serviços, horários, folgas e nome.
 */
export type Servico = { id: string; nome: string };

export type Config = {
  empresa: string;
  servicos: Servico[];
  /** duração de cada horário, em minutos */
  duracao: number;
  /** dias da semana atendidos: 0 = domingo … 6 = sábado */
  diasSemana: number[];
  /** períodos de atendimento no dia: [início, fim] */
  periodos: [string, string][];
  /** datas sem atendimento, no formato AAAA-MM-DD */
  folgas: string[];
  /** antecedência mínima para marcar, em minutos */
  antecedencia: number;
  /** até quantos dias à frente dá para marcar */
  janelaDias: number;
  /** link de uma pessoa da equipe (use um número diferente do número do robô) */
  contatoHumano: string;
};

export const CONFIG: Config = {
  empresa: "Ápice",
  servicos: [
    { id: "site", nome: "Site ou landing page" },
    { id: "sistema", nome: "Sistema de gestão" },
    { id: "atendimento", nome: "Atendimento e automação" },
  ],
  duracao: 30,
  diasSemana: [1, 2, 3, 4, 5],
  periodos: [["09:00", "12:00"], ["13:00", "18:00"]],
  folgas: ["2026-12-24", "2026-12-25", "2026-12-31", "2027-01-01"],
  antecedencia: 120,
  janelaDias: 30,
  contatoHumano: "https://wa.me/5547999687738",
};
