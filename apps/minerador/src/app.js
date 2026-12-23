const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const curto = n => n.toLocaleString("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const seguro = url => typeof url === "string" && /^https?:\/\//.test(url);
let modo = "canal", dados = null;

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

/* tema: a mesma chave do site, para valer nos dois quando abertos no mesmo endereço */
function aplicarTema(tema) {
  document.documentElement.dataset.tema = tema;
  $("tema").textContent = tema === "claro" ? "Tema escuro" : "Tema claro";
  localStorage.setItem("apice-tema", tema);
}
aplicarTema(localStorage.getItem("apice-tema") || "escuro");
$("tema").onclick = () => aplicarTema(document.documentElement.dataset.tema === "claro" ? "escuro" : "claro");

function trocarModo(novo) {
  modo = novo;
  for (const m of ["canal", "colar"]) $("aba-" + m).setAttribute("aria-pressed", String(m === modo));
  for (const id of ["campo-canal", "campo-plataforma", "campo-limite"]) $(id).hidden = modo !== "canal";
  $("campo-colagem").hidden = modo !== "colar";
}
$("aba-canal").onclick = () => trocarModo("canal");
$("aba-colar").onclick = () => trocarModo("colar");

$("form").onsubmit = async ev => {
  ev.preventDefault();
  const pedido = { multiplicador: $("multiplicador").value };
  if (modo === "colar") pedido.colagem = $("colagem").value;
  else Object.assign(pedido, { canal: $("canal").value, plataforma: $("plataforma").value, limite: $("limite").value });

  $("botao").disabled = true;
  $("erro").textContent = "";
  $("resultado").hidden = true;
  $("status").hidden = false;
  try {
    const r = await fetch("/minerar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pedido) });
    const corpo = await r.json();
    if (!r.ok) throw new Error(corpo.erro);
    mostrar(dados = corpo);
  } catch (e) {
    $("erro").textContent = e.message === "Failed to fetch" ? "O servidor local não respondeu. Abra o iniciar.bat de novo." : e.message;
  } finally {
    $("botao").disabled = false;
    $("status").hidden = true;
  }
};

/* dica ao passar o mouse ou focar uma barra */
function mostrarDica(alvo, texto) {
  const dica = $("dica");
  dica.textContent = texto;
  dica.hidden = false;
  const a = alvo.getBoundingClientRect(), d = dica.getBoundingClientRect();
  dica.style.left = Math.max(8, Math.min(a.left - d.width / 2, innerWidth - d.width - 8)) + "px";
  dica.style.top = Math.max(8, a.top - d.height - 8) + "px";
}
const esconderDica = () => { $("dica").hidden = true; };
addEventListener("scroll", esconderDica, { passive: true });

function numero(valor, rotulo) {
  const d = el("div", "numero");
  d.append(el("b", "", valor), el("span", "", rotulo));
  return d;
}

function regua(vezes, teto, rotulo, classe) {
  const r = el("div", "regua " + classe);
  r.style.bottom = (vezes / teto) * 100 + "%";
  r.append(el("span", "", rotulo));
  return r;
}

function grupo(g, multiplicador) {
  const caixa = el("article", "grupo");
  const numeros = el("div", "numeros");
  numeros.append(el("h4", "", g.formato),
    numero(curto(g.mediana), "mediana"),
    numero(fmt(g.analisados), "analisados"),
    numero(fmt(g.outliers), "outliers"));
  caixa.append(numeros);
  if (g.amostra_pequena) caixa.append(el("p", "vazio", "Amostra pequena: a mediana é pouco confiável."));
  if (!g.mediana) return caixa;

  // As plataformas listam do mais novo para o mais antigo; a colagem mantém a ordem digitada.
  const importado = g.formato === "Importado";
  const serie = importado ? g.serie : [...g.serie].reverse();
  const teto = Math.max(multiplicador * 1.15, ...serie.map(v => v.vezes));
  const picos = el("div", "picos");
  for (const v of serie) {
    const fora = v.vezes >= multiplicador;
    const barra = el(seguro(v.url) ? "a" : "span", fora ? "pico fora" : "pico");
    if (seguro(v.url)) Object.assign(barra, { href: v.url, target: "_blank", rel: "noreferrer" });
    else barra.tabIndex = 0;
    const texto = `${v.titulo}\n${fmt(v.views)} visualizações · ${fmt(v.vezes)}x a mediana`;
    barra.setAttribute("aria-label", texto);
    barra.onmouseenter = barra.onfocus = () => mostrarDica(barra, texto);
    barra.onmouseleave = barra.onblur = esconderDica;
    const i = el("i");
    i.style.height = (v.vezes / teto) * 100 + "%";
    barra.append(i);
    picos.append(barra);
  }
  picos.append(regua(1, teto, "mediana", ""), regua(multiplicador, teto, `${fmt(multiplicador)}x`, "corte"));
  const legenda = el("div", "legenda");
  legenda.append(el("span", "", importado ? "primeira linha" : "mais antigo"), el("span", "", importado ? "última linha" : "mais novo"));
  caixa.append(picos, legenda);
  return caixa;
}

function cartao(v) {
  const li = el("li", "cartao");
  const capa = el("div", ["Shorts", "TikTok"].includes(v.formato) ? "capa vertical" : "capa");
  if (seguro(v.capa)) {
    const img = el("img");
    Object.assign(img, { src: v.capa, alt: "", loading: "lazy", referrerPolicy: "no-referrer" });
    img.onerror = () => img.remove();
    capa.append(img);
  }
  capa.append(el("span", "selo", fmt(v.vezes) + "x"));
  const corpo = el("div", "corpo"), titulo = el("p");
  if (seguro(v.url)) {
    const a = el("a", "", v.titulo);
    Object.assign(a, { href: v.url, target: "_blank", rel: "noreferrer" });
    titulo.append(a);
  } else titulo.textContent = v.titulo;
  const meta = [curto(v.views) + " views", v.formato, v.data && v.data.split("-").reverse().join("/")];
  corpo.append(titulo, el("p", "meta", meta.filter(Boolean).join(" · ")));
  li.append(capa, corpo);
  return li;
}

function mostrar(d) {
  $("nome").textContent = d.canal;
  $("avisos").replaceChildren(...d.avisos.map(a => el("p", "", "⚠ " + a)));
  $("grupos").replaceChildren(...d.resumo.map(g => grupo(g, d.multiplicador)));
  $("titulo-lista").textContent = d.outliers.length
    ? `Outliers (${d.outliers.length})`
    : `Nenhum vídeo chegou a ${fmt(d.multiplicador)}x a mediana`;
  $("lista").replaceChildren(...d.outliers.map(cartao));
  $("csv").hidden = !d.outliers.length;
  $("resultado").hidden = false;
}

$("csv").onclick = () => {
  // O apóstrofo impede que o Excel execute um título que comece como fórmula.
  const celula = v => {
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const linhas = [["titulo", "link", "formato", "data", "visualizacoes", "vezes_mediana"],
    ...dados.outliers.map(v => [v.titulo, v.url, v.formato, v.data, v.views, fmt(v.vezes)])];
  const blob = new Blob(["\ufeff" + linhas.map(l => l.map(celula).join(";")).join("\r\n")], { type: "text/csv" });
  const a = el("a");
  a.href = URL.createObjectURL(blob);
  a.download = "outliers.csv";
  a.click();
  URL.revokeObjectURL(a.href);
};
