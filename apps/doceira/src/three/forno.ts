import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { clamp, disposeTudo, etiqueta, lin, mix, semente, ss, textura } from "./util";

/**
 * Cena 3D guiada pela rolagem: um bolo feito do zero.
 * Tudo é função do progresso `p` (0 a 1): não há física nem tempo, então dá para rolar
 * para frente e para trás sem erro. Só o brilho final usa o relógio.
 *
 * Estações no balcão (eixo X): tigela em 0, forma em 3,4, forno em OX, mesa do bolo em OX/z=3,2.
 */

export type Forno = {
  /** progresso alvo (0 a 1); a cena suaviza até chegar nele */
  setProgress(p: number, imediato?: boolean): void;
  setAtivo(v: boolean): void;
  resize(): void;
  dispose(): void;
};

const OX = 9.5; // posição X do forno e da mesa do bolo
const PAN_X = 3.4;
const STAND_Z = 3.2;
const STAND_TOP = 0.8;

type V3 = [number, number, number];
const CAMERA: { p: number; pos: V3; tgt: V3 }[] = [
  { p: 0.0, pos: [0, 4.7, 8.8], tgt: [0, 1.5, 0] },
  { p: 0.12, pos: [0, 4.8, 8.6], tgt: [0, 1.8, 0] },
  { p: 0.44, pos: [0, 4.6, 7.6], tgt: [0, 1.4, 0] },
  { p: 0.545, pos: [0.3, 4.3, 6.8], tgt: [0.2, 1.0, 0] },
  { p: 0.585, pos: [1.9, 3.7, 9.8], tgt: [1.9, 1.5, 0] },
  { p: 0.63, pos: [3.4, 3.1, 7.4], tgt: [3.4, 0.9, 0] },
  { p: 0.665, pos: [7.0, 3.5, 9.2], tgt: [7.6, 1.5, 1.2] },
  { p: 0.7, pos: [OX, 2.7, 7.8], tgt: [OX, 1.5, 0.6] },
  { p: 0.73, pos: [OX, 2.4, 3.3], tgt: [OX, 1.5, -0.3] },
  { p: 0.755, pos: [OX, 2.55, 1.95], tgt: [OX, 1.55, -0.3] },
  { p: 0.8, pos: [OX - 0.3, 2.6, 1.8], tgt: [OX, 1.65, -0.3] },
  { p: 0.815, pos: [OX - 0.3, 2.6, 1.9], tgt: [OX, 1.65, -0.3] },
  { p: 0.845, pos: [OX, 2.9, 8.0], tgt: [OX, 1.3, 2.4] },
  { p: 0.9, pos: [OX, 3.2, 7.9], tgt: [OX, 1.35, 3.2] },
  { p: 0.97, pos: [OX + 0.4, 3.2, 7.5], tgt: [OX, 1.75, 3.2] },
  { p: 1.0, pos: [OX + 1.7, 3.3, 7.7], tgt: [OX, 1.9, 3.2] },
];

const catmull = (p0: number, p1: number, p2: number, p3: number, t: number) =>
  0.5 *
  (2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);

function camera(p: number, pos: THREE.Vector3, tgt: THREE.Vector3) {
  let i = 0;
  while (i < CAMERA.length - 2 && p > CAMERA[i + 1].p) i++;
  const a = CAMERA[i];
  const b = CAMERA[i + 1];
  const k0 = CAMERA[Math.max(0, i - 1)];
  const k3 = CAMERA[Math.min(CAMERA.length - 1, i + 2)];
  const t = clamp((p - a.p) / (b.p - a.p));
  const f = (k: "pos" | "tgt", j: 0 | 1 | 2) => catmull(k0[k][j], a[k][j], b[k][j], k3[k][j], t);
  pos.set(f("pos", 0), f("pos", 1), f("pos", 2));
  tgt.set(f("tgt", 0), f("tgt", 1), f("tgt", 2));
}

/* ------------------------------------------------------------------ */

export function criarForno(host: HTMLElement, reduzirMovimento: boolean): Forno {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.appendChild(renderer.domElement);

  const FUNDO = new THREE.Color("#f9e1e4");
  const scene = new THREE.Scene();
  scene.background = FUNDO;
  scene.fog = new THREE.Fog(FUNDO, 22, 46);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.55;

  const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 80);

  scene.add(new THREE.HemisphereLight(0xfff3ec, 0xf0c4cc, 0.85));
  const sol = new THREE.DirectionalLight(0xfff0e0, 2.3);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.camera.left = -7;
  sol.shadow.camera.right = 7;
  sol.shadow.camera.top = 7;
  sol.shadow.camera.bottom = -7;
  sol.shadow.camera.near = 1;
  sol.shadow.camera.far = 30;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.03;
  scene.add(sol, sol.target);
  const brasa = new THREE.PointLight(0xff7a2a, 0, 7, 1.6);
  brasa.position.set(OX, 2.6, 0.2);
  scene.add(brasa);

  /* ---------- materiais ---------- */
  const std = (cor: string, rough = 0.6, metal = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color: cor, roughness: rough, metalness: metal, ...extra });
  const M = {
    balcao: std("#fff1e6", 0.8),
    chao: std("#f4cdd5", 0.95),
    rosa: std("#eba5b6", 0.35),
    rosaEscuro: std("#c9667f", 0.4),
    creme: std("#fff4e8", 0.55),
    ouro: std("#d9a441", 0.28, 1),
    aco: std("#d3d6db", 0.28, 1),
    escuro: std("#3d2a24", 0.55),
    farinha: std("#fffaf0", 0.9),
    casca: std("#f3e0c8", 0.5, 0, { side: THREE.DoubleSide }),
    gema: std("#f4a41c", 0.18, 0, { emissive: "#c46a00", emissiveIntensity: 0.25 }),
    clara: std("#fffaf0", 0.15, 0, { transparent: true, opacity: 0.85 }),
    manteiga: std("#f8df86", 0.45),
    leite: std("#ffffff", 0.2, 0, { emissive: "#ffffff", emissiveIntensity: 0.18 }),
    verde: std("#7f9d84", 0.6),
    morango: std("#d6192f", 0.22, 0, { emissive: "#5a0010", emissiveIntensity: 0.15 }),
    esmalte: std("#4a3a38", 0.4, 0.1),
  };

  const raiz = new THREE.Group();
  scene.add(raiz);
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, pai: THREE.Object3D = raiz, sombra = true) => {
    const x = new THREE.Mesh(g, m);
    x.castShadow = sombra;
    x.receiveShadow = true;
    pai.add(x);
    return x;
  };

  /* ---------- chão e balcão ---------- */
  const chao = mesh(new THREE.CircleGeometry(80, 48), M.chao, raiz, false);
  chao.rotation.x = -Math.PI / 2;
  chao.position.y = -0.4;
  const balcao = mesh(new RoundedBoxGeometry(30, 0.4, 13, 3, 0.12), M.balcao);
  balcao.position.set(OX / 2 + 0.5, -0.2, 0.8);
  // vincos de tábua no balcão
  const tabua = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 12 }, (_, i) => [
        new THREE.Vector3(-14.4, 0.002, -5.6 + i * 1.1),
        new THREE.Vector3(15.6 + 0, 0.002, -5.6 + i * 1.1),
      ]).flat(),
    ),
    new THREE.LineBasicMaterial({ color: "#ecd3c4", transparent: true, opacity: 0.55 }),
  );
  tabua.position.set(OX / 2 + 0.5 - 0.5, 0, 0.8);
  raiz.add(tabua);

  /* ---------- tigela ---------- */
  const tigela = new THREE.Group();
  raiz.add(tigela);
  const perfil = [
    [0.0, 0.0], [0.7, 0.0], [1.0, 0.1], [1.25, 0.4], [1.42, 0.85], [1.5, 1.2],
    [1.4, 1.2], [1.33, 0.9], [1.12, 0.45], [0.84, 0.2], [0.62, 0.14], [0.0, 0.14],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const tigelaMat = std("#e892a8", 0.3, 0, { side: THREE.DoubleSide });
  mesh(new THREE.LatheGeometry(perfil, 64), tigelaMat, tigela);
  const aro = mesh(new THREE.TorusGeometry(1.45, 0.04, 10, 64), M.ouro, tigela);
  aro.rotation.x = Math.PI / 2;
  aro.position.y = 1.2;
  const pe = mesh(new THREE.TorusGeometry(0.72, 0.07, 10, 40), M.rosaEscuro, tigela);
  pe.rotation.x = Math.PI / 2;
  pe.position.y = 0.05;

  // raio interno da tigela em cada altura (para a massa acompanhar a parede)
  const raioInterno = (h: number) => {
    const pts: [number, number][] = [[0.14, 0.62], [0.2, 0.84], [0.45, 1.12], [0.9, 1.33], [1.2, 1.4]];
    for (let i = 0; i < pts.length - 1; i++) {
      if (h <= pts[i + 1][0]) return mix(pts[i][1], pts[i + 1][1], lin(pts[i][0], pts[i + 1][0], h)) - 0.02;
    }
    return 1.38;
  };

  const massaTigela = mesh(
    new THREE.CylinderGeometry(1, 1, 0.04, 64),
    std("#fffaf0", 0.85),
    tigela,
    false,
  );
  const redemoinho = textura(256, 256, (c, w, h) => {
    c.fillStyle = "#fff";
    c.fillRect(0, 0, w, h);
    c.translate(w / 2, h / 2);
    for (let braco = 0; braco < 3; braco++) {
      c.beginPath();
      for (let t = 0; t < 7.5; t += 0.05) {
        const r = 8 + t * 15;
        const a = t + (braco * Math.PI * 2) / 3;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.strokeStyle = "rgba(190,120,40,.34)";
      c.lineWidth = 11;
      c.lineCap = "round";
      c.stroke();
    }
  });
  redemoinho.center.set(0.5, 0.5);
  const swirlMat = new THREE.MeshBasicMaterial({
    map: redemoinho,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.MultiplyBlending,
    premultipliedAlpha: true,
  });
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(1, 48), swirlMat);
  swirl.rotation.x = -Math.PI / 2;
  tigela.add(swirl);

  const monte = mesh(
    new THREE.SphereGeometry(1, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    M.farinha,
    tigela,
    false,
  );

  /* ---------- fornecedores de ingredientes ---------- */
  const fonte = (g: THREE.Group, p: number, a: number, b: number, hover: V3, tilt: number) => {
    const entra = ss(a, a + 0.018, p) * (1 - ss(b - 0.018, b, p));
    g.visible = entra > 0.002;
    g.scale.setScalar(Math.max(entra, 0.001));
    g.position.set(hover[0], hover[1] + (1 - entra) * 2.4, hover[2]);
    g.rotation.z = tilt * ss(a + 0.006, a + 0.035, p) * (1 - ss(b - 0.03, b - 0.008, p));
  };

  // saco de farinha
  const sacoFarinha = new THREE.Group();
  raiz.add(sacoFarinha);
  {
    const corpo = mesh(
      new RoundedBoxGeometry(1.1, 1.7, 0.6, 3, 0.1),
      new THREE.MeshStandardMaterial({ map: etiqueta("Trigo", "#fff7ea", "#7a3b2a", "#f4b3c2"), roughness: 0.8 }),
      sacoFarinha,
    );
    corpo.position.y = 0;
    const dobra = mesh(new RoundedBoxGeometry(1.14, 0.18, 0.64, 2, 0.06), std("#f1e2cd", 0.8), sacoFarinha);
    dobra.position.y = 0.88;
  }
  const bocaFarinha = new THREE.Object3D();
  bocaFarinha.position.set(-0.45, 0.95, 0);
  sacoFarinha.add(bocaFarinha);

  // lata de fermento
  const lata = new THREE.Group();
  raiz.add(lata);
  {
    const corpo = mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.62, 32),
      new THREE.MeshStandardMaterial({ map: etiqueta("Fermento", "#fde6ea", "#8d2f4f", "#e9a0b3"), roughness: 0.45, metalness: 0.2 }),
      lata,
    );
    corpo.rotation.y = Math.PI;
    const tampa = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 32), M.ouro, lata);
    tampa.position.y = 0.34;
  }
  const bocaLata = new THREE.Object3D();
  bocaLata.position.set(-0.22, 0.36, 0);
  lata.add(bocaLata);

  // saco de açúcar
  const sacoAcucar = new THREE.Group();
  raiz.add(sacoAcucar);
  {
    mesh(
      new RoundedBoxGeometry(0.95, 1.4, 0.55, 3, 0.1),
      new THREE.MeshStandardMaterial({ map: etiqueta("Açúcar", "#f4f8ff", "#2f4b78", "#b7cdf0"), roughness: 0.8 }),
      sacoAcucar,
    );
    const dobra = mesh(new RoundedBoxGeometry(0.99, 0.16, 0.59, 2, 0.05), std("#e6ecf6", 0.8), sacoAcucar);
    dobra.position.y = 0.73;
  }
  const bocaAcucar = new THREE.Object3D();
  bocaAcucar.position.set(-0.4, 0.78, 0);
  sacoAcucar.add(bocaAcucar);

  // jarra de leite
  const jarra = new THREE.Group();
  raiz.add(jarra);
  {
    const p = [[0, 0], [0.4, 0], [0.46, 0.1], [0.46, 0.8], [0.36, 0.98], [0.3, 1.04], [0.0, 1.04]].map(
      ([x, y]) => new THREE.Vector2(x, y),
    );
    mesh(new THREE.LatheGeometry(p, 40), std("#fffaf5", 0.2, 0, { side: THREE.DoubleSide }), jarra);
    const faixa = mesh(new THREE.CylinderGeometry(0.472, 0.472, 0.22, 40, 1, true), M.rosa, jarra);
    faixa.position.y = 0.5;
    const alca = mesh(new THREE.TorusGeometry(0.28, 0.05, 10, 24, Math.PI), std("#fffaf5", 0.2), jarra);
    alca.position.set(0.46, 0.55, 0);
    alca.rotation.z = -Math.PI / 2;
    const bico = mesh(new THREE.ConeGeometry(0.16, 0.26, 20), std("#fffaf5", 0.2), jarra);
    bico.position.set(-0.5, 0.98, 0);
    bico.rotation.z = Math.PI / 2 + 0.55;
  }
  const bocaJarra = new THREE.Object3D();
  bocaJarra.position.set(-0.62, 0.93, 0);
  jarra.add(bocaJarra);
  const fio = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 12), M.leite, raiz, false);

  /* ---------- chuva de pós (farinha, fermento, açúcar) ---------- */
  const dummy = new THREE.Object3D();
  class Chuva {
    mesh: THREE.InstancedMesh;
    t0: Float32Array;
    ax: Float32Array;
    az: Float32Array;
    ex: Float32Array;
    constructor(
      readonly n: number,
      readonly a: number,
      readonly b: number,
      readonly queda: number,
      readonly tam: number,
      mat: THREE.Material,
      seed: number,
    ) {
      const r = semente(seed);
      this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat, n);
      this.mesh.frustumCulled = false;
      this.mesh.castShadow = false;
      this.t0 = new Float32Array(n);
      this.ax = new Float32Array(n);
      this.az = new Float32Array(n);
      this.ex = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        this.t0[i] = a + (b - a - queda) * (i / n) + r() * 0.004;
        const ang = r() * Math.PI * 2;
        const rad = Math.sqrt(r()) * 0.85;
        this.ax[i] = Math.cos(ang) * rad;
        this.az[i] = Math.sin(ang) * rad * 0.8;
        this.ex[i] = 0.6 + r() * 0.8;
      }
      raiz.add(this.mesh);
    }
    update(p: number, boca: THREE.Vector3, nivelY: number) {
      let vis = 0;
      for (let i = 0; i < this.n; i++) {
        const u = (p - this.t0[i]) / this.queda;
        if (u <= 0 || u >= 1) {
          dummy.scale.setScalar(0);
        } else {
          vis++;
          const e = u * u;
          dummy.position.set(
            mix(boca.x + (this.ex[i] - 1) * 0.12, this.ax[i], e),
            mix(boca.y, nivelY, e),
            mix(boca.z, this.az[i], e),
          );
          const s = this.tam * (1 - ss(0.9, 1, u));
          dummy.scale.set(s, s * this.ex[i] * 1.4, s);
        }
        dummy.updateMatrix();
        this.mesh.setMatrixAt(i, dummy.matrix);
      }
      this.mesh.instanceMatrix.needsUpdate = true;
      this.mesh.visible = vis > 0;
    }
  }
  const chuvaFarinha = new Chuva(300, 0.04, 0.12, 0.034, 0.05, M.farinha, 11);
  const chuvaFermento = new Chuva(90, 0.256, 0.29, 0.03, 0.032, std("#f6e7d3", 0.7), 22);
  const chuvaAcucar = new Chuva(
    170,
    0.3,
    0.338,
    0.03,
    0.04,
    std("#ffffff", 0.35, 0, { emissive: "#ffffff", emissiveIntensity: 0.22 }),
    33,
  );

  /* ---------- ovos ---------- */
  type Ovo = {
    g: THREE.Group;
    topo: THREE.Mesh;
    base: THREE.Mesh;
    gema: THREE.Mesh;
    clara: THREE.Mesh;
    x: number;
    ini: number;
    queda: number;
    quebra: number;
    pouso: number;
    dir: number;
  };
  const meia = (cima: boolean) => {
    const g = new THREE.SphereGeometry(0.21, 28, 14, 0, Math.PI * 2, cima ? 0 : Math.PI / 2, Math.PI / 2);
    g.scale(1, 1.3, 1);
    return g;
  };
  const ovos: Ovo[] = [0, 1, 2].map((i) => {
    const g = new THREE.Group();
    raiz.add(g);
    const topo = mesh(meia(true), M.casca, g);
    const base = mesh(meia(false), M.casca, g);
    const gema = mesh(new THREE.SphereGeometry(0.14, 24, 16), M.gema, raiz);
    const clara = mesh(new THREE.SphereGeometry(0.2, 24, 12), M.clara, raiz, false);
    clara.scale.set(1, 0.4, 1);
    const ini = 0.12 + i * 0.032;
    const queda = 0.034;
    return { g, topo, base, gema, clara, x: (i - 1) * 0.5, ini, queda, quebra: ini + queda, pouso: ini + queda + 0.03, dir: i % 2 ? 1 : -1 };
  });

  /* ---------- manteiga ---------- */
  const manteigas = [0, 1].map((i) => ({
    m: mesh(new RoundedBoxGeometry(0.62, 0.26, 0.38, 3, 0.05), M.manteiga),
    ini: 0.342 + i * 0.022,
    x: i ? 0.32 : -0.3,
    rz: i ? 0.5 : -0.4,
  }));

  /* ---------- batedor ---------- */
  const batedor = new THREE.Group();
  raiz.add(batedor);
  {
    const cabo = mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.1, 14), M.rosaEscuro, batedor);
    cabo.position.y = 0.95;
    for (let i = 0; i < 6; i++) {
      const arame = mesh(new THREE.TorusGeometry(0.3, 0.014, 6, 32), M.aco, batedor, false);
      arame.scale.set(0.55, 1.35, 1);
      arame.position.y = 0;
      arame.rotation.y = (i * Math.PI) / 6;
    }
  }

  /* ---------- forma ---------- */
  const forma = new THREE.Group();
  raiz.add(forma);
  {
    const p = [[0, 0], [0.88, 0], [0.95, 0.05], [0.95, 0.6], [1.0, 0.62], [0.99, 0.66], [0.92, 0.65], [0.89, 0.58], [0.89, 0.04], [0, 0.04]].map(
      ([x, y]) => new THREE.Vector2(x, y),
    );
    mesh(new THREE.LatheGeometry(p, 56), std("#cfd2d8", 0.3, 1, { side: THREE.DoubleSide }), forma);
  }

  // massa / bolo assado (vive dentro da forma e depois fica na mesa)
  const massa = new THREE.Group();
  raiz.add(massa);
  const massaMat = std("#f6dd90", 0.7);
  const massaTopoMat = std("#f6dd90", 0.75);
  const massaLado = mesh(new THREE.CylinderGeometry(0.88, 0.88, 1, 56, 1, true), massaMat, massa);
  const massaFundo = mesh(new THREE.CircleGeometry(0.88, 48), massaMat, massa);
  massaFundo.rotation.x = Math.PI / 2;
  const massaTopo = mesh(
    new THREE.SphereGeometry(1, 56, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    massaTopoMat,
    massa,
  );
  const fioMassa = mesh(new THREE.CylinderGeometry(0.075, 0.075, 1, 14), std("#f3d37e", 0.4), raiz, false);

  /* ---------- forno ---------- */
  const forno = new THREE.Group();
  forno.position.x = OX;
  raiz.add(forno);
  const W = 4.6;
  const H = 3.7;
  const D = 3.3;
  const lateral = 0.6;
  const inox = std("#e9e4df", 0.28, 0.55);
  const esmalteForno = std("#f4b3c2", 0.32, 0.15);
  const caixa = (w: number, h: number, d: number, x: number, y: number, z: number, m = esmalteForno) => {
    const b = mesh(new RoundedBoxGeometry(w, h, d, 2, 0.05), m, forno);
    b.position.set(x, y, z);
    return b;
  };
  const interior = std("#4a3430", 0.8);
  caixa(lateral, H, D, -(W / 2 - lateral / 2), H / 2, 0);
  caixa(lateral, H, D, W / 2 - lateral / 2, H / 2, 0);
  caixa(W, 0.7, D, 0, 0.35, 0);
  caixa(W, 0.7, D, 0, H - 0.35, 0);
  caixa(W, H, 0.2, 0, H / 2, -D / 2 + 0.1, interior);
  // fundo, paredes e teto do vão (revestimento escuro)
  const vao = { w: W - lateral * 2, h: H - 1.4, y0: 0.7 };
  const forro = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), interior);
    b.position.set(x, y, z);
    b.receiveShadow = true;
    forno.add(b);
  };
  forro(0.04, vao.h, D - 0.2, -(vao.w / 2 - 0.02), vao.y0 + vao.h / 2, 0);
  forro(0.04, vao.h, D - 0.2, vao.w / 2 - 0.02, vao.y0 + vao.h / 2, 0);
  forro(vao.w, 0.03, D - 0.2, 0, vao.y0 + 0.015, 0);
  forro(vao.w, 0.03, D - 0.2, 0, vao.y0 + vao.h - 0.015, 0);
  // painel de controle
  const botoes = new THREE.Group();
  forno.add(botoes);
  for (let i = 0; i < 4; i++) {
    const b = mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.12, 24), M.ouro, botoes);
    b.rotation.x = Math.PI / 2;
    b.position.set(-1.6 + i * 0.75, H - 0.35, D / 2 + 0.06);
  }
  const visor = mesh(new RoundedBoxGeometry(0.9, 0.3, 0.06, 2, 0.03), std("#2a1d1a", 0.3), forno);
  visor.position.set(1.55, H - 0.35, D / 2 + 0.03);
  const visorTexto = textura(256, 64, (c, w, h) => {
    c.fillStyle = "#2a1d1a";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#ff9a4a";
    c.font = "700 40px monospace";
    c.textAlign = "center";
    c.fillText("180°C", w / 2, 46);
  });
  const visorLuz = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.2), new THREE.MeshBasicMaterial({ map: visorTexto }));
  visorLuz.position.set(1.55, H - 0.35, D / 2 + 0.065);
  forno.add(visorLuz);
  // resistências
  const brilho = new THREE.MeshStandardMaterial({ color: "#7a2a1a", emissive: "#ff4a10", emissiveIntensity: 0, roughness: 0.5 });
  const zig = (y: number) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) pts.push(new THREE.Vector3(i % 2 ? 1.2 : -1.2, y, -1.35 + (i / 12) * 2.5));
    const curva = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.15);
    return mesh(new THREE.TubeGeometry(curva, 120, 0.026, 8), brilho, forno, false);
  };
  zig(vao.y0 + vao.h - 0.12);
  zig(vao.y0 + 0.1);
  // grade
  const gradeY = 1.18;
  for (let i = 0; i < 9; i++) {
    const b = mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.8, 6), M.aco, forno, false);
    b.rotation.x = Math.PI / 2;
    b.position.set(-1.45 + i * 0.36, gradeY, -0.15);
  }
  for (let i = 0; i < 3; i++) {
    const b = mesh(new THREE.CylinderGeometry(0.02, 0.02, 3.1, 6), M.aco, forno, false);
    b.rotation.z = Math.PI / 2;
    b.position.set(0, gradeY + 0.02, -1.3 + i * 1.25);
  }
  // porta (dobradiça embaixo)
  const porta = new THREE.Group();
  porta.position.set(0, vao.y0, D / 2);
  forno.add(porta);
  {
    const alt = vao.h;
    const mold = (w: number, h: number, x: number, y: number) => {
      const b = mesh(new RoundedBoxGeometry(w, h, 0.2, 2, 0.04), esmalteForno, porta);
      b.position.set(x, y, 0.1);
    };
    mold(vao.w, 0.3, 0, 0.15);
    mold(vao.w, 0.3, 0, alt - 0.15);
    mold(0.3, alt, -(vao.w / 2 - 0.15), alt / 2);
    mold(0.3, alt, vao.w / 2 - 0.15, alt / 2);
    const vidro = new THREE.Mesh(
      new THREE.PlaneGeometry(vao.w - 0.5, alt - 0.5),
      new THREE.MeshStandardMaterial({ color: "#2a1d1a", transparent: true, opacity: 0.55, roughness: 0.08, metalness: 0.3 }),
    );
    vidro.position.set(0, alt / 2, 0.19);
    porta.add(vidro);
    const puxador = mesh(new THREE.CylinderGeometry(0.045, 0.045, vao.w - 0.6, 12), inox, porta);
    puxador.rotation.z = Math.PI / 2;
    puxador.position.set(0, alt - 0.02, 0.5);
    for (const s of [-1, 1]) {
      const apoio = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8), inox, porta);
      apoio.rotation.x = Math.PI / 2;
      apoio.position.set(s * (vao.w / 2 - 0.5), alt - 0.02, 0.35);
    }
  }

  /* ---------- mesa do bolo ---------- */
  const mesa = new THREE.Group();
  mesa.position.set(OX, 0, STAND_Z);
  raiz.add(mesa);
  {
    const pe = mesh(new THREE.CylinderGeometry(0.16, 0.42, STAND_TOP - 0.06, 28), M.ouro, mesa);
    pe.position.y = (STAND_TOP - 0.06) / 2;
    const prato = mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.06, 64), M.ouro, mesa);
    prato.position.y = STAND_TOP - 0.03;
    const borda = mesh(new THREE.TorusGeometry(1.3, 0.025, 8, 64), M.ouro, mesa);
    borda.rotation.x = Math.PI / 2;
    borda.position.y = STAND_TOP;
  }

  /* ---------- cobertura ---------- */
  const corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const cobMat = std("#fff6ea", 0.6, 0, { clippingPlanes: [corte] });
  const ALTURA_BOLO = 0.98;
  const cobertura = mesh(new THREE.CylinderGeometry(0.95, 0.95, ALTURA_BOLO + 0.02, 64), cobMat, raiz);
  const cobTopo = mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.02, 64), cobMat, raiz, false);
  cobTopo.visible = false;
  const espatula = new THREE.Group();
  raiz.add(espatula);
  {
    const lamina = mesh(new RoundedBoxGeometry(0.06, 0.9, 0.4, 2, 0.02), M.aco, espatula);
    lamina.position.y = 0.2;
    const cabo = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.6, 12), std("#7a4a34", 0.5), espatula);
    cabo.position.y = -0.55;
  }

  const rosetaPerfil: THREE.Vector2[] = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    rosetaPerfil.push(new THREE.Vector2(0.001 + 0.16 * (1 - t * 0.88) * (1 + 0.16 * Math.sin(t * Math.PI * 9)), t * 0.24));
  }
  const rosetaGeo = new THREE.LatheGeometry(rosetaPerfil, 24);
  const rosetaMat = std("#fffaf3", 0.55);
  type Roseta = { m: THREE.Mesh; x: number; z: number; y: number; ini: number; esc: number };
  const rosetas: Roseta[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    rosetas.push({
      m: mesh(rosetaGeo, rosetaMat, raiz),
      x: Math.cos(a) * 0.76,
      z: Math.sin(a) * 0.76,
      y: ALTURA_BOLO,
      ini: 0.944 + (i / 16) * 0.018,
      esc: 1,
    });
  }
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    rosetas.push({
      m: mesh(rosetaGeo, rosetaMat, raiz),
      x: Math.cos(a) * 0.97,
      z: Math.sin(a) * 0.97,
      y: 0.02,
      ini: 0.948 + (i / 26) * 0.016,
      esc: 0.62,
    });
  }

  // morangos
  const moranPerfil = [
    [0, 0.2], [0.1, 0.19], [0.16, 0.13], [0.175, 0.04], [0.15, -0.05], [0.1, -0.13], [0.04, -0.19], [0, -0.215],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const moranGeo = new THREE.LatheGeometry(moranPerfil, 20);
  const folhaGeo = new THREE.ConeGeometry(0.05, 0.16, 5);
  type Morango = { g: THREE.Group; x: number; z: number; ini: number; rz: number };
  const morangos: Morango[] = [];
  const posMor: [number, number][] = [];
  for (let i = 0; i < 7; i++) posMor.push([Math.cos((i / 7) * Math.PI * 2 + 0.3) * 0.52, Math.sin((i / 7) * Math.PI * 2 + 0.3) * 0.52]);
  posMor.push([0.0, 0.0], [0.14, -0.14]);
  posMor.forEach(([x, z], i) => {
    const g = new THREE.Group();
    raiz.add(g);
    const dentro = new THREE.Group();
    dentro.rotation.z = (i % 2 ? 1 : -1) * (1.05 + 0.25 * Math.sin(i * 2.3));
    dentro.position.y = 0.1;
    g.add(dentro);
    mesh(moranGeo, M.morango, dentro);
    for (let k = 0; k < 6; k++) {
      const f = mesh(folhaGeo, M.verde, dentro, false);
      const a = (k / 6) * Math.PI * 2;
      f.position.set(Math.cos(a) * 0.07, 0.2, Math.sin(a) * 0.07);
      f.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2);
    }
    morangos.push({ g, x, z, ini: 0.952 + (i / posMor.length) * 0.022, rz: i * 1.7 });
  });

  // folhas e pérolas
  const enfeites = new THREE.Group();
  raiz.add(enfeites);
  {
    const r = semente(5);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + r() * 0.2;
      const folha = mesh(new THREE.SphereGeometry(1, 10, 6), M.verde, enfeites, false);
      folha.scale.set(0.12, 0.022, 0.2);
      folha.position.set(Math.cos(a) * 0.9, ALTURA_BOLO + 0.04, Math.sin(a) * 0.9);
      folha.rotation.y = -a + Math.PI / 2 + (r() - 0.5);
      folha.rotation.x = 0.35;
    }
    for (let i = 0; i < 18; i++) {
      const a = r() * Math.PI * 2;
      const rad = 0.25 + r() * 0.55;
      const pe = mesh(new THREE.SphereGeometry(0.032, 10, 8), M.ouro, enfeites, false);
      pe.position.set(Math.cos(a) * rad, ALTURA_BOLO + 0.04, Math.sin(a) * rad);
    }
  }
  enfeites.visible = false;

  // topper "Parabéns"
  const topper = new THREE.Group();
  raiz.add(topper);
  {
    const palito = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 8), M.ouro, topper, false);
    palito.position.y = 0.35;
    const tex = textura(512, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.font = "italic 700 124px Georgia, 'Times New Roman', serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      const g = c.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#b8801f");
      g.addColorStop(0.5, "#f6d47a");
      g.addColorStop(1, "#b8801f");
      c.fillStyle = g;
      c.shadowColor = "rgba(120,70,0,.35)";
      c.shadowBlur = 6;
      c.fillText("Parabéns", w / 2, h / 2);
    });
    const placa = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.65),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, toneMapped: false }),
    );
    placa.position.y = 0.88;
    topper.add(placa);
  }
  topper.visible = false;

  // brilhos finais
  const brilhoGeo = new THREE.BufferGeometry();
  {
    const r = semente(9);
    const pts = new Float32Array(70 * 3);
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2;
      const rad = 1.1 + r() * 1.3;
      pts[i * 3] = Math.cos(a) * rad;
      pts[i * 3 + 1] = 0.7 + r() * 2.2;
      pts[i * 3 + 2] = Math.sin(a) * rad;
    }
    brilhoGeo.setAttribute("position", new THREE.BufferAttribute(pts, 3));
  }
  const pontoTex = textura(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,244,205,1)");
    g.addColorStop(0.35, "rgba(255,217,138,.55)");
    g.addColorStop(1, "rgba(255,217,138,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  const brilhoMat = new THREE.PointsMaterial({ map: pontoTex, color: "#ffffff", size: 0.22, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true });
  const brilhos = new THREE.Points(brilhoGeo, brilhoMat);
  brilhos.position.set(OX, 0, STAND_Z);
  raiz.add(brilhos);

  /* ---------- estado e cena em função do progresso ---------- */
  const cor = new THREE.Color();
  const corA = new THREE.Color();
  const camPos = new THREE.Vector3();
  const camTgt = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const panPos = new THREE.Vector3();

  const PESOS = { farinha: 0.3, ovos: 0.2, fermento: 0.02, acucar: 0.1, manteiga: 0.1, leite: 0.28 };
  function enchimento(p: number) {
    let f = ss(0.04, 0.12, p) * PESOS.farinha;
    ovos.forEach((o) => (f += ss(o.quebra, o.pouso, p) * (PESOS.ovos / 3)));
    f += ss(0.262, 0.29, p) * PESOS.fermento;
    f += ss(0.304, 0.336, p) * PESOS.acucar;
    f += ss(0.352, 0.382, p) * 0.05 + ss(0.374, 0.402, p) * 0.05;
    f += ss(0.41, 0.445, p) * PESOS.leite;
    return f;
  }

  function cena(p: number, tempo: number) {
    const nivel = 0.16 + 0.62 * enchimento(p);
    const mixAng = 38 * lin(0.445, 0.545, p);
    const derrama = ss(0.553, 0.6, p); // 0 a 1: inclina e despeja
    const sai = ss(0.607, 0.64, p);

    /* tigela e massa dentro dela */
    {
      // posição da tigela: levanta, inclina sobre a forma e depois sai de cena
      const theta = -2.05 * derrama;
      const cs = Math.cos(theta);
      const sn = Math.sin(theta);
      const bico = new THREE.Vector3(1.5 * cs - 1.2 * sn, 1.5 * sn + 1.2 * cs, 0);
      const alvo = new THREE.Vector3(PAN_X - 0.1, 2.25, 0);
      const fim = alvo.clone().sub(bico);
      tigela.position.set(fim.x * derrama, fim.y * derrama, 0);
      tigela.rotation.z = theta;
      tigela.position.x -= sai * 6;
      tigela.position.y += sai * 2;
      tigela.scale.setScalar(1 - sai * 0.9);
      tigela.visible = sai < 0.99;

      const lv = nivel - ss(0.1, 0.9, derrama) * (nivel - 0.16);
      const r = raioInterno(Math.max(lv, 0.15));
      massaTigela.position.y = lv;
      massaTigela.scale.set(r, 1, r);
      massaTigela.visible = lv > 0.17 && derrama < 0.4;
      swirl.position.y = lv + 0.021;
      swirl.scale.set(r * 0.98, r * 0.98, 1);
      swirl.visible = massaTigela.visible;
      swirlMat.opacity = ss(0.445, 0.48, p);
      redemoinho.rotation = mixAng * 0.5;
      // cor da massa
      cor.set("#fffaf0");
      cor.lerp(corA.set("#fbeec9"), ss(0.13, 0.26, p));
      cor.lerp(corA.set("#f9e2a2"), ss(0.3, 0.44, p));
      cor.lerp(corA.set("#f4cf74"), ss(0.45, 0.53, p));
      (massaTigela.material as THREE.MeshStandardMaterial).color.copy(cor);
      // monte de farinha
      const mk = ss(0.05, 0.12, p) * (1 - ss(0.4, 0.5, p));
      monte.visible = mk > 0.01 && derrama < 0.1;
      monte.position.y = lv;
      monte.scale.set(0.8 * mk, 0.34 * mk, 0.8 * mk);
    }

    /* saco de farinha */
    fonte(sacoFarinha, p, 0.02, 0.125, [0.9, 3.7, 0.2], 1.45);
    sacoFarinha.updateMatrixWorld(true);
    bocaFarinha.getWorldPosition(tmp);
    chuvaFarinha.update(p, tmp, tigela.position.y + nivel);

    /* ovos */
    ovos.forEach((o, i) => {
      const queda = lin(o.ini, o.quebra, p);
      const ey = mix(4.6, 1.85, queda * queda);
      const voo = lin(o.quebra, o.quebra + 0.05, p);
      const abre = ss(o.quebra, o.quebra + 0.012, p);
      o.g.visible = p > o.ini && p < 0.462;
      o.g.scale.setScalar(Math.max(0.001, 1 - ss(0.44, 0.46, p)));
      o.g.position.set(o.x, ey, 0.05);
      o.g.rotation.z = 0;
      // cada metade da casca vai para um lado e cai na mesa
      const sx = 1 - (1 - voo) * (1 - voo);
      const alvoX = 2.0 + i * 0.22;
      const cai = voo * voo * (1.85 - 0.1);
      o.topo.position.set(sx * (-alvoX - o.x), -cai, 0);
      o.base.position.set(sx * (alvoX - o.x), -cai, 0);
      o.topo.rotation.z = o.dir * (queda * 0.6 + abre * 0.5 + voo * 2.4);
      o.base.rotation.z = o.dir * (queda * 0.6 - abre * 0.5 - voo * 2.4);
      // gema e clara despencam dentro da tigela
      const c = lin(o.quebra, o.pouso, p);
      const some = 1 - ss(0.9, 1, c);
      const dentro = p >= o.quebra && p < o.pouso + 0.002 && derrama < 0.1;
      o.gema.visible = dentro;
      o.clara.visible = dentro;
      o.gema.position.set(o.x * (1 - c * 0.6), mix(1.8, tigela.position.y + nivel + 0.05, c * c), 0.05);
      o.clara.position.copy(o.gema.position);
      o.gema.scale.setScalar(Math.max(0.001, some));
      o.clara.scale.set(Math.max(0.001, some), Math.max(0.001, 0.4 * some), Math.max(0.001, some));
    });

    /* fermento */
    fonte(lata, p, 0.245, 0.295, [0.45, 3.7, 0.2], 1.5);
    lata.updateMatrixWorld(true);
    bocaLata.getWorldPosition(tmp);
    chuvaFermento.update(p, tmp, tigela.position.y + nivel);

    /* açúcar */
    fonte(sacoAcucar, p, 0.29, 0.342, [0.9, 3.6, 0.2], 1.45);
    sacoAcucar.updateMatrixWorld(true);
    bocaAcucar.getWorldPosition(tmp);
    chuvaAcucar.update(p, tmp, tigela.position.y + nivel);

    /* manteiga */
    manteigas.forEach((b) => {
      const u = lin(b.ini, b.ini + 0.034, p);
      const toca = ss(0.82, 1, u);
      b.m.visible = u > 0 && u < 1 && derrama < 0.1;
      b.m.position.set(b.x, mix(4.4, nivel + 0.1, u * u), 0.05);
      b.m.rotation.set(u * 2.2, 0, b.rz * (1 + u));
      b.m.scale.set(1 + toca * 0.3, 1 - toca * 0.9, 1 + toca * 0.3);
    });

    /* leite */
    fonte(jarra, p, 0.395, 0.45, [1.0, 3.7, 0.2], 1.15);
    jarra.updateMatrixWorld(true);
    bocaJarra.getWorldPosition(tmp);
    {
      const jan = ss(0.412, 0.425, p) * (1 - ss(0.438, 0.448, p));
      const topo = tmp.y;
      const base = tigela.position.y + nivel;
      const comp = Math.max(0.01, topo - base);
      fio.visible = jan > 0.01 && jarra.visible;
      fio.scale.set(jan, comp, jan);
      fio.position.set(tmp.x, base + comp / 2, tmp.z);
    }

    /* batedor */
    {
      const ent = ss(0.438, 0.456, p) * (1 - ss(0.53, 0.55, p));
      batedor.visible = ent > 0.01;
      const r = 0.3 * ent;
      batedor.position.set(Math.cos(mixAng) * r, mix(3.6, nivel + 0.55, ent), Math.sin(mixAng) * r);
      batedor.rotation.set(Math.sin(mixAng) * 0.18, mixAng * 1.6, -Math.cos(mixAng) * 0.18);
      batedor.scale.setScalar(1.2);
    }

    /* forma: aparece, recebe a massa, viaja até o forno */
    const apareceForma = ss(0.535, 0.56, p);
    const viaja = ss(0.632, 0.672, p); // arco até a frente do forno
    const entra = ss(0.678, 0.71, p); // desliza para dentro
    const sae = ss(0.806, 0.84, p); // desliza para fora
    const desce = ss(0.862, 0.884, p); // pousa na mesa
    const levanta = ss(0.89, 0.915, p); // desenforma

    panPos.set(PAN_X, 0, 0);
    panPos.x = mix(PAN_X, OX, viaja);
    panPos.y = Math.sin(viaja * Math.PI) * 0.9 + viaja * 1.75;
    panPos.z = mix(0, 3.0, viaja);
    // entra no forno
    panPos.z = mix(panPos.z, -0.15, entra);
    panPos.y = mix(panPos.y, 1.27, entra);
    // sai do forno
    panPos.z = mix(panPos.z, STAND_Z, sae);
    panPos.y = mix(panPos.y, 1.75, sae);
    // pousa
    panPos.y = mix(panPos.y, STAND_TOP + 0.03, desce);
    forma.position.copy(panPos);
    forma.position.y += levanta * 1.6;
    forma.position.x += ss(0.905, 0.94, p) * 3.2;
    forma.scale.setScalar(Math.max(0.001, apareceForma * (1 - ss(0.925, 0.945, p))));
    forma.visible = apareceForma > 0.01 && p < 0.945;
    forma.rotation.y = (1 - apareceForma) * 1.5;

    // massa na forma: sobe no forno e dourada
    const despeja = ss(0.57, 0.605, p);
    const assa = ss(0.715, 0.8, p);
    const alturaMassa = mix(0.04, 0.4, despeja) + assa * 0.4;
    massa.position.set(panPos.x, panPos.y + 0.04, panPos.z);
    massa.visible = despeja > 0.01 && p < 0.945;
    massaLado.scale.y = Math.max(alturaMassa, 0.01);
    massaLado.position.y = alturaMassa / 2;
    massaTopo.position.y = alturaMassa;
    massaTopo.scale.set(0.88, 0.02 + assa * 0.13, 0.88);
    cor.set("#f6dd90").lerp(corA.set("#e4ac55"), assa * 0.9);
    massaMat.color.copy(cor);
    cor.set("#f6dd90").lerp(corA.set("#c47a2c"), assa);
    massaTopoMat.color.copy(cor);
    massaFundo.visible = false;

    // fio de massa que cai da tigela na forma
    {
      const fim = tigela.visible && derrama > 0.42 && p < 0.612 ? 1 : 0;
      const th = -2.05 * derrama;
      const bx = tigela.position.x + (1.5 * Math.cos(th) - 1.2 * Math.sin(th)) * tigela.scale.x;
      const by = tigela.position.y + (1.5 * Math.sin(th) + 1.2 * Math.cos(th)) * tigela.scale.y;
      const topoMassa = massa.position.y + alturaMassa + 0.02;
      const comp = Math.max(0.01, by - topoMassa);
      const larg = fim * (1 - ss(0.58, 0.605, p) * 0.5) * (0.85 + 0.15 * Math.sin(p * 400));
      fioMassa.visible = fim > 0;
      fioMassa.scale.set(larg, comp, larg);
      fioMassa.position.set(bx, topoMassa + comp / 2, 0);
    }

    /* forno */
    {
      const abre = ss(0.625, 0.66, p) * (1 - ss(0.84, 0.868, p));
      porta.rotation.x = 1.45 * abre;
      const calor = ss(0.69, 0.72, p) * (1 - ss(0.82, 0.85, p));
      brasa.intensity = 16 * calor;
      brilho.emissiveIntensity = 2.2 * calor;
    }

    // a mesa do bolo só aparece depois que a porta do forno fecha
    {
      const e = ss(0.83, 0.86, p);
      mesa.visible = e > 0.005;
      mesa.scale.setScalar(Math.max(0.001, e));
    }

    /* cobertura, rosetas, morangos, enfeites */
    const baseY = STAND_TOP + 0.03;
    {
      const nivelCob = baseY + (ALTURA_BOLO + 0.04) * lin(0.915, 0.94, p);
      corte.constant = nivelCob;
      cobertura.visible = p > 0.914;
      cobertura.position.set(OX, baseY + (ALTURA_BOLO + 0.02) / 2, STAND_Z);
      cobTopo.visible = p > 0.94;
      cobTopo.position.set(OX, baseY + ALTURA_BOLO + 0.01, STAND_Z);
      const eA = ss(0.915, 0.921, p) * (1 - ss(0.942, 0.95, p));
      espatula.visible = eA > 0.01;
      const ang = 10 * lin(0.915, 0.945, p);
      espatula.position.set(OX + Math.cos(ang) * 1.05, nivelCob - 0.35, STAND_Z + Math.sin(ang) * 1.05);
      espatula.rotation.set(0.15, -ang, 0);
      espatula.scale.setScalar(eA);
    }
    rosetas.forEach((r) => {
      const t = lin(r.ini, r.ini + 0.014, p);
      const e = t < 1 ? 1 - Math.pow(1 - t, 3) + Math.sin(t * Math.PI) * 0.18 : 1;
      r.m.visible = t > 0;
      r.m.scale.setScalar(Math.max(0.001, e * r.esc));
      r.m.position.set(OX + r.x, baseY + r.y, STAND_Z + r.z);
    });
    morangos.forEach((m) => {
      const u = lin(m.ini, m.ini + 0.02, p);
      const topoY = baseY + ALTURA_BOLO + 0.1;
      const quica = u >= 1 ? Math.max(0, Math.sin(lin(m.ini + 0.02, m.ini + 0.032, p) * Math.PI)) * 0.08 : 0;
      m.g.visible = u > 0;
      m.g.position.set(OX + m.x, mix(4.5, topoY, u * u) + quica, STAND_Z + m.z);
      m.g.rotation.set(0, m.rz + (1 - u) * 3, (1 - u) * 0.5);
    });
    enfeites.visible = p > 0.972;
    enfeites.position.set(OX, baseY, STAND_Z);
    enfeites.scale.setScalar(ss(0.972, 0.984, p));
    {
      const t = ss(0.978, 0.997, p);
      topper.visible = t > 0.01;
      topper.position.set(OX, baseY + ALTURA_BOLO - 0.15 + t * 0.15, STAND_Z);
      topper.scale.setScalar(t);
    }
    brilhoMat.opacity = ss(0.98, 0.998, p) * (0.55 + 0.45 * Math.sin(tempo * 2.4));
    brilhos.rotation.y = tempo * 0.15;
    brilhos.visible = p > 0.98;

    /* câmera */
    camera(p, camPos, camTgt);
    const aspecto = cam.aspect;
    // em telas estreitas a câmera se afasta; dentro do forno, afasta mais para a forma caber
    const noForno = ss(0.72, 0.745, p) * (1 - ss(0.81, 0.835, p));
    const f = Math.max(1, mix(0.78, 1.3, noForno) / aspecto);
    camPos.sub(camTgt).multiplyScalar(f).add(camTgt);
    if (!reduzirMovimento) {
      camPos.x += mouse.x * 0.35;
      camPos.y += mouse.y * 0.18;
    }
    cam.position.copy(camPos);
    cam.lookAt(camTgt);
    // no começo, em telas largas, a tigela fica à direita para dar lugar ao título
    const desloca = aspecto > 1.3 ? 0.17 * (1 - ss(0.0, 0.05, p)) : 0;
    // em celular, o bolo pronto sobe um pouco para não ficar atrás da legenda
    const sobe = aspecto < 0.9 ? 0.13 * ss(0.86, 0.9, p) : 0;
    if (desloca > 0.001 || sobe > 0.001) cam.setViewOffset(vw, vh, -desloca * vw, sobe * vh, vw, vh);
    else if (cam.view?.enabled) cam.clearViewOffset();
    const fov = mix(36, 54, ss(0.72, 0.75, p) * (1 - ss(0.815, 0.84, p)));
    if (Math.abs(fov - cam.fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    sol.position.set(camTgt.x + 4.5, 10, camTgt.z + 5.5);
    sol.target.position.copy(camTgt);
    sol.target.updateMatrixWorld();
  }

  /* ---------- laço ---------- */
  const mouse = { x: 0, y: 0 };
  const onMouse = (e: PointerEvent) => {
    mouse.x = (e.clientX / window.innerWidth - 0.5) * 2;
    mouse.y = -(e.clientY / window.innerHeight - 0.5) * 2;
  };
  if (!reduzirMovimento) window.addEventListener("pointermove", onMouse, { passive: true });

  let alvo = 0;
  let atual = 0;
  let ativo = false;
  let raf = 0;
  let ultimo = 0;
  let sujo = true;
  let ultimoMouse = "";

  function frame(agora: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (agora - ultimo) / 1000 || 0.016);
    ultimo = agora;
    const dif = alvo - atual;
    if (Math.abs(dif) > 0.00005) {
      atual += dif * (1 - Math.exp(-dt * (reduzirMovimento ? 30 : 7)));
      sujo = true;
    }
    const mk = `${mouse.x.toFixed(2)}${mouse.y.toFixed(2)}`;
    if (mk !== ultimoMouse) {
      ultimoMouse = mk;
      sujo = true;
    }
    const final = atual > 0.975;
    if (!sujo && !final) return;
    sujo = false;
    cena(atual, agora / 1000);
    renderer.render(scene, cam);
  }

  let vw = 1;
  let vh = 1;
  function resize() {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    vw = w;
    vh = h;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    sujo = true;
  }
  resize();

  return {
    setProgress(p, imediato) {
      alvo = clamp(p);
      if (imediato) atual = alvo;
      sujo = true;
    },
    setAtivo(v) {
      if (v === ativo) return;
      ativo = v;
      if (v) {
        ultimo = performance.now();
        raf = requestAnimationFrame(frame);
      } else cancelAnimationFrame(raf);
    },
    resize,
    dispose() {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMouse);
      disposeTudo(scene);
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
