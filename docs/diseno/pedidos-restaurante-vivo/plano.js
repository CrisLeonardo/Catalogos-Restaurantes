/* El plano que se arma solo. Recibe lo que Leogin ya guarda (FloorPlan: niveles,
   mesas y referencias en fracciones 0..1) y dibuja el local visto desde arriba:
   piso, paredes, ventanas y puertas salen de dónde está cada cosa. */
window.Plano = (function () {
  'use strict';
  const W = 1000, MURO = 10;
  const n1 = (v) => Math.round(v * 10) / 10;
  const R = (x, y, w, h, c = '', r = 0) => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(Math.max(0, w))}" height="${n1(Math.max(0, h))}" rx="${r}" class="${c}"/>`;
  const C = (x, y, r, c = '') => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" class="${c}"/>`;
  const L = (x1, y1, x2, y2, c = '') => `<line x1="${n1(x1)}" y1="${n1(y1)}" x2="${n1(x2)}" y2="${n1(y2)}" class="${c}"/>`;
  const P = (d, c = '') => `<path d="${d}" class="${c}"/>`;
  const T = (x, y, t, fs, c = '') => `<text x="${n1(x)}" y="${n1(y)}" font-size="${n1(fs)}" class="${c}">${t}</text>`;
  const alAire = (nombre) => /terraza|patio|jard|azotea/i.test(nombre || '');

  const DEFS = `<defs>
    <pattern id="p-loseta" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" class="p-loseta"/></pattern>
    <pattern id="p-azulejo" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" class="p-loseta"/></pattern>
    <pattern id="p-tabla" width="160" height="22" patternUnits="userSpaceOnUse"><path d="M0 0H160M60 0V22" class="p-loseta"/></pattern>
    <pattern id="p-raya" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V9" class="p-rayita"/></pattern>
    <pattern id="p-puntos" width="25" height="25" patternUnits="userSpaceOnUse"><circle cx="1.500" cy="1.500" r="1.500" class="p-punto"/></pattern></defs>`;

  /* ── Muebles, vistos desde arriba. Marco local: x corre a lo largo de la
        pared (0..l) y y se aleja de ella (0..d). ─────────────────────── */
  const puerta = (x, y, r, dir = 1) => P(`M${n1(x)} ${n1(y)}v${-r}`, 'p-hoja') + P(`M${n1(x)} ${n1(y - r)}A${r} ${r} 0 0 ${dir > 0 ? 1 : 0} ${n1(x + r * dir)} ${n1(y)}`, 'p-arco');
  const planta = (x, y, r) => C(x, y, r, 'p-maceta') + [0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="${n1(x)}" cy="${n1(y - r * .52)}" rx="${n1(r * .26)}" ry="${n1(r * .52)}" class="p-hojas" transform="rotate(${a} ${n1(x)} ${n1(y)})"/>`).join('');

  function cocina(l, d, a, listos) {
    const f = 30, ancho = Math.min(70, l * .24);
    let s = R(0, 0, l, d, 'p-piso-c') + R(0, 0, l, d, 'p-tr', 0).replace('class="p-tr"', 'fill="url(#p-azulejo)"');
    s += R(4, 4, l - 8, f, 'p-mueble', 3);
    s += R(8, 7, 32, f - 6, 'p-mueble2', 3) + L(12, 12, 36, 12, 'p-fina'); // refrigerador
    const ex = l * .5 - ancho / 2;
    s += R(ex, 6, ancho, f - 4, 'p-mueble2', 3) + [[.27, .3], [.73, .3], [.27, .74], [.73, .74]].map(([u, v]) => C(ex + ancho * u, 6 + (f - 4) * v, 5, 'p-hornilla')).join('');
    s += R(l - 62, 9, 46, f - 10, 'p-mueble2', 5) + C(l - 39, 9 + (f - 10) / 2, 3, 'p-fina'); // lavadero
    if (d > 130) s += R(l * .22, d * .43, l * .44, 26, 'p-mueble', 4);
    const p0 = 16, p1 = l - 62; // el pase y, al lado, la salida
    s += L(0, d, p0, d, 'p-tabique') + L(l - 12, d, l, d, 'p-tabique');
    s += R(p0, d - 13, p1 - p0, 26, 'p-mueble', 5);
    for (let i = 0; i < Math.min(4, listos); i++) s += C(p0 + 22 + i * 27, d, 9.500, 'p-plato') + C(p0 + 22 + i * 27, d, 5, 'p-plato2');
    s += puerta(l - 14, d, 40, -1);
    if (!a.ini) s += L(0, 0, 0, d, 'p-tabique');
    if (!a.fin) s += L(l, 0, l, d, 'p-tabique');
    return s;
  }
  function barra(l, d, a) {
    let s = '';
    if (a.pared) { s += R(4, 3, l - 8, 17, 'p-mueble2', 3); for (let x = 14, i = 0; x < l - 10; x += 12, i++) s += C(x, 11.500, i % 3 ? 3 : 3.800, 'p-botella'); }
    const y = a.pared ? Math.max(44, d - 34) : d / 2 - 15;
    s += R(4, y, l - 8, 30, 'p-mueble', 9) + R(9, y + 5, l - 18, 20, 'p-fina', 6);
    const n = Math.floor((l - 30) / 40), paso = (l - 30) / n;
    for (let i = 0; i < n; i++) s += C(15 + paso * (i + .5), y + 44, 10, 'p-banco');
    return s;
  }
  function banos(l, d, a) {
    let s = R(0, 0, l, d, 'p-piso-c') + R(0, 0, l, d).replace('class=""', 'fill="url(#p-azulejo)"') + L(l / 2, 0, l / 2, d, 'p-tabique');
    [0, l / 2].forEach((x, i) => {
      const m = l / 2, cx = x + m * (i ? .66 : .34);
      s += R(cx - 11, 5, 22, 9, 'p-mueble2', 2) + `<ellipse cx="${n1(cx)}" cy="24" rx="9" ry="12" class="p-mueble2"/>` + R(i ? x + 8 : x + m - 26, 8, 18, 14, 'p-mueble2', 4);
      const r = Math.min(30, m * .5), px = i ? x + 8 : x + m - 8 - r;
      s += L(x, d, px, d, 'p-tabique') + L(px + r, d, x + m, d, 'p-tabique') + puerta(i ? px : px + r, d, r, i ? 1 : -1);
    });
    if (!a.ini) s += L(0, 0, 0, d, 'p-tabique');
    if (!a.fin) s += L(l, 0, l, d, 'p-tabique');
    return s;
  }
  const caja = (l, d) => { const w = Math.min(l, 92), x = (l - w) / 2; return R(x, d / 2 - 20, w, 40, 'p-mueble', 6) + R(x + w / 2 - 19, d / 2 - 14, 38, 24, 'p-mueble2', 4) + R(x + w / 2 - 13, d / 2 - 10, 26, 7, 'p-pantalla', 2) + [0, 1, 2, 3].map((i) => C(x + w / 2 - 10 + i * 7, d / 2 + 4, 1.600, 'p-tecla')).join(''); };
  const recepcion = (l, d) => { const w = Math.min(l, 96), x = (l - w) / 2, y = d / 2; return P(`M${x} ${y + 20}V${y - 4}q0-16 16-16h${w - 32}q16 0 16 16v24h-20v-18q0-3-3-3h-${w - 46}q-3 0-3 3v18z`, 'p-mueble') + C(l / 2, y + 12, 10, 'p-banco'); };

  /* ── Mesas ──────────────────────────────────────────────── */
  function silla(x, y, giro, llena) { return `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${giro})">${R(-11, -8, 22, 17, llena ? 'p-silla p-llena' : 'p-silla', 6)}${P('M-10 -9.500q10 -4 20 0', llena ? 'p-resp p-llena' : 'p-resp')}</g>`; }
  function sillas(m, r, acostada, pax) {
    const n = m.seats, out = [];
    if (n >= 6) {
      const lados = Math.floor((n - 2) / 2), a = r * (n >= 8 ? 1.750 : 1.450), b = r * .95;
      for (let i = 0; i < lados; i++) { const t = -a + (2 * a) * (i + .5) / lados; out.push([t, -b - 9, 0], [t, b + 9, 180]); }
      out.push([-a - 9, 0, -90], [a + 9, 0, 90]);
      return { s: out.slice(0, n).map(([x, y, g], i) => (acostada ? silla(x, y, g, i < pax) : silla(-y, x, g + 90, i < pax))).join(''), a: acostada ? a : b, b: acostada ? b : a };
    }
    for (let i = 0; i < n; i++) { const g = (360 / n) * i + (n === 2 ? 90 : 0), k = (g - 90) * Math.PI / 180; out.push(silla(Math.cos(k) * (r + 8), Math.sin(k) * (r + 8), g, i < pax)); }
    return { s: out.join(''), a: r, b: r };
  }
  function mesa(m, r, e, op) {
    const { s, a, b } = sillas(m, r, !op.girar, e.pax || 0), px = op.px, rect = m.seats >= 6;
    const forma = (c, g = 0) => (rect ? R(-a - g, -b - g, 2 * (a + g), 2 * (b + g), c, 12 + g) : C(0, 0, r + g, c));
    let t = `<g class="p-mesa" data-tono="${e.tono || 'libre'}" ${op.toca ? `data-a="mesa:${m.n}" role="button" tabindex="0" aria-label="Mesa ${m.n}, ${e.dice || 'libre'}"` : ''} transform="translate(${n1(m.cx)} ${n1(m.cy)})">`;
    t += (op.sel ? forma('p-sel', 20) : '') + s + forma('p-tapa') + (e.tono === 'sucia' ? forma('p-tr').replace('class="p-tr"', 'fill="url(#p-raya)"') : '');
    const dos = e.min != null && !op.corto;
    t += T(0, dos ? -1 / px : 5.500 / px, m.n, 16.500 / px, 'p-num') + (dos ? T(0, 13 / px, e.min + ' min', 11 / px, 'p-min') : '');
    const y = b + 27, fs = 12 / px, txt = op.corto ? e.corto : e.dice;
    if (txt) {
      t += T(0, y + 8 / px, txt, fs, e.pide ? 'p-dice p-pide' : 'p-dice');
    }
    return t + `<rect x="${-Math.max(a + 24, 24 / px)}" y="${-Math.max(b + 24, 24 / px)}" width="${2 * Math.max(a + 24, 24 / px)}" height="${2 * Math.max(b + 24, 24 / px)}" class="p-toca"/></g>`;
  }

  /* ── Del FloorPlan a las paredes ────────────────────────── */
  /** Fondo del local según la pantalla: separa o junta filas, nunca deforma las piezas. */
  function fondo(host, op) {
    const a = (host.clientWidth || 700) / (host.clientHeight || 560);
    if (op.editor) return Math.round(Math.max(620, Math.min(950, (op.girar ? a : 1 / a) * W * .96)));
    let mejor = 820, falta = 1e9;
    for (let h = 600; h <= 1100; h += 20) { const { B } = medir(op.plano, op.nivel, op.girar, h), f = Math.abs(Math.log((B[2] - B[0] + 28) / (B[3] - B[1] + 42) / a)); if (f < falta - .001) { falta = f; mejor = h; } }
    return mejor;
  }
  function medir(plano, nivel, girar, H = 820) {
    const g = (p) => (girar ? { cx: (1 - p.y) * H, cy: p.x * W } : { cx: p.x * W, cy: p.y * H });
    const ms = plano.tables.filter((t) => t.level === nivel).map((t) => ({ ...t, ...g(t) }));
    const fs = plano.fixtures.filter((f) => f.level === nivel).map((f) => { const c = g(f), w = girar ? f.h * H : f.w * W, h = girar ? f.w * W : f.h * H; return { ...f, x: c.cx - w / 2, y: c.cy - h / 2, w, h }; });
    let d = Infinity; ms.forEach((a, i) => ms.slice(i + 1).forEach((b) => { d = Math.min(d, Math.hypot(a.cx - b.cx, a.cy - b.cy)); }));
    const r = Math.max(30, Math.min(40, d * .24)), B = [1e9, 1e9, -1e9, -1e9];
    const une = (x0, y0, x1, y1) => { B[0] = Math.min(B[0], x0); B[1] = Math.min(B[1], y0); B[2] = Math.max(B[2], x1); B[3] = Math.max(B[3], y1); };
    ms.forEach((m) => { const e = m.seats >= 8 ? r * .8 : m.seats >= 6 ? r * .5 : 0; une(m.cx - r - (girar ? 0 : e) - 40, m.cy - r - (girar ? e : 0) - 40, m.cx + r + (girar ? 0 : e) + 40, m.cy + r + (girar ? e : 0) + 58); });
    fs.forEach((f) => { if (f.kind === 'entrance') return; const k = ['kitchen', 'restroom', 'bar'].includes(f.kind) ? 0 : 16; une(f.x - k, f.y - k, f.x + f.w + k, f.y + f.h + k); });
    if (B[0] > B[2]) { const c = fs[0] ? [fs[0].x + fs[0].w / 2, fs[0].y + fs[0].h / 2] : girar ? [H / 2, W / 2] : [W / 2, H / 2]; une(c[0] - 90, c[1] - 70, c[0] + 90, c[1] + 70); }
    return { ms, fs, r, B };
  }

  function dibujar(host, op) {
    const cw = host.clientWidth || 700, ch = host.clientHeight || 560, girar = op.girar, H = host._H = op.H || fondo(host, op);
    const { ms, fs, r, B } = medir(op.plano, op.nivel, girar, H), aire = alAire(op.plano.levels.find((l) => l.id === op.nivel)?.name);
    const [x0, y0, x1, y1] = op.B || B, bw = x1 - x0, bh = y1 - y0;
    const e0 = Math.min(0, x0) - 22, e1 = Math.min(0, y0) - 22, an = girar ? H : W, al0 = girar ? W : H;
    const vb = op.editor ? [e0, e1, Math.max(an, x1) + 22 - e0, Math.max(al0, y1) + 34 - e1] : [x0 - 14, y0 - 14, bw + 28, bh + 42];
    const px = Math.min(cw / vb[2], ch / vb[3]);
    const lados = { top: [], right: [], bottom: [], left: [] };
    const cerca = (f) => ({ top: f.y - y0, bottom: y1 - f.y - f.h, left: f.x - x0, right: x1 - f.x - f.w });
    let piso = '', muros = '', cosas = '', letras = '';

    // Cada cuarto se pega a la pared que tenga cerca y se abre hacia el salón.
    const letra = (x, y, t) => { letras += T(x, y + 4 / px, t, 12 / px, 'p-letra'); };
    fs.filter((f) => f.kind !== 'entrance').forEach((f0) => {
      const f = { ...f0 }, c = cerca(f), cuarto = ['kitchen', 'restroom'].includes(f.kind), toca = {};
      if (!aire && (cuarto || f.kind === 'bar')) for (const s of ['top', 'left', 'bottom', 'right']) if (c[s] < 46) { toca[s] = 1; if (s === 'top') { f.h += f.y - y0; f.y = y0; } if (s === 'left') { f.w += f.x - x0; f.x = x0; } if (s === 'bottom') f.h = y1 - f.y; if (s === 'right') f.w = x1 - f.x; }
      const orden = f.w >= f.h ? ['top', 'bottom', 'left', 'right'] : ['right', 'left', 'top', 'bottom'];
      const al = f.w >= f.h ? 'top' : c.right <= c.left ? 'right' : 'left', atras = orden.find((s) => toca[s] && (['top', 'bottom'].includes(s) === f.w >= f.h)) || (f.w >= f.h ? 'top' : al);
      Object.keys(toca).forEach((s) => lados[s].push(['top', 'bottom'].includes(s) ? [f.x, f.x + f.w] : [f.y, f.y + f.h]));
      const h = ['top', 'bottom'].includes(atras), l = h ? f.w : f.h, d = h ? f.h : f.w;
      const tr = { top: `translate(${n1(f.x)} ${n1(f.y)})`, right: `translate(${n1(f.x + f.w)} ${n1(f.y)}) rotate(90)`, bottom: `translate(${n1(f.x + f.w)} ${n1(f.y + f.h)}) rotate(180)`, left: `translate(${n1(f.x)} ${n1(f.y + f.h)}) rotate(-90)` }[atras];
      const [ini, fin] = { top: ['left', 'right'], right: ['top', 'bottom'], bottom: ['right', 'left'], left: ['bottom', 'top'] }[atras];
      const a = { ini: toca[ini], fin: toca[fin], pared: toca[atras] };
      const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
      const cuerpo = { kitchen: () => cocina(l, d, a, op.listos || 0), bar: () => barra(l, d, a), restroom: () => banos(l, d, a), cashier: () => caja(l, d), reception: () => recepcion(l, d), wall: () => R(0, 0, l, d, 'p-muro-in', 2) }[f.kind]();
      cosas += `<g data-id="${f.id}" class="p-pieza${op.nueva === f.id ? ' nueva' : ''}">${op.elegido === f.id ? R(f.x - 7, f.y - 7, f.w + 14, f.h + 14, 'p-sel', 10) : ''}<g transform="${f.kind === 'cashier' || f.kind === 'reception' ? `translate(${n1(f.x)} ${n1(f.y)})` : tr}">${f.kind === 'cashier' ? caja(f.w, f.h) : f.kind === 'reception' ? recepcion(f.w, f.h) : cuerpo}</g>${R(f.x, f.y, f.w, f.h, 'p-toca')}</g>`;
      if (f.kind === 'kitchen') letra(cx, h ? f.y + f.h * .5 + (f.h > 130 ? 34 : 0) : cy, 'Cocina');
      if (f.kind === 'bar') { const y = a.pared ? Math.max(44, d - 34) + 15 : d / 2; if (h) letra(cx, atras === 'top' ? f.y + y : f.y + f.h - y, 'Barra'); else letras += `<g transform="translate(${n1(atras === 'right' ? f.x + f.w - y : f.x + y)} ${n1(cy)}) rotate(90)">${T(0, 4 / px, 'Barra', 12 / px, 'p-letra')}</g>`; }
      if (f.kind === 'restroom' && !op.corto) letra(cx, atras === 'bottom' ? f.y - 16 : h ? f.y + f.h + 16 : cy, h ? 'Baños' : '');
      if (f.kind === 'cashier') letra(cx, cy + 34, 'Caja');
      if (f.kind === 'reception') letra(cx, cy + 34, 'Recepción');
    });

    if (aire) {
      piso = R(x0, y0, bw, bh, 'p-deck', 4) + R(x0, y0, bw, bh, '', 4).replace('class=""', 'fill="url(#p-tabla)"');
      muros = R(x0, y0, bw, bh, 'p-baranda', 4);
      for (let x = x0; x <= x1 + 1; x += bw / Math.round(bw / 90)) muros += C(x, y0, 4, 'p-poste') + C(x, y1, 4, 'p-poste');
      for (let y = y0; y <= y1 + 1; y += bh / Math.round(bh / 90)) muros += C(x0, y, 4, 'p-poste') + C(x1, y, 4, 'p-poste');
      if (!op.editor) cosas = planta(x0 + 30, y1 - 30, 17) + planta(x1 - 30, y1 - 30, 17) + planta(x1 - 30, y0 + 30, 17) + cosas;
    } else {
      piso = R(x0, y0, bw, bh, 'p-piso') + R(x0, y0, bw, bh).replace('class=""', 'fill="url(#p-loseta)"');
      muros = R(x0 - MURO / 2, y0 - MURO / 2, bw + MURO, bh + MURO, 'p-muro', 2);
      // La entrada abre el muro donde esté más cerca.
      fs.filter((f) => f.kind === 'entrance').forEach((f) => {
        const c = cerca(f), s = Object.keys(c).sort((a, b) => c[a] - c[b])[0], h = ['top', 'bottom'].includes(s), m = 46;
        const p = h ? Math.max(x0 + m + 8, Math.min(x1 - m - 8, f.x + f.w / 2)) : Math.max(y0 + m + 8, Math.min(y1 - m - 8, f.y + f.h / 2));
        lados[s].push([p - m - 14, p + m + 14]);
        const tr = { bottom: `translate(${n1(p)} ${n1(y1 + MURO / 2)})`, top: `translate(${n1(p)} ${n1(y0 - MURO / 2)}) rotate(180)`, right: `translate(${n1(x1 + MURO / 2)} ${n1(p)}) rotate(-90)`, left: `translate(${n1(x0 - MURO / 2)} ${n1(p)}) rotate(90)` }[s];
        muros += `<g data-id="${f.id}" class="p-pieza${op.nueva === f.id ? ' nueva' : ''}"><g transform="${tr}">${op.elegido === f.id ? R(-m - 10, -m - 12, 2 * m + 20, m + 22, 'p-sel', 10) : ''}${L(-m, 0, m, 0, 'p-hueco')}${puerta(-m, -5, m, 1)}${puerta(m, -5, m, -1)}${R(-m + 10, 9, 2 * m - 20, 13, 'p-tapete', 3)}<rect x="${-m - 8}" y="${-m - 6}" width="${2 * m + 16}" height="${m + 30}" class="p-toca"/></g></g>`;
      });
      // Donde la pared queda libre, van ventanas.
      for (const s of ['top', 'right', 'bottom', 'left']) {
        const h = ['top', 'bottom'].includes(s), a = h ? x0 : y0, b = h ? x1 : y1, q = h ? (s === 'top' ? y0 - MURO / 2 : y1 + MURO / 2) : (s === 'left' ? x0 - MURO / 2 : x1 + MURO / 2);
        let i = a + 14; const huecos = []; [...lados[s].sort((u, v) => u[0] - v[0]), [b - 14, b]].forEach(([u, v]) => { if (u - i > 120) huecos.push([i, u]); i = Math.max(i, v + 14); });
        huecos.forEach(([u, v]) => { const n = Math.max(1, Math.floor((v - u) / 170)), paso = (v - u) / n; for (let k = 0; k < n; k++) { const m = u + paso * (k + .5), z = Math.min(52, paso * .34); muros += h ? L(m - z, q, m + z, q, 'p-hueco') + L(m - z, q - 4, m + z, q - 4, 'p-vidrio') + L(m - z, q + 4, m + z, q + 4, 'p-vidrio') : L(q, m - z, q, m + z, 'p-hueco') + L(q - 4, m - z, q - 4, m + z, 'p-vidrio') + L(q + 4, m - z, q + 4, m + z, 'p-vidrio'); } });
      }
    }
    const mesas = ms.map((m) => `<g data-id="m${m.n}" class="p-pieza${op.nueva === 'm' + m.n ? ' nueva' : ''}">${mesa(m, r, op.estado(m.n), { girar, px, corto: op.corto, toca: !op.editor, sel: op.sel === m.n || op.elegido === 'm' + m.n })}</g>`).join('');
    host.innerHTML = `<svg class="plano" viewBox="${vb.map(n1).join(' ')}" ${op.editor ? 'aria-label="Plano para acomodar"' : 'aria-label="Plano del salón"'} role="group">${DEFS}${op.editor ? R(vb[0], vb[1], vb[2], vb[3]).replace('class=""', 'fill="url(#p-puntos)"') : ''}${piso}${muros}${cosas}${letras}${mesas}</svg>`;
    return { B, px, vb };
  }

  /** En el editor las paredes se corren con calma hasta su lugar nuevo. */
  function animar(host, op) {
    const alto = fondo(host, op); op = { ...op, H: alto };
    const meta = medir(op.plano, op.nivel, op.girar, alto).B, de = host._B || meta, quieto = matchMedia('(prefers-reduced-motion: reduce)').matches || de.every((v, i) => Math.abs(v - meta[i]) < 1);
    cancelAnimationFrame(host._raf);
    if (quieto) { host._B = meta; return dibujar(host, { ...op, B: meta }); }
    const t0 = performance.now(), dura = 260;
    const paso = (t) => { const k = Math.min(1, (t - t0) / dura), e = 1 - (1 - k) ** 3; host._B = de.map((v, i) => v + (meta[i] - v) * e); dibujar(host, { ...op, B: host._B, nueva: k < .1 ? op.nueva : null }); if (k < 1) host._raf = requestAnimationFrame(paso); };
    host._raf = requestAnimationFrame(paso);
  }

  /** Muestra suelta de una pieza, para la bandeja del editor. */
  function muestra(kind) {
    const dib = { m2: () => mesa({ n: '', seats: 2, cx: 0, cy: 0 }, 34, {}, { px: 1 }), m4: () => mesa({ n: '', seats: 4, cx: 0, cy: 0 }, 34, {}, { px: 1 }), m6: () => mesa({ n: '', seats: 6, cx: 0, cy: 0 }, 30, {}, { px: 1 }) };
    if (dib[kind]) return `<svg class="plano" viewBox="-76 -62 152 124" aria-hidden="true">${dib[kind]()}</svg>`;
    const [l, d, f] = { kitchen: [230, 120, () => cocina(230, 120, {}, 0)], bar: [200, 90, () => barra(200, 90, { pared: 1 })], restroom: [150, 90, () => banos(150, 90, {})], cashier: [110, 60, () => caja(110, 60)], reception: [110, 60, () => recepcion(110, 60)], wall: [170, 14, () => R(0, 0, 170, 14, 'p-muro-in', 2)], entrance: [110, 60, () => L(0, 56, 110, 56, 'p-tabique') + L(12, 56, 98, 56, 'p-hueco') + puerta(12, 52, 43, 1) + puerta(98, 52, 43, -1)] }[kind];
    return `<svg class="plano" viewBox="-8 ${kind === 'wall' ? -40 : -8} ${l + 16} ${kind === 'wall' ? 94 : d + 22}" aria-hidden="true">${f()}</svg>`;
  }
  return { W, dibujar, animar, muestra, medir, DEFS };
})();
