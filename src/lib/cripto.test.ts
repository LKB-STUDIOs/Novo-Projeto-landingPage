/**
 * Padrão LBK-PQC (PRD de criptografia pós-quântica): nenhum algoritmo assimétrico clássico
 * (RSA/ECC) nem hash fraco fixo no código do site e dos microsites.
 *
 * O site não precisa de criptografia própria: o TLS fica na hospedagem e o navegador negocia
 * a troca de chaves híbrida sozinho. Se um dia o código precisar de criptografia, ela entra por
 * configuração e com algoritmos resistentes a ataque quântico; este teste barra o resto no build.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = join(__dirname, "..", "..");
const PASTAS = ["src", "public", "servidor", ...readdirSync(join(RAIZ, "apps")).flatMap((a) => [`apps/${a}/src`, `apps/${a}/public`])];
const EXTENSOES = /\.(ts|tsx|js|mjs|jsx|html)$/;
const IGNORAR = /node_modules|\/draco\/|\.min\.js$|cripto\.test\.ts$/;

/** Padrões proibidos e o motivo (mostrado quando o teste falha). */
const PROIBIDOS: [RegExp, string][] = [
  [/\b(RS|PS|ES)(256|384|512)\b/, "token JWT assinado com RSA/ECC: use sessão opaca ou HMAC-SHA256 (RF05)"],
  [/\bRSA-(OAEP|PSS)\b|RSASSA-PKCS1|\bRSA_PKCS/, "RSA fixo no código: quebrável por computador quântico"],
  [/\bECDSA\b|\bECDH\b|\bP-(256|384|521)\b|secp(256|384|521)[rk]1/, "curva elíptica fixa no código: quebrável por computador quântico"],
  [/generateKeyPair(Sync)?\s*\(|createSign\s*\(|createVerify\s*\(/, "par de chaves assimétricas criado na aplicação"],
  [/from\s+["'](jsonwebtoken|jose|node-rsa|elliptic|jsrsasign)["']|require\(["'](jsonwebtoken|jose|node-rsa|elliptic|jsrsasign)["']\)/, "biblioteca de criptografia assimétrica clássica"],
  [/["'`](MD5|md5|SHA-1|SHA1|sha1)["'`]/, "hash fraco: use SHA-256 ou melhor (senhas: Argon2id no servidor)"],
];

function arquivos(dir: string): string[] {
  let st;
  try {
    st = statSync(dir);
  } catch {
    return [];
  }
  if (!st.isDirectory()) return [dir];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (IGNORAR.test(p)) return [];
    return statSync(p).isDirectory() ? arquivos(p) : EXTENSOES.test(p) ? [p] : [];
  });
}

describe("padrão LBK-PQC", () => {
  it("não tem criptografia assimétrica clássica nem hash fraco no código", () => {
    const achados: string[] = [];
    for (const pasta of PASTAS) {
      for (const arq of arquivos(join(RAIZ, pasta))) {
        readFileSync(arq, "utf8").split("\n").forEach((linha, i) => {
          for (const [re, motivo] of PROIBIDOS) {
            if (re.test(linha)) achados.push(`${relative(RAIZ, arq)}:${i + 1} — ${motivo}`);
          }
        });
      }
    }
    expect(achados, achados.join("\n")).toEqual([]);
  });

  it("o próprio teste reconhece o que deve barrar", () => {
    const amostras = ['alg: "RS256"', 'import jwt from "jsonwebtoken"', 'namedCurve: "P-256"', 'hash: "SHA-1"'];
    for (const a of amostras) expect(PROIBIDOS.some(([re]) => re.test(a)), a).toBe(true);
    expect(PROIBIDOS.some(([re]) => re.test('crypto.subtle.digest("SHA-256", dados)'))).toBe(false);
  });
});
