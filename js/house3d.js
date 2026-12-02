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
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';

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
renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 760 ? 1.5 : 1.75));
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
// Ruído de valor periódico (as texturas emendam sem costura) e fbm
let NS = 1;
const hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7 + NS * 74.7) * 43758.5453; return h - Math.floor(h); };
function vnoise(x, y, P) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const m = v => ((v % P) + P) % P, x0 = m(ix), y0 = m(iy), x1 = m(ix + 1), y1 = m(iy + 1);
  const a = hash(x0, y0), b = hash(x1, y0), c = hash(x0, y1), d = hash(x1, y1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm(x, y, P, oct = 5) { let v = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { v += a * vnoise(x * f, y * f, P * f); a *= 0.5; f *= 2; } return v; }
// gera textura de cor e normal map a partir de uma função de altura h(u,v) ∈ [0,1]
function fromHeight(size, heightFn, colorFn, strength = 2) {
  const H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = heightFn(x / size, y / size, x, y);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const cc = mk(), cn = mk(), gc = cc.getContext('2d'), gn = cn.getContext('2d');
  const ic = gc.createImageData(size, size), inn = gn.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, h = H[i];
    const dx = H[y * size + (x + 1) % size] - H[y * size + (x - 1 + size) % size];
    const dy = H[((y + 1) % size) * size + x] - H[((y - 1 + size) % size) * size + x];
    const nx = -dx * strength, ny = -dy * strength, l = Math.hypot(nx, ny, 1);
    inn.data[i * 4] = (nx / l * 0.5 + 0.5) * 255; inn.data[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; inn.data[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; inn.data[i * 4 + 3] = 255;
    const [r, g, b] = colorFn(h, x / size, y / size);
    ic.data[i * 4] = r; ic.data[i * 4 + 1] = g; ic.data[i * 4 + 2] = b; ic.data[i * 4 + 3] = 255;
  }
  gc.putImageData(ic, 0, 0); gn.putImageData(inn, 0, 0);
  const t = c => { const x = new THREE.CanvasTexture(c); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = ANISO; return x; };
  const color = t(cc); color.colorSpace = THREE.SRGBColorSpace;
  return { color, normal: t(cn) };
}
const withRepeat = (t, r) => { const c = t.clone(); c.repeat.set(r, r); c.needsUpdate = true; return c; };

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

// tábuas genéricas (deck de cumaru etc.)
function planks(hue, sat, l0, l1, rows, grainRgb) {
  return tex(1024, (g, s) => {
    const rh = s / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rand() * 400;
      while (x < s) {
        const len = rr(350, 650);
        g.fillStyle = `hsl(${hue + rr(-3, 3)},${sat + rr(-5, 5)}%,${rr(l0, l1)}%)`; g.fillRect(x, r * rh, len, rh);
        g.save(); g.beginPath(); g.rect(x, r * rh, len, rh); g.clip(); grain(g, x, r * rh, len, rh, 22, grainRgb, 0.05, 0.14); g.restore();
        g.fillStyle = 'rgba(30,18,10,.6)'; g.fillRect(x, r * rh, 3, rh); x += len;
      }
      g.fillStyle = 'rgba(25,15,8,.75)'; g.fillRect(0, r * rh, s, 5);
    }
  });
}
T.deck = planks(18, 38, 30, 40, 10, '40,20,10');
// quartzito branco com veios
T.quartz = tex(1024, (g, s) => {
  g.fillStyle = '#eeeae3'; g.fillRect(0, 0, s, s);
  for (let k = 0; k < 14; k++) {
    g.strokeStyle = `rgba(${rand() < .5 ? '120,115,108' : '170,150,120'},${rr(.12, .35)})`; g.lineWidth = rr(0.8, 3.5);
    g.beginPath(); let x = rand() * s, y = rand() * s; g.moveTo(x, y);
    for (let i = 0; i < 18; i++) { x += rr(20, 70); y += rr(-40, 40); g.lineTo(x, y); } g.stroke();
  }
  speckle(g, s, 3000, '150,145,138', 0.04, 0.1, 1, 2);
});
// porcelanato grande claro (cozinha)
T.porcelain = tex(1024, (g, s) => {
  g.fillStyle = '#d9d4cb'; g.fillRect(0, 0, s, s);
  speckle(g, s, 16000, '120,112,100', 0.03, 0.07, 1, 3);
  g.fillStyle = 'rgba(110,104,95,.55)'; g.fillRect(0, 0, s, 3); g.fillRect(0, 0, 3, s); g.fillRect(s / 2, 0, 3, s); g.fillRect(0, s / 2, s, 3);
});
// pastilha da piscina
T.poolTile = tex(512, (g, s) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = `hsl(${rr(178, 190)},${rr(40, 55)}%,${rr(52, 64)}%)`; g.fillRect(x * 32, y * 32, 31, 31); }
});
// linho (roupa de cama, cortina)
T.linen = tex(256, (g, s) => { g.fillStyle = '#f1ece3'; g.fillRect(0, 0, s, s); for (let i = 0; i < s; i += 2) { g.fillStyle = `rgba(150,138,120,${rr(.03, .1)})`; g.fillRect(0, i, s, 1); g.fillRect(i, 0, 1, s); } });
// folhas (cartões com transparência) para árvores realistas
T.leaves = tex(256, (g, s) => {
  g.clearRect(0, 0, s, s);
  for (let i = 0; i < 70; i++) {
    const x = rr(20, s - 20), y = rr(20, s - 20), a = rand() * 6.28, L = rr(14, 26);
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = `hsl(${rr(78, 100)},${rr(25, 45)}%,${rr(24, 42)}%)`;
    g.beginPath(); g.ellipse(0, 0, L, L * 0.32, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(30,40,20,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L, 0); g.stroke();
    g.restore();
  }
});
// normal map de ondulação da água, gerado a partir de um mapa de altura
T.water = (() => {
  const s = 512, h = new Float32Array(s * s);
  const waves = Array.from({ length: 18 }, () => ({ kx: rr(-1, 1) * rr(8, 30), ky: rr(-1, 1) * rr(8, 30), ph: rand() * 9, a: rr(0.3, 1) }));
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    let v = 0; for (const w of waves) v += w.a * Math.sin((x * Math.round(w.kx) + y * Math.round(w.ky)) * 2 * Math.PI / s + w.ph);
    h[y * s + x] = v;
  }
  const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'); const img = g.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = h[y * s + (x + 1) % s] - h[y * s + (x - 1 + s) % s], dy = h[((y + 1) % s) * s + x] - h[((y - 1 + s) % s) * s + x];
    const nx = -dx * 0.15, ny = -dy * 0.15, nz = 1, l = Math.hypot(nx, ny, nz), i = (y * s + x) * 4;
    img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t;
})();

// bouclé: laçadas pequenas e irregulares
NS = 3;
const loops = Array.from({ length: 2600 }, () => [rand(), rand(), rr(0.004, 0.011)]);
T.boucle = (() => {
  const size = 512, G = new Float32Array(size * size);
  for (const [lx, ly, r] of loops) {
    const R = Math.ceil(r * size);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const d = Math.hypot(dx, dy) / R; if (d > 1) continue;
      const x = (Math.floor(lx * size) + dx + size) % size, y = (Math.floor(ly * size) + dy + size) % size;
      G[y * size + x] = Math.max(G[y * size + x], Math.cos(d * Math.PI / 2) * (0.6 + 0.4 * Math.sin(d * 9)));
    }
  }
  return fromHeight(size, (u, v, x, y) => 0.75 * G[y * size + x] + 0.25 * fbm(u * 16, v * 16, 16, 3),
    h => { const k = 0.72 + 0.28 * h; return [236 * k, 229 * k, 216 * k]; }, 5);
})();
// trama de linho: fios cruzados com irregularidades (slub)
NS = 5;
T.weave = fromHeight(512, (u, v) => {
  const f = 96, x = u * f, y = v * f;
  const over = (Math.floor(x) + Math.floor(y)) % 2 === 0;
  const warp = 0.5 + 0.5 * Math.sin(y * Math.PI * 2), weft = 0.5 + 0.5 * Math.sin(x * Math.PI * 2);
  const slub = fbm(u * 4, v * 64, 4, 3) * 0.35;
  return 0.6 * (over ? warp : weft) + slub;
}, h => { const k = 0.8 + 0.2 * h; return [242 * k, 236 * k, 226 * k]; }, 3);
// couro: grão fino + vincos suaves + variação de tom
NS = 7;
T.leather = fromHeight(512, (u, v) => {
  const grain = 1 - Math.abs(fbm(u * 48, v * 48, 48, 3) * 2 - 1);
  const crease = Math.pow(1 - Math.abs(Math.sin((u * 5 + fbm(u * 3, v * 3, 3, 3) * 2) * Math.PI)), 12);
  return 0.7 * grain - 0.25 * crease;
}, (h, u, v) => { const t = fbm(u * 3, v * 3, 3, 4); const k = 0.82 + 0.3 * t + 0.08 * h; return [150 * k, 92 * k, 55 * k]; }, 2.2);
// mármore Calacatta: fundo branco nebuloso, um veio principal sinuoso com halo e veios finos raros
NS = 11;
T.marble = fromHeight(1024, (u, v) => {
  const wx = fbm(u * 2, v * 2, 2, 5), wy = fbm(u * 2 + 5.2, v * 2 + 1.3, 2, 5);
  const f1 = fbm(u * 1.5 + wx * 1.4, v * 1.5 + wy * 1.4, 1.5 * 1, 6);
  const width = 0.006 + 0.016 * fbm(u * 3 + 9, v * 3, 3, 3);
  const d1 = (f1 - 0.5) / width;
  const main = Math.exp(-d1 * d1), halo = Math.exp(-Math.pow((f1 - 0.5) / 0.06, 2)) * 0.22;
  const f2 = fbm(u * 4 + wy * 2, v * 4 + wx * 2, 4, 5);
  const d2 = (f2 - 0.47) / 0.0035;
  const thin = Math.exp(-d2 * d2) * 0.55 * (fbm(u * 2 + 3, v * 2 + 3, 2, 3) > 0.48 ? 1 : 0.25);
  return 1 - Math.min(1, main * 0.95 + halo + thin);
}, (h, u, v) => {
  const cloud = fbm(u * 6, v * 6, 6, 4), vein = 1 - h;
  const warm = fbm(u * 2 + 7, v * 2, 2, 3);
  const base = 242 + 9 * (cloud - 0.5);
  return [base - vein * (120 - warm * 40), base - vein * (124 - warm * 28) - 1, base - vein * (124 - warm * 5) - 4];
}, 0.8);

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
  fabric: new THREE.MeshPhysicalMaterial({ map: withRepeat(T.boucle.color, 5), normalMap: withRepeat(T.boucle.normal, 5), color: 0xe8e1d3, roughness: 1, sheen: 1, sheenRoughness: 0.75, sheenColor: 0xfff6e8 }),
  cushion: new THREE.MeshPhysicalMaterial({ map: withRepeat(T.weave.color, 3), normalMap: withRepeat(T.weave.normal, 3), color: 0xb79f7d, roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: 0xe6d2b0 }),
  leather: new THREE.MeshPhysicalMaterial({ map: withRepeat(T.leather.color, 3), normalMap: withRepeat(T.leather.normal, 3), normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5 }),
  rug: std({ map: T.rug, roughness: 1 }),
  travTable: new THREE.MeshPhysicalMaterial({ map: T.marble.color, normalMap: T.marble.normal, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.14, clearcoat: 0.5, clearcoatRoughness: 0.12 }),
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
  deck: std({ map: T.deck, roughness: 0.7 }, 2.6),
  quartz: Object.assign(new THREE.MeshPhysicalMaterial({ map: T.marble.color, normalMap: T.marble.normal, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.14, clearcoat: 0.5, clearcoatRoughness: 0.12 }), { userData: { tile: 2.0 } }),
  porcelain: std({ map: T.porcelain, roughness: 0.35 }, 2.4),
  poolTile: std({ map: T.poolTile, roughness: 0.4 }, 1),
  linen: new THREE.MeshPhysicalMaterial({ map: withRepeat(T.weave.color, 4), normalMap: withRepeat(T.weave.normal, 4), color: 0xf6f2ea, roughness: 1, sheen: 1, sheenRoughness: 0.8, sheenColor: 0xffffff }),
  duvet: new THREE.MeshPhysicalMaterial({ map: withRepeat(T.weave.color, 9), normalMap: withRepeat(T.weave.normal, 9), color: 0xe9e0d0, roughness: 1, sheen: 1, sheenRoughness: 0.8, sheenColor: 0xfff8ec, side: THREE.DoubleSide }),
  throw: new THREE.MeshPhysicalMaterial({ map: withRepeat(T.boucle.color, 6), normalMap: withRepeat(T.boucle.normal, 6), color: 0x6f7a52, roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: 0xb8c48e, side: THREE.DoubleSide }),
  boucle: new THREE.MeshPhysicalMaterial({ map: withRepeat(T.boucle.color, 3), normalMap: withRepeat(T.boucle.normal, 3), color: 0xd9ccb5, roughness: 1, sheen: 1, sheenRoughness: 0.7, sheenColor: 0xfff2dc }),
  curtain: new THREE.MeshStandardMaterial({ map: T.linen, color: 0xf4efe6, roughness: 1, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
  darkGlass: std({ color: 0x0c0d0e, roughness: 0.08, metalness: 0.4 }),
  water: new THREE.MeshPhysicalMaterial({ color: 0x2b8f93, roughness: 0.04, metalness: 0, normalMap: T.water, normalScale: new THREE.Vector2(0.35, 0.35), transparent: true, opacity: 0.8, envMapIntensity: 2.2 }),
  leafCard: new THREE.MeshStandardMaterial({ map: T.leaves, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 }),
  poolLight: new THREE.MeshStandardMaterial({ color: 0xbff7ff, emissive: 0x8ef0ff, emissiveIntensity: 5 }),
};
// relevo sutil nos materiais (madeira, pedra, reboco)
for (const [k, sc] of [['oak', 0.8], ['walnut', 0.8], ['slat', 1.2], ['trav', 1.6], ['plaster', 0.5], ['concrete', 1.2], ['deck', 1.4], ['paver', 1.2]]) { M[k].bumpMap = M[k].map; M[k].bumpScale = sc; }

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
    o.rotation.set(rr(-.25, .25), rand() * 6.28, rr(-.25, .25));
    o.scale.set(1, h * rr(0.6, 1.3), 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, c.setHSL(rr(0.2, 0.27), rr(0.35, 0.55), rr(0.22, 0.38)));
  }
  im.castShadow = true; root.add(im);
}

// Árvore com galhos e milhares de folhas (cartões com transparência)
function leafTree(x, z, y0, h, crown, cards = 700, lean = 0.15, size = 0.55) {
  const trunks = 2 + Math.floor(rand() * 2);
  for (let i = 0; i < trunks; i++) trunk(x + rr(-.1, .1), z + rr(-.1, .1), y0, h * rr(0.75, 1), rr(-lean, lean) * 2, 0.04 + rand() * 0.04);
  const g = new THREE.PlaneGeometry(size, size);
  const im = new THREE.InstancedMesh(g, M.leafCard, cards);
  const o = new THREE.Object3D(), c = new THREE.Color();
  const centers = Array.from({ length: 6 }, () => [x + rr(-crown, crown) * 0.7, y0 + h + rr(-crown * 0.3, crown * 0.5), z + rr(-crown, crown) * 0.7]);
  for (let i = 0; i < cards; i++) {
    const [cx, cy, cz] = centers[i % centers.length];
    const r = crown * 0.55 * Math.cbrt(rand());
    const th = rand() * 6.28, ph = Math.acos(rr(-1, 1));
    o.position.set(cx + r * Math.sin(ph) * Math.cos(th), cy + r * Math.cos(ph) * 0.7, cz + r * Math.sin(ph) * Math.sin(th));
    o.rotation.set(rand() * 6.28, rand() * 6.28, rand() * 6.28);
    const sc = rr(0.6, 1.15); o.scale.set(sc, sc, sc); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, c.setHSL(rr(0.2, 0.26), rr(0.15, 0.35), rr(0.55, 0.85)));
  }
  im.castShadow = true; im.receiveShadow = true; root.add(im);
}

// normais nulas viram NaN no shader (e o bloom espalha pixels pretos): troca por "para cima"
function safeNormals(g) {
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) { const x = n.getX(i), y = n.getY(i), z = n.getZ(i); if (!(Math.hypot(x, y, z) > 1e-4)) n.setXYZ(i, 0, 1, 0); }
  n.needsUpdate = true; return g;
}
// Estofado estufado: caixa arredondada inflada no meio da face (eixo da espessura)
function puffy(w, h, d, r, axis = 'y', inflate = 0.03, seg = 8) {
  const g = new RoundedBoxGeometry(w, h, d, seg, r), p = g.attributes.position;
  const half = { x: w / 2, y: h / 2, z: d / 2 };
  const others = { x: ['y', 'z'], y: ['x', 'z'], z: ['x', 'y'] }[axis];
  const get = { x: i => p.getX(i), y: i => p.getY(i), z: i => p.getZ(i) };
  const set = { x: (i, v) => p.setX(i, v), y: (i, v) => p.setY(i, v), z: (i, v) => p.setZ(i, v) };
  for (let i = 0; i < p.count; i++) {
    const a = get[others[0]](i) / half[others[0]], b = get[others[1]](i) / half[others[1]];
    const f = Math.max(0, 1 - a * a) * Math.max(0, 1 - b * b);
    const v = get[axis](i); set[axis](i, v + Math.sign(v) * inflate * f);
  }
  g.computeVertexNormals();
  return safeNormals(g);
}
// Tecido sobre a cama: cobre o topo e cai pelas laterais e pelos pés, com dobras
function drape({ x0, x1, zc, width, top, side = 0.3, foot = 0.3, wrinkle = 0.012, mat, seed: sd = 1 }) {
  const nx = 90, nz = 90, g = new THREE.PlaneGeometry(1, 1, nx, nz), p = g.attributes.position;
  const L = (x1 - x0) + foot, Wt = width + 2 * side, hw = width / 2;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) + 0.5, b = p.getY(i) + 0.5;
    const along = a * L - foot;                 // < 0 = parte que cai nos pés
    const across = (b - 0.5) * Wt;              // |across| > hw = parte que cai na lateral
    let x = x0 + Math.max(along, 0), z = zc + Math.max(-hw, Math.min(hw, across)), y = top;
    const ds = Math.max(0, Math.abs(across) - hw), df = Math.max(0, -along);
    // canto arredondado ao passar da borda
    const rs = Math.min(ds, 0.05), rf = Math.min(df, 0.05);
    z += Math.sign(across) * (rs > 0 ? 0.03 * Math.sin(rs / 0.05 * Math.PI / 2) : 0);
    x -= rf > 0 ? 0.03 * Math.sin(rf / 0.05 * Math.PI / 2) : 0;
    y -= ds + df;
    // dobras: ondas que ficam mais fortes onde o tecido cai
    const fall = Math.min(1, (ds + df) * 6);
    const n = Math.sin(z * 23 + sd) * Math.sin(x * 7 + sd * 2) + 0.6 * Math.sin(x * 19 - z * 5 + sd);
    const off = wrinkle * (0.35 + fall * 1.6) * n;
    if (ds > 0) z += Math.sign(across) * off; else if (df > 0) x -= off; else y += off * 0.5 + 0.012;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); safeNormals(g);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; root.add(m);
  return m;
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
// árvores de fundo, ao redor do terreno
for (let i = 0; i < 26; i++) {
  const a = rand() * Math.PI * 2, d = rr(24, 48);
  const x = Math.cos(a) * d * 1.3, z = Math.sin(a) * d - 10;
  if (z > 4 && Math.abs(x) < 30) continue;                    // não tapa a vista da rua
  leafTree(x, z, 0, rr(4, 7), rr(2.4, 3.6), 650, 0.3);
}
// sebe nos limites
B(-14, -8.2, 0, 1.6, -14, 4, M.hedge); B(8.2, 14, 0, 1.6, -14, 4, M.hedge);

/* ================= CASA ================= */
const FL = 0.3;   // piso interno
const H1 = 3.4;   // teto do térreo
const H2 = 6.6;   // teto do superior

// laje de piso
B(-7.2, 7.2, 0, FL, -15.2, 0.0, M.concrete);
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
B(-7.2, 7.2, H1 - 0.1, H1, -15, -0.05, M.plaster, { cast: false });
// parede do fundo da sala, com vão da porta da cozinha (x -3,05 a -1,65)
B(-7.2, -3.05, FL, H1, -9.2, -9, M.plaster); B(-1.65, 7.2, FL, H1, -9.2, -9, M.plaster); B(-3.05, -1.65, FL + 2.75, H1, -9.2, -9, M.plaster);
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
const P = (geo, x, y, z, mat) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; root.add(m); return m; };
for (let i = 0; i < 3; i++) P(puffy(1.08, 0.16, 0.9, 0.06, 'y', 0.035), 0.42 + i * 1.12, sy + 0.36, -7.03, M.fabric);       // assentos
for (let i = 0; i < 3; i++) P(puffy(1.08, 0.42, 0.18, 0.07, 'z', 0.05), 0.42 + i * 1.12, sy + 0.66, -7.38, M.fabric).rotation.x = -0.12; // encostos soltos
P(puffy(1.0, 0.16, 1.8, 0.06, 'y', 0.035), 3.82, sy + 0.36, -6.15, M.fabric);                                              // assento da chaise
const pil = [[0.25, -0.2, M.cushion], [0.95, 0.12, M.throw], [1.95, -0.1, M.cushion], [2.75, 0.18, M.leather]];
for (const [x, rz, mat] of pil) { const c = P(puffy(0.48, 0.48, 0.14, 0.06, 'z', 0.07), x, sy + 0.7, -7.2, mat); c.rotation.set(-0.25, 0, rz); }
// mesas de centro
{ const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.34, 48), M.travTable); t1.position.set(1.5, sy + 0.17, -5.2); t1.castShadow = t1.receiveShadow = true; root.add(t1);
  const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 40), M.walnut); t2.position.set(2.45, sy + 0.13, -4.6); t2.castShadow = true; root.add(t2);
  const bk = S(0.34, 0.06, 0.25, 1.35, sy + 0.37, -5.1, M.black, 0.01); bk.rotation.y = 0.3;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.ceramic); bowl.rotation.x = Math.PI; bowl.position.set(1.7, sy + 0.48, -5.3); root.add(bowl); }
// poltrona de couro
{ const g = new THREE.Group(); g.position.set(-0.6, 0, -4.2); g.rotation.y = 0.9; root.add(g);
  const add = (w, h, d, x, y, z, m, r) => { const s = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); s.position.set(x, y, z); s.castShadow = true; g.add(s); };
  const pf = (geo, x, y, z) => { const s = new THREE.Mesh(geo, M.leather); s.position.set(x, y, z); s.castShadow = true; g.add(s); return s; };
  pf(puffy(0.72, 0.16, 0.72, 0.06, 'y', 0.04), 0, sy + 0.36, 0.02); pf(puffy(0.72, 0.5, 0.16, 0.06, 'z', 0.05), 0, sy + 0.66, -0.3).rotation.x = -0.12;
  add(0.85, 0.12, 0.8, 0, sy + 0.24, 0, M.leather, 0.05);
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
// porta de giro sala → cozinha
B(-3.1, -1.6, FL + 2.75, FL + 2.8, -9.22, -8.98, M.alu); B(-3.1, -3.05, FL, FL + 2.8, -9.22, -8.98, M.alu); B(-1.65, -1.6, FL, FL + 2.8, -9.22, -8.98, M.alu);
const door2 = new THREE.Group(); door2.position.set(-3.05, 0, -9.1); root.add(door2);
B(0.01, 1.39, FL + 0.01, FL + 2.74, -0.025, 0.025, M.walnut, { parent: door2, tile: 1.4 });
B(1.18, 1.21, FL + 0.8, FL + 1.7, 0.025, 0.05, M.brass, { parent: door2 }); B(1.18, 1.21, FL + 0.8, FL + 1.7, -0.05, -0.025, M.brass, { parent: door2 });

// interior do superior (visto pelos vidros)
B(-0.6, 5.4, H1 + 0.32, H1 + 0.34, -6, 0, M.oak, { cast: false });
B(-0.6, 5.4, H1 + 0.32, H2, -6.1, -6, M.plaster);
B(0.6, 3.6, H1 + 0.34, H1 + 0.84, -5.9, -3.9, M.fabric);          // cama (silhueta)
B(0.6, 3.6, H1 + 0.84, H1 + 1.9, -6, -5.9, M.walnut);              // cabeceira
B(-6.3, -0.7, H1 + 0.32, H1 + 0.34, -6, 0.3, M.oak, { cast: false });
B(-6.3, -0.7, H1 + 0.32, H2, -6.1, -6, M.plaster);

/* ================= COZINHA (x -7 a 0,5 · z -9,2 a -15) ================= */
B(-7.0, 0.5, FL, FL + 0.02, -15, -9.2, M.porcelain, { cast: false });
B(-7.2, -7.0, 0, H1, -15, -9.2, M.plasterExt);                    // parede externa esquerda
// divisória cozinha | suíte com vão de porta (z -12,55 a -11,45)
B(0.5, 0.7, FL, H1, -11.45, -9.2, M.plaster); B(0.5, 0.7, FL, H1, -15, -12.55, M.plaster); B(0.5, 0.7, FL + 2.75, H1, -12.55, -11.45, M.plaster);
// marcenaria alta na parede esquerda (geladeira, fornos, despensa)
B(-7.0, -6.35, FL, H1 - 0.1, -11.6, -9.2, M.walnut, { tile: 2.4 });
for (const z of [-9.8, -10.4, -11.0]) B(-6.35, -6.33, FL + 0.05, H1 - 0.15, z - 0.005, z + 0.005, M.black, { cast: false });
B(-6.36, -6.33, FL + 0.95, FL + 1.55, -11.5, -10.95, M.darkGlass); B(-6.36, -6.33, FL + 1.6, FL + 2.0, -11.5, -10.95, M.darkGlass); // fornos
for (const z of [-9.55, -10.15, -10.75]) B(-6.34, -6.3, FL + 0.9, FL + 1.8, z - 0.012, z + 0.012, M.brass);
// bancada de cocção com quartzito e coifa
B(-7.0, -6.35, FL, FL + 0.86, -14.7, -11.7, M.walnut, { tile: 1.8 });
B(-7.0, -6.3, FL + 0.86, FL + 0.92, -14.75, -11.65, M.quartz);
B(-7.0, -6.98, FL + 0.92, FL + 1.9, -14.7, -11.7, M.quartz);          // frontão
B(-6.95, -6.4, FL + 0.921, FL + 0.925, -13.6, -12.8, M.darkGlass, { cast: false }); // cooktop
B(-7.0, -6.6, FL + 2.3, H1 - 0.1, -13.55, -12.85, M.dark);              // coifa
B(-7.0, -6.72, FL + 1.45, FL + 1.49, -14.6, -13.8, M.walnut);           // prateleira
{ const j = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.24, 20), M.ceramic); j.position.set(-6.85, FL + 1.61, -14.3); root.add(j); }
// ilha com tampo em quartzito e base ripada
B(-4.9, -1.5, FL, FL + 0.86, -12.75, -11.75, M.walnut, { tile: 1.2 });
B(-5.0, -1.4, FL + 0.86, FL + 0.93, -12.85, -11.55, M.quartz);
B(-5.0, -4.93, FL, FL + 0.93, -12.85, -11.55, M.quartz); B(-1.47, -1.4, FL, FL + 0.93, -12.85, -11.55, M.quartz); // cascata
for (let i = 0; i < 28; i++) B(-4.9 + i * 0.12, -4.84 + i * 0.12, FL, FL + 0.84, -11.76, -11.72, M.slat, { cast: false });
// banquetas
for (const x of [-4.2, -3.2, -2.2]) {
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.06, 28), M.leather); seat.position.set(x, FL + 0.72, -11.2); seat.castShadow = true; root.add(seat);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.008, 6, 24), M.brass); ring.rotation.x = Math.PI / 2; ring.position.set(x, FL + 0.3, -11.2); root.add(ring);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.78, leg = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.72, 6), M.brass); leg.position.set(x + Math.cos(a) * 0.15, FL + 0.36, -11.2 + Math.sin(a) * 0.15); root.add(leg); }
}
// pendentes sobre a ilha
for (const x of [-4.1, -3.2, -2.3]) {
  B(x - 0.004, x + 0.004, FL + 1.75, H1 - 0.1, -12.204, -12.196, M.black, { cast: false });
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.32, 28, 1, true), M.brass); sh.position.set(x, FL + 1.6, -12.2); root.add(sh);
  const d = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), M.led); d.rotation.x = Math.PI / 2; d.position.set(x, FL + 1.45, -12.2); root.add(d);
}
// objetos na ilha
{ const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.ceramic); b.rotation.x = Math.PI; b.position.set(-3.6, FL + 1.09, -12.3); b.castShadow = true; root.add(b);
  for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshStandardMaterial({ color: 0xe9b43c, roughness: 0.5 })); l.position.set(-3.6 + rr(-.06, .06), FL + 1.0, -12.3 + rr(-.06, .06)); root.add(l); }
  const v = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.32, 20), M.pot); v.position.set(-2.4, FL + 1.09, -12.35); root.add(v);
  }
// mesa de jantar junto ao vidro
B(-5.4, -2.2, FL + 0.72, FL + 0.77, -14.6, -13.6, M.walnut);
B(-5.2, -5.1, FL, FL + 0.72, -14.3, -13.9, M.black); B(-2.5, -2.4, FL, FL + 0.72, -14.3, -13.9, M.black);
for (const x of [-4.8, -3.8, -2.8]) for (const [z, r] of [[-13.25, 0], [-14.95, Math.PI]]) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r; root.add(g);
  const add = (w, h, d, px, py, pz, m) => { const c = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.02), m); c.position.set(px, py, pz); c.castShadow = true; g.add(c); };
  add(0.46, 0.06, 0.44, 0, FL + 0.46, 0, M.boucle); add(0.46, 0.4, 0.05, 0, FL + 0.72, 0.2, M.boucle);
  for (const [lx, lz] of [[-.2, -.18], [.2, -.18], [-.2, .18], [.2, .18]]) add(0.025, 0.46, 0.025, lx, FL + 0.23, lz, M.walnut);
}
// vidro da cozinha para a varanda
glazing(-7.0, 0.5, FL, H1, -15, [-5.1, -3.2, -1.3]);

/* ================= SUÍTE (x 0,7 a 7 · z -9,2 a -15) ================= */
B(0.7, 7.0, FL, FL + 0.02, -15, -9.2, M.oak, { cast: false });
B(7.0, 7.2, 0, H1, -15, -9.2, M.plasterExt);
// porta de giro cozinha → suíte
B(0.48, 0.72, FL + 2.75, FL + 2.8, -12.6, -11.4, M.alu); B(0.48, 0.72, FL, FL + 2.8, -12.6, -12.55, M.alu); B(0.48, 0.72, FL, FL + 2.8, -11.45, -11.4, M.alu);
const door3 = new THREE.Group(); door3.position.set(0.6, 0, -12.55); root.add(door3);
B(-0.025, 0.025, FL + 0.01, FL + 2.74, 0.01, 1.09, M.walnut, { parent: door3, tile: 1.4 });
B(-0.05, -0.025, FL + 0.8, FL + 1.7, 0.9, 0.93, M.brass, { parent: door3 }); B(0.025, 0.05, FL + 0.8, FL + 1.7, 0.9, 0.93, M.brass, { parent: door3 });
// armário na parede da sala (lado da suíte)
B(1.0, 5.4, FL, H1 - 0.1, -9.85, -9.2, M.walnut, { tile: 2.4 });
for (let i = 1; i < 6; i++) B(1.0 + i * 0.733 - 0.004, 1.0 + i * 0.733 + 0.004, FL + 0.05, H1 - 0.15, -9.86, -9.85, M.black, { cast: false });
for (let i = 0; i < 6; i++) B(1.0 + i * 0.733 + (i % 2 ? 0.06 : 0.66), 1.0 + i * 0.733 + (i % 2 ? 0.08 : 0.68), FL + 0.9, FL + 1.9, -9.9, -9.86, M.brass);
// cabeceira estofada em gomos + painel ripado com LED
for (let i = 0; i < 12; i++) { const z = -13.7 + i * 0.3; const m = new THREE.Mesh(new RoundedBoxGeometry(0.12, 1.25, 0.28, 3, 0.05), M.boucle); m.position.set(6.93, FL + 0.95, z + 0.15); m.castShadow = true; root.add(m); }
for (let i = 0; i < 34; i++) B(6.95, 7.0, FL + 1.6, H1 - 0.1, -14.0 + i * 0.12, -13.93 + i * 0.12, M.walnut, { tile: 1.2 });
B(6.9, 6.95, FL + 1.55, FL + 1.59, -14.0, -10.0, M.ledSoft, { cast: false });
// cama
{ const R = (w, h, d, x, y, z, m, r = 0.05) => { const c = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); c.position.set(x, y, z); c.castShadow = true; c.receiveShadow = true; root.add(c); return c; };
  R(2.15, 0.32, 2.05, 5.8, FL + 0.18, -12.0, M.boucle, 0.04);           // base
  R(2.05, 0.24, 1.95, 5.78, FL + 0.45, -12.0, M.linen, 0.08);           // colchão
  const top = FL + 0.575;
  drape({ x0: 4.74, x1: 6.1, zc: -12.0, width: 1.98, top, side: 0.3, foot: 0.3, wrinkle: 0.011, mat: M.duvet, seed: 2 });       // edredom
  const fold = new THREE.Mesh(puffy(0.3, 0.07, 2.04, 0.03, 'y', 0.02), M.duvet); fold.position.set(6.12, top + 0.04, -12.0); fold.rotation.z = -0.08; fold.castShadow = true; root.add(fold); // borda virada
  drape({ x0: 4.72, x1: 5.25, zc: -12.0, width: 2.02, top: top + 0.022, side: 0.24, foot: 0.1, wrinkle: 0.007, mat: M.throw, seed: 5 }); // manta
  const pw = (geo, x, y, z, m, rz = 0) => { const c = new THREE.Mesh(geo, m); c.position.set(x, y, z); c.rotation.z = rz; c.castShadow = true; c.receiveShadow = true; root.add(c); return c; };
  for (const z of [-12.48, -11.52]) {
    pw(puffy(0.2, 0.6, 0.8, 0.06, 'x', 0.07), 6.62, top + 0.33, z, M.linen, 0.22);     // travesseiro de encosto
    pw(puffy(0.48, 0.15, 0.72, 0.06, 'y', 0.06), 6.28, top + 0.1, z, M.linen, 0.1);     // travesseiro
  }
  pw(puffy(0.16, 0.36, 0.55, 0.05, 'x', 0.06), 6.18, top + 0.2, -12.0, M.cushion, 0.3); // almofada decorativa
  // criados-mudos e pendentes
  for (const z of [-13.55, -10.45]) {
    R(0.5, 0.45, 0.6, 6.7, FL + 0.38, z, M.walnut, 0.02);
    B(6.7, 6.705, FL + 1.25, H1 - 0.1, z - 0.003, z + 0.003, M.black, { cast: false });
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 16), M.led); gl.position.set(6.7, FL + 1.2, z); root.add(gl);
    const bk = R(0.22, 0.04, 0.16, 6.62, FL + 0.62, z + 0.05, M.black, 0.005); bk.rotation.y = 0.4;
  }
  R(0.45, 0.42, 1.5, 4.25, FL + 0.23, -12.0, M.leather, 0.04);          // banco aos pés
}
B(3.6, 6.9, FL + 0.02, FL + 0.035, -14.2, -9.9, M.rug, { cast: false });
// poltrona junto ao vidro
{ const g = new THREE.Group(); g.position.set(1.7, 0, -14.0); g.rotation.y = 0.6; root.add(g);
  const add = (w, h, d, x, y, z, m, r) => { const c = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); c.position.set(x, y, z); c.castShadow = true; g.add(c); };
  add(0.85, 0.42, 0.8, 0, FL + 0.21, 0, M.boucle, 0.12); add(0.85, 0.5, 0.18, 0, FL + 0.62, -0.33, M.boucle, 0.09); }
// cortinas de linho (com dobras)
function curtain(x0, x1, z) {
  const g = new THREE.PlaneGeometry(x1 - x0, H1 - FL - 0.15, 60, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 18) * 0.04);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, M.curtain); m.position.set((x0 + x1) / 2, (FL + H1 - 0.15) / 2 + 0.07, z); root.add(m);
}
curtain(0.75, 1.9, -14.82); curtain(5.4, 6.95, -14.82);
// vidro da suíte: fixo | correr | fixo
glazing(0.7, 3.0, FL, H1, -15.02); glazing(5.0, 7.0, FL, H1, -15.02);
const slider = new THREE.Group(); root.add(slider);
{ const pg = new THREE.Mesh(new THREE.PlaneGeometry(2.0, H1 - FL), M.glass); pg.position.set(4.0, (FL + H1) / 2, -14.92); pg.renderOrder = 2; slider.add(pg);
  for (const [a, b] of [[3.0, 3.06], [4.94, 5.0]]) B(a, b, FL, H1, -14.97, -14.87, M.alu, { parent: slider });
  B(3.0, 5.0, FL, FL + 0.06, -14.97, -14.87, M.alu, { parent: slider }); B(3.0, 5.0, H1 - 0.06, H1, -14.97, -14.87, M.alu, { parent: slider });
  B(4.84, 4.87, FL + 0.8, FL + 1.8, -14.86, -14.83, M.alu, { parent: slider }); }

/* ================= ÁREA DOS FUNDOS: VARANDA GOURMET E PISCINA ================= */
B(-7.4, 7.4, H1, H1 + 0.32, -15.6, -10, M.dark);                        // laje do térreo nos fundos
B(-7.5, 7.5, 0, FL, -19.2, -15.2, M.deck, { tile: 2.6 });               // deck
// pergolado em madeira com estrutura preta (projeta sombras listradas)
for (const x of [-7.35, 7.35]) B(x - 0.08, x + 0.08, FL, 3.45, -19.15, -18.99, M.alu);
B(-7.45, 7.45, 3.2, 3.42, -19.15, -18.99, M.alu);
{ const n = 48, g = new THREE.BoxGeometry(0.07, 0.2, 3.95), im = new THREE.InstancedMesh(g, M.slat, n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { o.position.set(-7.25 + i * (14.5 / (n - 1)), 3.52, -17.1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
  im.castShadow = true; im.receiveShadow = true; root.add(im); }
B(-7.3, 7.3, 3.18, 3.2, -19.1, -19.05, M.led, { cast: false });         // LED na viga
// bancada gourmet com churrasqueira
B(-7.45, -6.7, FL, FL + 0.9, -18.9, -15.6, M.concrete);
B(-7.5, -6.62, FL + 0.9, FL + 0.96, -18.95, -15.55, M.quartz);
B(-7.45, -6.71, FL + 0.96, FL + 1.0, -17.6, -16.4, M.darkGlass);
B(-7.45, -7.1, FL + 0.96, FL + 2.6, -18.95, -18.3, M.concrete);
// mesa externa para oito
B(-5.6, -2.2, FL + 0.72, FL + 0.78, -17.7, -16.6, M.deck, { tile: 1.5 });
B(-5.3, -5.2, FL, FL + 0.72, -17.4, -16.9, M.alu); B(-2.6, -2.5, FL, FL + 0.72, -17.4, -16.9, M.alu);
for (const x of [-5.0, -3.9, -2.8]) for (const [z, r] of [[-16.15, 0], [-18.15, Math.PI]]) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r; root.add(g);
  const add = (w, h, d, px, py, pz, m) => { const c = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.02), m); c.position.set(px, py, pz); c.castShadow = true; g.add(c); };
  add(0.5, 0.08, 0.48, 0, FL + 0.45, 0, M.linen); add(0.5, 0.45, 0.06, 0, FL + 0.72, 0.22, M.slat);
  for (const [lx, lz] of [[-.21, -.19], [.21, -.19], [-.21, .19], [.21, .19]]) add(0.03, 0.44, 0.03, lx, FL + 0.22, lz, M.alu);
}
{ const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.28, 20), M.ledSoft); lan.position.set(-3.9, FL + 0.92, -17.15); root.add(lan); }
// sofá externo e poltronas de frente para a piscina
{ const R = (w, h, d, x, y, z, m, r = 0.06) => { const c = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); c.position.set(x, y, z); c.castShadow = true; c.receiveShadow = true; root.add(c); return c; };
  R(2.6, 0.32, 0.95, 3.6, FL + 0.16, -15.85, M.slat, 0.02); R(2.5, 0.16, 0.85, 3.6, FL + 0.4, -15.85, M.linen, 0.07);
  R(2.5, 0.42, 0.2, 3.6, FL + 0.62, -16.22, M.linen, 0.08);
  for (const x of [2.9, 3.6, 4.3]) R(0.45, 0.4, 0.14, x, FL + 0.7, -16.08, M.throw, 0.07).rotation.x = -0.2;
  R(1.1, 0.3, 0.7, 3.6, FL + 0.15, -17.3, M.trav, 0.03); }

/* --- piscina --- */
const PX0 = -5, PX1 = 5, PZ0 = -27, PZ1 = -19.9;
B(-7.5, PX0, 0, FL, -29, -19.2, M.trav, { tile: 1.6 }); B(PX1, 7.5, 0, FL, -29, -19.2, M.trav, { tile: 1.6 });
B(PX0, PX1, 0, FL, PZ1, -19.2, M.trav, { tile: 1.6 }); B(PX0, PX1, 0, FL, -29, PZ0, M.trav, { tile: 1.6 });
B(PX0, PX1, -1.5, -1.4, PZ0, PZ1, M.poolTile, { tile: 0.5, cast: false });                // fundo
B(PX0, PX1, -1.4, FL - 0.05, PZ0, PZ0 + 0.05, M.poolTile, { tile: 0.5, cast: false });
B(PX0, PX1, -1.4, FL - 0.05, PZ1 - 0.05, PZ1, M.poolTile, { tile: 0.5, cast: false });
B(PX0, PX0 + 0.05, -1.4, FL - 0.05, PZ0, PZ1, M.poolTile, { tile: 0.5, cast: false });
B(PX1 - 0.05, PX1, -1.4, FL - 0.05, PZ0, PZ1, M.poolTile, { tile: 0.5, cast: false });
const water = new THREE.Mesh(new THREE.PlaneGeometry(PX1 - PX0, PZ1 - PZ0), M.water);
water.rotation.x = -Math.PI / 2; water.position.set(0, FL - 0.1, (PZ0 + PZ1) / 2); water.receiveShadow = true; water.renderOrder = 3; root.add(water);
for (const x of [-3, 0, 3]) B(x - 0.15, x + 0.15, -0.6, -0.35, PZ1 - 0.06, PZ1 - 0.05, M.poolLight, { cast: false });
// espreguiçadeiras e guarda-sol
for (const z of [-21.4, -23.4]) {
  const g = new THREE.Group(); g.position.set(6.25, 0, z); root.add(g);
  const add = (w, h, d, x, y, zz, m, r, rx = 0) => { const c = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); c.position.set(x, y, zz); c.rotation.z = rx; c.castShadow = true; g.add(c); };
  add(1.4, 0.08, 0.68, 0.3, FL + 0.32, 0, M.slat, 0.02); add(1.35, 0.1, 0.64, 0.3, FL + 0.41, 0, M.linen, 0.04);
  add(0.7, 0.1, 0.64, -0.6, FL + 0.65, 0, M.linen, 0.04, -0.6);
  for (const [lx, lz] of [[-.35, -.3], [.95, -.3], [-.35, .3], [.95, .3]]) add(0.04, 0.28, 0.04, lx, FL + 0.14, lz, M.alu, 0.01);
}
{ const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.5, 10), M.walnut); pole.position.set(6.6, FL + 1.25, -22.4); root.add(pole);
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.45, 8, 1, true), new THREE.MeshStandardMaterial({ map: T.linen, color: 0xe9e1d2, roughness: 1, side: THREE.DoubleSide }));
  top.position.set(6.6, FL + 2.4, -22.4); top.castShadow = true; root.add(top); }
// jardim dos fundos
B(-14, 14, 0, 1.8, -34, -33.2, M.hedge);
leafTree(-9.5, -24, 0, 3.6, 1.8, 1600); leafTree(9.8, -26, 0, 4.2, 2.0, 1800); leafTree(-6.5, -31, 0, 4.6, 2.2, 1900); leafTree(7, -31.5, 0, 3.8, 1.8, 1500);
grasses(-7.4, -5.4, -28.8, -19.5, FL, 1300, 0.3); grasses(5.4, 7.4, -28.8, -25, FL, 700, 0.3);

/* ================= PAISAGISMO ================= */
// jardineira de concreto em frente ao vidro, com capim e oliveira
B(0.45, 4.35, 0, 0.55, 0.35, 1.35, M.concrete);
B(0.55, 4.25, 0.5, 0.52, 0.45, 1.25, M.soil, { cast: false });
grasses(0.6, 4.2, 0.5, 1.2, 0.5, 1300, 0.3);
leafTree(2.8, 0.85, 0.5, 1.7, 0.9, 900);
// árvore da esquerda e canteiro
B(-7.2, -4.0, 0, 0.12, 0.6, 2.6, M.soil, { cast: false });
grasses(-7.0, -4.2, 0.8, 2.4, 0.1, 1000, 0.26);
leafTree(-5.6, 1.7, 0.1, 2.7, 1.3, 1300);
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
sun.position.set(-30, 13, 4); sun.target.position.set(0, 0, -12);
sun.castShadow = true; const SM = innerWidth < 760 ? 2048 : 4096; sun.shadow.mapSize.set(SM, SM);
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 14, bottom: -6, near: 1, far: 90 });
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
// cozinha, suíte, varanda e piscina
pl(-3.2, 1.6, -12.2, 3.2); pl(-5.5, 3.0, -10.5, 3); pl(-3.5, 3.0, -14.0, 3);
pl(3.0, 3.0, -11.0, 3.2); pl(6.2, 1.5, -12.0, 2.6); pl(2.5, 3.0, -14.0, 2.4);
pl(-4.0, 3.0, -17.2, 5); pl(3.5, 3.0, -17.2, 5);
{ const pool = new THREE.PointLight(0x7fe7ef, 14, 0, 2); pool.position.set(0, -0.7, -23.4); scene.add(pool); }
spot(-9.2, -23.4, -9.5, 4, -24, 30, 0.6); spot(9.4, -25.4, 9.8, 4.5, -26, 30, 0.6);
const wash = new THREE.RectAreaLight(0xffd6a6, 3, 4.2, 0.3); wash.position.set(2.3, H1 - 0.2, -8.85); wash.lookAt(2.3, FL, -8.85); scene.add(wash);

/* ================= PÓS-PROCESSAMENTO ================= */
const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
// oclusão ambiente: escurece cantos e contatos (o que mais dá cara de foto). Desligada no celular.
let gtao = null;
if (innerWidth >= 760) {
  gtao = new GTAOPass(scene, camera, 1, 1);
  gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1.5, scale: 1.2, samples: 16 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  gtao.blendIntensity = 0.9;
  composer.addPass(gtao);
}
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.5, 0.96);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ================= CÂMERA GUIADA PELO SCROLL ================= */
// Percurso: cada parada tem posição do olho, ponto para onde olha e a duração (em telas de rolagem).
// door: qual porta abre enquanto a câmera faz aquele trecho. cap: legenda do ambiente.
const STOPS = [
  { pos: [0.4, 1.8, 19.5], at: [2.4, 3.2, 0], d: 0 },
  { pos: [0.3, 1.8, 18.6], at: [2.2, 3.2, 0], d: 0.3 },
  { pos: [-1.3, 1.65, 8.5], at: [-2.0, 2.0, -1.2], d: 0.5 },
  { pos: [-2.0, 1.65, 3.5], at: [-2.0, 1.8, -1.2], d: 0.35 },
  { pos: [-2.0, 1.65, 2.9], at: [-2.0, 1.75, -1.2], d: 0.45, door: 1 },
  { pos: [-2.0, 1.62, -0.6], at: [-1.9, 1.55, -5], d: 0.4 },
  { pos: [-1.4, 1.65, -2.6], at: [2.2, 1.1, -6.3], d: 0.45, cap: 0 },
  { pos: [-1.3, 1.66, -2.8], at: [2.3, 1.1, -6.4], d: 0.55, cap: 0 },
  { pos: [-2.35, 1.65, -6.1], at: [-2.35, 1.6, -9], d: 0.55 },
  { pos: [-2.35, 1.65, -6.6], at: [-2.35, 1.6, -9], d: 0.4, door: 2 },
  { pos: [-2.35, 1.62, -9.9], at: [-2.8, 1.35, -12.6], d: 0.4 },
  { pos: [-0.6, 1.68, -10.0], at: [-4.3, 1.0, -12.6], d: 0.45, cap: 1 },
  { pos: [-0.5, 1.69, -10.2], at: [-4.4, 1.0, -12.8], d: 0.55, cap: 1 },
  { pos: [-0.8, 1.65, -12.0], at: [0.6, 1.6, -12.0], d: 0.5 },
  { pos: [-0.45, 1.65, -12.0], at: [0.6, 1.6, -12.0], d: 0.4, door: 3 },
  { pos: [1.5, 1.62, -12.0], at: [4.5, 1.3, -12.2], d: 0.4 },
  { pos: [1.55, 1.72, -10.45], at: [5.4, 0.8, -12.5], d: 0.45, cap: 2 },
  { pos: [1.65, 1.72, -10.55], at: [5.5, 0.8, -12.6], d: 0.55, cap: 2 },
  { pos: [4.0, 1.65, -13.4], at: [4.0, 1.5, -17], d: 0.5 },
  { pos: [4.0, 1.65, -13.8], at: [4.0, 1.5, -17], d: 0.4, door: 4 },
  { pos: [4.0, 1.68, -16.4], at: [1.0, 1.2, -22], d: 0.4 },
  { pos: [6.2, 2.1, -16.3], at: [-0.5, 0.4, -23.5], d: 0.5, cap: 3 },
  { pos: [6.5, 2.25, -16.0], at: [-0.7, 0.4, -23.8], d: 0.6, cap: 3 },
];
const TIMES = []; { let t = 0; for (const s of STOPS) { t += s.d; TIMES.push(t); } }
const TOTAL = TIMES[TIMES.length - 1];
tour.style.height = `${(TOTAL * 78 + 100).toFixed(0)}vh`;          // ~78% de uma tela por unidade
const posCurve = new THREE.CatmullRomCurve3(STOPS.map(k => new THREE.Vector3(...k.pos)), false, 'centripetal', 0.5);
const atCurve = new THREE.CatmullRomCurve3(STOPS.map(k => new THREE.Vector3(...k.at)), false, 'centripetal', 0.5);
const tmpA = new THREE.Vector3();
const DOORS = { 1: a => (door.rotation.y = a * THREE.MathUtils.degToRad(96)),
  2: a => (door2.rotation.y = a * THREE.MathUtils.degToRad(100)),
  3: a => (door3.rotation.y = a * THREE.MathUtils.degToRad(100)),
  4: a => (slider.position.x = -2.0 * a) };
const caps = [...document.querySelectorAll('.stage .cap')];
const dots = [...document.querySelectorAll('#dots li')], dotsBox = document.getElementById('dots');
function place(p) {
  const t = p * TOTAL;
  let i = 0; while (i < STOPS.length - 2 && t > TIMES[i + 1]) i++;
  const f = range(t, TIMES[i], TIMES[i + 1]);
  const u = (i + f) / (STOPS.length - 1), k = i + f;            // k = índice fracionário da parada
  camera.position.copy(posCurve.getPoint(u));
  camera.lookAt(atCurve.getPoint(u, tmpA));
  // portas: abrem durante o trecho que chega na parada marcada
  for (let s = 0; s < STOPS.length; s++) if (STOPS[s].door) DOORS[STOPS[s].door](smooth(range(k, s - 1, s)));
  const ho = 1 - smooth(range(k, 0.3, 1.3));
  hero.style.opacity = ho; hero.style.transform = `translateY(${(1 - ho) * -40}px)`; hero.style.visibility = ho <= 0 ? 'hidden' : 'visible';
  let room = -1;
  caps.forEach((el, c) => {
    const idx = STOPS.map((s, j) => (s.cap === c ? j : -1)).filter(j => j >= 0);
    const o = smooth(range(k, idx[0] - 0.5, idx[0])) * (1 - smooth(range(k, idx[idx.length - 1] + 0.1, idx[idx.length - 1] + 0.5)));
    el.style.opacity = o; el.style.transform = `translateY(${(1 - o) * 24}px)`;
    if (k >= idx[0] - 0.6) room = c;
  });
  dotsBox.style.opacity = room >= 0 ? 1 : 0;
  dots.forEach((d, j) => d.classList.toggle('on', j === room));
}

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h); if (gtao) gtao.setSize(w, h);
  camera.aspect = w / h; camera.fov = w / h < 0.8 ? 68 : 50; camera.updateProjectionMatrix();
  dirty = true;
}
let dirty = true, cur = -1, visible = true;
new ResizeObserver(resize).observe(canvas);
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(tour);

// Se o aparelho não acompanhar (média acima de ~40 ms por quadro), reduz a qualidade uma vez
let last = 0, slow = 0, n = 0, degraded = false;
function watchPerf() {
  const now = performance.now(), dt = now - last; last = now;
  if (degraded || dt > 250) return;
  n++; if (dt > 40) slow++;
  if (n >= 30) {
    if (slow / n > 0.6) {
      degraded = true;
      if (gtao) gtao.enabled = false;
      renderer.setPixelRatio(1); composer.setPixelRatio(1); resize();
    }
    n = slow = 0;
  }
}
const progress = () => { const r = tour.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };
function frame() {
  requestAnimationFrame(frame);
  if (!visible) return;
  const target = progress();
  const next = cur < 0 ? target : cur + (target - cur) * 0.24;
  if (!dirty && Math.abs(next - cur) < 1e-5) return;
  cur = Math.abs(target - next) < 1e-5 ? target : next;
  place(cur);
  composer.render();
  dirty = false;
  watchPerf();
  if (loading.isConnected) loading.remove();
}
resize();
frame();
window.__house = { scene, camera, bloom, gtao, M, stops: TIMES.map(t => t / TOTAL), jump: p => { cur = p; place(p); composer.render(); } }; // usado nos testes
