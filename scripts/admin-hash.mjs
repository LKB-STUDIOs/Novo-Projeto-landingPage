// Gera as variáveis do administrador: node scripts/admin-hash.mjs <email> <senha>
import { pbkdf2Sync, randomBytes } from "node:crypto";

const [email, senha] = process.argv.slice(2);
if (!email || !senha || senha.length < 12) {
  console.error("Uso: npm run admin:hash -- <email> <senha com 12+ caracteres>");
  process.exit(1);
}
const sal = randomBytes(16).toString("hex");
const hash = pbkdf2Sync(senha, Buffer.from(sal, "hex"), 310_000, 32, "sha256").toString("hex");
console.log(`VITE_ADMIN_EMAIL=${email.trim().toLowerCase()}\nVITE_ADMIN_SAL=${sal}\nVITE_ADMIN_HASH=${hash}`);
