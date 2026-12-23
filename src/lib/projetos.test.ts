import { describe, expect, it } from "vitest";
import { PROJETOS } from "./projetos";
import { projetosEm } from "./projetos.i18n";

describe("projetos traduzidos", () => {
  it.each(["en", "es"] as const)("todos os projetos têm texto em %s", (idioma) => {
    projetosEm(idioma).forEach((p, i) => {
      expect(p.descricao, p.id).not.toBe(PROJETOS[i]!.descricao);
      expect(p.chips.length, p.id).toBe(PROJETOS[i]!.chips.length);
    });
  });
});
