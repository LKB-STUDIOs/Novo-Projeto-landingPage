/** Formas que as partículas assumem (coordenadas aproximadas entre -1 e 1). */

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/*
 * Holograma da logo: o cubo LBK em partículas. Arestas marcadas, faces translúcidas,
 * circuitos com os "pinos" nas pontas e as letras L (frente), K (direita) e B (topo),
 * na mesma disposição da logo. Com o grupo girado ~45° e inclinado, fica na pose isométrica dela.
 */
const LADO = 0.72;
type Face = (u: number, v: number, d?: number) => [number, number, number];
const FRENTE: Face = (u, v, d = 0) => [u * LADO, v * LADO, LADO + d];
const DIREITA: Face = (u, v, d = 0) => [LADO + d, v * LADO, -u * LADO];
const TOPO: Face = (u, v, d = 0) => [u * LADO, LADO + d, -v * LADO];
const FACES_TODAS: Face[] = [
  FRENTE, DIREITA, TOPO,
  (u, v) => [u * LADO, v * LADO, -LADO],
  (u, v) => [-LADO, v * LADO, u * LADO],
  (u, v) => [u * LADO, -LADO, v * LADO],
];

/** Pixels preenchidos de uma letra desenhada num canvas, em coordenadas de -1 a 1 (v para cima). */
function pixelsDaLetra(letra: string): [number, number][] {
  const T = 128;
  const c = typeof document !== "undefined" ? document.createElement("canvas") : null;
  const ctx = c?.getContext("2d", { willReadFrequently: true });
  if (!c || !ctx) return [];
  c.width = c.height = T;
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '900 104px "Archivo Variable", "Archivo", "Arial Black", Arial, sans-serif';
  ctx.fillText(letra, T / 2, T / 2 + 4);
  // contorno grosso por cima do preenchimento: letras com traço mais largo
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 12;
  ctx.lineJoin = "round";
  ctx.strokeText(letra, T / 2, T / 2 + 4);
  const dados = ctx.getImageData(0, 0, T, T).data;
  const px: [number, number][] = [];
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) if (dados[(y * T + x) * 4 + 3]! > 140) px.push([(x / T) * 2 - 1, 1 - (y / T) * 2]);
  return px;
}

function letra(ch: string, face: Face, qtd: number, out: number[]) {
  const px = pixelsDaLetra(ch);
  for (let i = 0; i < qtd; i++) {
    if (!px.length) { out.push(...face(rand(-0.4, 0.4), rand(-0.4, 0.4), 0.01)); continue; }
    const [u, v] = px[Math.floor(Math.random() * px.length)]!;
    out.push(...face(u * 0.86, v * 0.86, 0.012));
  }
}

function linha(face: Face, pts: [number, number][], qtd: number, out: number[]) {
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    seg.push(total);
  }
  for (let k = 0; k < qtd; k++) {
    const alvo = Math.random() * total;
    const i = seg.findIndex((s) => s >= alvo);
    const ini = i === 0 ? 0 : seg[i - 1]!;
    const t = (alvo - ini) / (seg[i]! - ini || 1);
    const a = pts[i]!, b = pts[i + 1]!;
    out.push(...face(a[0] + (b[0] - a[0]) * t + rand(-0.035, 0.035), a[1] + (b[1] - a[1]) * t + rand(-0.035, 0.035), 0.008));
  }
}

function pino(face: Face, u: number, v: number, qtd: number, out: number[]) {
  for (let k = 0; k < qtd; k++) {
    const r = Math.sqrt(Math.random()) * 0.095;
    const a = Math.random() * Math.PI * 2;
    out.push(...face(u + Math.cos(a) * r, v + Math.sin(a) * r, 0.01));
  }
}

// circuitos de cada face: [face, trilha, ponta com pino]
const CIRCUITOS: [Face, [number, number][], [number, number]][] = [
  [FRENTE, [[-0.82, 0.55], [-0.82, -0.5], [-0.5, -0.8]], [-0.5, -0.8]],
  [FRENTE, [[-0.35, 0.82], [0.62, 0.5], [0.62, -0.35]], [-0.35, 0.82]],
  [DIREITA, [[0.82, -0.45], [0.82, 0.6], [0.45, 0.82]], [0.45, 0.82]],
  [DIREITA, [[-0.78, 0.15], [-0.78, -0.78], [0.05, -0.82]], [0.05, -0.82]],
  [TOPO, [[-0.82, 0.3], [-0.35, 0.82], [0.5, 0.82]], [-0.82, 0.3]],
  [TOPO, [[0.82, -0.3], [0.35, -0.82], [-0.5, -0.82]], [-0.5, -0.82]],
];

function cuboLogo(n: number): number[] {
  const p: number[] = [];
  arestas(-LADO, -LADO, -LADO, LADO, LADO, LADO, Math.floor(n * 0.24), p, 0.03);
  const faces = Math.floor(n * 0.05);
  for (let i = 0; i < faces; i++) p.push(...FACES_TODAS[i % 6]!(rand(-1, 1), rand(-1, 1)));
  const porTrilha = Math.floor((n * 0.09) / CIRCUITOS.length);
  const porPino = Math.floor((n * 0.04) / CIRCUITOS.length);
  for (const [face, trilha, [u, v]] of CIRCUITOS) {
    linha(face, trilha, porTrilha, p);
    pino(face, u, v, porPino, p);
  }
  const resto = n - p.length / 3;
  const cada = Math.floor(resto / 3);
  letra("L", FRENTE, cada, p);
  letra("K", DIREITA, cada, p);
  letra("B", TOPO, resto - cada * 2, p);
  return p;
}

function onda(n: number): number[] {
  const p: number[] = [];
  const lado = Math.ceil(Math.sqrt(n));
  for (let i = 0; i < n; i++) {
    const x = ((i % lado) / (lado - 1)) * 2 - 1;
    const z = (Math.floor(i / lado) / (lado - 1)) * 2 - 1;
    p.push(x * 2.2, Math.sin(x * 5) * 0.22 + Math.cos(z * 4) * 0.22 - 0.2, z * 2.2);
  }
  return p;
}

function arestas(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, qtd: number, out: number[], espessura = 0) {
  const e = [
    [x0, y0, z0, x1, y0, z0], [x0, y1, z0, x1, y1, z0], [x0, y0, z1, x1, y0, z1], [x0, y1, z1, x1, y1, z1],
    [x0, y0, z0, x0, y1, z0], [x1, y0, z0, x1, y1, z0], [x0, y0, z1, x0, y1, z1], [x1, y0, z1, x1, y1, z1],
    [x0, y0, z0, x0, y0, z1], [x1, y0, z0, x1, y0, z1], [x0, y1, z0, x0, y1, z1], [x1, y1, z0, x1, y1, z1],
  ];
  for (let i = 0; i < qtd; i++) {
    const s = e[i % 12]!;
    const t = Math.random();
    // espessura > 0 espalha os pontos num tubo em volta da aresta, deixando o traço mais largo
    const j = () => (espessura ? rand(-espessura, espessura) : 0);
    out.push(s[0]! + (s[3]! - s[0]!) * t + j(), s[1]! + (s[4]! - s[1]!) * t + j(), s[2]! + (s[5]! - s[2]!) * t + j());
  }
}

function barras(n: number): number[] {
  const p: number[] = [];
  const h = [0.5, 0.9, 0.65, 1.3, 0.8, 1.6, 1.1, 1.9];
  const por = Math.floor(n / h.length);
  h.forEach((v, i) => {
    const x = -1.5 + i * 0.4;
    arestas(x, -0.95, -0.15, x + 0.26, -0.95 + v, 0.15, i === h.length - 1 ? n - por * i : por, p);
  });
  return p;
}

function casa(n: number): number[] {
  const p: number[] = [];
  arestas(-0.8, -0.9, -0.6, 0.8, 0.2, 0.6, Math.floor(n * 0.5), p);
  const telhado = [
    [-0.95, 0.2, -0.6, 0, 0.95, -0.6], [0.95, 0.2, -0.6, 0, 0.95, -0.6],
    [-0.95, 0.2, 0.6, 0, 0.95, 0.6], [0.95, 0.2, 0.6, 0, 0.95, 0.6],
    [0, 0.95, -0.6, 0, 0.95, 0.6], [-0.95, 0.2, -0.6, -0.95, 0.2, 0.6], [0.95, 0.2, -0.6, 0.95, 0.2, 0.6],
  ];
  const qt = Math.floor(n * 0.3);
  for (let i = 0; i < qt; i++) {
    const s = telhado[i % telhado.length]!;
    const t = Math.random();
    p.push(s[0]! + (s[3]! - s[0]!) * t, s[1]! + (s[4]! - s[1]!) * t, s[2]! + (s[5]! - s[2]!) * t);
  }
  const resto = n - p.length / 3;
  const a = Math.floor(resto * 0.35);
  const b = Math.floor(resto * 0.3);
  arestas(-0.15, -0.9, 0.6, 0.15, -0.35, 0.6, a, p);
  arestas(0.35, -0.3, 0.6, 0.6, -0.05, 0.6, b, p);
  for (let i = 0; i < resto - a - b; i++) p.push(rand(-1.4, 1.4), -0.9, rand(-1.1, 1.1));
  return p;
}

function anel(n: number): number[] {
  const p: number[] = [];
  for (let i = 0; i < n; i++) {
    const u = rand(0, Math.PI * 2);
    const v = rand(0, Math.PI * 2);
    const R = 1.15, r = 0.3;
    p.push((R + r * Math.cos(v)) * Math.cos(u), r * Math.sin(v), (R + r * Math.cos(v)) * Math.sin(u));
  }
  return p;
}

/** Embaralha de 3 em 3 para cada partícula viajar até um ponto aleatório da próxima forma. */
function embaralhar(arr: number[]): number[] {
  for (let i = arr.length / 3 - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    for (let k = 0; k < 3; k++) {
      const t = arr[i * 3 + k]!;
      arr[i * 3 + k] = arr[j * 3 + k]!;
      arr[j * 3 + k] = t;
    }
  }
  return arr;
}

export function gerarFormas(n: number): Float32Array[] {
  return [cuboLogo(n), embaralhar(onda(n)), embaralhar(barras(n)), embaralhar(casa(n)), embaralhar(anel(n))].map(
    (f) => new Float32Array(f),
  );
}
