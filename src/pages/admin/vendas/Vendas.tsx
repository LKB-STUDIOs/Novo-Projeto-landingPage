import { useEffect, useMemo, useRef, useState } from "react";
import { acharCabecalho, lerArquivo, limpar, mapearColunas, resumir, type Aba, type Campo, type Mapa } from "./leitura";
import * as planilha from "./planilha";
import { chamar } from "../api";
import exemploCsv from "./exemplo.csv?raw";
import "./vendas.css";

const reais = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const curto = (n: number) => n.toLocaleString("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const nomeMes = (m: string) => `${MESES[Number(m.slice(5)) - 1]}/${m.slice(2, 4)}`;
const ROTULOS: Record<Campo, string> = {
  data: "Data", produto: "Produto", vendedor: "Vendedor", cliente: "Cliente", regiao: "Região / loja",
  quantidade: "Quantidade", preco: "Valor unitário", total: "Valor total", status: "Situação",
};
const TODAS = "*";

type Leitura = { nome: string; abas: Aba[]; ignoradas: string[] };
type Publicado = Leitura & { aba: string; ajustes: Partial<Record<Campo, string>> };

async function interpretar(nome: string, buffer: ArrayBuffer): Promise<Leitura> {
  const lidas = await lerArquivo(nome, buffer);
  const abas = lidas.filter((a) => acharCabecalho(a.linhas) >= 0);
  if (!abas.length) throw new Error(`Não achei uma tabela de vendas em "${nome}". Preciso de uma linha de títulos com pelo menos o valor (ex.: Data, Produto, Total).`);
  return { nome, abas, ignoradas: lidas.filter((a) => !abas.includes(a)).map((a) => a.nome) };
}

const cabecalhoDe = (aba: Aba) => Array.from(aba.linhas[acharCabecalho(aba.linhas)] ?? [], (c) => String(c ?? "").trim());

/* Colunas reconhecidas sozinhas, mais o que a pessoa corrigiu (guardado pelo nome da coluna). */
function mapaDe(aba: Aba, ajustes: Partial<Record<Campo, string>>): Mapa {
  const cab = cabecalhoDe(aba);
  const mapa = mapearColunas(cab);
  for (const [campo, coluna] of Object.entries(ajustes) as [Campo, string][]) {
    if (coluna === "") delete mapa[campo];
    else if (cab.includes(coluna)) mapa[campo] = cab.indexOf(coluna);
  }
  return mapa;
}

export default function Vendas() {
  const [leitura, setLeitura] = useState<Leitura | null>(null);
  const [abaEscolhida, setAba] = useState("");
  const [ajustes, setAjustes] = useState<Partial<Record<Campo, string>>>({});
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [handle, setHandle] = useState(planilha.ligada);
  const [anterior, setAnterior] = useState<planilha.Handle | null>(null);
  const [lidaAs, setLidaAs] = useState("");
  const [erro, setErro] = useState("");
  const entrada = useRef<HTMLInputElement>(null);

  // com servidor: o que um publica, a equipe toda vê
  const [doTime, setDoTime] = useState("");
  const [soAqui, setSoAqui] = useState(false); // exemplo: não vai para o servidor
  const [avisoRede, setAvisoRede] = useState("");
  const versao = useRef("");
  const escolhas = useRef({ aba: abaEscolhida, ajustes });
  escolhas.current = { aba: abaEscolhida, ajustes };

  const falhou = (e: unknown) => setAvisoRede(e instanceof Error ? e.message : "Sem conexão com o servidor.");

  // busca o que a equipe publicou; só baixa a planilha quando ela mudou
  useEffect(() => {
    let vivo = true, lendo = false;
    const buscar = async () => {
      if (lendo || document.visibilityState !== "visible") return;
      lendo = true;
      try {
        const r = await chamar<{ versao: string; dados?: Publicado | null; por?: string }>("GET", `/api/vendas?desde=${versao.current}`);
        if (!vivo) return;
        setAvisoRede("");
        if (r.versao === versao.current) return;
        versao.current = r.versao;
        const p = r.dados;
        if (!p) { setLeitura(null); return; }
        setLeitura({ nome: p.nome, abas: p.abas, ignoradas: p.ignoradas });
        setAba(p.aba);
        setAjustes(p.ajustes);
        setSoAqui(false);
        setDoTime(`${r.por} em ${new Date(r.versao).toLocaleString("pt-BR")}`);
      } catch (e) {
        if (vivo) falhou(e);
      } finally {
        lendo = false;
      }
    };
    buscar();
    const t = setInterval(buscar, 10_000);
    return () => { vivo = false; clearInterval(t); };
  }, []);

  // um envio de cada vez, na ordem: o último a ser feito é o que fica
  const fila = useRef(Promise.resolve());
  const publicar = (l: Leitura, aba: string, ajustes: Partial<Record<Campo, string>>) => {
    fila.current = fila.current.then(async () => {
      try {
        const r = await chamar<{ versao: string }>("PUT", "/api/vendas", { ...l, aba, ajustes } satisfies Publicado);
        versao.current = r.versao;
        setDoTime("");
        setAvisoRede("");
      } catch (e) {
        planilha.marcarEnviada(""); // a planilha ligada tenta de novo ao religar
        falhou(e);
      }
    });
  };

  const remover = () => {
    if (!confirm("Remover do servidor a planilha que a equipe está vendo?")) return;
    planilha.esquecer();
    setHandle(null);
    setAnterior(null);
    chamar("DELETE", "/api/vendas").then(() => { versao.current = ""; setLeitura(null); }).catch(falhou);
  };

  // vale só o último pedido: um arquivo lento não pode passar por cima de outro
  const pedido = useRef(0);

  const limparEscolhas = () => { setAba(""); setAjustes({}); setDe(""); setAte(""); setErro(""); };

  const abrirUmaVez = async (nome: string, pegar: () => Promise<ArrayBuffer>, exemplo = false) => {
    const meu = ++pedido.current;
    planilha.desligar();
    setHandle(null);
    limparEscolhas();
    try {
      const nova = await interpretar(nome, await pegar());
      if (meu !== pedido.current) return;
      setSoAqui(exemplo);
      setLeitura(nova);
      if (!exemplo) publicar(nova, "", {});
    } catch (e) {
      if (meu !== pedido.current) return;
      setErro(e instanceof Error ? e.message : "Não consegui abrir o arquivo.");
    }
  };

  // planilha ligada: relê sempre que o arquivo é salvo
  useEffect(() => {
    if (!handle) return;
    let vivo = true, lendo = false, visto = "", falhas = 0;
    const conferir = async () => {
      if (lendo) return;
      lendo = true;
      try {
        const f = await handle.getFile();
        const atual = `${f.lastModified}:${f.size}`;
        if (atual !== visto && atual !== planilha.enviada) {
          const nova = await interpretar(f.name, await f.arrayBuffer());
          if (!vivo) return;
          visto = atual;
          planilha.marcarEnviada(atual);
          setSoAqui(false);
          setLeitura(nova);
          publicar(nova, escolhas.current.aba, escolhas.current.ajustes);
          setLidaAs(new Date().toLocaleTimeString("pt-BR"));
          setErro("");
        } else if (falhas) setErro("");
        falhas = 0;
      } catch (e) {
        // o Excel troca o arquivo ao salvar; só avisa se continuar falhando
        if (vivo && ++falhas >= 3) setErro(`Não consegui reler a planilha; o painel mostra a última leitura boa. ${e instanceof Error ? e.message : ""}`);
      } finally {
        lendo = false;
      }
    };
    const t = setInterval(conferir, 2000);
    conferir();
    return () => { vivo = false; clearInterval(t); };
  }, [handle]);

  useEffect(() => {
    if (!handle) planilha.ultima().then(setAnterior).catch(() => {});
  }, [handle]);

  const usar = (h: planilha.Handle) => {
    pedido.current++;
    limparEscolhas();
    setLeitura(null);
    setLidaAs("");
    planilha.ligar(h);
    setHandle(h);
  };

  const escolher = async () => {
    const h = await planilha.escolher();
    if (h) usar(h);
  };

  const religar = async () => {
    if (anterior && (await anterior.requestPermission({ mode: "read" })) === "granted") usar(anterior);
  };

  const desligar = () => {
    planilha.esquecer();
    setHandle(null);
    setAnterior(null);
    setErro("");
  };

  const aba = !leitura ? "" : abaEscolhida === TODAS || leitura.abas.some((a) => a.nome === abaEscolhida)
    ? abaEscolhida
    : leitura.abas.reduce((m, a) => (a.linhas.length > m.linhas.length ? a : m)).nome;
  const escolhidas = useMemo(() => leitura?.abas.filter((a) => aba === TODAS || a.nome === aba) ?? [], [leitura, aba]);
  const dados = useMemo(() => limpar(escolhidas.map((a) => ({ ...a, mapa: mapaDe(a, ajustes) }))), [escolhidas, ajustes]);
  const meses = useMemo(() => resumir(dados.vendas).meses.map((m) => m.mes), [dados]);
  const deValido = meses.includes(de) ? de : "";
  const ateValido = meses.includes(ate) ? ate : "";
  const r = useMemo(() => resumir(dados.vendas, deValido, ateValido), [dados, deValido, ateValido]);

  const mudarAba = (nova: string) => {
    setAba(nova);
    if (leitura && !soAqui) publicar(leitura, nova, ajustes);
  };
  const mudarColuna = (campo: Campo, coluna: string) => {
    const novos = { ...ajustes, [campo]: coluna };
    setAjustes(novos);
    if (leitura && !soAqui) publicar(leitura, abaEscolhida, novos);
  };

  const origem = !leitura
    ? "Planilha de vendas (.xlsx ou .csv) em um painel. O que você abrir aqui é enviado ao servidor e aparece para toda a equipe."
    : soAqui
      ? "Exemplo com dados inventados. Só você está vendo."
      : handle
        ? `Ligado a ${leitura.nome}. Salve a planilha e o painel se atualiza para a equipe toda.${lidaAs ? ` Última leitura: ${lidaAs}.` : ""}`
        : `${leitura.nome}${doTime ? `, publicado por ${doTime}` : ""}.`;

  return (
    <div
      className="adm-v"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const f = e.dataTransfer.files[0];
        if (f) abrirUmaVez(f.name, () => f.arrayBuffer());
      }}
    >
      <header className="adm-cabecalho">
        <div>
          <h1>Vendas</h1>
          <p className="adm-sub" role="status">{origem}</p>
        </div>
        <div className="adm-acoes">
          {planilha.PODE_LIGAR && <button className="adm-btn adm-btn-primario" onClick={escolher}>Ligar planilha</button>}
          {!handle && anterior && <button className="adm-btn" onClick={religar}>Religar {anterior.name}</button>}
          <button className="adm-btn" onClick={() => entrada.current?.click()}>Abrir uma vez</button>
          {handle && <button className="adm-btn" onClick={desligar}>Desligar</button>}
          {leitura && !soAqui && <button className="adm-btn perigo" onClick={remover}>Remover para todos</button>}
          <input
            ref={entrada} type="file" accept=".xlsx,.xlsm,.csv,.txt" hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) abrirUmaVez(f.name, () => f.arrayBuffer()); e.target.value = ""; }}
          />
        </div>
      </header>

      {(erro || avisoRede) && <p className="adm-aviso" role="alert">{erro || avisoRede}</p>}

      {!leitura && (
        <div className="adm-aviso">
          <p>
            Arraste a planilha para cá ou use os botões acima.
            {!planilha.PODE_LIGAR && " Para o painel se atualizar sozinho, use o Chrome ou o Edge."}
          </p>
          <button className="adm-btn" onClick={() => abrirUmaVez("exemplo.csv", async () => new TextEncoder().encode(exemploCsv).buffer, true)}>Ver exemplo</button>
        </div>
      )}

      {leitura && (
        <>
          <div className="adm-acoes">
            {leitura.abas.length > 1 && (
              <select className="adm-busca" aria-label="Aba da planilha" value={aba} onChange={(e) => mudarAba(e.target.value)}>
                {leitura.abas.map((a) => <option key={a.nome} value={a.nome}>{a.nome}</option>)}
                <option value={TODAS}>Todas as abas somadas</option>
              </select>
            )}
            <select className="adm-busca" aria-label="De" value={deValido} onChange={(e) => setDe(e.target.value)}>
              <option value="">Desde o início</option>
              {meses.map((m) => <option key={m} value={m}>De {nomeMes(m)}</option>)}
            </select>
            <select className="adm-busca" aria-label="Até" value={ateValido} onChange={(e) => setAte(e.target.value)}>
              <option value="">Até o fim</option>
              {meses.map((m) => <option key={m} value={m}>Até {nomeMes(m)}</option>)}
            </select>
          </div>

          <Numeros r={r} />
          <PorMes meses={r.meses} />

          <div className="adm-grade-2">
            {(Object.entries(r.rankings) as [Campo, { nome: string; valor: number }[]][]).map(([campo, lista]) => (
              <Ranking key={campo} titulo={`Por ${ROTULOS[campo].toLowerCase()}`} lista={lista} total={r.faturamento} />
            ))}
          </div>

          <section className="adm-bloco">
            <h2>O que foi arrumado na planilha</h2>
            <ul className="adm-v-notas">
              {notas(dados, leitura, aba).map((n) => <li key={n}>{n}</li>)}
            </ul>
          </section>

          <details className="adm-bloco">
            <summary>Colunas reconhecidas (corrija se precisar)</summary>
            <div className="adm-v-colunas">
              {(Object.keys(ROTULOS) as Campo[]).map((campo) => {
                const base = escolhidas[0]!;
                const cab = cabecalhoDe(base);
                const i = mapaDe(base, ajustes)[campo];
                return (
                  <label key={campo} className="adm-campo">
                    <span>{ROTULOS[campo]}</span>
                    <select value={i === undefined ? "" : cab[i]} onChange={(e) => mudarColuna(campo, e.target.value)}>
                      <option value="">(nenhuma)</option>
                      {[...new Set(cab.filter(Boolean))].map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </label>
                );
              })}
            </div>
          </details>
        </>
      )}
    </div>
  );
}

function Numeros({ r }: { r: ReturnType<typeof resumir> }) {
  const [antes, ultimo] = r.meses.length > 1 ? r.meses.slice(-2) : [];
  const dif = antes && ultimo && antes.valor > 0 ? (ultimo.valor / antes.valor - 1) * 100 : null;
  const cartoes: [string, string, string?][] = [
    ["Faturamento", reais(r.faturamento)],
    ["Vendas", r.vendas.toLocaleString("pt-BR")],
    ["Ticket médio", reais(r.ticket)],
  ];
  if (r.unidades !== null) cartoes.push(["Unidades", r.unidades.toLocaleString("pt-BR")]);
  if (antes && ultimo) {
    const variacao = dif === null ? "" : `${dif >= 0 ? "▲" : "▼"} ${Math.abs(dif).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% sobre ${nomeMes(antes.mes)} · `;
    cartoes.push([`Último mês (${nomeMes(ultimo.mes)})`, reais(ultimo.valor), `${variacao}dados até ${r.ultimaData.split("-").reverse().join("/")}`]);
  }
  return (
    <section className="adm-indicadores adm-v-indicadores">
      {cartoes.map(([rotulo, valor, detalhe]) => (
        <div key={rotulo} className="adm-indicador">
          <span>{rotulo}</span>
          <strong>{valor}</strong>
          {detalhe && <small>{detalhe}</small>}
        </div>
      ))}
    </section>
  );
}

function PorMes({ meses }: { meses: { mes: string; valor: number }[] }) {
  const maior = Math.max(1, ...meses.map((m) => m.valor));
  return (
    <section className="adm-bloco">
      <h2>Faturamento por mês</h2>
      {!meses.length && <p className="adm-vazio">Sem datas reconhecidas para montar a evolução.</p>}
      <div className="adm-v-rolagem">
        <div className="adm-v-meses">
          {meses.map((m, i) => (
            <div key={m.mes} className="adm-v-mes" title={`${nomeMes(m.mes)}: ${reais(m.valor)}`}>
              <div className="adm-v-haste">
                {/* rótulo só no maior mês e no último; o resto aparece ao passar o mouse e na tabela */}
                {(m.valor === maior || i === meses.length - 1) && <b>{curto(m.valor)}</b>}
                <i style={{ height: `${Math.max(0, m.valor / maior) * 160}px` }} />
              </div>
              <span>{nomeMes(m.mes)}</span>
            </div>
          ))}
        </div>
      </div>
      {meses.length > 0 && (
        <details className="adm-v-tabela">
          <summary>Ver tabela por mês</summary>
          <table className="adm-tabela">
            <thead><tr><th>Mês</th><th className="num">Faturamento</th></tr></thead>
            <tbody>
              {meses.map((m) => <tr key={m.mes}><td>{nomeMes(m.mes)}</td><td className="num">{reais(m.valor)}</td></tr>)}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}

function Ranking({ titulo, lista, total }: { titulo: string; lista: { nome: string; valor: number }[]; total: number }) {
  const itens = lista.slice(0, 8);
  if (lista.length > 8) itens.push({ nome: `Outros (${lista.length - 8})`, valor: lista.slice(8).reduce((s, x) => s + x.valor, 0) });
  const topo = Math.max(1, ...itens.map((x) => x.valor));
  return (
    <section className="adm-bloco">
      <h2>{titulo}</h2>
      <ul className="adm-v-ranking">
        {itens.map((x) => (
          <li key={x.nome} title={`${x.nome}: ${reais(x.valor)}${total > 0 ? ` (${Math.round((x.valor / total) * 100)}%)` : ""}`}>
            <span>{x.nome}</span>
            <div><i style={{ width: `${Math.max(0, x.valor / topo) * 100}%` }} /></div>
            <b>{reais(x.valor)}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

function notas({ vendas, rel }: ReturnType<typeof limpar>, leitura: Leitura, aba: string): string[] {
  const onde = (l: string[]) => l.slice(0, 8).join(", ") + (l.length > 8 ? ` e mais ${l.length - 8}` : "");
  return [
    `${vendas.length} linhas de venda aproveitadas na planilha.`,
    rel.unificadas && `${rel.unificadas} grafias diferentes do mesmo nome foram juntadas.`,
    rel.totais && `${rel.totais} linhas de total/subtotal ficaram de fora, para não somar em dobro.`,
    rel.cabecalhos && `${rel.cabecalhos} cabeçalhos repetidos ignorados.`,
    rel.vazias && `${rel.vazias} linhas vazias ignoradas.`,
    rel.canceladas && `${rel.canceladas} vendas canceladas, estornadas ou devolvidas fora da conta.`,
    rel.semValor.length && `Fora da conta por não ter valor legível: ${onde(rel.semValor)}.`,
    rel.semData.length && `Sem data legível (entram no total geral, mas não nos meses nem no filtro): ${onde(rel.semData)}.`,
    rel.repetidas && `${rel.repetidas} linhas idênticas a outra. Foram mantidas; confira se são vendas repetidas de verdade.`,
    leitura.ignoradas.length && `Abas sem tabela de vendas reconhecida: ${leitura.ignoradas.join(", ")}.`,
    leitura.abas.length > 1 && aba !== TODAS && `Há ${leitura.abas.length} abas com vendas; mostrando só "${aba}".`,
  ].filter((n): n is string => !!n);
}
