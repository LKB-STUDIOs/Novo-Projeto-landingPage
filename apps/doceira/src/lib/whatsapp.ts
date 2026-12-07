import { LOJA } from "../data/catalogo";
import { brl } from "./moeda";
import { descricaoLinha, precoUnitario, subtotal, totalLinha, type Linha } from "./carrinho";

/** Remove caracteres de controle/invisíveis e limita o tamanho (texto vindo do cliente). */
export function limparTexto(texto: string, limite = 300): string {
  return texto
    .normalize("NFC")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, limite);
}

export type DadosPedido = {
  nome: string;
  entrega: "retirada" | "entrega";
  zona: "leste" | "outra";
  endereco: string;
  data: string; // AAAA-MM-DD
  horario: string;
  obs: string;
};

export const taxaEntrega = (d: Pick<DadosPedido, "entrega" | "zona">): number | "consultar" =>
  d.entrega === "retirada" ? 0 : d.zona === "leste" ? LOJA.taxaEntregaZonaLeste : "consultar";

export function totais(ls: Linha[], d: Pick<DadosPedido, "entrega" | "zona">) {
  const sub = subtotal(ls);
  const taxa = taxaEntrega(d);
  const total = sub + (typeof taxa === "number" ? taxa : 0);
  const sinal = Math.round(total * (LOJA.sinalPercentual / 100) * 100) / 100;
  return { sub, taxa, total, sinal, resto: Math.round((total - sinal) * 100) / 100 };
}

const dataBr = (iso: string) => iso.split("-").reverse().join("/");

function nomeKg(kg: number) {
  return `${String(kg).replace(".", ",")} kg`;
}

export function mensagemPedido(ls: Linha[], d: DadosPedido): string {
  const t = totais(ls, d);
  const out: string[] = [];
  out.push(`Olá, ${LOJA.nome}! Quero fazer uma encomenda pelo site 🎂`, "");
  out.push(`*Cliente:* ${limparTexto(d.nome, 80)}`);
  out.push(`*Data desejada:* ${dataBr(d.data)}${d.horario ? ` às ${d.horario}` : ""}`);
  out.push(
    d.entrega === "retirada"
      ? `*Retirada* (${LOJA.retirada})`
      : `*Entrega* (${d.zona === "leste" ? "zona leste" : "outra região: confirmar taxa"}): ${limparTexto(d.endereco, 160)}`,
  );
  out.push("", "*Itens do pedido:*");
  ls.forEach((l, i) => {
    const { p, v } = descricaoLinha(l);
    let titulo = p.nome;
    const det: string[] = [];
    if (p.modo === "bolo") {
      titulo = `${p.nome} ${nomeKg(l.kg ?? 1)}`;
      if (l.sabor) det.push(`Sabor: ${l.sabor}`);
      if (l.topper) det.push(`Topper personalizado${l.texto ? `: "${limparTexto(l.texto, 60)}"` : ""}`);
    } else if (p.modo === "kit") {
      if (l.sabor) det.push(`Sabor do bolo: ${l.sabor}`);
    } else if (v && p.variantes.length > 1) {
      titulo = `${p.nome} (${v.nome})`;
    }
    const qtdTxt = p.modo === "unidade" ? `${l.qtd} un` : `${l.qtd}x`;
    out.push(`${i + 1}. ${titulo}: ${qtdTxt} · ${brl(precoUnitario(l))}${p.modo === "unidade" ? "/un" : ""} = *${brl(totalLinha(l))}*`);
    det.forEach((x) => out.push(`   ${x}`));
  });
  out.push("", `Subtotal: ${brl(t.sub)}`);
  if (d.entrega === "entrega") out.push(`Entrega: ${t.taxa === "consultar" ? "a confirmar" : brl(t.taxa as number)}`);
  out.push(`*Total: ${brl(t.total)}*${t.taxa === "consultar" ? " (+ taxa de entrega)" : ""}`);
  out.push(`Sinal de ${LOJA.sinalPercentual}% (${brl(t.sinal)}) e o restante (${brl(t.resto)}) no dia da encomenda.`);
  if (d.obs.trim()) out.push("", `*Observações:* ${limparTexto(d.obs, 300)}`);
  out.push("", "Aguardo a confirmação e os dados para o sinal. Obrigado! 💗");
  return out.join("\n");
}

export function linkWhatsApp(mensagem: string): string {
  const url = new URL(`https://wa.me/${LOJA.whatsappNumero}`);
  url.searchParams.set("text", mensagem.slice(0, 3500));
  return url.toString();
}
