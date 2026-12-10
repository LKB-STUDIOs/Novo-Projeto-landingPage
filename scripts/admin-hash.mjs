// Gera VITE_ADMIN_USERS: npm run admin:hash -- email1:senha1 email2:senha2 ...
import { pbkdf2Sync, randomBytes } from "node:crypto";

const contas = process.argv.slice(2).map((p) => {
  const i = p.indexOf(":");
  const email = p.slice(0, i).trim().toLowerCase();
  const senha = p.slice(i + 1);
  if (i < 1 || senha.length < 8) {
    console.error("Uso: npm run admin:hash -- email:senha [email:senha ...]  (senha com 8+ caracteres)");
    process.exit(1);
  }
  const sal = randomBytes(16).toString("hex");
  return { email, sal, hash: pbkdf2Sync(senha, Buffer.from(sal, "hex"), 310_000, 32, "sha256").toString("hex") };
});
if (!contas.length) { console.error("Informe ao menos uma conta email:senha"); process.exit(1); }
console.log(`VITE_ADMIN_USERS=${JSON.stringify(contas)}`);
