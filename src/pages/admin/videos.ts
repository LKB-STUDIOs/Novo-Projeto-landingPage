/**
 * Envio Drive → YouTube, direto do navegador (o site não tem servidor).
 * O vídeo é lido do Drive em pedaços e repassado ao envio retomável do YouTube,
 * já como privado e com a data de publicação (publishAt).
 * Só o ID de cliente OAuth vai no site (é público). O token do Google fica na
 * sessão desta aba e some quando ela fecha.
 */

const API = "https://www.googleapis.com";
const ESCOPOS = [`${API}/auth/drive.readonly`, `${API}/auth/youtube.upload`].join(" ");
const TOKEN = "apice-google-token";
const ESTADO = "apice-google-state";
/** múltiplo de 256 KiB, como o envio retomável exige */
export const PEDACO = 8 * 1024 * 1024;
/** folga mínima entre agora e a publicação */
export const ANTECEDENCIA_MIN = 15;

export type VideoDrive = { id: string; name: string; size: number; mimeType: string };
export type Dados = { titulo: string; descricao: string; quando: string; infantil: boolean };

/* ---------- login no Google ---------- */

export function urlLogin(clientId: string, redirectUri: string, state: string): string {
  const q = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, response_type: "token", scope: ESCOPOS, state });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

/** Lê o que o Google devolve no # da URL; só aceita se o state for o que saiu daqui. */
export function lerRetorno(hash: string, stateEsperado: string | null): { token: string; ate: number } | null {
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  const token = q.get("access_token");
  const segundos = Number(q.get("expires_in"));
  if (!token || !stateEsperado || q.get("state") !== stateEsperado || !(segundos > 0)) return null;
  return { token, ate: Date.now() + segundos * 1000 };
}

export function entrarNoGoogle(clientId: string, redirectUri: string) {
  const state = crypto.randomUUID();
  sessionStorage.setItem(ESTADO, state);
  location.assign(urlLogin(clientId, redirectUri, state));
}

/** Token válido desta sessão; aproveita para recolher o que veio no retorno do login. */
export function tokenGoogle(): string {
  try {
    if (location.hash.includes("access_token=")) {
      const r = lerRetorno(location.hash, sessionStorage.getItem(ESTADO));
      history.replaceState(history.state, "", location.pathname + location.search);
      sessionStorage.removeItem(ESTADO);
      if (r) sessionStorage.setItem(TOKEN, JSON.stringify(r));
    }
    const t = JSON.parse(sessionStorage.getItem(TOKEN) ?? "null");
    return t && typeof t.token === "string" && t.ate > Date.now() ? t.token : "";
  } catch {
    return "";
  }
}

export function sairDoGoogle() {
  try { sessionStorage.removeItem(TOKEN); } catch { /* ok */ }
}

/* ---------- Drive ---------- */

/** Aceita o link da pasta ou só o ID. */
export function idDaPasta(texto: string): string {
  const t = texto.trim();
  const id = t.match(/\/folders\/([\w-]+)/)?.[1] ?? t.match(/[?&]id=([\w-]+)/)?.[1] ?? t;
  return /^[\w-]{10,}$/.test(id) ? id : "";
}

async function falha(r: Response, onde: string): Promise<Error> {
  if (r.status === 401) {
    sairDoGoogle();
    return new Error("O acesso ao Google venceu. Entre de novo.");
  }
  const corpo = await r.json().catch(() => null);
  const motivo = corpo?.error?.message;
  return new Error(`${onde}: ${typeof motivo === "string" ? motivo : `erro ${r.status}`}`);
}

export async function listarVideos(token: string, pasta: string): Promise<VideoDrive[]> {
  const q = new URLSearchParams({
    q: `'${pasta}' in parents and mimeType contains 'video/' and trashed = false`,
    fields: "files(id,name,size,mimeType)",
    orderBy: "modifiedTime desc",
    pageSize: "100",
    supportsAllDrives: "true",
    includeItemsFromAllDrives: "true",
  });
  const r = await fetch(`${API}/drive/v3/files?${q}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw await falha(r, "Drive");
  const { files } = (await r.json()) as { files?: (Omit<VideoDrive, "size"> & { size?: string })[] };
  return (files ?? []).map((f) => ({ ...f, size: Number(f.size) || 0 })).filter((f) => f.size > 0);
}

/* ---------- YouTube ---------- */

/** Mensagem do primeiro problema, ou "" se está tudo certo. `quando` vem do campo datetime-local. */
export function validar(d: Dados, agora = Date.now()): string {
  const titulo = d.titulo.trim();
  if (!titulo) return "Escreva o título.";
  if (titulo.length > 100) return "O título passa de 100 caracteres.";
  if (/[<>]/.test(titulo + d.descricao)) return "O YouTube não aceita os sinais < e >.";
  if (new TextEncoder().encode(d.descricao).length > 5000) return "A descrição passa do limite de 5000 bytes.";
  const data = new Date(d.quando).getTime();
  if (Number.isNaN(data)) return "Escolha a data e a hora.";
  if (data < agora + ANTECEDENCIA_MIN * 60_000) return `Agende com pelo menos ${ANTECEDENCIA_MIN} minutos de antecedência.`;
  return "";
}

export function corpoDoVideo(d: Dados) {
  return {
    snippet: { title: d.titulo.trim(), description: d.descricao },
    // publishAt só vale com o vídeo privado
    status: { privacyStatus: "private", publishAt: new Date(d.quando).toISOString(), selfDeclaredMadeForKids: d.infantil },
  };
}

/** Próximo byte a enviar, pelo cabeçalho Range ("bytes=0-123") de uma resposta 308. */
export function proximoByte(range: string | null): number {
  const fim = range?.match(/-(\d+)$/)?.[1];
  return fim ? Number(fim) + 1 : 0;
}

export type Enviado = { id: string; publishAt: string };

export async function enviar(
  token: string,
  video: VideoDrive,
  dados: Dados,
  progresso: (fracao: number) => void,
): Promise<Enviado> {
  const auth = { Authorization: `Bearer ${token}` };
  const inicio = await fetch(`${API}/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status`, {
    method: "POST",
    headers: {
      ...auth,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Length": String(video.size),
      "X-Upload-Content-Type": video.mimeType,
    },
    body: JSON.stringify(corpoDoVideo(dados)),
  });
  if (!inicio.ok) throw await falha(inicio, "YouTube");
  const sessao = inicio.headers.get("Location");
  if (!sessao?.startsWith(`${API}/`)) throw new Error("O YouTube não abriu a sessão de envio.");

  let pos = 0;
  let erros = 0;
  let conferir = false;
  for (;;) {
    let r: Response;
    try {
      if (conferir) {
        // depois de uma falha, pergunta ao YouTube até onde chegou
        r = await fetch(sessao, { method: "PUT", headers: { ...auth, "Content-Range": `bytes */${video.size}` } });
      } else {
        const fim = Math.min(pos + PEDACO, video.size) - 1;
        const parte = await fetch(`${API}/drive/v3/files/${video.id}?alt=media&supportsAllDrives=true`, {
          headers: { ...auth, Range: `bytes=${pos}-${fim}` },
        });
        if (parte.status !== 206 && !(parte.status === 200 && video.size <= PEDACO)) throw await falha(parte, "Drive");
        r = await fetch(sessao, {
          method: "PUT",
          headers: { ...auth, "Content-Range": `bytes ${pos}-${fim}/${video.size}` },
          body: await parte.blob(),
        });
      }
      if (r.status >= 500) throw new Error(`YouTube: erro ${r.status}`);
    } catch (e) {
      if (++erros > 4) throw e instanceof TypeError ? new Error("A conexão caiu durante o envio.") : e;
      await new Promise((ok) => setTimeout(ok, 1000 * 2 ** erros));
      conferir = true;
      continue;
    }

    if (r.status === 308) {
      const novo = proximoByte(r.headers.get("Range"));
      if (novo > pos) erros = 0;
      else if (!conferir && ++erros > 4) throw new Error("O envio parou de avançar.");
      pos = novo;
      conferir = false;
      progresso(pos / video.size);
      continue;
    }
    if (!r.ok) throw await falha(r, "YouTube");
    const feito = await r.json();
    progresso(1);
    return { id: String(feito.id), publishAt: String(feito.status?.publishAt ?? "") };
  }
}
