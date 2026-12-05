import { useMemo, useState } from "react";
import { useSistema } from "../lib/store";
import { Barras, BarrasH, Icone, Kpi, Painel, Selo } from "../ui";
import {
  abaixoMinimo, dre, faturamentoMensal, inadimplentes, maisVendidos, nomeLoja, pecas, pendentes, saldoConta, saldoTotal, somaVendas, TODAS, vendasPeriodo, fluxoProjetado,
} from "../lib/consultas";
import { brl, compacto, dataBR, hoje, MESES_LONGOS, num, pct, somaDias, somaMeses } from "../lib/util";

export default function Inicio() {
  const { e, loja } = useSistema();
  const h = hoje();
  const ym = h.slice(0, 7);

  const d = useMemo(() => {
    const vHoje = vendasPeriodo(e, h, h, loja);
    const v30 = vendasPeriodo(e, somaDias(h, -29), h, loja);
    const vMes = vendasPeriodo(e, ym + "-01", h, loja);
    // média do mesmo dia da semana nas últimas 4 semanas, para projetar o dia
    const mesmoDia = [7, 14, 21, 28].map((k) => somaVendas(vendasPeriodo(e, somaDias(h, -k), somaDias(h, -k), loja)));
    const mediaDia = mesmoDia.reduce((a, b) => a + b, 0) / 4;
    const anoPassado = faturamentoMensal(e, somaMeses(h, -12).slice(0, 7), loja);
    const meta = Math.round((anoPassado * 1.1) / 1000) * 1000;
    const proxPagar = pendentes(e, "pagar", h, somaDias(h, 7), loja);
    const fluxo = fluxoProjetado(e, 30);
    return { vHoje, v30, vMes, mediaDia, meta, proxPagar, previsto: fluxo[fluxo.length - 1].saldo };
  }, [e, loja, h, ym]);

  const fatHoje = somaVendas(d.vHoje);
  const fatMes = somaVendas(d.vMes);
  const diasMes = new Date(Number(h.slice(0, 4)), Number(h.slice(5, 7)), 0).getDate();
  const projMes = (fatMes / Number(h.slice(8, 10))) * diasMes;

  const dias30 = Array.from({ length: 30 }, (_, i) => somaDias(h, i - 29));
  const porDia = dias30.map((dia) => somaVendas(d.v30.filter((v) => v.data.startsWith(dia))));
  const top = maisVendidos(e, d.v30).slice(0, 6);
  const minimo = abaixoMinimo(e, loja);
  const inad = inadimplentes(e, loja);
  // até o dia 10 mostra o mês anterior fechado: no começo do mês as despesas fixas já venceram e as vendas ainda não
  const ymDre = Number(h.slice(8, 10)) <= 10 ? somaMeses(h, -1).slice(0, 7) : ym;
  const resultado = dre(e, ymDre, loja);

  return (
    <div className="grade-inicio">
      <div className="saudacao">
        <div>
          <p className="sobretitulo">{new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</p>
          <h2>Bom trabalho hoje. Aqui está o resumo de {nomeLoja(e, loja).toLowerCase() === "todas as lojas" ? "toda a rede" : nomeLoja(e, loja)}.</h2>
        </div>
        <div className="atalhos">
          <a className="btn btn-primario" href="#/pdv"><Icone n="pdv" t={16} /> Abrir caixa</a>
          <a className="btn" href="#/ia"><Icone n="ia" t={16} /> Perguntar ao sistema</a>
        </div>
      </div>

      <div className="kpis">
        <Kpi rotulo="Vendas hoje" valor={brl(fatHoje)} detalhe={<>{d.vHoje.length} vendas · média do dia {compacto(d.mediaDia)}</>} tom="roxo" />
        <Kpi rotulo="Ticket médio (30 dias)" valor={brl(somaVendas(d.v30) / Math.max(1, d.v30.length))} detalhe={`${num(pecas(d.v30) / Math.max(1, d.v30.length), 2)} peças por venda`} />
        <Kpi rotulo={`Vendas de ${MESES_LONGOS[Number(ym.slice(5)) - 1]}`} valor={compacto(fatMes)} detalhe={<>Meta {compacto(d.meta)} · {pct(fatMes / Math.max(1, d.meta), 0)} atingido</>} tom={fatMes >= d.meta ? "verde" : undefined} />
        <Kpi rotulo="Projeção do mês" valor={compacto(projMes)} detalhe={projMes >= d.meta ? "No ritmo para bater a meta" : `Faltam ${compacto(d.meta - fatMes)} para a meta`} tom={projMes >= d.meta ? "verde" : "laranja"} />
      </div>

      <Painel titulo="Resumo financeiro" className="p-resumo" info="Saldo das contas, o que vence nos próximos 7 dias e a previsão para 30 dias">
        <div className="resumo-fin">
          <a href="#/financeiro/contas" className="rf rf-roxo"><span>Saldo atual</span><b>{brl(saldoTotal(e))}</b></a>
          <a href="#/financeiro/pagar" className="rf rf-laranja"><span>A pagar em 7 dias</span><b>{brl(d.proxPagar)}</b></a>
          <a href="#/relatorios" className="rf rf-amarelo"><span>Vendas hoje x média do dia</span><b>{d.mediaDia ? pct(fatHoje / d.mediaDia, 0) : "—"}</b></a>
          <a href="#/financeiro/fluxo" className="rf rf-cinza"><span>Saldo previsto (30 dias)</span><b>{brl(d.previsto)}</b></a>
        </div>
      </Painel>

      <Compromissos />
      <Pendencias />

      <Painel titulo="Saldo de contas" className="p-contas" acao={<a href="#/financeiro/contas" className="link">Ver extrato</a>}>
        <ul className="lista-contas">
          {e.contas.map((c) => {
            const s = saldoConta(e, c.id);
            return <li key={c.id}><span>{c.nome}</span><b className={s < 0 ? "neg" : "pos"}>{brl(s)}</b></li>;
          })}
        </ul>
      </Painel>

      <Calendario />

      <Painel titulo={`Resultado (DRE) · ${MESES_LONGOS[Number(ymDre.slice(5)) - 1]}${ymDre !== ym ? " (fechado)" : ""}`} className="p-dre" acao={<a href="#/financeiro/dre" className="link">Detalhar</a>}>
        <ul className="dre-mini">
          <li className="forte"><span>Receita bruta de vendas</span><b>{brl(resultado.bruta)}</b></li>
          <li><span>Descontos, devoluções e impostos</span><b className="neg">−{brl(resultado.descontos + resultado.devol + resultado.impostos)}</b></li>
          <li className="forte"><span>Receita líquida</span><b>{brl(resultado.liquida)}</b></li>
          <li><span>Custo das mercadorias vendidas</span><b className="neg">−{brl(resultado.cmv)}</b></li>
          <li className="forte"><span>Lucro bruto</span><b>{brl(resultado.lucroBruto)}</b></li>
          <li><span>Despesas operacionais</span><b className="neg">−{brl(resultado.despesas)}</b></li>
          <li className="total"><span>{ymDre === ym ? "Resultado do mês até agora" : "Resultado do mês"}</span><b className={resultado.resultado < 0 ? "neg" : "pos"}>{brl(resultado.resultado)}</b></li>
        </ul>
      </Painel>

      <Painel titulo="Vendas dos últimos 30 dias" className="p-grafico">
        <Barras rotulos={dias30.map((x) => x.slice(8) + "/" + x.slice(5, 7))} series={[{ nome: "Vendas", cor: "var(--serie-1)", valores: porDia }]} formato={brl} />
      </Painel>

      <Painel titulo="Mais vendidos (30 dias)" className="p-top" acao={<a href="#/relatorios/abc" className="link">Curva ABC</a>}>
        <BarrasH itens={top.map((t) => ({ rotulo: t.produto.nome, valor: t.valor, extra: `${t.qtd} un.` }))} formato={compacto} />
      </Painel>

      <Painel titulo="Precisa de atenção" className="p-alertas">
        <ul className="atencao">
          <li><a href="#/compras/sugestao"><Selo tom="amarelo">Estoque</Selo>{minimo.length} {minimo.length === 1 ? "item" : "itens"} abaixo do mínimo por loja{minimo[0] && <small>Ex.: {minimo[0].produto.nome} ({nomeLoja(e, minimo[0].lojaId)})</small>}</a></li>
          <li><a href="#/clientes/inadimplencia"><Selo tom="vermelho">Crediário</Selo>{inad.length} clientes em atraso · {brl(inad.reduce((s, x) => s + x.total, 0))}</a></li>
          <li><a href="#/digitais"><Selo tom="azul">Online</Selo>{e.digitais.filter((x) => x.status === "novo").length} pedidos novos para faturar</a></li>
          <li><a href="#/ia"><Selo tom="roxo">IA</Selo>Pergunte: “produtos sem venda há 90 dias com estoque acima de 10”</a></li>
        </ul>
      </Painel>
    </div>
  );
}

function Compromissos() {
  const { e, loja, agir } = useSistema();
  const h = hoje();
  const lista = e.lancamentos.filter((l) => l.tipo === "pagar" && !l.pagoEm && l.vencimento === h && (loja === TODAS || l.lojaId === loja));
  const total = lista.reduce((s, l) => s + l.valor, 0);
  return (
    <Painel titulo="Compromissos do dia" className="p-compromissos">
      <div className="compromissos">
        <div className="faixa-titulo"><span>Despesas</span><span>{dataBR(h)}</span></div>
        {lista.length ? (
          <ul>
            {lista.map((l) => (
              <li key={l.id}>
                <span>{l.descricao}<small>{l.categoria}</small></span>
                <b>{brl(l.valor)}</b>
                <button className="btn btn-mini" onClick={() => agir((r) => { r.lancamentos.find((x) => x.id === l.id)!.pagoEm = h; }, "Conta paga.")}>Pagar</button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="tudo-certo"><span>☺</span><b>Que bom!</b>Nenhuma conta vence hoje.</div>
        )}
        <div className="faixa-total">Total do dia: {brl(total)}</div>
      </div>
    </Painel>
  );
}

function Pendencias() {
  const { e, loja } = useSistema();
  const h = hoje();
  const fimSemana = somaDias(h, 7);
  const fimMes = somaDias(h, 30);
  const linhas: [string, string, string][] = [
    ["Em atraso", "2000-01-01", somaDias(h, -1)],
    ["Hoje", h, h],
    ["Próx. 7 dias", somaDias(h, 1), fimSemana],
    ["Próx. 30 dias", somaDias(h, 1), fimMes],
  ];
  return (
    <Painel titulo="Pendências financeiras" className="p-pendencias">
      <div className="pendencias">
        <span />
        <span className="cab">A pagar</span>
        <span className="cab">A receber</span>
        {linhas.map(([rot, de, ate]) => (
          <div className="pend-linha" key={rot}>
            <span className="pend-rot">{rot}</span>
            <a href="#/financeiro/pagar" className="pend pend-pagar">{brl(pendentes(e, "pagar", de, ate, loja))}</a>
            <a href="#/financeiro/receber" className="pend pend-receber">{brl(pendentes(e, "receber", de, ate, loja))}</a>
          </div>
        ))}
      </div>
    </Painel>
  );
}

function Calendario() {
  const { e, loja } = useSistema();
  const h = hoje();
  const [ref, setRef] = useState(h.slice(0, 7) + "-01");
  const [sel, setSel] = useState(h);
  const ano = Number(ref.slice(0, 4)), mes = Number(ref.slice(5, 7)) - 1;
  const primeiro = new Date(ano, mes, 1).getDay();
  const nDias = new Date(ano, mes + 1, 0).getDate();
  const venc = new Map<string, { pagar: number; receber: number }>();
  for (const l of e.lancamentos) {
    if (l.pagoEm || !l.vencimento.startsWith(ref.slice(0, 7)) || (loja !== TODAS && l.lojaId !== loja)) continue;
    const x = venc.get(l.vencimento) ?? { pagar: 0, receber: 0 };
    x[l.tipo] += l.valor;
    venc.set(l.vencimento, x);
  }
  const doDia = e.lancamentos.filter((l) => !l.pagoEm && l.vencimento === sel && (loja === TODAS || l.lojaId === loja));
  return (
    <Painel titulo="Calendário financeiro" className="p-calendario">
      <div className="calendario">
        <div>
          <div className="cal-topo">
            <button className="btn-icone" onClick={() => setRef(somaMeses(ref, -1))} aria-label="Mês anterior">«</button>
            <b>{MESES_LONGOS[mes]} {ano}</b>
            <button className="btn-icone" onClick={() => setRef(somaMeses(ref, 1))} aria-label="Próximo mês">»</button>
          </div>
          <div className="cal-grade">
            {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <span key={i} className="cal-sem">{d}</span>)}
            {Array.from({ length: primeiro }, (_, i) => <span key={"v" + i} />)}
            {Array.from({ length: nDias }, (_, i) => {
              const dia = `${ref.slice(0, 7)}-${String(i + 1).padStart(2, "0")}`;
              const x = venc.get(dia);
              return (
                <button key={dia} className={`cal-dia ${dia === h ? "hoje" : ""} ${dia === sel ? "sel" : ""}`} onClick={() => setSel(dia)}>
                  {i + 1}
                  {x && <i className={x.pagar > 0 ? "c-pagar" : "c-receber"} />}
                </button>
              );
            })}
          </div>
        </div>
        <div className="cal-dia-lista">
          <b>{dataBR(sel)}</b>
          {doDia.length ? doDia.slice(0, 6).map((l) => (
            <span key={l.id} className={l.tipo === "pagar" ? "neg" : "pos"} title={l.descricao}><i>{l.descricao}</i><em>{brl(l.valor)}</em></span>
          )) : <span className="suave">Nenhuma pendência para o dia</span>}
          {doDia.length > 6 && <a className="link" href="#/financeiro">+{doDia.length - 6} lançamentos</a>}
        </div>
      </div>
    </Painel>
  );
}
