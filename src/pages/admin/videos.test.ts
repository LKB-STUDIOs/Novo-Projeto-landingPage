import { afterEach, describe, expect, it, vi } from "vitest";
import { PEDACO, corpoDoVideo, enviar, idDaPasta, lerRetorno, proximoByte, urlLogin, validar, type Dados } from "./videos";

const agora = new Date("2026-12-23T12:00:00").getTime();
const dados: Dados = { titulo: " Meu vídeo ", descricao: "oi", quando: "2026-12-24T18:00", infantil: false };

describe("validar", () => {
  it("aceita um envio completo", () => expect(validar(dados, agora)).toBe(""));
  it("barra título vazio, longo ou com < >", () => {
    expect(validar({ ...dados, titulo: "  " }, agora)).toBeTruthy();
    expect(validar({ ...dados, titulo: "a".repeat(101) }, agora)).toBeTruthy();
    expect(validar({ ...dados, titulo: "a<b" }, agora)).toBeTruthy();
  });
  it("barra data vazia, passada ou em cima da hora", () => {
    for (const quando of ["", "2026-12-22T10:00", "2026-12-23T12:05"]) expect(validar({ ...dados, quando }, agora)).toBeTruthy();
  });
});

it("monta o vídeo privado com a data de publicação", () => {
  const c = corpoDoVideo(dados);
  expect(c.snippet.title).toBe("Meu vídeo");
  expect(c.status.privacyStatus).toBe("private");
  expect(c.status.publishAt).toBe(new Date("2026-12-24T18:00").toISOString());
});

it("lê o ID da pasta e recusa texto que quebraria a busca", () => {
  expect(idDaPasta("https://drive.google.com/drive/folders/1AbC_def-GHIjk?usp=sharing")).toBe("1AbC_def-GHIjk");
  expect(idDaPasta("1AbC_def-GHIjk")).toBe("1AbC_def-GHIjk");
  expect(idDaPasta("x' or name contains 'a")).toBe("");
});

it("só aceita o retorno do login com o mesmo state", () => {
  expect(lerRetorno("#access_token=t&expires_in=3600&state=abc", "abc")?.token).toBe("t");
  expect(lerRetorno("#access_token=t&expires_in=3600&state=outro", "abc")).toBeNull();
  expect(lerRetorno("#access_token=t&expires_in=3600", null)).toBeNull();
  expect(urlLogin("id", "http://localhost/admin/videos", "abc")).toContain("response_type=token");
});

it("lê o próximo byte do cabeçalho Range", () => {
  expect(proximoByte("bytes=0-99")).toBe(100);
  expect(proximoByte(null)).toBe(0);
});

describe("enviar", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("envia em pedaços e continua de onde o YouTube parou", async () => {
    const tamanho = PEDACO + 10;
    const enviados: string[] = [];
    const sessao = "https://www.googleapis.com/upload/sessao";
    vi.stubGlobal("fetch", async (url: string, op: RequestInit = {}) => {
      const h = (op.headers ?? {}) as Record<string, string>;
      if (op.method === "POST") return new Response(null, { status: 200, headers: { Location: sessao } });
      if (url.includes("alt=media")) return new Response("x", { status: 206 });
      enviados.push(h["Content-Range"]!);
      return enviados.length === 1
        ? new Response(null, { status: 308, headers: { Range: `bytes=0-${PEDACO - 1}` } })
        : Response.json({ id: "abc", status: { publishAt: "2026-12-24T21:00:00Z" } });
    });
    const passos: number[] = [];
    const r = await enviar("t", { id: "v", name: "a.mp4", size: tamanho, mimeType: "video/mp4" }, dados, (p) => passos.push(p));
    expect(r).toEqual({ id: "abc", publishAt: "2026-12-24T21:00:00Z" });
    expect(enviados).toEqual([`bytes 0-${PEDACO - 1}/${tamanho}`, `bytes ${PEDACO}-${tamanho - 1}/${tamanho}`]);
    expect(passos.at(-1)).toBe(1);
  });

  it("mostra o motivo quando o YouTube recusa", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ error: { message: "quotaExceeded" } }, { status: 403 }));
    await expect(enviar("t", { id: "v", name: "a", size: 1, mimeType: "video/mp4" }, dados, () => {})).rejects.toThrow("quotaExceeded");
  });
});
