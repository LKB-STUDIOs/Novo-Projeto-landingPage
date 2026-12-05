export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const num = (v: number, casas = 0) => v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
export const pct = (v: number, casas = 1) => `${num(v * 100, casas)}%`;
export const compacto = (v: number) =>
  Math.abs(v) >= 1e6 ? `R$ ${num(v / 1e6, 1)} mi` : Math.abs(v) >= 1e3 ? `R$ ${num(v / 1e3, 1)} mil` : brl(v);
export const r2 = (v: number) => Math.round(v * 100) / 100;

/** gerador pseudoaleatório com semente: todo visitante vê os mesmos dados */
export function rng(semente: number) {
  let s = semente >>> 0;
  const f = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    f,
    int: (a: number, b: number) => a + Math.floor(f() * (b - a + 1)),
    pick: <T,>(arr: readonly T[]) => arr[Math.floor(f() * arr.length)],
    chance: (p: number) => f() < p,
  };
}

let contador = 0;
export const uid = (p = "") => `${p}${Date.now().toString(36)}${(contador++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// ---------- datas (sempre no fuso local) ----------
const pad = (n: number) => String(n).padStart(2, "0");
export const diaISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hoje = () => diaISO(new Date());
export const somaDias = (dia: string, n: number) => {
  const d = new Date(dia + "T12:00:00");
  d.setDate(d.getDate() + n);
  return diaISO(d);
};
export const somaMeses = (dia: string, n: number) => {
  const d = new Date(dia + "T12:00:00");
  const alvo = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(alvo, ultimo));
  return diaISO(d);
};
export const diasEntre = (a: string, b: string) =>
  Math.round((new Date(b.slice(0, 10) + "T12:00:00").getTime() - new Date(a.slice(0, 10) + "T12:00:00").getTime()) / 86400000);
export const dataBR = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
};
export const horaBR = (iso: string) => (iso.length > 10 ? iso.slice(11, 16) : "");
export const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const agoraISO = () => {
  const d = new Date();
  return `${diaISO(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

export const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const contem = (texto: string, busca: string) => semAcento(texto).includes(semAcento(busca.trim()));

// ---------- CPF ----------
export function cpfValido(cpf: string) {
  const d = cpf.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const dv = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}
export const formataCpf = (cpf: string) => {
  const d = cpf.replace(/\D/g, "").slice(0, 11);
  return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
};
export function gerarCpf(r: () => number) {
  const d = Array.from({ length: 9 }, () => Math.floor(r() * 10));
  const dv = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += d[i] * (n + 1 - i);
    const x = (s * 10) % 11;
    return x === 10 ? 0 : x;
  };
  d.push(dv(9));
  d.push(dv(10));
  return formataCpf(d.join(""));
}

// ---------- CSV (protegido contra fórmulas no Excel) ----------
export function baixarCsv(nome: string, linhas: (string | number)[][]) {
  const cel = (v: string | number) => {
    let s = typeof v === "number" ? String(v).replace(".", ",") : v;
    if (/^[=+\-@\t\r]/.test(s) && typeof v !== "number") s = "'" + s;
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = "﻿" + linhas.map((l) => l.map(cel).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** código de barras EAN-13 com dígito verificador, derivado do SKU */
export function ean(sku: string) {
  let h = 0;
  for (const c of sku) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const base = "789" + String(h % 1e9).padStart(9, "0");
  let s = 0;
  for (let i = 0; i < 12; i++) s += Number(base[i]) * (i % 2 ? 3 : 1);
  return base + ((10 - (s % 10)) % 10);
}
