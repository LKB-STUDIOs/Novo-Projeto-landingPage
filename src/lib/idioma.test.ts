import { describe, expect, it } from "vitest";
import { detectarIdioma } from "./idioma";

describe("idioma", () => {
  it("respeita a escolha salva", () => {
    expect(detectarIdioma("es", ["en-US"])).toBe("es");
  });
  it("sem escolha, segue o navegador", () => {
    expect(detectarIdioma(null, ["fr-FR", "en-GB"])).toBe("en");
    expect(detectarIdioma(null, ["es-AR"])).toBe("es");
  });
  it("cai no português", () => {
    expect(detectarIdioma("xx", ["de-DE"])).toBe("pt");
    expect(detectarIdioma(null, [])).toBe("pt");
  });
});
