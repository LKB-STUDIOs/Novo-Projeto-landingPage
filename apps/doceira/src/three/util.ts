import * as THREE from "three";

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** progresso linear de 0 a 1 entre a e b */
export const lin = (a: number, b: number, x: number) => clamp((x - a) / (b - a));
/** smoothstep entre a e b */
export const ss = (a: number, b: number, x: number) => {
  const t = lin(a, b, x);
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function semente(n: number) {
  let s = n >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function textura(
  w: number,
  h: number,
  desenhar: (c: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const c = cv.getContext("2d")!;
  desenhar(c, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** etiqueta de embalagem (saco de farinha, lata de fermento…) */
export function etiqueta(texto: string, fundo: string, cor: string, detalhe: string) {
  return textura(256, 384, (c, w, h) => {
    c.fillStyle = fundo;
    c.fillRect(0, 0, w, h);
    c.fillStyle = detalhe;
    c.fillRect(0, h * 0.62, w, h * 0.38);
    c.beginPath();
    c.arc(w / 2, h * 0.34, 78, 0, Math.PI * 2);
    c.fillStyle = "rgba(255,255,255,.85)";
    c.fill();
    c.fillStyle = cor;
    c.textAlign = "center";
    c.font = "italic 700 44px Georgia, 'Times New Roman', serif";
    c.fillText(texto, w / 2, h * 0.36);
    c.font = "600 20px Georgia, serif";
    c.fillText("Doceira Jefranciele", w / 2, h * 0.78);
    c.font = "18px Georgia, serif";
    c.fillText("artesanal", w / 2, h * 0.86);
  });
}

export function disposeTudo(raiz: THREE.Object3D) {
  raiz.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else mat?.dispose();
  });
}
