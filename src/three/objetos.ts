import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/*
 * Objetos que flutuam pela página, desenhados só com as arestas (estilo holograma).
 * Todos remetem ao que a LBK System faz: indústria (engrenagem, porca, chave) e
 * tecnologia (chip, servidor, monitor, banco de dados, código).
 */

const juntar = (partes: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(partes.map((p) => p.toNonIndexed()), false)!;
  g.computeBoundingSphere();
  return g;
};
const extrudar = (forma: THREE.Shape, prof = 0.14) =>
  new THREE.ExtrudeGeometry(forma, { depth: prof, bevelEnabled: false, curveSegments: 18 }).center();
const caixa = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** Engrenagem com dentes e furo no meio. */
function engrenagem(raio = 0.55, dentes = 10) {
  const f = new THREE.Shape();
  const ri = raio * 0.78;
  for (let i = 0; i < dentes; i++) {
    const a = (i / dentes) * Math.PI * 2;
    const passo = (Math.PI * 2) / dentes;
    const pontos: [number, number][] = [
      [ri, a], [raio, a + passo * 0.12], [raio, a + passo * 0.42], [ri, a + passo * 0.55],
    ];
    pontos.forEach(([r, ang], k) => {
      const x = Math.cos(ang) * r, y = Math.sin(ang) * r;
      if (i === 0 && k === 0) f.moveTo(x, y);
      else f.lineTo(x, y);
    });
  }
  f.closePath();
  const furo = new THREE.Path();
  furo.absarc(0, 0, raio * 0.3, 0, Math.PI * 2, true);
  f.holes.push(furo);
  return extrudar(f, 0.16);
}

/** Porca sextavada. */
function porca(raio = 0.42) {
  const f = new THREE.Shape();
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    if (i === 0) f.moveTo(Math.cos(a) * raio, Math.sin(a) * raio);
    else f.lineTo(Math.cos(a) * raio, Math.sin(a) * raio);
  }
  const furo = new THREE.Path();
  furo.absarc(0, 0, raio * 0.45, 0, Math.PI * 2, true);
  f.holes.push(furo);
  return extrudar(f, 0.22);
}

/** Chave de boca. */
function chave() {
  const f = new THREE.Shape();
  f.moveTo(-0.07, -0.55);
  f.lineTo(0.07, -0.55);
  f.lineTo(0.07, 0.28);
  f.lineTo(0.2, 0.36);
  f.lineTo(0.2, 0.6);
  f.lineTo(0.08, 0.6);
  f.lineTo(0.08, 0.44);
  f.lineTo(-0.08, 0.44);
  f.lineTo(-0.08, 0.6);
  f.lineTo(-0.2, 0.6);
  f.lineTo(-0.2, 0.36);
  f.lineTo(-0.07, 0.28);
  f.closePath();
  return extrudar(f, 0.06);
}

/** Processador: placa com pinos nos quatro lados. */
function chip() {
  const partes = [caixa(0.7, 0.7, 0.08), caixa(0.36, 0.36, 0.12)];
  for (let i = 0; i < 5; i++) {
    const t = -0.24 + i * 0.12;
    partes.push(caixa(0.05, 0.16, 0.03, t, 0.43, 0), caixa(0.05, 0.16, 0.03, t, -0.43, 0));
    partes.push(caixa(0.16, 0.05, 0.03, 0.43, t, 0), caixa(0.16, 0.05, 0.03, -0.43, t, 0));
  }
  return juntar(partes);
}

/** Servidor: três gavetas empilhadas. */
function servidor() {
  const partes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const y = -0.3 + i * 0.3;
    partes.push(caixa(0.8, 0.24, 0.5, 0, y, 0), caixa(0.08, 0.06, 0.02, 0.28, y, 0.26));
  }
  return juntar(partes);
}

/** Monitor com suporte. */
function monitor() {
  return juntar([caixa(1, 0.62, 0.05, 0, 0.18, 0), caixa(0.86, 0.48, 0.02, 0, 0.18, 0.03), caixa(0.08, 0.3, 0.05, 0, -0.27, 0), caixa(0.44, 0.04, 0.24, 0, -0.43, 0)]);
}

/** Banco de dados: três discos empilhados. */
function bancoDeDados() {
  const partes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) partes.push(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 20).translate(0, -0.26 + i * 0.26, 0));
  return juntar(partes);
}

/** Símbolo de código: < / > */
function codigo() {
  const seta = (dir: 1 | -1) => {
    const f = new THREE.Shape();
    f.moveTo(0.18 * dir, 0.32);
    f.lineTo(0.28 * dir, 0.24);
    f.lineTo(0.06 * dir, 0);
    f.lineTo(0.28 * dir, -0.24);
    f.lineTo(0.18 * dir, -0.32);
    f.lineTo(-0.06 * dir, 0);
    f.closePath();
    return new THREE.ExtrudeGeometry(f, { depth: 0.1, bevelEnabled: false });
  };
  const barra = new THREE.Shape();
  barra.moveTo(0.06, 0.36);
  barra.lineTo(0.14, 0.36);
  barra.lineTo(-0.06, -0.36);
  barra.lineTo(-0.14, -0.36);
  barra.closePath();
  return juntar([
    seta(1).translate(-0.3, 0, 0),
    seta(-1).translate(0.3, 0, 0),
    new THREE.ExtrudeGeometry(barra, { depth: 0.1, bevelEnabled: false }),
  ]).center();
}

/** [geometria, cor, posição, gira como engrenagem?] de cada objeto flutuante. */
export function objetosFlutuantes(): [THREE.BufferGeometry, number, [number, number, number], boolean?][] {
  return [
    [engrenagem(), 0x38c8f5, [-4.2, 2.2, -4], true],
    [chip(), 0x8fe6ff, [4.5, -2.4, -3]],
    [codigo(), 0x5aa9ff, [-3.6, -3.2, -7]],
    [porca(), 0x2f7be6, [3.4, 3.4, -9], true],
    [servidor(), 0x8fb4ff, [-5.5, 0.4, -12]],
    [engrenagem(0.9, 14), 0x2f7be6, [6, 1, -16], true],
    [monitor(), 0x38c8f5, [-2.5, 4.2, -18]],
    [bancoDeDados(), 0x8fe6ff, [2.2, -4.5, -22]],
    [chave(), 0x5aa9ff, [-6.5, -2.2, -26]],
  ];
}
