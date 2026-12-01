// Casa Ipê em 3D: fachada, caminhada até a porta, porta pivotante abrindo e entrada na sala.
// Unidades em metros. x = direita, y = cima, z = em direção à rua. Fachada do térreo em z = 0.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const canvas = document.getElementById('gl');
const loading = document.getElementById('loading');
const hero = document.getElementById('hero');
const capSala = document.getElementById('capSala');
const tour = document.getElementById('tour');

/* ================= utilidades ================= */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (v, a, b) => clamp((v - a) / (b - a));
const smooth = t => t * t * (3 - 2 * t);
let seed = 7;
const rand = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * rand();

/* ================= renderer ================= */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch (e) {
  loading.textContent = 'Seu navegador não conseguiu abrir a visualização 3D.';
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.78;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const ANISO = renderer.capabilities.getMaxAnisotropy();
RectAreaLightUniformsLib.init();

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x6d7684, 55, 190);
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 600);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.22;

/* ================= texturas procedurais ================= */
function tex(size, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = ANISO;
  return t;
}
function speckle(g, s, n, rgb, amin, amax, rmin, rmax) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${rgb},${rr(amin, amax)})`;
    const r = rr(rmin, rmax);
    g.fillRect(rand() * s, rand() * s, r, r);
  }
}
// veios de madeira ao longo de x
function grain(g, x, y, w, h, n, rgb, a0, a1) {
  for (let k = 0; k < n; k++) {
    const yy = y + rand() * h, amp = rr(0.5, 3), f = rr(0.004, 0.02), ph = rand() * 9;
    g.strokeStyle = `rgba(${rgb},${rr(a0, a1)})`; g.lineWidth = rr(0.6, 2.2);
    g.beginPath();
    for (let xx = x; xx <= x + w; xx += 8) g.lineTo(xx, yy + Math.sin(xx * f + ph) * amp + Math.sin(xx * f * 3.1) * amp * 0.3);
    g.stroke();
  }
}
const T = {};
// carvalho claro em réguas largas (piso da sala). Tile = 2 m
T.oak = tex(1024, (g, s) => {
  const rows = 6, rh = s / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rand() * 500;
    while (x < s) {
      const len = rr(380, 700), l = rr(60, 68), sat = rr(30, 40);
      g.fillStyle = `hsl(${rr(30, 36)},${sat}%,${l}%)`; g.fillRect(x, r * rh, len, rh);
      g.save(); g.beginPath(); g.rect(x, r * rh, len, rh); g.clip();
      grain(g, x, r * rh, len, rh, 26, '110,70,35', 0.04, 0.12);
      g.restore();
      g.fillStyle = 'rgba(60,40,20,.45)'; g.fillRect(x, r * rh, 2, rh);
      x += len;
    }
    g.fillStyle = 'rgba(60,40,20,.5)'; g.fillRect(0, r * rh, s, 2);
  }
  speckle(g, s, 3000, '90,60,30', 0.02, 0.06, 1, 2);
});
// nogueira com veio horizontal (porta, aparador). Tile = 1.4 m
T.walnut = tex(1024, (g, s) => {
  g.fillStyle = '#6b4428'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(${rand() < .5 ? '40,22,10' : '150,100,60'},${rr(.04, .1)})`; g.fillRect(0, rand() * s, s, rr(40, 160)); }
  grain(g, 0, 0, s, s, 260, '35,18,8', 0.05, 0.18);
  grain(g, 0, 0, s, s, 80, '170,120,75', 0.03, 0.08);
});
// madeira escura das ripas
T.slat = tex(512, (g, s) => {
  g.fillStyle = '#4a3020'; g.fillRect(0, 0, s, s);
  g.save(); g.translate(s, 0); g.rotate(Math.PI / 2);
  grain(g, 0, 0, s, s, 140, '20,10,5', 0.06, 0.2); grain(g, 0, 0, s, s, 40, '140,95,60', 0.03, 0.08);
  g.restore();
});
// madeira quente do forro da marquise
T.soffit = tex(1024, (g, s) => {
  g.fillStyle = '#9a6a42'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(60,35,15,${rr(.05, .15)})`; g.fillRect(0, i * s / 16, s, 2); }
  grain(g, 0, 0, s, s, 220, '70,40,18', 0.05, 0.14);
});
// travertino em fiadas. Tile = 2.4 m
T.trav = tex(1024, (g, s) => {
  g.fillStyle = '#d8ccb4'; g.fillRect(0, 0, s, s);
  const rh = s / 14;
  for (let r = 0; r < 14; r++) {
    let x = -rand() * 200;
    while (x < s) {
      const w = rr(150, 320);
      g.fillStyle = `hsl(${rr(36, 42)},${rr(22, 32)}%,${rr(72, 82)}%)`; g.fillRect(x, r * rh, w, rh);
      for (let k = 0; k < 18; k++) { g.fillStyle = `rgba(150,130,100,${rr(.08, .25)})`; g.fillRect(x + rand() * w, r * rh + rand() * rh, rr(6, 40), rr(1, 2.5)); }
      g.fillStyle = 'rgba(240,232,215,.8)'; g.fillRect(x, r * rh, 2, rh);
      x += w;
    }
    g.fillStyle = 'rgba(240,232,215,.85)'; g.fillRect(0, r * rh, s, 2);
  }
  speckle(g, s, 5000, '120,100,75', 0.05, 0.2, 1, 2.5);
});
T.plaster = tex(512, (g, s) => { g.fillStyle = '#ece6dc'; g.fillRect(0, 0, s, s); speckle(g, s, 14000, '120,110,95', 0.02, 0.05, 1, 3); speckle(g, s, 4000, '255,255,255', 0.03, 0.08, 1, 3); });
T.concrete = tex(512, (g, s) => {
  g.fillStyle = '#9d988f'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 40; i++) { const r = rr(20, 90); const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, `rgba(${rand() < .5 ? '70,66,60' : '200,195,185'},${rr(.05, .14)})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(rand() * s, rand() * s); g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); }
  speckle(g, s, 9000, '60,55,50', 0.05, 0.15, 1, 2);
});
T.paver = tex(512, (g, s) => {
  g.fillStyle = '#b7b1a6'; g.fillRect(0, 0, s, s);
  speckle(g, s, 9000, '80,75,68', 0.05, 0.12, 1, 2);
  g.fillStyle = 'rgba(70,65,58,.5)'; g.fillRect(0, 0, s, 4); g.fillRect(0, 0, 4, s); g.fillRect(s / 2, 0, 4, s);
});
T.lawn = tex(512, (g, s) => { g.fillStyle = '#4b5a2c'; g.fillRect(0, 0, s, s); speckle(g, s, 30000, '30,45,15', 0.1, 0.35, 1, 3); speckle(g, s, 12000, '120,140,70', 0.08, 0.25, 1, 2); });
T.asphalt = tex(512, (g, s) => { g.fillStyle = '#3a3a3a'; g.fillRect(0, 0, s, s); speckle(g, s, 30000, '0,0,0', 0.1, 0.3, 1, 2); speckle(g, s, 8000, '140,140,140', 0.1, 0.3, 1, 2); });
T.fabric = tex(256, (g, s) => { g.fillStyle = '#d9d1c3'; g.fillRect(0, 0, s, s); for (let i = 0; i < s; i += 2) { g.fillStyle = `rgba(120,110,95,${rr(.03, .09)})`; g.fillRect(0, i, s, 1); g.fillRect(i, 0, 1, s); } });
T.rug = tex(512, (g, s) => { g.fillStyle = '#cfc4b0'; g.fillRect(0, 0, s, s); for (let i = 0; i < s; i += 3) { g.fillStyle = `rgba(110,95,75,${rr(.05, .14)})`; g.fillRect(0, i, s, 1.5); } g.strokeStyle = 'rgba(90,78,60,.35)'; g.lineWidth = 10; g.strokeRect(30, 30, s - 60, s - 60); });
T.art = tex(512, (g, s) => {
  g.fillStyle = '#e9e2d4'; g.fillRect(0, 0, s, s);
  g.fillStyle = '#c4a27c'; g.beginPath(); g.arc(s * .38, s * .62, s * .26, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2b2b29'; g.fillRect(s * .55, s * .12, s * .08, s * .76);
  g.strokeStyle = '#5e6b4e'; g.lineWidth = 14; g.beginPath(); g.arc(s * .7, s * .35, s * .18, Math.PI, 0); g.stroke();
  speckle(g, s, 3000, '80,70,60', 0.02, 0.06, 1, 3);
}, true);

/* ================= materiais ================= */
const std = (o, tile = 1) => { const m = new THREE.MeshStandardMaterial(o); m.userData.tile = tile; return m; };
const M = {
  oak: std({ map: T.oak, roughness: 0.5 }, 2.2),
  walnut: std({ map: T.walnut, roughness: 0.55 }, 1.4),
  slat: std({ map: T.slat, roughness: 0.7 }, 0.6),
  slatBack: std({ color: 0x15110d, roughness: 0.9 }),
  soffit: std({ map: T.soffit, roughness: 0.6 }, 3),
  trav: std({ map: T.trav, roughness: 0.75 }, 2.4),
  plaster: std({ map: T.plaster, roughness: 0.95 }, 2),
  plasterExt: std({ map: T.plaster, color: 0xd6d1c8, roughness: 0.95 }, 2),
  concrete: std({ map: T.concrete, roughness: 0.9 }, 2),
  paver: std({ map: T.paver, roughness: 0.85 }, 1.2),
  lawn: std({ map: T.lawn, roughness: 1 }, 3),
  asphalt: std({ map: T.asphalt, roughness: 0.95 }, 4),
  dark: std({ color: 0x1b1c1c, roughness: 0.5, metalness: 0.3 }),
  alu: std({ color: 0x121212, roughness: 0.35, metalness: 0.7 }),
  brass: std({ color: 0xc9a066, roughness: 0.28, metalness: 1 }),
  led: new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffd49a, emissiveIntensity: 6 }),
  ledSoft: new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffcf8a, emissiveIntensity: 2.2 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x9fb3b4, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.14, envMapIntensity: 2.5, side: THREE.DoubleSide, depthWrite: false }),
  fabric: std({ map: T.fabric, roughness: 1 }, 0.6),
  cushion: std({ map: T.fabric, color: 0xb8ab96, roughness: 1 }, 0.6),
  leather: std({ color: 0x8a5532, roughness: 0.45 }),
  rug: std({ map: T.rug, roughness: 1 }),
  travTable: std({ map: T.trav, roughness: 0.4 }, 1.2),
  leaf: std({ color: 0x3f5a2b, roughness: 0.75, side: THREE.DoubleSide }),
  olive: std({ color: 0x66753f, roughness: 0.95 }),
  bark: std({ color: 0x4a3c30, roughness: 1 }),
  pot: std({ color: 0x3b3a37, roughness: 0.8 }),
  soil: std({ color: 0x2a2219, roughness: 1 }),
  art: std({ map: T.art, roughness: 0.9 }),
  ceramic: std({ color: 0xe8e2d8, roughness: 0.3 }),
  black: std({ color: 0x1d1d1d, roughness: 0.6 }),
  hedge: std({ color: 0x33421f, roughness: 1 }),
  far: std({ color: 0x2c3524, roughness: 1 }),
};

/* ================= geometria ================= */
const root = new THREE.Group(); scene.add(root);
// Caixa por extensões, com UV em escala real (a textura repete a cada `tile` metros)
function B(x0, x1, y0, y1, z0, z1, mat, opt = {}) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const g = new THREE.BoxGeometry(w, h, d);
  const tile = opt.tile || mat.userData?.tile || 1;
  const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
  const m = new THREE.Mesh(g, mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.castShadow = opt.cast !== false; m.receiveShadow = true;
  (opt.parent || root).add(m);
  return m;
}
// Ripado vertical: fundo escuro + ripas instanciadas com sombra entre elas
function slats(x0, x1, y0, y1, z, dir = 1) {
  B(x0, x1, y0, y1, z - 0.12 * dir, z, M.slatBack, { cast: false });
  const w = 0.075, gap = 0.035, n = Math.floor((x1 - x0) / (w + gap));
  const g = new THREE.BoxGeometry(w, y1 - y0, 0.045);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.3 + rand(), uv.getY(i) * (y1 - y0) / 1.2);
  const im = new THREE.InstancedMesh(g, M.slat, n);
  const o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { o.position.set(x0 + gap / 2 + w / 2 + i * (w + gap), (y0 + y1) / 2, z + 0.0225 * dir); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
  im.castShadow = true; im.receiveShadow = true; root.add(im);
}
// Vidro com caixilho preto e montantes
function glazing(x0, x1, y0, y1, z, mullions = [], vertical = true) {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), M.glass);
  p.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); p.renderOrder = 2; root.add(p);
  const t = 0.06, d = 0.1;
  B(x0, x1, y0, y0 + t, z - d / 2, z + d / 2, M.alu); B(x0, x1, y1 - t, y1, z - d / 2, z + d / 2, M.alu);
  B(x0, x0 + t, y0, y1, z - d / 2, z + d / 2, M.alu); B(x1 - t, x1, y0, y1, z - d / 2, z + d / 2, M.alu);
  mullions.forEach(m => vertical ? B(m - t / 2, m + t / 2, y0, y1, z - d / 2, z + d / 2, M.alu) : B(x0, x1, m - t / 2, m + t / 2, z - d / 2, z + d / 2, M.alu));
}
// Planta: copa irregular feita de esferas deformadas
function foliage(cx, cy, cz, r, n, mat, spread = 1) {
  const grp = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const g = new THREE.SphereGeometry(r * rr(0.4, 0.75), 18, 12);
    const p = g.attributes.position, ph = [rand() * 9, rand() * 9, rand() * 9];
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const s = 1 + 0.18 * Math.sin(x * 7 + ph[0]) * Math.sin(y * 6 + ph[1]) + 0.12 * Math.sin(z * 9 + ph[2]); p.setXYZ(k, x * s, y * s * 0.85, z * s); }
    g.computeVertexNormals();
    const mm = mat.clone(); mm.color.offsetHSL(rr(-0.02, 0.02), rr(-0.08, 0.06), rr(-0.07, 0.05));
    const m = new THREE.Mesh(g, mm);
    m.position.set(cx + rr(-r, r) * spread, cy + rr(-r * .4, r * .6), cz + rr(-r, r) * spread * 0.7);
    m.castShadow = true; m.receiveShadow = true; grp.add(m);
  }
  root.add(grp); return grp;
}
function trunk(x, z, y0, h, lean = 0.2, r = 0.07) {
  const pts = [new THREE.Vector3(x, y0, z), new THREE.Vector3(x + lean * .3, y0 + h * .4, z + rr(-.1, .1)), new THREE.Vector3(x + lean, y0 + h, z + rr(-.15, .15))];
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, r, 8), M.bark);
  m.castShadow = true; root.add(m);
}
// Capim ornamental em jardineira
function grasses(x0, x1, z0, z1, y, n, h = 0.6) {
  const g = new THREE.ConeGeometry(0.012, 1, 3); g.translate(0, 0.5, 0);
  const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.9 }), n);
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    o.position.set(rr(x0, x1), y, rr(z0, z1));
    o.rotation.set(rr(-.35, .35), rand() * 6.28, rr(-.35, .35));
    o.scale.set(1, h * rr(0.6, 1.3), 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, c.setHSL(rr(0.2, 0.27), rr(0.35, 0.55), rr(0.22, 0.38)));
  }
  im.castShadow = true; root.add(im);
}

/* ================= TERRENO E ENTORNO ================= */
B(-80, 80, -0.05, 0, -80, 40, M.lawn, { cast: false });
B(-80, 80, 0, 0.03, 8, 10.5, M.paver, { cast: false });         // calçada
B(-80, 80, -0.04, 0.005, 10.5, 22, M.asphalt, { cast: false }); // rua
B(-80, 80, 0, 0.12, 10.35, 10.5, M.concrete);                   // guia
// caminho de pisantes até a entrada
for (let i = 0; i < 6; i++) B(-2.9, -1.1, 0, 0.04, 7.3 - i * 1.0, 7.3 - i * 1.0 + 0.6, M.paver);
// faixa de seixos e piso junto à casa
B(-8, 8, 0, 0.02, 0, 0.6, M.concrete, { cast: false });
// árvores de fundo (silhuetas)
for (let i = 0; i < 46; i++) {
  const a = rr(-1.2, 1.2) + Math.PI, d = rr(22, 55);
  const x = Math.sin(a) * d * 1.6, z = Math.cos(a) * d - 6;
  if (z > -14) continue;
  foliage(x, rr(5, 9), z, rr(2.5, 4.5), 4, M.far, 0.8);
}
// sebe nos limites
B(-14, -8.2, 0, 1.6, -14, 4, M.hedge); B(8.2, 14, 0, 1.6, -14, 4, M.hedge);

/* ================= CASA ================= */
const FL = 0.3;   // piso interno
const H1 = 3.4;   // teto do térreo
const H2 = 6.6;   // teto do superior

// laje de piso
B(-7.2, 7.2, 0, FL, -12, 0.0, M.concrete);
// varanda de entrada em travertino + degraus
B(-3.6, -0.6, 0, FL, -1.2, 1.0, M.trav, { tile: 1.6 });
B(-3.8, -0.4, 0, FL / 2, 1.0, 1.6, M.trav, { tile: 1.6 });

/* --- ala esquerda: ripado de madeira --- */
slats(-7.2, -3.6, FL, H1, 0);
B(-3.6, -3.45, FL, H1, -1.2, 0, M.slatBack);           // lateral do recuo
slats(-3.6, -3.45, FL, H1, -1.2 + 0.001, 1);

/* --- parede da porta (recuada) --- */
const DX0 = -2.65, DX1 = -1.35, DH = FL + 2.85;          // vão da porta 1,30 × 2,85
glazing(-3.45, -2.75, FL, H1, -1.2);                     // vidro lateral esquerdo
glazing(-1.25, -0.6, FL, H1, -1.2);                      // vidro lateral direito
glazing(DX0, DX1, DH, H1, -1.2);                         // bandeira sobre a porta
B(-2.75, DX0, FL, H1, -1.26, -1.14, M.alu); B(DX1, -1.25, FL, H1, -1.26, -1.14, M.alu); // batentes
B(DX0, DX1, DH - 0.05, DH, -1.26, -1.14, M.alu);

/* --- porta pivotante de nogueira com puxador de latão --- */
const PIVOT = DX0 + 0.32;
const door = new THREE.Group(); door.position.set(PIVOT, 0, -1.2); root.add(door);
{
  const w = DX1 - DX0 - 0.02, h = DH - FL - 0.02, l = -0.31;
  const leaf = B(l, l + w, FL, FL + h, -0.035, 0.035, M.walnut, { parent: door });
  for (let i = 1; i < 5; i++) B(l, l + w, FL + h * i / 5 - 0.006, FL + h * i / 5 + 0.006, 0.034, 0.038, M.black, { parent: door, cast: false });
  const hx = l + w - 0.17;
  B(hx - 0.018, hx + 0.018, FL + 0.55, FL + 2.15, 0.09, 0.126, M.brass, { parent: door });
  B(hx - 0.01, hx + 0.01, FL + 0.6, FL + 0.64, 0.035, 0.09, M.brass, { parent: door });
  B(hx - 0.01, hx + 0.01, FL + 2.06, FL + 2.1, 0.035, 0.09, M.brass, { parent: door });
  B(hx - 0.018, hx + 0.018, FL + 0.9, FL + 1.8, -0.126, -0.09, M.brass, { parent: door });
  leaf.castShadow = true;
}

/* --- pilares de travertino (dois pavimentos) --- */
B(-0.6, 0.4, 0, H2 + 0.3, -0.6, 0.25, M.trav);
B(4.4, 5.4, 0, H2 + 0.3, -0.6, 0.25, M.trav);

/* --- pano de vidro da sala --- */
glazing(0.4, 4.4, FL, H1, 0, [1.73, 3.07]);

/* --- ala direita (garagem) --- */
B(5.4, 7.2, FL, H1, -0.3, 0, M.plasterExt);
B(5.55, 7.05, 0.02, 2.7, -0.02, 0.02, M.dark);
for (let i = 1; i < 6; i++) B(5.55, 7.05, 0.02 + i * 0.45, 0.03 + i * 0.45, 0.02, 0.03, M.black, { cast: false });

/* --- laje entre pisos e marquise --- */
B(-7.6, 5.4, H1, H1 + 0.32, -10, 0.4, M.dark);
B(-7.6, -0.6, H1 + 0.02, H1 + 0.3, 0.4, 1.9, M.dark);             // marquise sobre a entrada
B(-7.5, -0.6, H1 - 0.02, H1 + 0.02, -1.2, 1.85, M.soffit, { cast: false }); // forro de madeira
B(-7.4, -0.7, H1 - 0.04, H1 - 0.02, 1.7, 1.74, M.led, { cast: false });       // fita de LED
B(-2.3, -1.7, H1 - 0.04, H1 - 0.02, 0.2, 0.24, M.led, { cast: false });
B(-3.3, -2.9, H1 - 0.04, H1 - 0.02, -0.6, 0.8, M.led, { cast: false });       // LEDs em linha
B(-1.1, -0.9, H1 - 0.04, H1 - 0.02, -0.6, 0.8, M.led, { cast: false });

/* --- pavimento superior --- */
slats(-7.6, -0.6, H1 + 0.32, H2, 0.4);
// janela horizontal no ripado
B(-6.4, -3.6, 4.3, 6.0, 0.25, 0.45, M.slatBack, { cast: false });
glazing(-6.3, -3.7, 4.35, 5.95, 0.46, [-5.0]);
// vidro alto entre pilares
glazing(0.4, 4.4, H1 + 0.32, H2, 0, [1.73, 3.07]);
B(5.4, 7.2, H1 + 0.32, H2, -0.6, -0.3, M.plasterExt);
// cobertura com beiral fino
B(-7.9, 7.5, H2, H2 + 0.3, -10.4, 0.8, M.dark);
B(-7.8, 7.4, H2 - 0.02, H2, 0.3, 0.78, M.soffit, { cast: false });

/* ================= INTERIOR ================= */
// piso, forro e paredes do térreo
B(-3.45, 5.4, FL, FL + 0.02, -9, -0.05, M.oak, { cast: false });
B(-7.2, 7.2, H1 - 0.1, H1, -10, -0.05, M.plaster, { cast: false });
B(-7.2, 7.2, FL, H1, -9.2, -9, M.plaster);                       // fundo
B(-3.6, -3.45, FL, H1, -9, -1.2, M.plaster);                      // divisória esquerda
B(5.4, 5.6, FL, H1, -9, -0.6, M.plaster);                         // divisória direita
// rodapés
B(-3.45, 5.4, FL, FL + 0.08, -9, -8.98, M.black, { cast: false }); B(-3.45, -3.43, FL, FL + 0.08, -9, -1.2, M.black, { cast: false });
// spots embutidos no forro
const downlights = [[-2, -2.5], [-2, -5], [0.5, -2], [0.5, -5.2], [2.5, -2], [2.5, -5.2], [4.3, -3.5], [1.5, -7.8], [3.5, -7.8]];
downlights.forEach(([x, z]) => { const d = new THREE.Mesh(new THREE.CircleGeometry(0.05, 20), M.led); d.rotation.x = Math.PI / 2; d.position.set(x, H1 - 0.105, z); root.add(d); });

// parede de destaque ripada no fundo com LED
for (let i = 0; i < 38; i++) { const x = 0.2 + i * 0.11; B(x, x + 0.075, FL + 0.02, H1 - 0.1, -9, -8.95, M.walnut, { tile: 1.2 }); }
B(0.2, 4.4, H1 - 0.16, H1 - 0.12, -8.95, -8.9, M.ledSoft, { cast: false });
// aparador e objetos
B(0.6, 4.0, FL + 0.18, FL + 0.6, -8.9, -8.45, M.walnut);
B(0.7, 3.9, FL + 0.02, FL + 0.18, -8.85, -8.5, M.black);
{ const v = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.42, 24), M.ceramic); v.position.set(1.1, FL + 0.81, -8.65); v.castShadow = true; root.add(v); }
{ const v = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 16), M.pot); v.position.set(3.4, FL + 0.72, -8.65); v.castShadow = true; root.add(v); }
// quadro na divisória
B(-3.45, -3.42, 1.0, 2.6, -6.6, -5.0, M.black);
{ const a = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), M.art); a.rotation.y = Math.PI / 2; a.position.set(-3.415, 1.8, -5.8); root.add(a); }

// tapete
B(-0.6, 3.8, FL + 0.02, FL + 0.035, -7.2, -3.4, M.rug, { cast: false });
// sofá em L
const S = (w, h, d, x, y, z, mat, r = 0.06) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; root.add(m); return m; };
const sy = FL + 0.02;
S(3.4, 0.22, 1.05, 1.6, sy + 0.17, -7.1, M.fabric);              // base
S(3.4, 0.5, 0.26, 1.6, sy + 0.52, -7.52, M.fabric);              // encosto
S(1.05, 0.22, 1.9, 3.82, sy + 0.17, -6.2, M.fabric);             // chaise
S(0.26, 0.42, 1.0, 4.42, sy + 0.42, -6.95, M.fabric);            // braço
for (let i = 0; i < 3; i++) S(1.05, 0.16, 0.9, 0.42 + i * 1.12, sy + 0.36, -7.03, M.fabric, 0.07); // assentos
for (let i = 0; i < 3; i++) S(0.5, 0.44, 0.16, 0.3 + i * 0.9, sy + 0.66, -7.32, M.cushion, 0.08).rotation.x = -0.15; // almofadas
// mesas de centro
{ const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.34, 48), M.travTable); t1.position.set(1.5, sy + 0.17, -5.2); t1.castShadow = t1.receiveShadow = true; root.add(t1);
  const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 40), M.walnut); t2.position.set(2.45, sy + 0.13, -4.6); t2.castShadow = true; root.add(t2);
  const bk = S(0.34, 0.06, 0.25, 1.35, sy + 0.37, -5.1, M.black, 0.01); bk.rotation.y = 0.3;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.ceramic); bowl.rotation.x = Math.PI; bowl.position.set(1.7, sy + 0.48, -5.3); root.add(bowl); }
// poltrona de couro
{ const g = new THREE.Group(); g.position.set(-0.6, 0, -4.2); g.rotation.y = 0.9; root.add(g);
  const add = (w, h, d, x, y, z, m, r) => { const s = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); s.position.set(x, y, z); s.castShadow = true; g.add(s); };
  add(0.85, 0.2, 0.8, 0, sy + 0.3, 0, M.leather, 0.07); add(0.85, 0.5, 0.14, 0, sy + 0.6, -0.36, M.leather, 0.06);
  add(0.12, 0.28, 0.75, -0.42, sy + 0.45, 0, M.leather, 0.05); add(0.12, 0.28, 0.75, 0.42, sy + 0.45, 0, M.leather, 0.05);
  for (const [x, z] of [[-.36, -.32], [.36, -.32], [-.36, .32], [.36, .32]]) add(0.04, 0.22, 0.04, x, sy + 0.1, z, M.walnut, 0.015); }
// luminária de arco
{ const pts = [new THREE.Vector3(4.6, sy, -7.6), new THREE.Vector3(4.6, sy + 1.6, -7.5), new THREE.Vector3(4.2, sy + 2.25, -6.4), new THREE.Vector3(3.5, sy + 2.05, -5.6)];
  const arc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.018, 8), M.brass); arc.castShadow = true; root.add(arc);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 32), M.black); base.position.set(4.6, sy + 0.03, -7.6); root.add(base);
  const shade = new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.brass); shade.position.set(3.5, sy + 2.0, -5.6); root.add(shade);
  const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), M.led); bulb.rotation.x = Math.PI / 2; bulb.position.set(3.5, sy + 1.99, -5.6); root.add(bulb);
  const l = new THREE.PointLight(0xffc98a, 3.5, 0, 2); l.position.set(3.5, sy + 1.85, -5.6); root.add(l); }
// planta grande junto ao vidro
{ const p = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.55, 32), M.pot); p.position.set(4.6, sy + 0.275, -1.1); p.castShadow = true; root.add(p);
  trunk(4.6, -1.1, sy + 0.5, 1.4, 0.1, 0.03);
  const lg = new THREE.SphereGeometry(0.16, 10, 6); lg.scale(1, 0.12, 0.65);
  const leaves = new THREE.InstancedMesh(lg, M.leaf, 90), o = new THREE.Object3D();
  for (let i = 0; i < 90; i++) { const a = rand() * 6.28, r = rr(0.05, 0.5), y = sy + rr(1.0, 2.2); o.position.set(4.6 + Math.cos(a) * r, y, -1.1 + Math.sin(a) * r); o.rotation.set(rr(-1, 1), a, rr(-.6, .6)); o.updateMatrix(); leaves.setMatrixAt(i, o.matrix); }
  leaves.castShadow = true; root.add(leaves); }
// porta para a cozinha (próxima etapa)
B(-3.0, -1.7, FL, FL + 2.7, -8.98, -8.94, M.walnut, { tile: 1.4 });
B(-3.05, -1.65, FL + 2.7, FL + 2.75, -8.99, -8.93, M.alu); B(-3.05, -3.0, FL, FL + 2.75, -8.99, -8.93, M.alu); B(-1.7, -1.65, FL, FL + 2.75, -8.99, -8.93, M.alu);
B(-1.86, -1.83, FL + 0.9, FL + 1.6, -8.94, -8.9, M.brass);

// interior do superior (visto pelos vidros)
B(-0.6, 5.4, H1 + 0.32, H1 + 0.34, -6, 0, M.oak, { cast: false });
B(-0.6, 5.4, H1 + 0.32, H2, -6.1, -6, M.plaster);
B(0.6, 3.6, H1 + 0.34, H1 + 0.84, -5.9, -3.9, M.fabric);          // cama (silhueta)
B(0.6, 3.6, H1 + 0.84, H1 + 1.9, -6, -5.9, M.walnut);              // cabeceira
B(-6.3, -0.7, H1 + 0.32, H1 + 0.34, -6, 0.3, M.oak, { cast: false });
B(-6.3, -0.7, H1 + 0.32, H2, -6.1, -6, M.plaster);

/* ================= PAISAGISMO ================= */
// jardineira de concreto em frente ao vidro, com capim e oliveira
B(0.45, 4.35, 0, 0.55, 0.35, 1.35, M.concrete);
B(0.55, 4.25, 0.5, 0.52, 0.45, 1.25, M.soil, { cast: false });
grasses(0.6, 4.2, 0.5, 1.2, 0.5, 900, 0.65);
trunk(2.9, 0.9, 0.5, 1.6, -0.3, 0.06); trunk(2.9, 0.9, 0.5, 1.3, 0.35, 0.045);
foliage(2.7, 2.75, 0.9, 0.36, 46, M.olive, 2.4);
// árvore da esquerda e canteiro
B(-7.2, -4.0, 0, 0.12, 0.6, 2.6, M.soil, { cast: false });
grasses(-7.0, -4.2, 0.8, 2.4, 0.1, 700, 0.5);
trunk(-5.6, 1.7, 0.1, 2.6, 0.2, 0.08);
foliage(-5.5, 3.5, 1.7, 0.5, 56, M.olive, 2.2);
// totem de mármore com número
B(-4.7, -3.95, 0, 1.45, 2.4, 2.85, M.trav, { tile: 0.9 });
B(-4.35, -4.05, 0.95, 1.25, 2.85, 2.87, M.black);
// balizadores de jardim
for (const x of [-3.3, -0.7]) { B(x - 0.05, x + 0.05, 0, 0.45, 3.2, 3.3, M.black); B(x - 0.04, x + 0.04, 0.38, 0.42, 3.3, 3.31, M.led, { cast: false }); }

/* ================= LUZ ================= */
// céu de fim de tarde
const sky = new Sky(); sky.scale.setScalar(4000); scene.add(sky);
const su = sky.material.uniforms;
su.turbidity.value = 9; su.rayleigh.value = 2.8; su.mieCoefficient.value = 0.005; su.mieDirectionalG.value = 0.86;
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(88.5), THREE.MathUtils.degToRad(-140));
su.sunPosition.value.copy(sunDir);
// sol baixo e quente vindo da esquerda
const sun = new THREE.DirectionalLight(0xffae72, 1.5);
sun.position.set(-26, 10, 18); sun.target.position.set(0, 0, -3);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -6, near: 1, far: 80 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0x8ea6c6, 0x3e352b, 0.55));
// marquise: luz quente para baixo
const canopy = new THREE.RectAreaLight(0xffcf96, 6, 6.4, 2.6); canopy.position.set(-4.1, H1 - 0.05, 0.4); canopy.lookAt(-4.1, 0, 0.4); scene.add(canopy);
// fachos nos pilares e na oliveira
const spot = (x, z, tx, ty, tz, i = 40, a = 0.38) => { const s = new THREE.SpotLight(0xffc88a, i, 0, a, 0.7, 2); s.position.set(x, 0.12, z); s.target.position.set(tx, ty, tz); scene.add(s, s.target); };
spot(-0.1, 0.55, -0.1, 4, 0.25); spot(4.9, 0.55, 4.9, 4, 0.25); spot(2.6, 0.6, 2.8, 2.6, 0.9, 25, 0.5); spot(-5.2, 2.6, -5.5, 3.2, 1.7, 25, 0.55);
// interior quente
const pl = (x, y, z, i = 4.2) => { const l = new THREE.PointLight(0xffd2a0, i, 0, 2); l.position.set(x, y, z); scene.add(l); };
pl(-2, 3.0, -2.6); pl(0.8, 3.0, -2.6); pl(3, 3.0, -2.6); pl(1.2, 3.0, -6.2); pl(3.6, 3.0, -6.2); pl(-1.8, 3.0, -6.6, 3);
pl(2.4, 6.2, -2.5, 9); pl(-3.6, 6.2, -2.5, 7);
const wash = new THREE.RectAreaLight(0xffd6a6, 3, 4.2, 0.3); wash.position.set(2.3, H1 - 0.2, -8.85); wash.lookAt(2.3, FL, -8.85); scene.add(wash);

/* ================= PÓS-PROCESSAMENTO ================= */
const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.5, 0.96);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ================= CÂMERA GUIADA PELO SCROLL ================= */
// p = fração do scroll da seção. Cada ponto: posição do olho e para onde olha.
const KF = [
  { p: 0.00, pos: [0.4, 1.8, 19.5], at: [2.4, 3.2, 0] },
  { p: 0.08, pos: [0.3, 1.8, 18.5], at: [2.2, 3.2, 0] },
  { p: 0.24, pos: [-1.1, 1.65, 10], at: [-1.9, 2.0, -1.2] },
  { p: 0.38, pos: [-2.0, 1.65, 3.6], at: [-2.0, 1.8, -1.2] },
  { p: 0.56, pos: [-2.0, 1.65, 2.7], at: [-2.0, 1.75, -1.2] },
  { p: 0.68, pos: [-2.0, 1.62, -0.5], at: [-1.9, 1.55, -5] },
  { p: 0.82, pos: [-1.7, 1.62, -2.4], at: [1.8, 1.05, -5.9] },
  { p: 1.00, pos: [-1.3, 1.66, -2.7], at: [2.2, 1.1, -6.3] },
];
const posCurve = new THREE.CatmullRomCurve3(KF.map(k => new THREE.Vector3(...k.pos)), false, 'centripetal');
const atCurve = new THREE.CatmullRomCurve3(KF.map(k => new THREE.Vector3(...k.at)), false, 'centripetal');
const tmpA = new THREE.Vector3();
function place(p) {
  let i = 0; while (i < KF.length - 2 && p > KF[i + 1].p) i++;
  const u = (i + range(p, KF[i].p, KF[i + 1].p)) / (KF.length - 1);
  camera.position.copy(posCurve.getPoint(u));
  camera.lookAt(atCurve.getPoint(u, tmpA));
  door.rotation.y = smooth(range(p, 0.4, 0.57)) * THREE.MathUtils.degToRad(96);
  const ho = 1 - smooth(range(p, 0.05, 0.15));
  hero.style.opacity = ho; hero.style.transform = `translateY(${(1 - ho) * -40}px)`; hero.style.visibility = ho <= 0 ? 'hidden' : 'visible';
  const c = smooth(range(p, 0.84, 0.93));
  capSala.style.opacity = c; capSala.style.transform = `translateY(${(1 - c) * 30}px)`;
}

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  camera.aspect = w / h; camera.fov = w / h < 0.8 ? 68 : 50; camera.updateProjectionMatrix();
  dirty = true;
}
let dirty = true, cur = -1, visible = true;
new ResizeObserver(resize).observe(canvas);
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(tour);

const progress = () => { const r = tour.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };
function frame() {
  requestAnimationFrame(frame);
  if (!visible) return;
  const target = progress();
  const next = cur < 0 ? target : cur + (target - cur) * 0.14;
  if (!dirty && Math.abs(next - cur) < 1e-5) return;
  cur = Math.abs(target - next) < 1e-5 ? target : next;
  place(cur);
  composer.render();
  dirty = false;
  if (loading.isConnected) loading.remove();
}
resize();
frame();
window.__house = { place, render: () => composer.render() }; // usado nos testes
