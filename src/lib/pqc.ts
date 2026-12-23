/**
 * Selo "pós-quântico" do site (padrão LBK-PQC).
 *
 * Só ligue depois de VERIFICAR que a hospedagem negocia a troca de chaves híbrida com o navegador:
 * Chrome → F12 → Privacy and security (Security) → Connection → troca de chaves = X25519MLKEM768.
 * Ao ligar, preencha onde e quando foi verificado: o teste src/lib/pqc.test.ts não deixa o selo
 * ir ao ar sem esse registro. Ao trocar de hospedagem (ex.: domínio próprio), verifique de novo.
 */
export const PQC = {
  // desligado na troca para o serviço "apice": verificar o endereço novo antes de religar
  ativo: false,
  /** grupo de troca de chaves visto no navegador */
  grupo: "X25519MLKEM768",
  /** endereço testado, ex.: "lbk-studio.onrender.com" */
  host: "lbk-studio.onrender.com",
  /** data da verificação, AAAA-MM-DD */
  verificadoEm: "2026-12-07",
} as const;
