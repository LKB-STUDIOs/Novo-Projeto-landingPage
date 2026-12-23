import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import * as v from "./videos";

const CLIENTE = String(import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "").trim();
const PASTA = "apice-drive-pasta";
const HISTORICO = "apice-videos-agendados";

type Agendado = { arquivo: string; youtube: string; titulo: string; quando: string };

/* O envio fica fora do componente: trocar de aba não perde o progresso. */
type Envio = { nome: string; fracao: number; erro: string; aviso: string; ativo: boolean } | null;
let envio: Envio = null;
const ouvintes = new Set<() => void>();
function publicar(e: Envio) {
  envio = e;
  ouvintes.forEach((f) => f());
}
const assinar = (f: () => void) => {
  ouvintes.add(f);
  return () => { ouvintes.delete(f); };
};
const segurarPagina = (e: BeforeUnloadEvent) => e.preventDefault();

function lerHistorico(): Agendado[] {
  try {
    const l = JSON.parse(localStorage.getItem(HISTORICO) ?? "[]");
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
}

async function agendar(token: string, video: v.VideoDrive, dados: v.Dados) {
  const base = { nome: video.name, fracao: 0, erro: "", aviso: "", ativo: true };
  publicar(base);
  window.addEventListener("beforeunload", segurarPagina);
  try {
    const feito = await v.enviar(token, video, dados, (fracao) => publicar({ ...base, fracao }));
    const item = { arquivo: video.id, youtube: feito.id, titulo: dados.titulo.trim(), quando: feito.publishAt || new Date(dados.quando).toISOString() };
    try { localStorage.setItem(HISTORICO, JSON.stringify([item, ...lerHistorico()].slice(0, 50))); } catch { /* sem storage */ }
    publicar({
      ...base, fracao: 1, ativo: false,
      aviso: feito.publishAt ? "Vídeo enviado e agendado." : "Vídeo enviado, mas o YouTube não confirmou o agendamento. Confira no YouTube Studio.",
    });
  } catch (e) {
    publicar({ ...base, ativo: false, erro: e instanceof Error ? e.message : "Não foi possível enviar." });
  } finally {
    window.removeEventListener("beforeunload", segurarPagina);
  }
}

const quandoFmt = (iso: string) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

export default function Videos() {
  const [token] = useState(v.tokenGoogle);
  const [pasta, setPasta] = useState(() => localStorage.getItem(PASTA) ?? "");
  const [videos, setVideos] = useState<v.VideoDrive[] | null>(null);
  const [escolhido, setEscolhido] = useState<v.VideoDrive | null>(null);
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [quando, setQuando] = useState("");
  const [publico, setPublico] = useState<"" | "nao" | "sim">("");
  const [erro, setErro] = useState("");
  const [buscando, setBuscando] = useState(false);
  const atual = useSyncExternalStore(assinar, () => envio);
  const historico = lerHistorico();
  const redirect = `${location.origin}${import.meta.env.BASE_URL}admin/videos`;

  const buscar = async (texto: string) => {
    const id = v.idDaPasta(texto);
    if (!id) return setErro("Cole o link da pasta do Drive.");
    setErro("");
    setBuscando(true);
    try {
      setVideos(await v.listarVideos(token, id));
      localStorage.setItem(PASTA, texto.trim());
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível abrir a pasta.");
    } finally {
      setBuscando(false);
    }
  };

  // com a pasta já salva, lista sozinho ao abrir
  useEffect(() => {
    if (token && v.idDaPasta(pasta)) buscar(pasta);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const escolher = (video: v.VideoDrive) => {
    setEscolhido(video);
    setTitulo(video.name.replace(/\.[^.]+$/, "").slice(0, 100));
    setErro("");
  };

  const enviarForm = (e: FormEvent) => {
    e.preventDefault();
    if (!escolhido || atual?.ativo) return;
    const dados = { titulo, descricao, quando, infantil: publico === "sim" };
    const problema = v.validar(dados);
    if (problema) return setErro(problema);
    if (historico.some((h) => h.arquivo === escolhido.id) && !confirm("Este arquivo já foi enviado. Enviar de novo?")) return;
    setErro("");
    agendar(token, escolhido, dados);
  };

  return (
    <>
      <header className="adm-cabecalho">
        <div>
          <h1>Vídeos</h1>
          <p className="adm-sub">Escolha um vídeo do Drive e envie ao YouTube já com título e data de publicação.</p>
        </div>
        {token && (
          <div className="adm-acoes">
            <button className="adm-btn" onClick={() => { v.sairDoGoogle(); location.reload(); }} disabled={atual?.ativo}>Sair do Google</button>
          </div>
        )}
      </header>

      {atual && (
        <div className="adm-aviso" role="status">
          <span>
            <strong>{atual.nome}</strong>{" "}
            {atual.erro || atual.aviso || `Enviando… ${Math.round(atual.fracao * 100)}%. Mantenha esta aba aberta.`}
          </span>
          {atual.ativo ? (
            <div className="adm-progresso adm-envio" role="progressbar" aria-label="Envio" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(atual.fracao * 100)}>
              <i style={{ width: `${atual.fracao * 100}%` }} />
            </div>
          ) : (
            <button className="adm-btn" onClick={() => publicar(null)}>Fechar</button>
          )}
        </div>
      )}

      {!CLIENTE ? (
        <section className="adm-bloco">
          <h2>Falta configurar o acesso ao Google</h2>
          <p className="adm-sub">No Google Cloud, ative a Google Drive API e a YouTube Data API v3 e crie um ID de cliente OAuth do tipo “Aplicativo da Web”.</p>
          <p className="adm-sub">Em URIs de redirecionamento autorizados, cadastre <code>{redirect}</code>. Depois coloque o ID em <code>VITE_GOOGLE_CLIENT_ID</code> e gere o site de novo.</p>
        </section>
      ) : !token ? (
        <section className="adm-bloco">
          <h2>Conectar ao Google</h2>
          <p className="adm-sub">Use a conta que tem a pasta no Drive e o canal no YouTube. O acesso vale por cerca de 1 hora e some ao fechar a aba.</p>
          <button className="adm-btn adm-btn-primario" onClick={() => v.entrarNoGoogle(CLIENTE, redirect)}>Entrar com o Google</button>
        </section>
      ) : (
        <div className="adm-grade-2">
          <section className="adm-bloco">
            <h2>1. Vídeo no Drive</h2>
            <form className="adm-form" onSubmit={(e) => { e.preventDefault(); buscar(pasta); }}>
              <label className="adm-campo">
                <span>Link da pasta</span>
                <input value={pasta} onChange={(e) => setPasta(e.target.value)} placeholder="https://drive.google.com/drive/folders/…" />
              </label>
              <div className="adm-form-acoes"><button className="adm-btn" disabled={buscando}>{buscando ? "Buscando…" : "Listar vídeos"}</button></div>
            </form>
            {videos && (videos.length ? (
              <ul className="adm-videos">
                {videos.map((video) => {
                  const feito = historico.some((h) => h.arquivo === video.id);
                  return (
                    <li key={video.id}>
                      <button type="button" aria-pressed={escolhido?.id === video.id} onClick={() => escolher(video)}>
                        <span>{video.name}</span>
                        <small>{(video.size / 1_048_576).toFixed(1)} MB{feito ? " · já enviado" : ""}</small>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="adm-vazio">Nenhum vídeo nessa pasta.</p>)}
          </section>

          <section className="adm-bloco">
            <h2>2. Título e agendamento</h2>
            <form className="adm-form" onSubmit={enviarForm}>
              <label className="adm-campo">
                <span>Título ({titulo.length}/100)</span>
                <input required maxLength={100} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
              </label>
              <label className="adm-campo">
                <span>Descrição</span>
                <textarea rows={4} maxLength={5000} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
              </label>
              <label className="adm-campo">
                <span>Publicar em ({Intl.DateTimeFormat().resolvedOptions().timeZone})</span>
                <input type="datetime-local" required value={quando} onChange={(e) => setQuando(e.target.value)} />
              </label>
              <label className="adm-campo">
                <span>É conteúdo para crianças?</span>
                <select required value={publico} onChange={(e) => setPublico(e.target.value as typeof publico)}>
                  <option value="">Escolha…</option>
                  <option value="nao">Não</option>
                  <option value="sim">Sim</option>
                </select>
              </label>
              {erro && <p className="adm-erro" role="alert">{erro}</p>}
              <div className="adm-form-acoes">
                <button className="adm-btn adm-btn-primario" disabled={!escolhido || atual?.ativo}>
                  {escolhido ? "Enviar e agendar" : "Escolha um vídeo"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {historico.length > 0 && (
        <section className="adm-bloco adm-agendados">
          <h2>Enviados deste navegador</h2>
          <ul className="adm-lista-simples">
            {historico.map((h) => (
              <li key={h.youtube}>
                <a href={`https://studio.youtube.com/video/${encodeURIComponent(h.youtube)}/edit`} target="_blank" rel="noopener noreferrer">{h.titulo}</a>
                <b>{quandoFmt(h.quando)}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
