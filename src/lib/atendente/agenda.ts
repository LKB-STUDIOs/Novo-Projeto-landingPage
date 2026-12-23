/*
 * Regras da agenda. Datas e horas são sempre as do relógio local do negócio
 * ("AAAA-MM-DD" e "HH:MM"), então nada aqui depende do fuso do servidor.
 */
import type { Config } from "./config.ts";

export type Momento = { data: string; hora: string };

export type Marcacao = {
  id: string;
  telefone: string;
  nome: string;
  servico: string;
  data: string;
  hora: string;
};

export const minutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
const relogio = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

const utc = (data: string) => Date.parse(`${data}T00:00:00Z`);
export const somarDias = (data: string, n: number) => new Date(utc(data) + n * 86_400_000).toISOString().slice(0, 10);
export const diaDaSemana = (data: string) => new Date(utc(data)).getUTCDay();
const diasEntre = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 86_400_000);

export function agoraEm(fuso = "America/Sao_Paulo", instante = new Date()): Momento {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(instante).map((x) => [x.type, x.value]),
  );
  return { data: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}

/** Horários ainda disponíveis no dia. */
export function horariosLivres(cfg: Config, marcacoes: Marcacao[], data: string, agora: Momento): string[] {
  const dias = diasEntre(agora.data, data);
  if (dias < 0 || dias > cfg.janelaDias) return [];
  if (!cfg.diasSemana.includes(diaDaSemana(data)) || cfg.folgas.includes(data)) return [];
  const minimo = minutos(agora.hora) + cfg.antecedencia - dias * 1440;
  const ocupados = marcacoes.filter((m) => m.data === data).map((m) => minutos(m.hora));
  const livres: string[] = [];
  for (const [inicio, fim] of cfg.periodos) {
    for (let t = minutos(inicio); t + cfg.duracao <= minutos(fim); t += cfg.duracao) {
      if (t >= minimo && ocupados.every((o) => Math.abs(o - t) >= cfg.duracao)) livres.push(relogio(t));
    }
  }
  return livres;
}

export function proximosDias(cfg: Config, marcacoes: Marcacao[], agora: Momento, quantos = 5): string[] {
  const dias: string[] = [];
  for (let i = 0; i <= cfg.janelaDias && dias.length < quantos; i++) {
    const data = somarDias(agora.data, i);
    if (horariosLivres(cfg, marcacoes, data, agora).length) dias.push(data);
  }
  return dias;
}

export function marcacaoFutura(marcacoes: Marcacao[], telefone: string, agora: Momento) {
  return marcacoes.find((m) => m.telefone === telefone && `${m.data} ${m.hora}` >= `${agora.data} ${agora.hora}`);
}
