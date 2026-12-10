import { useState } from "react";
import { Abas, Cabecalho, Campo, Erro, Janela, dataCurta } from "./ui";
import { hojeISO, novoId } from "./dados";
import { useSocios, useTabela, useVotos, type Socio, type Voto } from "./nuvem";

type Ata = { id: string; titulo: string; data: string; participantes: string; resumo: string; decisoes: string };
type Pauta = { id: string; ata_id: string | null; titulo: string; descricao: string; responsavel: string; status: "aberta" | "votacao" | "decidida" | "arquivada"; decisao: string; criado_em: string };
type Tarefa = { id: string; titulo: string; status: string; responsavel: string; pauta_id: string | null };

const NOME_STATUS = { aberta: "Em discussão", votacao: "Em votação", decidida: "Decidida", arquivada: "Arquivada" } as const;
const NOME_VOTO: Record<Voto["voto"], string> = { sim: "A favor", nao: "Contra", abstencao: "Abstenção" };

export default function Reunioes() {
  const [aba, setAba] = useState<"pautas" | "atas">("pautas");
  const { socios, eu } = useSocios();
  const atas = useTabela<Ata>("atas", { coluna: "data", asc: false });
  const pautas = useTabela<Pauta>("pautas");
  const tarefas = useTabela<Tarefa>("tarefas");
  const { votos, uid, votar } = useVotos();
  const [pautaEd, setPautaEd] = useState<Pauta | "nova" | null>(null);
  const [ataEd, setAtaEd] = useState<Ata | "nova" | null>(null);
  const [decidindo, setDecidindo] = useState<Pauta | null>(null);
  const [aberta, setAberta] = useState<string | null>(null);

  return (
    <>
      <Cabecalho titulo="Reuniões" sub="Pautas, votações e atas dos sócios. Tudo sincronizado em tempo real.">
        <button className="adm-btn" onClick={() => setAtaEd("nova")}>+ Ata</button>
        <button className="adm-btn adm-btn-primario" onClick={() => setPautaEd("nova")}>+ Pauta</button>
      </Cabecalho>
      <Erro texto={pautas.erro || atas.erro} />
      <Abas valor={aba} aoMudar={setAba} opcoes={[["pautas", "Pautas e votação"], ["atas", "Atas"]]} />

      {aba === "pautas" && (
        <section className="adm-pautas">
          {pautas.linhas.filter((p) => p.status !== "arquivada").map((p) => {
            const v = votos.filter((x) => x.pauta_id === p.id);
            const meu = v.find((x) => x.user_id === uid)?.voto;
            const cont = (t: Voto["voto"]) => v.filter((x) => x.voto === t).length;
            return (
              <article key={p.id} className={`adm-pauta ${p.status}`}>
                <header>
                  <h3>{p.titulo}</h3>
                  <span className={`adm-chip st-${p.status}`}>{NOME_STATUS[p.status]}</span>
                </header>
                {p.responsavel && <p className="adm-sub">Responsável: <b>{p.responsavel}</b></p>}
                {p.descricao && <p className="adm-texto">{p.descricao}</p>}
                {p.status === "decidida" && p.decisao && <p className="adm-decisao"><b>Decisão:</b> {p.decisao}</p>}
                {(p.status === "votacao" || p.status === "decidida") && (
                  <div className="adm-votos">
                    {(["sim", "nao", "abstencao"] as const).map((t) => (
                      <button key={t} className={`adm-voto ${t} ${meu === t ? "meu" : ""}`} disabled={p.status !== "votacao" || !eu}
                        onClick={() => eu && votar(p.id, t, eu.nome)}>
                        {NOME_VOTO[t]} <b>{cont(t)}</b>
                      </button>
                    ))}
                    <small className="adm-sub">{v.length ? v.map((x) => `${x.nome}: ${NOME_VOTO[x.voto].toLowerCase()}`).join(" · ") : "Ninguém votou ainda."}{" "}
                      {p.status === "votacao" && `(${v.length}/${socios.length || 3})`}</small>
                  </div>
                )}
                <div className="adm-acoes">
                  {p.status === "aberta" && <button className="adm-btn" onClick={() => pautas.salvar({ ...p, status: "votacao" })}>Abrir votação</button>}
                  {p.status === "votacao" && <button className="adm-btn adm-btn-primario" onClick={() => setDecidindo(p)}>Encerrar e registrar decisão</button>}
                  {p.status === "decidida" && <button className="adm-btn" onClick={() => pautas.salvar({ ...p, status: "arquivada" })}>Arquivar</button>}
                  <button className="adm-btn" onClick={() => setPautaEd(p)}>Editar</button>
                  <button className="adm-btn perigo" onClick={() => confirm(`Excluir a pauta "${p.titulo}"?`) && pautas.remover(p.id)}>Excluir</button>
                </div>
              </article>
            );
          })}
          {!pautas.carregando && !pautas.linhas.some((p) => p.status !== "arquivada") && <p className="adm-vazio">Nenhuma pauta. Crie a primeira para discutir e votar.</p>}
        </section>
      )}

      {aba === "atas" && (
        <section className="adm-pautas">
          {atas.linhas.map((a) => {
            const ligadas = pautas.linhas.filter((p) => p.ata_id === a.id);
            const abertaAta = aberta === a.id;
            return (
              <article key={a.id} className="adm-pauta">
                <header>
                  <h3>{a.titulo}</h3>
                  <span className="adm-chip">{dataCurta(a.data)}</span>
                </header>
                {a.participantes && <p className="adm-sub">Presentes: {a.participantes}</p>}
                {abertaAta && (
                  <>
                    {a.resumo && <p className="adm-texto">{a.resumo}</p>}
                    {a.decisoes && <p className="adm-decisao"><b>Decisões:</b> {a.decisoes}</p>}
                    {ligadas.length > 0 && (
                      <ul className="adm-lista-simples">
                        {ligadas.map((p) => (
                          <li key={p.id}><span>{p.titulo} <small>{NOME_STATUS[p.status]}</small></span><b>{p.decisao || "—"}</b></li>
                        ))}
                      </ul>
                    )}
                    {tarefas.linhas.filter((t) => ligadas.some((p) => p.id === t.pauta_id)).map((t) => (
                      <p key={t.id} className="adm-sub">☐ {t.titulo} · {t.responsavel || "sem responsável"} · {t.status === "feito" ? "feita" : "pendente"}</p>
                    ))}
                  </>
                )}
                <div className="adm-acoes">
                  <button className="adm-btn" onClick={() => setAberta(abertaAta ? null : a.id)}>{abertaAta ? "Recolher" : "Abrir ata"}</button>
                  <button className="adm-btn" onClick={() => setAtaEd(a)}>Editar</button>
                  <button className="adm-btn perigo" onClick={() => confirm(`Excluir a ata "${a.titulo}"?`) && atas.remover(a.id)}>Excluir</button>
                </div>
              </article>
            );
          })}
          {!atas.carregando && !atas.linhas.length && <p className="adm-vazio">Nenhuma ata registrada.</p>}
        </section>
      )}

      {pautaEd && (
        <FormPauta inicial={pautaEd === "nova" ? undefined : pautaEd} socios={socios} atas={atas.linhas} aoFechar={() => setPautaEd(null)}
          aoSalvar={async (p) => { if (await pautas.salvar(p)) setPautaEd(null); }} />
      )}
      {ataEd && (
        <FormAta inicial={ataEd === "nova" ? undefined : ataEd} socios={socios} aoFechar={() => setAtaEd(null)}
          aoSalvar={async (a) => { if (await atas.salvar(a)) setAtaEd(null); }} />
      )}
      {decidindo && (
        <Decidir pauta={decidindo} votos={votos.filter((x) => x.pauta_id === decidindo.id)} aoFechar={() => setDecidindo(null)}
          aoSalvar={async (decisao) => { if (await pautas.salvar({ ...decidindo, status: "decidida", decisao })) setDecidindo(null); }} />
      )}
    </>
  );
}

function FormPauta({ inicial, socios, atas, aoSalvar, aoFechar }: { inicial?: Pauta; socios: Socio[]; atas: Ata[]; aoSalvar: (p: Pauta) => void; aoFechar: () => void }) {
  const [p, setP] = useState<Pauta>(inicial ?? { id: novoId(), ata_id: null, titulo: "", descricao: "", responsavel: "", status: "aberta", decisao: "", criado_em: "" });
  const m = <K extends keyof Pauta>(k: K, v: Pauta[K]) => setP((x) => ({ ...x, [k]: v }));
  return (
    <Janela titulo={inicial ? "Editar pauta" : "Nova pauta"} aoFechar={aoFechar}>
      <form className="adm-form" onSubmit={(e) => { e.preventDefault(); const { criado_em: _c, ...resto } = p; aoSalvar(resto as Pauta); }}>
        <Campo rotulo="Tema da pauta" largo><input required maxLength={160} value={p.titulo} onChange={(e) => m("titulo", e.target.value)} /></Campo>
        <Campo rotulo="Quem leva o tema">
          <select value={p.responsavel} onChange={(e) => m("responsavel", e.target.value)}>
            <option value="">Ninguém ainda</option>
            {socios.map((s) => <option key={s.email}>{s.nome}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Ata da reunião">
          <select value={p.ata_id ?? ""} onChange={(e) => m("ata_id", e.target.value || null)}>
            <option value="">Sem ata</option>
            {atas.map((a) => <option key={a.id} value={a.id}>{a.titulo} · {dataCurta(a.data)}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Discussão / contexto" largo><textarea rows={4} maxLength={4000} value={p.descricao} onChange={(e) => m("descricao", e.target.value)} /></Campo>
        <div className="adm-form-acoes">
          <button type="button" className="adm-btn" onClick={aoFechar}>Cancelar</button>
          <button className="adm-btn adm-btn-primario">Salvar</button>
        </div>
      </form>
    </Janela>
  );
}

function FormAta({ inicial, socios, aoSalvar, aoFechar }: { inicial?: Ata; socios: Socio[]; aoSalvar: (a: Ata) => void; aoFechar: () => void }) {
  const [a, setA] = useState<Ata>(inicial ?? { id: novoId(), titulo: "", data: hojeISO(), participantes: socios.map((s) => s.nome).join(", "), resumo: "", decisoes: "" });
  const m = <K extends keyof Ata>(k: K, v: Ata[K]) => setA((x) => ({ ...x, [k]: v }));
  return (
    <Janela titulo={inicial ? "Editar ata" : "Nova ata"} aoFechar={aoFechar}>
      <form className="adm-form" onSubmit={(e) => { e.preventDefault(); aoSalvar(a); }}>
        <Campo rotulo="Título"><input required maxLength={160} value={a.titulo} onChange={(e) => m("titulo", e.target.value)} /></Campo>
        <Campo rotulo="Data"><input type="date" required value={a.data} onChange={(e) => m("data", e.target.value)} /></Campo>
        <Campo rotulo="Presentes" largo><input maxLength={200} value={a.participantes} onChange={(e) => m("participantes", e.target.value)} /></Campo>
        <Campo rotulo="O que foi discutido" largo><textarea rows={5} maxLength={8000} value={a.resumo} onChange={(e) => m("resumo", e.target.value)} /></Campo>
        <Campo rotulo="Decisões tomadas" largo><textarea rows={3} maxLength={4000} value={a.decisoes} onChange={(e) => m("decisoes", e.target.value)} /></Campo>
        <div className="adm-form-acoes">
          <button type="button" className="adm-btn" onClick={aoFechar}>Cancelar</button>
          <button className="adm-btn adm-btn-primario">Salvar</button>
        </div>
      </form>
    </Janela>
  );
}

function Decidir({ pauta, votos, aoSalvar, aoFechar }: { pauta: Pauta; votos: Voto[]; aoSalvar: (d: string) => void; aoFechar: () => void }) {
  const c = (t: Voto["voto"]) => votos.filter((x) => x.voto === t).length;
  const sugestao = `${c("sim") > c("nao") ? "Aprovado" : c("sim") === c("nao") ? "Empate" : "Reprovado"} (${c("sim")} a favor, ${c("nao")} contra, ${c("abstencao")} abstenções).`;
  const [d, setD] = useState(sugestao);
  return (
    <Janela titulo={`Decisão: ${pauta.titulo}`} aoFechar={aoFechar}>
      <form className="adm-form" onSubmit={(e) => { e.preventDefault(); aoSalvar(d); }}>
        <Campo rotulo="Decisão registrada" largo><textarea rows={3} required maxLength={2000} value={d} onChange={(e) => setD(e.target.value)} /></Campo>
        <div className="adm-form-acoes">
          <button type="button" className="adm-btn" onClick={aoFechar}>Cancelar</button>
          <button className="adm-btn adm-btn-primario">Encerrar votação</button>
        </div>
      </form>
    </Janela>
  );
}
