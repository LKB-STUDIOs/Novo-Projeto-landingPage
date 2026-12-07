import { describe, expect, it } from "vitest";
import { PQC } from "./pqc";

describe("selo pós-quântico", () => {
  it("só pode ser ligado com o registro da verificação", () => {
    if (!PQC.ativo) return;
    expect(PQC.grupo, "grupo negociado").toMatch(/MLKEM/);
    expect(PQC.host, "endereço verificado").not.toBe("");
    expect(PQC.verificadoEm, "data da verificação (AAAA-MM-DD)").toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Date.parse(PQC.verificadoEm)).toBeLessThanOrEqual(Date.now());
  });
});
