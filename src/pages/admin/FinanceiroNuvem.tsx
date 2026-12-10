import { useMemo, useState } from "react";
import { Abas, Cabecalho, Campo, Erro, Indicador, Janela, dataCurta, valorDe } from "./ui";
import { formatarMoeda, hojeISO, novoId } from "./dados";
import { useTabela } from "./nuvem";
import { chaveMes, nomeMes, rbt12De, saldoRealizado, visaoMensal, type Contr, type Lanc } from "./financas";
import { LIMITE_ME, simular, vencimentoDAS } from "./impostos";

const pct = (v: number) => `${(v * 100).toFixed(2).replace(".", ",")}%`;

export default function FinanceiroNuvem() {
  const [aba, setAba] = useState<"geral" | "lancamentos" | "impostos">("geral");
  const lanc = useTabela<Lanc>("lancamentos", { coluna: "data", asc: false });
  const contr = useTabela<Contr>("contratos");
  const [folhaMensal, setFolhaMensal] = useState(() => Number(localStorage.getItem("lbk-folha-mensal")) || 0);
  const salvarFolha = (v: number) => { setFolhaMensal(v); localStorage.setItem("lbk-folha-mensal", String(v)); };
  const hoje = hojeISO();

  return (
    <>
      <Cabecalho titulo="Financeiro" sub="Caixa, previsão dos próximos meses e impostos do Simples Nacional (ME)." />
      <Erro texto={lanc.erro || contr.erro} />
      <Abas valor={aba} aoMudar={setAba} opcoes={[["geral", "Visão geral"], ["lancamentos", "Lançamentos"], ["impostos", "Impostos"]]} />
      {aba === "geral" && <Geral lancs={lanc.linhas} contratos={contr.linhas} folha12={folhaMensal * 12} hoje={hoje} />}
      {aba === "lancamentos" && <Lancamentos lanc={lanc} />}
      {aba === "impostos" && <Impostos lancs={lanc.linhas} folhaMensal={folhaMensal} aoMudarFolha={salvarFolha} hoje={hoje} />}
    </>
  );
}

function Geral({ lancs, contratos, folha12, hoje }: { lancs: Lanc[]; contratos: Contr[]; folha12: number; hoje: string }) {
  const meses = useMemo(() => visaoMensal(lancs, contratos, hoje, 5, 6, folha12), [lancs, contratos, hoje, folha12]);
  const atual = meses.find((m) => m.chave === hoje.slice(0, 7))!;
  const futuros = meses.filter((m) => m.futuro);
  const maior = Math.max(1, ...meses.flatMap((m) => [m.receita, m.despesa]));
  const rbt = rbt12De(lancs, hoje.slice(0, 7)) + atual.receita;
  const caixa = saldoRealizado(lancs);
  const proj3 = futuros.slice(0, 3).reduce((s, m) => s + m.resultado, 0);
  const mrr = contratos.filter((c) => c.status === "ativo").reduce((s, c) => s + Number(c.valor_mensal), 0);

  return (
    <>
      <section className="adm-indicadores">
        <Indicador rotulo="Entrou neste mês" valor={formatarMoeda(atual.receita)} detalhe={`${formatarMoeda(atual.despesa)} saíram`} tom="bom" />
        <Indicador rotulo="Resultado do mês" valor={formatarMoeda(atual.resultado)} detalhe={`depois de ${formatarMoeda(atual.imposto)} de imposto estimado`} tom={atual.resultado >= 0 ? "bom" : "ruim"} />
        <Indicador rotulo="Caixa acumulado" valor={formatarMoeda(caixa)} detalhe="entradas − saídas realizadas" tom={caixa >= 0 ? "bom" : "ruim"} />
        <Indicador rotulo="Próximos 3 meses" valor={formatarMoeda(proj3)} detalhe={`resultado previsto · recorrência ${formatarMoeda(mrr)}/mês`} tom={proj3 >= 0 ? "bom" : "ruim"} />
      </section>
      <div className="adm-grade-2">
        <section className="adm-bloco">
          <h2>Receitas e despesas · 5 meses atrás até 6 à frente</h2>
          <div className="adm-barras" style={{ gridTemplateColumns: `repeat(${meses.length}, 1fr)` }} role="img" aria-label="Gráfico de receitas e despesas, realizadas e previstas">
            {meses.map((m) => (
              <div key={m.chave} className={`adm-barra-mes ${m.futuro ? "futuro" : ""}`} title={`${m.nome}: receita ${formatarMoeda(m.receita)}, despesa ${formatarMoeda(m.despesa)}`}>
                <div className="adm-barra-par">
                  <i className="receita" style={{ height: `${(m.receita / maior) * 100}%` }} />
                  <i className="despesa" style={{ height: `${(m.despesa / maior) * 100}%` }} />
                </div>
                <span>{m.nome}</span>
              </div>
            ))}
          </div>
          <p className="adm-legenda"><i className="receita" /> Receita <i className="despesa" /> Despesa · barras claras = previsão</p>
        </section>
        <section className="adm-bloco">
          <h2>Faturamento em 12 meses (limite de ME)</h2>
          <div className="adm-progresso"><i style={{ width: `${Math.min(100, (rbt / LIMITE_ME) * 100)}%` }} /></div>
          <p className="adm-sub">{formatarMoeda(rbt)} de {formatarMoeda(LIMITE_ME)} ({Math.round((rbt / LIMITE_ME) * 100)}%)</p>
          <p className="adm-sub">Considera só o que já foi recebido. Acima do limite a empresa vira EPP e continua no Simples.</p>
        </section>
      </div>
      <section className="adm-bloco">
        <h2>Previsão dos próximos meses</h2>
        <div className="adm-tabela-rolagem">
          <table className="adm-tabela">
            <thead><tr><th>Mês</th><th className="num">Receita</th><th className="num">Despesa</th><th className="num">Imposto est.</th><th className="num">Resultado</th></tr></thead>
            <tbody>
              {futuros.map((m) => (
                <tr key={m.chave}><td>{nomeMes(m.chave)}/{m.chave.slice(2, 4)}</td><td className="num">{formatarMoeda(m.receita)}</td><td className="num">{formatarMoeda(m.despesa)}</td><td className="num">{formatarMoeda(m.imposto)}</td><td className={`num ${m.resultado >= 0 ? "receita" : "despesa"}`}>{formatarMoeda(m.resultado)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="adm-sub" style={{ marginTop: 12 }}>A previsão soma lançamentos previstos, despesas/receitas recorrentes e a mensalidade dos contratos ativos. Quanto mais completo o cadastro, mais fiel ela fica.</p>
      </section>
    </>
  );
}

function Lancamentos({ lanc }: { lanc: ReturnType<typeof useTabela<Lanc>> }) {
  const [mes, setMes] = useState(hojeISO().slice(0, 7));
  const [ed, setEd] = useState<Lanc | "novo" | null>(null);
  const doMes = lanc.linhas.filter((l) => l.data.startsWith(mes) || (l.recorrente && l.data.slice(0, 7) < mes));
  return (
    <>
      <div className="adm-acoes">
        <input className="adm-busca" type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} aria-label="Mês" />
        <button className="adm-btn adm-btn-primario" onClick={() => setEd("novo")}>+ Lançamento</button>
      </div>
      <section className="adm-bloco">
        {doMes.length ? (
          <div className="adm-tabela-rolagem">
            <table className="adm-tabela">
              <thead><tr><th>Data</th><th>Descrição</th><th>Situação</th><th className="num">Valor</th><th /></tr></thead>
              <tbody>
                {doMes.map((l) => (
                  <tr key={l.id}>
                    <td>{dataCurta(l.data)}</td>
                    <td>{l.descricao} <small>{l.categoria}{l.recorrente ? " · mensal" : ""}</small></td>
                    <td>{l.status === "previsto" ? "Previsto" : "Realizado"}</td>
                    <td className={`num ${l.tipo}`}>{l.tipo === "despesa" ? "−" : "+"} {formatarMoeda(Number(l.valor))}</td>
                    <td className="adm-tabela-acoes">
                      <button onClick={() => setEd(l)}>Editar</button>
                      <button className="perigo" onClick={() => confirm(`Excluir "${l.descricao}"?`) && lanc.remover(l.id)}>Excluir</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="adm-vazio">Nenhum lançamento neste mês.</p>}
      </section>
      {ed && <FormLanc inicial={ed === "novo" ? undefined : ed} aoFechar={() => setEd(null)} aoSalvar={async (l) => { if (await lanc.salvar(l)) setEd(null); }} />}
    </>
  );
}

function FormLanc({ inicial, aoSalvar, aoFechar }: { inicial?: Lanc; aoSalvar: (l: Lanc) => void; aoFechar: () => void }) {
  const [l, setL] = useState<Lanc>(inicial ?? { id: novoId(), tipo: "receita", descricao: "", categoria: "Projeto", valor: 0, data: hojeISO(), status: "realizado", recorrente: false });
  const m = <K extends keyof Lanc>(k: K, v: Lanc[K]) => setL((x) => ({ ...x, [k]: v }));
  return (
    <Janela titulo={inicial ? "Editar lançamento" : "Novo lançamento"} aoFechar={aoFechar}>
      <form className="adm-form" onSubmit={(e) => { e.preventDefault(); const { criado_em: _x, ...r } = l as Lanc & { criado_em?: string }; aoSalvar(r as Lanc); }}>
        <Campo rotulo="Tipo"><select value={l.tipo} onChange={(e) => m("tipo", e.target.value as Lanc["tipo"])}><option value="receita">Receita</option><option value="despesa">Despesa</option></select></Campo>
        <Campo rotulo="Situação"><select value={l.status} onChange={(e) => m("status", e.target.value as Lanc["status"])}><option value="realizado">Realizado (já entrou/saiu)</option><option value="previsto">Previsto</option></select></Campo>
        <Campo rotulo="Data"><input type="date" required value={l.data} onChange={(e) => m("data", e.target.value)} /></Campo>
        <Campo rotulo="Valor (R$)"><input required inputMode="decimal" defaultValue={l.valor || ""} onChange={(e) => m("valor", valorDe(e.target.value))} /></Campo>
        <Campo rotulo="Descrição" largo><input required maxLength={160} value={l.descricao} onChange={(e) => m("descricao", e.target.value)} /></Campo>
        <Campo rotulo="Categoria"><input maxLength={60} list="adm-cat-fin" value={l.categoria} onChange={(e) => m("categoria", e.target.value)} /></Campo>
        <datalist id="adm-cat-fin">{["Projeto", "Mensalidade", "Infraestrutura", "Ferramentas", "Marketing", "Impostos", "Pró-labore", "Contador"].map((c) => <option key={c} value={c} />)}</datalist>
        <label className="adm-campo" style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <input type="checkbox" style={{ width: "auto" }} checked={l.recorrente} onChange={(e) => m("recorrente", e.target.checked)} />
          <span>Repete todo mês (entra na previsão)</span>
        </label>
        <div className="adm-form-acoes"><button type="button" className="adm-btn" onClick={aoFechar}>Cancelar</button><button className="adm-btn adm-btn-primario">Salvar</button></div>
      </form>
    </Janela>
  );
}

function Impostos({ lancs, folhaMensal, aoMudarFolha, hoje }: { lancs: Lanc[]; folhaMensal: number; aoMudarFolha: (v: number) => void; hoje: string }) {
  const mes = chaveMes(new Date());
  const recebidoMes = lancs.filter((l) => l.tipo === "receita" && l.status === "realizado" && l.data.startsWith(mes)).reduce((s, l) => s + Number(l.valor), 0);
  const rbtAuto = rbt12De(lancs, mes);
  const [receita, setReceita] = useState<number | null>(null);
  const [rbtManual, setRbtManual] = useState<number | null>(null);
  const r = receita ?? recebidoMes;
  const rbt = rbtManual ?? (rbtAuto || r * 12);
  const sim = useMemo(() => simular(r, rbt, folhaMensal * 12), [r, rbt, folhaMensal]);
  const { usado, alternativo } = sim;
  void hoje;

  return (
    <div className="adm-grade-2">
      <section className="adm-bloco">
        <h2>Calculadora do Simples Nacional</h2>
        <p className="adm-sub">Empresa ME optante pelo Simples, atividade de serviços (sites e sistemas). Estimativa; confirme com o contador.</p>
        <div className="adm-form">
          <Campo rotulo="Faturamento do mês (R$)" largo><input key={`r${recebidoMes}`} inputMode="decimal" defaultValue={recebidoMes || ""} onChange={(e) => setReceita(valorDe(e.target.value))} /></Campo>
          <Campo rotulo="Faturamento dos 12 meses anteriores (RBT12)"><input key={`b${rbtAuto}`} inputMode="decimal" defaultValue={rbtAuto || ""} placeholder="calculado pelos lançamentos" onChange={(e) => setRbtManual(e.target.value ? valorDe(e.target.value) : null)} /></Campo>
          <Campo rotulo="Folha mensal: pró-labore + salários (R$)"><input inputMode="decimal" defaultValue={folhaMensal || ""} onChange={(e) => aoMudarFolha(valorDe(e.target.value))} /></Campo>
        </div>
        {!rbtAuto && rbtManual === null && <p className="adm-sub" style={{ marginTop: 12 }}>Sem 12 meses de histórico, usamos o faturamento do mês × 12 como estimativa.</p>}
        {sim.avisos.map((a) => <p key={a} className="adm-aviso" style={{ marginTop: 12 }}>{a}</p>)}
      </section>
      <section className="adm-bloco">
        <h2>Resultado</h2>
        <div className="adm-indicadores tres" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <Indicador rotulo={`DAS estimado · Anexo ${usado.anexo}`} valor={formatarMoeda(usado.das)} detalhe={`alíquota efetiva ${pct(usado.aliquotaEfetiva)} · faixa ${usado.faixa}`} tom="ruim" />
          <Indicador rotulo="Sobra após o imposto" valor={formatarMoeda(usado.liquido)} tom="bom" />
        </div>
        <ul className="adm-lista-simples" style={{ marginTop: 16 }}>
          <li><span>Fator R</span><b>{pct(sim.fatorR)} {sim.fatorR >= 0.28 ? "(Anexo III)" : "(Anexo V)"}</b></li>
          <li><span>Vence em</span><b>{dataCurta(vencimentoDAS(mes))}</b></li>
          <li><span>Se fosse o Anexo {alternativo.anexo}</span><b>{formatarMoeda(alternativo.das)} ({pct(alternativo.aliquotaEfetiva)})</b></li>
        </ul>
        <p className="adm-sub" style={{ marginTop: 12 }}>Fator R = folha dos últimos 12 meses ÷ faturamento dos últimos 12 meses. A partir de 28% o imposto cai bastante (Anexo III). Para melhorar, ajustar o pró-labore pode compensar.</p>
      </section>
    </div>
  );
}
