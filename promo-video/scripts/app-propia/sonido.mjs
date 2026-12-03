// Banda sonora de «Tu restaurante, con su propia app», sintetizada con código (sin material de terceros).
//
//   node scripts/app-propia/sonido.mjs          → public/app-propia/banda-A.wav, -B.wav, -C.wav
//
// Lee src/app-propia/tiempos.json (el mismo mapa que usa el video). 104 pulsos por minuto, sol mayor.
// El gancho entra solo con una pulsación y el efecto; el ritmo completo llega con el segundo tramo.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const T = JSON.parse(readFileSync(join(RAIZ, 'src', 'app-propia', 'tiempos.json'), 'utf8'));
const SR = 44100;
const FPS = T.fps;
const TAU = Math.PI * 2;
const BPM = 104;
const PULSO = 60 / BPM;
const nota = (n) => 440 * 2 ** ((n - 69) / 12);

// efectos por tramo: [cuadro dentro del tramo, tipo]
const EFECTOS = {
  hook: { A: [[8, 'pop']], B: [[14, 'toque'], [48, 'no']], C: [[4, 'barre'], [20, 'corte']] },
  pivote: { A: [[16, 'toque'], [19, 'abre']], B: [[0, 'pop'], [30, 'toque'], [33, 'abre']], C: [[0, 'pop'], [30, 'toque'], [33, 'abre']] },
  nodl: { '*': [[14, 'toque'], [48, 'no']] },
  sinapp: { '*': [[0, 'barre'], [26, 'barre']] },
  qr: { '*': [[0, 'barre'], [18, 'blip'], [24, 'pop'], [44, 'toque'], [56, 'barre']] },
  goog: { '*': [[0, 'barre'], [4, 'teclas'], [22, 'pop'], [52, 'toque']] },
  link: { '*': [[0, 'barre'], [6, 'pop'], [46, 'toque']] },
  guarda: { '*': [[0, 'barre'], [8, 'barre'], [54, 'toque'], [58, 'blip']] },
  icono: { '*': [[0, 'barre'], [6, 'pop'], [8, 'brillo']] },
  pedido: { '*': [[0, 'barre'], [44, 'toque'], [52, 'blip'], [54, 'ding']] },
  domicilio: { '*': [[0, 'barre'], [12, 'pop'], [26, 'blip'], [62, 'toque'], [70, 'barre'], [94, 'blip'], [106, 'pop'], [112, 'brillo']] },
  comision: { '*': [[0, 'barre'], [6, 'barre'], [22, 'corte'], [42, 'barre'], [58, 'brillo']] },
  cta: { '*': [[0, 'barre'], [66, 'pop'], [82, 'teclas2'], [101, 'blip'], [118, 'brillo']] },
};

function crear(variante) {
  const plan = [];
  let desde = 0;
  for (const [id, s] of T.variantes[variante]) {
    const dur = Math.round(s * FPS);
    plan.push({ id, desde, dur });
    desde += dur;
  }
  const total = desde / FPS + 0.8;
  const N = Math.ceil(total * SR);
  const L = new Float32Array(N);
  const R = new Float32Array(N);
  const VL = new Float32Array(N);
  const VR = new Float32Array(N);
  let semilla = 502;
  const azar = () => ((semilla = (semilla * 1664525 + 1013904223) >>> 0) / 4294967296);
  const ruido = () => azar() * 2 - 1;

  const poner = (t, dur, fn, { vol = 1, pan = 0, rev = 0 } = {}) => {
    const i0 = Math.floor(t * SR);
    const n = Math.floor(dur * SR);
    const gl = vol * Math.cos(((pan + 1) * Math.PI) / 4);
    const gr = vol * Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = 0; i < n; i++) {
      const j = i0 + i;
      if (j < 0 || j >= N) continue;
      const s = fn(i / SR);
      L[j] += s * gl;
      R[j] += s * gr;
      if (rev) { VL[j] += s * gl * rev; VR[j] += s * gr * rev; }
    }
  };

  // ── instrumentos ────────────────────────────────────────────────────────
  const pluck = (t, n, vol = 1, pan = 0, dur = 0.5) => {
    const f = nota(n);
    poner(t, dur, (x) => {
      const e = Math.exp(-x * 7.5) * Math.min(1, x * 400);
      return (Math.sin(TAU * f * x) + 0.35 * Math.sin(TAU * f * 2 * x) * Math.exp(-x * 14) + 0.12 * Math.sin(TAU * f * 3 * x)) * e;
    }, { vol: 0.2 * vol, pan, rev: 0.35 });
  };
  const bajo = (t, n, dur, vol = 1) => {
    const f = nota(n);
    poner(t, dur, (x) => {
      const e = Math.min(1, x * 120) * Math.exp(-x * 3.4);
      return (Math.sin(TAU * f * x) + 0.25 * Math.sin(TAU * f * 2 * x)) * e;
    }, { vol: 0.34 * vol });
  };
  const bombo = (t, vol = 1) => {
    let fase = 0;
    poner(t, 0.3, (x) => {
      fase += (TAU * (44 + 90 * Math.exp(-x * 32))) / SR;
      return Math.sin(fase) * Math.exp(-x * 9);
    }, { vol: 0.8 * vol });
  };
  const palmada = (t, vol = 1) => {
    let y = 0, prev = 0;
    poner(t, 0.2, (x) => {
      const r = ruido();
      y = y * 0.7 + (r - prev) * 0.5;
      prev = r;
      return y * (Math.exp(-((x % 0.011) * 250)) * (x < 0.03 ? 1 : 0) + Math.exp(-Math.max(0, x - 0.03) * 28));
    }, { vol: 0.3 * vol, rev: 0.4, pan: 0.1 });
  };
  const platillo = (t, vol = 1, largo = 0.04) => {
    let prev = 0;
    poner(t, largo * 4, (x) => { const r = ruido(); const s = r - prev; prev = r; return s * Math.exp(-x / largo); }, { vol: 0.07 * vol, pan: 0.25 });
  };

  // ── efectos ─────────────────────────────────────────────────────────────
  const fx = {
    pop: (t) => {
      let fase = 0;
      poner(t, 0.22, (x) => { fase += (TAU * (380 + 520 * Math.exp(-x * 26))) / SR; return Math.sin(fase) * Math.exp(-x * 16); }, { vol: 0.5, rev: 0.25 });
      poner(t + 0.01, 0.4, (x) => Math.sin(TAU * 1568 * x) * Math.exp(-x * 14) * 0.5, { vol: 0.16, rev: 0.4 });
    },
    toque: (t) => poner(t, 0.07, (x) => Math.sin(TAU * 190 * x) * Math.exp(-x * 60) + ruido() * 0.3 * Math.exp(-x * 250), { vol: 0.55 }),
    barre: (t) => {
      let y = 0;
      poner(t - 0.04, 0.3, (x) => {
        const u = x / 0.3;
        const k = 0.05 + 0.5 * Math.sin(Math.PI * u) ** 2;
        y += (ruido() - y) * k;
        return y * Math.sin(Math.PI * u) ** 1.5;
      }, { vol: 0.2, pan: 0.15 });
    },
    abre: (t) => {
      let fase = 0;
      poner(t, 0.35, (x) => { fase += (TAU * (300 + 900 * (x / 0.35) ** 2)) / SR; return Math.sin(fase) * Math.sin(Math.PI * (x / 0.35)) ** 1.2; }, { vol: 0.2, rev: 0.4 });
    },
    no: (t) => {
      let fase = 0;
      poner(t, 0.45, (x) => { fase += (TAU * (150 - 70 * Math.min(1, x / 0.3))) / SR; return (Math.sin(fase) + 0.3 * Math.sin(fase * 1.5)) * Math.exp(-x * 7); }, { vol: 0.55, rev: 0.2 });
    },
    blip: (t) => { pluck(t, 79, 1.2); pluck(t + 0.07, 86, 1.2); },
    brillo: (t) => [91, 95, 98, 103].forEach((n, i) => pluck(t + i * 0.05, n, 0.85, i % 2 ? 0.4 : -0.4, 0.6)),
    ding: (t) => {
      for (const [m, v] of [[1, 1], [2.76, 0.4], [5.4, 0.18]])
        poner(t, 1.1, (x) => Math.sin(TAU * 1318 * m * x) * Math.exp(-x * (3.5 + m)) * v, { vol: 0.28, rev: 0.45, pan: 0.2 });
    },
    corte: (t) => {
      let y = 0;
      poner(t, 0.25, (x) => { y += (ruido() - y) * 0.7; return y * Math.exp(-x * 20); }, { vol: 0.34, rev: 0.2 });
      let fase = 0;
      poner(t, 0.3, (x) => { fase += (TAU * (900 - 700 * Math.min(1, x / 0.25))) / SR; return Math.sin(fase) * Math.exp(-x * 11); }, { vol: 0.3 });
    },
    teclas: (t) => { for (let i = 0; i < 16; i++) poner(t + i / 1.6 / FPS * 1.0, 0.03, (x) => ruido() * Math.exp(-x * 160) + Math.sin(TAU * 1200 * x) * Math.exp(-x * 200) * 0.4, { vol: 0.16, pan: -0.1 }); },
    teclas2: (t) => { for (let i = 0; i < 14; i++) poner(t + (i / 0.75) / FPS, 0.03, (x) => ruido() * Math.exp(-x * 160) + Math.sin(TAU * 1100 * x) * Math.exp(-x * 200) * 0.4, { vol: 0.15, pan: -0.1 }); },
  };

  // ── música: sol mayor, G – D – Em – C, un compás = 4 pulsos ─────────────
  const ACORDES = [[55, [67, 71, 74, 79]], [50, [66, 69, 74, 78]], [52, [64, 67, 71, 76]], [48, [64, 67, 72, 79]]];
  const inicioRitmo = (plan[1]?.desde ?? 90) / FPS;
  const finMusica = plan.find((p) => p.id === 'cta').desde / FPS;
  const compases = Math.ceil(total / (PULSO * 4));
  for (let c = 0; c < compases; c++) {
    const [raiz, arp] = ACORDES[c % 4];
    for (let p = 0; p < 4; p++) {
      const t = (c * 4 + p) * PULSO;
      const enRitmo = t >= inicioRitmo - 0.001;
      // pulsación del gancho: un golpe suave por pulso
      if (t < inicioRitmo) { bombo(t, 0.55); }
      if (enRitmo && t < finMusica) {
        if (p % 2 === 0) bombo(t, 0.9);
        if (p % 2 === 1) palmada(t, 0.9);
        bajo(t, raiz + (p === 3 ? 7 : 0), PULSO * 0.9, 0.9);
        platillo(t + PULSO / 2, 0.8, 0.03);
      }
      for (let k = 0; k < 2; k++) {
        const ts = t + k * (PULSO / 2);
        if (ts < inicioRitmo - 0.001 || ts < finMusica) {
          const nota8 = arp[(p * 2 + k) % arp.length] + (k === 1 && p % 2 ? 12 : 0);
          pluck(ts, nota8, enRitmo ? 1 : 0.65, ((p * 2 + k) % 3 - 1) * 0.3);
        }
      }
    }
  }
  // cierre: acorde de sol y campana
  const tFin = finMusica + 0.12;
  bombo(finMusica, 1);
  [43, 55, 67, 71, 74, 79].forEach((n, i) => pluck(tFin + i * 0.03, n, 1.1, (i - 2.5) * 0.2, 2.2));
  poner(tFin, 2.4, (x) => Math.sin(TAU * 1568 * x) * Math.exp(-x * 2.2), { vol: 0.12, rev: 0.6 });

  // ── efectos por tramo ───────────────────────────────────────────────────
  for (const tr of plan) {
    const tabla = EFECTOS[tr.id];
    if (!tabla) continue;
    const lista = tabla[variante] ?? tabla['*'] ?? [];
    for (const [cuadro, tipo] of lista) fx[tipo]((tr.desde + cuadro) / FPS);
  }

  // reverberación sencilla (peines) y salida
  const peines = [0.0297, 0.0371, 0.0411, 0.0437];
  for (const [src, dst] of [[VL, L], [VR, R]]) {
    for (const d of peines) {
      const k = Math.floor(d * SR * (dst === R ? 1.07 : 1));
      for (let i = k; i < N; i++) src[i] += src[i - k] * 0.55;
    }
    for (let i = 0; i < N; i++) dst[i] += src[i] * 0.18;
  }
  let pico = 0;
  for (let i = 0; i < N; i++) pico = Math.max(pico, Math.abs(L[i]), Math.abs(R[i]));
  const g = 0.89 / pico;
  const fade = Math.floor(0.5 * SR);
  const buf = Buffer.alloc(44 + N * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) {
    const a = i > N - fade ? (N - i) / fade : 1;
    buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(L[i] * g * a * 32767))), 44 + i * 4);
    buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(R[i] * g * a * 32767))), 46 + i * 4);
  }
  return { buf, total };
}

const salida = join(RAIZ, 'public', 'app-propia');
mkdirSync(salida, { recursive: true });
for (const v of Object.keys(T.variantes)) {
  const { buf, total } = crear(v);
  writeFileSync(join(salida, `banda-${v}.wav`), buf);
  console.log(`banda-${v}.wav`, total.toFixed(1), 's');
}
