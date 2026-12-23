/* ============================================================
   EL LOCAL QUE SE DIBUJA SOLO — motor de la maqueta
   ------------------------------------------------------------
   Entra lo que YA guarda el plano de Ajustes › Salón (mesas y
   referencias en coordenadas 0..1, sillas, forma, nivel) y sale el
   restaurante dibujado: paredes que se ajustan a lo que hay, cocina
   con estufa y pase, barra con bancos, puerta en la pared más cercana.
   No pide ningún dato nuevo ni guarda nada: es una función del plano.

   Vista «de tres cuartos»: el piso se ve desde arriba (x, y son las
   mismas del editor) y los objetos tienen alto hacia arriba. Por eso
   se puede girar para el teléfono sin acostar a nadie: giran los
   sitios, no los dibujos.
   ============================================================ */
(function (G) {
  'use strict';
  const PARED = 150;                 // alto de la pared del fondo
  const uid = (() => { let i = 0; return () => 'd' + (++i); })();
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const f1 = (n) => Math.round(n * 10) / 10;

  /* ── Trazos básicos ─────────────────────────────────────── */
  const R = (x, y, w, h, r, fill, c = 't') => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(0, w))}" height="${f1(Math.max(0, h))}" rx="${r}" fill="${fill}" class="${c}"/>`;
  const E = (cx, cy, rx, ry, fill, c = 't') => `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${fill}" class="${c}"/>`;
  const P = (d, fill = 'none', c = 't') => `<path d="${d}" fill="${fill}" class="${c}"/>`;
  const T = (x, y, s, txt, fill, extra = '') => `<text x="${f1(x)}" y="${f1(y)}" font-size="${f1(s)}" fill="${fill}" text-anchor="middle" class="rot" ${extra}>${txt}</text>`;
  const Gr = (x, y, s, body, c = '') => `<g transform="translate(${f1(x)} ${f1(y)})${s !== 1 ? ` scale(${f1(s * 100) / 100})` : ''}"${c ? ` class="${c}"` : ''}>${body}</g>`;
  const V = (n) => `var(--d-${n})`;

  /** Un mueble macizo: huella de `d` de fondo, `h` de alto; (x, y) = esquina de abajo-izquierda en el piso. */
  function bloque(x, y, w, d, h, arriba, frente, r = 6) {
    return R(x, y - h, w, h, r, frente) + R(x, y - h - d, w, d + 6, r, arriba);
  }

  /** Letrero de la casa. */
  function letrero(x, y, txt, s = 24, fondo = V('oro'), tinta = '#2B1B13') {
    const w = txt.length * s * 0.82 + s * 1.3;
    return R(x - w / 2, y - s * 0.95, w, s * 1.6, s * 0.4, fondo, 't3') + T(x, y + s * 0.22, s, txt, tinta);
  }

  function vapor(x, y, s = 1) {
    return `<g class="vapor" transform="translate(${f1(x)} ${f1(y)}) scale(${s})"><path d="M-6 0c-7-8 7-12 0-22M7 -2c-7-8 7-12 0-22" class="v"/></g>`;
  }

  /* ── Gente ──────────────────────────────────────────────── */
  const PIEL = ['#E9B98C', '#C98F62', '#A66E45', '#F0C9A0', '#8A5A38'];
  const PELO = ['#2B1B13', '#5A3420', '#1D1512', '#8C5A2B', '#CFC6BA'];
  const ROPA = ['#D3592E', '#2F6B5C', '#E8A93C', '#6F8FA6', '#FFF1D6', '#A9431F', '#8C6BA0'];

  /** Comensal de caucho: de frente (mira hacia acá), de lado o de espaldas. */
  function persona(semilla, vista, brazo) {
    const piel = PIEL[semilla % 5], pelo = PELO[(semilla * 3 + 1) % 5], ropa = ROPA[(semilla * 5 + 2) % 7];
    const largo = semilla % 2;
    const cuerpo = P('M-20 6c-2-22 4-34 20-34s22 12 20 34z', ropa);
    if (vista === 'espalda') {
      return cuerpo + (largo ? P('M-18 -34c0-26 36-26 36 0 2 14-2 18-6 20h-24c-4-2-8-6-6-20z', pelo) : E(0, -42, 17, 18, pelo));
    }
    const m = vista === 'izq' ? 4 : vista === 'der' ? -4 : 0;
    return (largo ? P('M-19 -40c0-28 38-28 38 0 2 16 0 24-4 26h-30c-4-2-6-10-4-26z', pelo) : '')
      + cuerpo
      + (brazo ? `<g class="saluda">${P('M16 -14C30 -20 30 -40 26 -56', 'none', 'brazo')}${E(26, -60, 8, 8, '#FFF1D6', 't3')}</g>` : '')
      + E(0, -42, 17, 18, piel)
      + P(largo ? 'M-17 -42c-1-22 35-24 34 0-8-2-12-8-14-12-4 8-12 10-20 12z' : 'M-17 -44c0-22 34-22 34 0-6-8-26-10-34 0z', pelo, 't3')
      + `<g class="ojos">${E(-6 + m, -40, 2.8, 5, '#2B1B13', 'n')}${E(6 + m, -40, 2.8, 5, '#2B1B13', 'n')}</g>`
      + P(`M${-5 + m} -32q5 5 10 0`, 'none', 't2');
  }

  function cocinero(semilla) {
    return P('M-24 40c-3-34 2-56 24-56s27 22 24 56z', '#FFFFFF')
      + P('M-24 -4C-40 6 -40 20 -30 28M24 -4C40 6 40 18 32 26', 'none', 'brazo')
      + E(-28, 30, 9, 8, '#FFF1D6', 't3') + E(32, 28, 9, 8, '#FFF1D6', 't3')
      + E(0, -30, 18, 19, PIEL[semilla % 5])
      + `<g class="ojos">${E(-6, -28, 3, 5.4, '#2B1B13', 'n')}${E(6, -28, 3, 5.4, '#2B1B13', 'n')}</g>`
      + P('M-11 -18c4-6 8-4 11-1 3-3 7-5 11 1-5 4-9 3-11 1-2 2-6 3-11-1z', '#2B1B13', 'n')
      + P('M-17 -44c-14-4-12-24 2-24 4-14 26-14 30 0 14 0 16 20 2 24z', '#FFFFFF')
      + P('M-7 0h.1M-7 12h.1M7 0h.1M7 12h.1', 'none', 'boton');
  }

  /* ── La mesa ────────────────────────────────────────────── */
  function medidas(sillas, forma, pie) {
    const n = sillas || 4;
    if (pie && n > 4) return { w: 104, d: n <= 6 ? 168 : 224, redonda: false, pie: true };
    if (n <= 2) return { w: 96, d: 68, redonda: forma !== 'square' };
    if (n <= 4) return { w: 126, d: 90, redonda: forma !== 'square' };
    if (n <= 6) return { w: 200, d: 92, redonda: false };
    return { w: 262, d: 96, redonda: false };
  }

  function puestos(sillas, w, d, pie) {
    const n = sillas || 4, x = w / 2 + 20, a = -d / 2 - 6, b = d / 2 + 8;
    if (pie) {
      const ys = n <= 6 ? [-d * 0.16, d * 0.3] : [-d * 0.26, d * 0.06, d * 0.36], out = [{ x: 0, y: a, v: 'frente' }];
      ys.forEach((y) => out.push({ x: -x, y, v: 'izq' }, { x, y, v: 'der' }));
      out.push({ x: 0, y: b, v: 'espalda' });
      return out.slice(0, n);
    }
    const izq = { x: -x, y: 6, v: 'izq' }, der = { x, y: 6, v: 'der' };
    if (n <= 1) return [izq];
    if (n <= 2) return [izq, der];
    if (n === 3) return [{ x: 0, y: a, v: 'frente' }, izq, der];
    if (n === 4) return [{ x: 0, y: a, v: 'frente' }, izq, der, { x: 0, y: b, v: 'espalda' }];
    const lado = n <= 6 ? [-w * 0.24, w * 0.24] : [-w * 0.33, 0, w * 0.33];
    const out = [];
    lado.forEach((px) => out.push({ x: px, y: a, v: 'frente' }));
    out.push(izq, der);
    lado.forEach((px) => out.push({ x: px, y: b, v: 'espalda' }));
    return out.slice(0, n);
  }

  function silla(v, metida) {
    const c = V('silla'), c2 = V('silla2');
    if (v === 'espalda') return R(-22, metida ? -30 : -26, 44, 42, 12, c) + P(`M-10 ${metida ? -20 : -16}v24M10 ${metida ? -20 : -16}v24`, 'none', 't3');
    if (v === 'frente') return R(-22, -52, 44, 46, 12, c) + P('M-10 -44v26M10 -44v26', 'none', 't3') + E(0, 2, 23, 12, c2);
    const s = v === 'izq' ? -1 : 1;
    return R(s > 0 ? 4 : -20, -48, 16, 50, 8, c) + E(0, 4, 23, 13, c2);
  }

  const MANTEL = { sentada: 'azul', cocina: 'ambar', listo: 'verde', comiendo: 'claro', cuenta: 'tinta', limpieza: null, libre: null, reserva: null };
  const COMIDA = ['#7A3B1E', '#5E8C3A', '#C2542F', '#E8A93C', '#9C2E22'];

  function plato(x, y, i, tipo) {
    const base = E(x, y, 17, 11, '#FFFFFF', 't3');
    if (tipo === 'vacio') return base + E(x, y, 10, 6, 'none', 't2 suave');
    if (tipo === 'sucio') return base + P(`M${x - 7} ${y + 1}q4-5 8 0t7-1`, 'none', 't2');
    return base + E(x, y - 1, 10, 6, COMIDA[i % 5], 'n') + E(x + 3, y - 3, 3, 2, '#FFF1D6', 'n');
  }

  /** Dibuja una mesa con lo que le pasa. `px` = cuántos píxeles mide una unidad. */
  function mesa(m, s, px) {
    const { w, d, redonda } = medidas(m.sillas, m.forma, m.pie);
    const hT = 30, mini = w * s * px < 58, manten = MANTEL[m.estado] || null;
    const gente = ['sentada', 'cocina', 'listo', 'comiendo', 'cuenta'].includes(m.estado) ? Math.min(m.pax || 2, Math.max(m.sillas || 4, 1)) : 0;
    const slots = puestos(m.sillas, w, d, m.pie);
    // Los que llegaron se reparten: primero los lados, para que se vean.
    const orden = slots.map((_, i) => i).sort((a, b) => (slots[a].v === 'espalda') - (slots[b].v === 'espalda'));
    const ocupado = new Set(orden.slice(0, gente));
    let atras = '', adelante = '', platos = '';

    atras += `<ellipse cx="0" cy="10" rx="${w * 0.95}" ry="${d * 0.95}" class="luz" ${gente ? '' : 'visibility="hidden"'}/>`;
    atras += E(0, d / 2 - 2, w * 0.56, d * 0.42, V('sombra'), 'n');

    slots.forEach((p, i) => {
      const hay = ocupado.has(i), dx = hay || m.estado === 'limpieza' ? 0 : -Math.sign(p.x) * (p.v === 'izq' || p.v === 'der' ? 12 : 0), dy = hay ? 0 : p.v === 'frente' ? 12 : p.v === 'espalda' ? -10 : 0;
      const giro = m.estado === 'limpieza' ? ((i * 37) % 24) - 12 : 0;
      const alza = m.llamada && i === orden[0];
      const cuerpo = p.v === 'espalda'
        ? (hay ? Gr(0, -8, 1, persona(m.n * 3 + i, 'espalda')) : '') + silla(p.v, !hay)
        : silla(p.v, !hay) + (hay ? Gr(0, -2, 1, persona(m.n * 3 + i, p.v, alza), 'come') : '');
      const g = `<g transform="translate(${f1(p.x + dx)} ${f1(p.y + dy)}) rotate(${giro})">${cuerpo}</g>`;
      if (p.v === 'espalda') adelante += g; else atras += g;
      if (!mini && (hay || m.estado === 'limpieza')) {
        const px2 = p.v === 'izq' || p.v === 'der' ? Math.sign(p.x) * (w / 2 - 26) : p.x, py = p.v === 'frente' ? -hT - d / 2 + 18 : p.v === 'espalda' ? -hT + d / 2 - 16 : m.pie ? p.y - hT - 4 : -hT;
        const tipo = m.estado === 'comiendo' || m.estado === 'cuenta' ? (m.estado === 'cuenta' ? 'sucio' : 'lleno') : m.estado === 'limpieza' ? 'sucio' : m.estado === 'sentada' ? null : 'vacio';
        if (tipo) platos += plato(px2, py, m.n + i, tipo) + (tipo === 'lleno' && i % 2 === 0 ? vapor(px2, py - 8, 0.7) : '');
        else platos += `<g transform="translate(${f1(px2)} ${f1(py)}) rotate(${(i * 23) % 20 - 10})">${R(-11, -9, 22, 18, 3, '#D3592E', 't3')}${P('M-5 -3h10M-5 3h7', 'none', 't2 claro')}</g>`;
      }
    });

    let tabla;
    if (manten) {
      const c = V('mantel-' + manten), c2 = V('mantel-' + manten + '2');
      if (redonda) {
        const n = 6, paso = w / n;
        let on = `M${-w / 2} ${-hT}v24`;
        for (let i = 0; i < n; i++) on += `q${paso / 2} ${i === 0 || i === n - 1 ? 16 : 24 + (i === 2 || i === 3 ? 6 : 0)} ${paso} ${i < 1 ? 14 : i < 2 ? 8 : i < 3 ? 2 : i < 4 ? -2 : i < 5 ? -8 : -14}`;
        tabla = P(on + 'v-24z', c2) + E(0, -hT, w / 2, d / 2, c);
      } else {
        const n = Math.round(w / 32), paso = w / n;
        let on = `M${-w / 2} ${-hT + d / 2 - 12}v32`;
        for (let i = 0; i < n; i++) on += `q${paso / 2} 12 ${paso} 0`;
        tabla = P(on + 'v-32z', c2) + R(-w / 2, -hT - d / 2, w, d, 16, c);
      }
      tabla += redonda
        ? `<ellipse cx="0" cy="${-hT}" rx="${w / 2 - 3}" ry="${d / 2 - 3}" fill="url(#cuadros)" opacity="${manten === 'claro' ? 1 : 0.5}"/>`
        : `<rect x="${-w / 2 + 3}" y="${-hT - d / 2 + 3}" width="${w - 6}" height="${d - 6}" rx="13" fill="url(#cuadros)" opacity="${manten === 'claro' ? 1 : 0.5}"/>`;
    } else {
      tabla = P(`M-9 ${-hT + 14}v${hT + d * 0.16}h18v${-(hT + d * 0.16)}z`, V('madera2')) + E(0, d * 0.2, w * 0.26, 10, V('madera2'))
        + (redonda ? E(0, -hT + 9, w / 2, d / 2, V('madera2')) + E(0, -hT, w / 2, d / 2, V('madera'))
          : R(-w / 2, -hT - d / 2 + 10, w, d, 14, V('madera2')) + R(-w / 2, -hT - d / 2, w, d, 14, V('madera')));
      if (!mini) tabla += P(`M${-w * 0.28} ${-hT - d * 0.24}h${w * 0.3}M${-w * 0.1} ${-hT + d * 0.3}h${w * 0.32}`, 'none', 't2 veta');
      if (m.estado === 'limpieza' && !mini) platos += E(w * 0.22, -hT + 14, 2.5, 2, '#7A3B1E', 'n') + E(-w * 0.2, -hT + 18, 2.5, 2, '#7A3B1E', 'n') + E(w * 0.1, -hT - 20, 3, 2, '#7A3B1E', 'n');
    }

    // El número: lo que se busca con los ojos. Nunca baja de 15 px en pantalla.
    const fs = Math.max(32, 15.5 / (px * s)), rn = Math.max(25, fs * (m.n > 9 ? 0.86 : 0.74));
    const oscuro = manten === 'tinta';
    const num = E(0, -hT, rn * 1.04, rn * 0.9, '#FFFFFF', oscuro ? 't3 blanca' : 't3') + T(0, -hT + fs * 0.355, fs, m.n, '#2B1B13');
    const tarjeta = m.estado === 'reserva' && !mini
      ? P(`M${-w * 0.5} ${-hT - 4}l6-20h20l6 20z`, '#FFFFFF', 't3') + P(`M${-w * 0.5 + 11} ${-hT - 16}h10M${-w * 0.5 + 9} ${-hT - 10}h14`, 'none', 't2') : '';
    return atras + tabla + platos + num + tarjeta + adelante;
  }

  /* ── Referencias del local ──────────────────────────────── */
  function cocina(o, d) {
    const { w, h, vertical, lado } = o;
    let s = R(0, 0, w, h, 0, 'url(#pisoCocina)');
    s += R(0, -PARED, w, PARED, 0, 'url(#azulejo)') + R(0, -PARED, w, 16, 0, V('terra'), 't3');
    const ws = cl(w * 0.5, 130, 280), xs = vertical ? (w - ws) / 2 : w * 0.5 - ws / 2;
    // Campana y tiro
    s += R(xs + ws * 0.36, -PARED, ws * 0.28, 34, 0, V('metal2')) + P(`M${xs - 4} -74l${ws * 0.2} -44h${ws * 0.6 + 8}l${ws * 0.2} 44z`, V('metal'));
    s += P(`M${xs + ws * 0.1} -84h${ws * 0.8}`, 'none', 't2 suave');
    // Estufa
    s += bloque(xs, 58, ws, 34, 62, V('metal2'), V('metal'));
    const q = Math.max(2, Math.floor(ws / 74)), pq = ws / q;
    for (let i = 0; i < q; i++) {
      const cx = xs + pq * (i + 0.5), fuego = i < Math.max(1, d.enFuego);
      s += `<circle cx="${f1(cx)}" cy="10" r="5" fill="#2B1B13"/>`;
      s += E(cx, -18, 24, 9, '#2B1B13', 'n');
      if (fuego) {
        s += `<g class="llama" style="animation-delay:${i * -0.3}s">${P(`M${cx - 20} -16q4-12 8-3q4-14 10-2q5-12 9 2q5-9 11 3z`, V('terra'), 't2')}</g>`;
        s += P(`M${cx - 23} -44h46l-4 24q-19 8-38 0z`, i % 2 ? V('verde') : V('terra')) + E(cx, -44, 23, 7, i % 2 ? '#7A3B1E' : '#E8A93C') + vapor(cx, -54);
      }
    }
    s += R(xs + 14, 22, ws - 28, 26, 5, V('metal2'), 't3') + P(`M${xs + 26} 30h${ws - 52}`, 'none', 't3');
    // Refrigerador y repisa, si caben
    if (xs > 110) s += bloque(20, 40, 76, 30, 128, V('mantel-azul'), V('mantel-azul2')) + P('M32 -30v36M32 -70v24', 'none', 't3') + P('M20 -38h76', 'none', 't3');
    const libreD = w - xs - ws;
    if (libreD > 120) {
      const x0 = xs + ws + 24, x1 = w - 24;
      s += R(x0, -78, x1 - x0, 9, 2, V('madera2'), 't3');
      const n = Math.floor((x1 - x0) / 36);
      for (let i = 0; i < n; i++) s += i % 3 === 1 ? P(`M${x0 + i * 36 + 6} -78v-16q10-8 20 0v16z`, V('terra'), 't3') : E(x0 + i * 36 + 16, -88, 13, 9, i % 2 ? '#FFFFFF' : V('oro'), 't3');
      s += letrero((x0 + x1) / 2, -36, 'COCINA', cl((x1 - x0) / 8.4, 13, 22));
    } else s += letrero(w / 2, -PARED + 22, 'COCINA', 18);
    // Cocinero
    s += `<g transform="translate(${f1(vertical ? w * 0.56 : w * 0.7)} ${f1(vertical ? h * 0.42 : Math.min(h - 40, 120))}) scale(.95)">${E(0, 44, 30, 9, V('sombra'), 'n')}<g class="bota">${cocinero(3)}</g></g>`;
    if (w > 420) s += `<g transform="translate(${f1(w * 0.27)} ${f1(Math.min(h - 44, 118))}) scale(.9)">${E(0, 44, 30, 9, V('sombra'), 'n')}<g class="bota" style="animation-delay:-.6s">${cocinero(6)}</g></g>`;
    // El pase: donde la comida espera a que la lleven
    const listos = Math.min(d.listos, 5);
    if (vertical) {
      const x = lado === 'izq' ? -6 : w - 38;
      s += bloque(x, h, 44, h - 96, 44, V('madera'), V('madera2'));
      for (let i = 0; i < Math.min(d.enFuego, 6); i++) s += tiquete(x + 22, 70 + i * 40, -6 + (i % 3) * 6);
      for (let i = 0; i < listos; i++) s += campanaPlato(x + 22, h - 96 - i * 52);
      s += campana(x + 22, h - 56, d.listos > 0);
    } else {
      s += bloque(14, h + 6, w - 28, 30, 46, V('madera'), V('madera2'));
      for (let i = 0; i < Math.min(d.enFuego, Math.floor((w - 60) / 34)); i++) s += tiquete(44 + i * 34, h - 30, -5 + (i % 3) * 5);
      for (let i = 0; i < listos; i++) s += campanaPlato(w - 96 - i * 56, h - 56);
      s += campana(w - 44, h - 54, d.listos > 0);
    }
    return s;
  }
  function tiquete(x, y, r) {
    return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${r})">${P('M-11 -4l4-3 4 3 4-3 4 3 4-3 2 3v30l-4 3-4-3-4 3-4-3-4 3-2-3z', '#FFFFFF', 't3')}${P('M-5 6h10M-5 13h7', 'none', 't2')}</g>`;
  }
  function campana(x, y, suena) {
    return `<g transform="translate(${f1(x)} ${f1(y)})"><g class="${suena ? 'suena' : ''}">${P('M-18 0c0-26 36-26 36 0z', V('oro'))}${E(0, -21, 5, 4, V('oro'), 't3')}${R(-21, -3, 42, 9, 4, V('oro2'), 't3')}${P('M-10 -8c1-7 5-9 8-10', 'none', 't2 claro')}</g>${suena ? `<g class="ding">${P('M-26 -22l-10-8M0 -34v-12M26 -22l10-8', 'none', 't3')}</g>` : ''}</g>`;
  }
  function campanaPlato(x, y) {
    return `<g transform="translate(${f1(x)} ${f1(y)})">${E(0, 0, 25, 8, '#FFFFFF', 't3')}${P('M-19 -2c0-26 38-26 38 0z', V('metal'))}${E(0, -22, 4, 4, V('oro'), 't3')}${P('M-10 -9c1-6 4-8 7-9', 'none', 't2 claro')}</g>`;
  }

  function banco(x, y) { return E(x, y + 2, 15, 6, V('sombra'), 'n') + P(`M${x} ${y}v-26`, 'none', 't') + E(x, y - 28, 18, 9, V('terra')) + E(x, y, 11, 4, V('metal'), 't3'); }
  function botella(x, y, c, a = 30) { return P(`M${x - 6} ${y}v-${a * 0.6}q0-5 3-7v-${a * 0.3}h6v${a * 0.3}q3 2 3 7v${a * 0.6}z`, c, 't3'); }

  function barra(o) {
    const { w, h, arriba, vertical, lado } = o;
    const COL = ['#2F6B5C', '#D3592E', '#E8A93C', '#6F8FA6', '#7A3B1E'];
    if (vertical) {
      const x = lado === 'izq' ? 0 : Math.max(0, w - 66);
      let s = bloque(x, h, 66, h - 40, 56, V('madera'), V('terra'));
      for (let y = 60; y < h - 40; y += 92) s += banco(lado === 'izq' ? x - 34 : x + 100, y + 30);
      s += botella(x + 20, 40, COL[0]) + botella(x + 38, 44, COL[1]) + letrero(x + 33, h - 22, 'BARRA', 13);
      return s;
    }
    let s = '';
    if (arriba) {
      const x0 = 24, x1 = w - 24;
      s += R(x0, -PARED + 20, x1 - x0, 92, 8, V('espejo'));
      [[-88], [-44]].forEach(([y], k) => {
        s += R(x0, y, x1 - x0, 8, 2, V('madera2'), 't3');
        for (let i = 0; i < Math.floor((x1 - x0 - 20) / 27); i++) if (!(k === 0 && Math.abs(x0 + 22 + i * 27 - w / 2) < 74)) s += botella(x0 + 22 + i * 27, y, COL[(i * 3 + k) % 5], 30);
      });
      s += letrero(w / 2, -PARED + 40, 'BARRA', 24);
      s += `<g transform="translate(${f1(w * 0.36)} ${f1(h - 62)})">${persona(4, 'frente')}${P('M-12 -28l12 6 12-6v10l-12-6-12 6z', '#2B1B13', 'n')}</g>`;
    }
    s += bloque(6, h, w - 12, 32, 60, V('madera'), V('terra'));
    const n = Math.max(1, Math.floor((w - 30) / 82)), paso = (w - 30) / n;
    for (let i = 0; i < n; i++) s += R(20 + i * paso, h - 48, paso - 12, 36, 5, V('terra2'), 't3');
    s += P(`M${w * 0.72} ${h - 78}v-34h26v12M${w * 0.72 + 13} ${h - 112}v-12`, 'none', 't') + E(w * 0.2, h - 84, 11, 5, '#FFFFFF', 't3') + P(`M${w * 0.2 - 11} ${h - 84}l3 -22h16l3 22z`, '#E8A93C', 't3');
    if (!arriba) s += letrero(w / 2, h - 30, 'BARRA', 18);
    for (let i = 0; i < n; i++) s += banco(20 + i * paso + paso / 2 - 6, h + 36);
    return s;
  }

  function caja(o) {
    const c = o.w / 2, y = o.h;
    return E(c, y + 4, 66, 14, V('sombra'), 'n') + bloque(c - 60, y, 120, 36, 56, V('madera'), V('verde'))
      + R(c - 48, y - 44, 96, 32, 5, V('verde2'), 't3') + T(c, y - 21, 18, 'CAJA', '#FFF1D6')
      + P(`M${c - 36} ${y - 66}l8-30h56l8 30z`, V('oro')) + R(c - 24, y - 122, 48, 28, 5, V('metal'))
      + R(c - 18, y - 116, 36, 16, 2, '#FFFFFF', 't2') + T(c, y - 103, 13, 'Q', '#A9431F')
      + P(`M${c - 18} ${y - 84}h.1M${c - 6} ${y - 84}h.1M${c + 6} ${y - 84}h.1M${c + 18} ${y - 84}h.1M${c - 20} ${y - 74}h.1M${c - 7} ${y - 74}h.1M${c + 7} ${y - 74}h.1M${c + 20} ${y - 74}h.1`, 'none', 'boton');
  }

  function recepcion(o) {
    const c = o.w / 2, y = o.h;
    return E(c, y + 4, 60, 14, V('sombra'), 'n')
      + `<g transform="translate(${c - 74} ${y - 156}) scale(1.36)">${G.LEO.saluda}</g>`
      + P(`M${c - 46} ${y - 66}h92l-10 66h-72z`, V('madera')) + P(`M${c - 54} ${y - 84}h108l8 20h-124z`, V('madera2'))
      + P(`M${c - 30} ${y - 82}h60l4 12h-68zM${c} ${y - 82}v12`, '#FFFFFF', 't3')
      + T(c, y - 28, 15, 'RECEPCIÓN', '#2B1B13', `textLength="74" lengthAdjust="spacingAndGlyphs"`);
  }

  function banos(o) {
    const { w, h, arriba } = o, alto = arriba ? PARED : 128, y = arriba ? 0 : h;
    const c = w / 2, a = Math.min(56, w * 0.36);
    let s = arriba ? '' : E(c, h + 2, w * 0.52, 12, V('sombra'), 'n') + R(0, h - alto - h * 0.7, w, h * 0.7 + 8, 8, V('verde'));
    s += R(0, y - alto, w, alto, arriba ? 0 : 8, V('verde2'));
    [-1, 1].forEach((k) => {
      const x = c + k * (a / 2 + 6) - a / 2;
      s += R(x, y - 98, a, 98, 5, V('madera')) + E(x + a / 2, y - 66, 13, 13, '#FFFFFF', 't3')
        + (k < 0 ? E(x + a / 2, y - 71, 3.4, 3.4, '#2B1B13', 'n') + P(`M${x + a / 2} ${y - 67}l-6 10h12z`, '#2B1B13', 'n') : E(x + a / 2, y - 71, 3.4, 3.4, '#2B1B13', 'n') + R(x + a / 2 - 4, y - 67, 8, 10, 2, '#2B1B13', 'n'))
        + E(x + (k < 0 ? a - 9 : 9), y - 40, 3, 3, V('oro'), 't2');
    });
    return s + letrero(c, y - alto + 24, 'BAÑOS', 16);
  }

  function planta(x, y, s = 1, tipo = 0) {
    const hoja = tipo ? '#5E8C3A' : V('verde');
    return Gr(x, y, s, E(0, 2, 26, 8, V('sombra'), 'n')
      + `<g class="mece">${P('M0 -30C-34 -34 -40 -62 -34 -76 -12 -72 -2 -52 0 -30z', hoja)}${P('M0 -30C34 -34 40 -62 34 -76 12 -72 2 -52 0 -30z', hoja)}${P('M0 -28C-16 -52 -12 -86 0 -100 12 -86 16 -52 0 -28z', hoja)}${P('M0 -34v-44M-6 -40l-18-24M6 -40l18-24', 'none', 't2')}</g>`
      + P('M-21 -34h42l-6 34h-30z', V('terra')) + R(-25, -42, 50, 12, 4, V('terra2')));
  }

  function jardinera(o) {
    const { w, h } = o;
    if (h > w) {
      let s = bloque(w / 2 - 17, h, 34, h - 26, 30, '#5E8C3A', V('madera2'));
      for (let y = 6; y < h - 24; y += 44) s += Gr(w / 2, y + 22, 0.62, P('M0 0C-34 -4 -40 -32 -34 -46 -12 -42 -2 -22 0 0z', V('verde')) + P('M0 0C34 -4 40 -32 34 -46 12 -42 2 -22 0 0z', '#5E8C3A') + P('M0 2C-16 -22 -12 -56 0 -70 12 -56 16 -22 0 2z', V('verde')));
      return s;
    }
    let s = '';
    for (let x = 26; x < w - 10; x += 46) s += Gr(x, h - 32, 0.7, P('M0 0C-34 -4 -40 -32 -34 -46 -12 -42 -2 -22 0 0z', V('verde')) + P('M0 0C34 -4 40 -32 34 -46 12 -42 2 -22 0 0z', '#5E8C3A') + P('M0 2C-16 -22 -12 -56 0 -70 12 -56 16 -22 0 2z', V('verde')));
    return s + R(0, h - 34, w, 34, 6, V('madera2'));
  }

  /** La puerta se pega a la pared más cercana. (cx, cy) ya está sobre esa pared. */
  function entrada(pared) {
    const hoja = (x, k) => P(`M${x} -8l${k * 34} -20v-86l${-k * 34} 14z`, V('terra')) + P(`M${x + k * 8} -28l${k * 18} -11v-48l${-k * 18} 8z`, V('vidrio'), 't3');
    if (pared === 'arriba') return R(-52, -118, 104, 118, 6, V('madera2')) + R(-42, -108, 40, 108, 3, V('terra')) + R(2, -108, 40, 108, 3, V('terra')) + R(-35, -98, 26, 44, 3, V('vidrio'), 't3') + R(9, -98, 26, 44, 3, V('vidrio'), 't3') + E(-8, -42, 3, 3, V('oro'), 't2') + E(8, -42, 3, 3, V('oro'), 't2') + R(-48, 4, 96, 34, 6, V('verde'), 't3') + T(0, 27, 13, 'PASE', '#FFF1D6');
    if (pared === 'abajo') return R(-62, -44, 124, 40, 6, V('verde'), 't3') + T(0, -18, 15, 'BIENVENIDOS', '#FFF1D6', 'textLength="106" lengthAdjust="spacingAndGlyphs"') + R(-64, 0, 128, 60, 0, V('umbral')) + hoja(-64, -1) + hoja(64, 1);
    const k = pared === 'izq' ? 1 : -1;
    return R(-14, -56, 28, 112, 0, V('umbral')) + R(k * 14 - (k < 0 ? 40 : 0), -52, 40, 104, 6, V('verde'), 't3') + P(`M${k * -4} -58l${k * -36} -16v-60l${k * 36} 10z`, V('terra'));
  }

  /* ── El cuarto ──────────────────────────────────────────── */
  function cuarto(r, libres, puerta, op) {
    const { x0, y0, x1, y1 } = r, w = x1 - x0, h = y1 - y0;
    let s = '';
    if (op.exterior) {
      if (op.calle) s += R(-5000, -5000, 12000, 13000, 0, 'url(#grama)', 'n') + arbol(x0 - 170, y0 + 60, 1.4) + arbol(x0 - 330, y0 + 260, 1.5) + arbol(x1 + 190, y0 + 110, 1.5) + arbol(x1 + 330, y0 + 330, 1.3) + arbol(x0 - 200, y1 + 30, 1.2) + arbol(x1 + 210, y1 + 10, 1.2); s += R(x0 - 46, y0 - 58, w + 92, h + 104, 40, V('pasto2'), 'n') + R(x0, y0, w, h, 10, 'url(#laja)');
      const n = Math.max(4, Math.round(w / 46)), paso = w / n;
      for (let i = 0; i < n; i++) s += P(`M${x0 + i * paso + 4} ${y0 + 6}v-52l${paso / 2 - 4}-12 ${paso / 2 - 4} 12v52z`, V('madera'), 't3');
      s += R(x0, y0 - 34, w, 10, 2, V('madera2'), 't3');
      let luces = '', cable = `M${x0} ${y0 - 120}`;
      const g = Math.max(2, Math.round(w / 260)), pg = w / g;
      for (let i = 0; i < g; i++) { cable += `q${pg / 2} 56 ${pg} 0`; for (let j = 1; j < 6; j++) { const t = j / 6; luces += `<circle cx="${f1(x0 + (i + t) * pg)}" cy="${f1(y0 - 120 + 112 * t * (1 - t) + 9)}" r="8" fill="${j % 2 ? V('oro') : V('terra')}" class="t3 foco"/>`; } s += R(x0 + i * pg - 5, y0 - 128, 10, 134, 3, V('madera2'), 't3'); }
      s += R(x1 - 5, y0 - 128, 10, 134, 3, V('madera2'), 't3') + P(cable, 'none', 't3') + luces;
      return s + R(x0, y1 - 4, w, 16, 6, V('madera2'));
    }
    if (op.calle) s += calle(r, op); s += R(x0 - 34, y0 - PARED - 24, w + 68, h + PARED + 104, 26, V('sombra'), 'n');
    s += R(x0, y0, w, h, 0, 'url(#damero)') + `<rect x="${x0}" y="${y0}" width="${w}" height="30" fill="${V('sombra')}"/><rect x="${x0 + 24}" y="${y0 + 24}" width="${Math.max(0, w - 48)}" height="${Math.max(0, h - 44)}" rx="10" fill="none" stroke="${V('verde')}" stroke-width="7" opacity=".5"/>`;
    // Pared del fondo: papel tapiz arriba, zócalo de madera verde abajo
    s += R(x0, y0 - PARED, w, PARED, 0, 'url(#tapiz)') + R(x0, y0 - 56, w, 56, 0, V('zocalo'));
    for (let x = x0 + 14; x < x1 - 40; x += 62) s += R(x, y0 - 44, 50, 34, 4, V('zocalo2'), 't2');
    s += R(x0, y0 - 62, w, 10, 2, V('oro'), 't3');
    // Lo que cuelga de los tramos libres
    libres.forEach(([a, b], k) => {
      const an = b - a; if (an < 90) return;
      const n = Math.max(1, Math.floor(an / 190)), paso = an / n;
      for (let i = 0; i < n; i++) s += adorno(a + paso * (i + 0.5), y0 - 104, (i + k * 2) % 5, op);
    });
    // Marco de paredes
    s += tejas(x0 - 34, y0 - PARED - 30, w + 68);
    s += R(x0 - 20, y0 - PARED, 22, h + PARED + 20, 4, V('muro')) + R(x1 - 2, y0 - PARED, 22, h + PARED + 20, 4, V('muro'));
    s += R(x0 - 20, y1, w + 40, 26, 4, V('muro'));
    // Fachada: el toldo con el nombre
    const ty = y1 + 20, th = 44, n = Math.max(6, Math.round((w + 56) / 46)), pt = (w + 56) / n, tx = x0 - 28;
    for (let i = 0; i < n; i++) s += P(`M${f1(tx + i * pt)} ${ty}h${f1(pt)}v${th - 14}a${f1(pt / 2)} 16 0 0 1 ${f1(-pt)} 0z`, i % 2 ? V('toldo') : V('terra'), 't3');
    s += P(`M${tx} ${ty}h${w + 56}`, 'none', 't');
    if (op.nombre) {
      let cx = (x0 + x1) / 2;
      if (puerta && puerta.pared === 'abajo' && Math.abs(puerta.x - cx) < 260) cx = puerta.x - x0 > x1 - puerta.x ? (x0 + puerta.x) / 2 - 20 : (x1 + puerta.x) / 2 + 20;
      s += letrero(cx, ty + 20, op.nombre.toUpperCase(), 25, V('letrero'), V('letrero-tinta'));
    }
    return s;
  }
  /** Techo de teja sobre la pared del fondo. */
  function tejas(x, y, w) {
    const n = Math.max(6, Math.round(w / 40)), p = w / n; let s = '';
    for (let i = 0; i < n; i++) s += P(`M${f1(x + i * p)} ${y}h${f1(p)}v22a${f1(p / 2)} 15 0 0 1 ${f1(-p)} 0z`, i % 2 ? V('terra') : V('terra2'), 't3');
    return s + R(x - 4, y - 9, w + 8, 14, 7, V('terra2'), 't3');
  }
  function arbol(x, y, k = 1) {
    return Gr(x, y, k, E(0, 4, 66, 18, V('sombra'), 'n') + P('M-11 0c4-22 3-40 0-60h22c-3 20-4 38 0 60z', V('madera2')) + `<g class="mece">${P('M-34 -52c-34 2-46-34-20-50-8-34 32-50 50-28 22-18 56 2 46 32 26 18 10 52-20 46-12 18-44 18-56 0z', V('hoja'))}${P('M-24 -92q8-14 22-10M8 -70q14 2 20-10', 'none', 't3 claro suave')}${E(-26, -74, 6, 6, V('terra'), 't2')}${E(14, -100, 6, 6, V('terra'), 't2')}${E(30, -66, 6, 6, V('terra'), 't2')}</g>`);
  }
  function farol(x, y) {
    return `<circle cx="${f1(x)}" cy="${f1(y - 150)}" r="150" class="halo"/>` + E(x, y + 2, 22, 7, V('sombra'), 'n') + R(x - 5, y - 130, 10, 130, 4, V('verde2'), 't3') + R(x - 14, y - 10, 28, 12, 4, V('verde2'), 't3') + P(`M${x - 17} ${y - 166}h34l-6 36h-22z`, V('vidrio')) + P(`M${x - 23} ${y - 166}l23-20 23 20z`, V('verde2'));
  }
  /** La cuadra: grama, acera, calle, árboles y faroles. Se corre con las paredes. */
  function calle(r, op) {
    const { x0, y0, x1, y1 } = r, B = 5000, ya = y1 + 62, yc = y1 + 176;
    let s = R(-B, -B, B * 2 + 2000, B * 2 + 3000, 0, 'url(#grama)', 'n');
    s += R(x0 - 96, y0 - PARED - 40, x1 - x0 + 192, y1 - y0 + PARED + 190, 46, 'url(#acera)', 't3');
    s += R(-B, ya + 30, B * 2 + 2000, yc - ya, 0, 'url(#acera)', 't3') + R(-B, yc, B * 2 + 2000, B, 0, V('asfalto'));
    s += `<path d="M${-B} ${yc + 74}h${B * 2 + 2000}" stroke="${V('oro')}" stroke-width="11" stroke-dasharray="90 60" fill="none"/>`;
    [[x0 - 215, y0 + 30, 1.25], [x0 - 330, y0 + 330, 1.5], [x0 - 205, y1 - 60, 1.15], [x1 + 215, y0 + 130, 1.45], [x1 + 330, y0 - 60, 1.2], [x1 + 240, y1 - 70, 1.25], [x0 - 520, y0 + 60, 1.4], [x1 + 520, y0 + 220, 1.5], [x0 - 560, y1 - 120, 1.3], [x1 + 540, y1 - 160, 1.2], [x0 - 90, y0 - 300, 1.2], [(x0 + x1) / 2 + 80, y0 - 330, 1.3], [x1 - 120, y0 - 290, 1.1]].sort((a, b) => a[1] - b[1]).forEach((a) => { s += arbol(...a); });
    return s + farol(x0 - 64, yc - 14) + farol(x1 + 64, yc - 14);
  }
  /** Moto de reparto, con Leo en la caja. */
  function moto() {
    return E(0, 3, 48, 6, V('sombra'), 'n') + P('M-22 -52h-28v27h28z', V('terra')) + E(-36, -41, 3, 4.6, '#fff', 't2') + P('M-42 -33q6 5 12 0', 'none', 't2') + P('M-46 -22h44l8 8h16l8-26h-8', 'none', 'brazo') + P('M-46 -26h38q6 0 6 8v6h-44z', V('verde')) + P('M14 -14l10-30h12', 'none', 't') + E(26, -44, 5, 5, V('oro'), 't3') + E(-30, -8, 12, 12, '#38302B') + E(-30, -8, 4, 4, '#fff', 'n') + E(34, -8, 12, 12, '#38302B') + E(34, -8, 4, 4, '#fff', 'n');
  }
  function bolsa() {
    return E(0, 2, 26, 6, V('sombra'), 'n') + P('M-14 -44c0-18 28-18 28 0', 'none', 't') + P('M-25 -46h50l-3 46h-44z', '#F0BE78') + P('M-25 -46l6 7 6-7 6 7 6-7 6 7 6-7 6 7 8-7', 'none', 't2') + E(0, -18, 11, 11, V('terra'), 't3') + P('M-4 -18l3 4 6-8', 'none', 't3 claro');
  }
  /** Quien espera su pedido para llevar, de pie. */
  function parado(semilla, conBolsa) {
    return E(0, 40, 26, 8, V('sombra'), 'n') + P('M-8 2v32M8 2v32', 'none', 'brazo') + E(-12, 37, 10, 6, '#38302B', 't3') + E(12, 37, 10, 6, '#38302B', 't3') + persona(semilla, 'frente') + (conBolsa ? Gr(30, 24, 0.72, bolsa()) : '');
  }
  function adorno(x, y, k, op) {
    if (k === 0 || k === 3) return R(x - 48, y - 32, 96, 66, 6, V('madera')) + R(x - 39, y - 24, 78, 50, 3, V('vidrio'), 't3') + P(`M${x} ${y - 24}v50M${x - 39} ${y + 1}h78`, 'none', 't3') + P(`M${x - 30} ${y - 6}l10-10M${x + 10} ${y - 8}l8-8`, 'none', 't2 claro');
    if (k === 1) {
      const d = op.hora || new Date(), hh = (d.getHours() % 12 + d.getMinutes() / 60) * 30, mm = d.getMinutes() * 6;
      return `<circle cx="${x}" cy="${y}" r="32" fill="${V('oro')}" class="t"/><circle cx="${x}" cy="${y}" r="24" fill="#FFFFFF" class="t3"/><path d="M${x} ${y}v-12" class="t" transform="rotate(${hh} ${x} ${y})"/><path d="M${x} ${y}v-18" class="t3" transform="rotate(${mm} ${x} ${y})"/>`;
    }
    if (k === 2) return R(x - 42, y - 32, 84, 64, 5, V('madera')) + R(x - 35, y - 25, 70, 50, 2, '#26443C', 't3') + T(x, y - 4, 15, 'HOY', '#FFF1D6') + P(`M${x - 22} ${y + 6}h44M${x - 16} ${y + 15}h32`, 'none', 't2 claro');
    return R(x - 30, y - 28, 60, 54, 4, V('oro')) + R(x - 22, y - 20, 44, 38, 2, '#FFF1D6', 't3') + E(x, y + 2, 14, 9, '#FFFFFF', 't2') + E(x, y + 1, 7, 4, V('terra'), 'n');
  }

  /* ── Defs: pisos, tapiz, mantel ─────────────────────────── */
  const DEFS = `<defs>
    <pattern id="damero" width="108" height="80" patternUnits="userSpaceOnUse"><rect width="108" height="80" fill="var(--d-piso1)"/><path d="M0 0h54v40H0zM54 40h54v40H54z" fill="var(--d-piso2)"/><path d="M54 30l12 10-12 10-12-10zM0 -10l12 10-12 10-12-10zM108 -10l12 10-12 10-12-10zM0 70l12 10-12 10-12-10zM108 70l12 10-12 10-12-10z" fill="var(--d-piso3)" opacity=".5"/></pattern>
    <pattern id="pisoCocina" width="60" height="44" patternUnits="userSpaceOnUse"><rect width="60" height="44" fill="var(--d-cocina1)"/><path d="M0 0h30v22H0zM30 22h30v22H30z" fill="var(--d-cocina2)"/></pattern>
    <pattern id="azulejo" width="34" height="24" patternUnits="userSpaceOnUse"><rect width="34" height="24" fill="var(--d-azulejo)"/><path d="M0 0h34M0 12h34M8 0v12M25 12v12" stroke="var(--d-junta)" stroke-width="2"/></pattern>
    <pattern id="tapiz" width="60" height="150" patternUnits="userSpaceOnUse"><rect width="60" height="150" fill="var(--d-pared)"/><rect width="30" height="150" fill="var(--d-pared2)"/></pattern>
    <pattern id="laja" width="120" height="88" patternUnits="userSpaceOnUse"><rect width="120" height="88" fill="var(--d-laja1)"/><path d="M0 0h58v40H0zM62 44h58v40H62z" fill="var(--d-laja2)"/><path d="M0 42h120M60 0v88" stroke="var(--d-junta)" stroke-width="3" opacity=".6"/></pattern>
    <pattern id="grama" width="230" height="170" patternUnits="userSpaceOnUse"><rect width="230" height="170" fill="var(--d-pasto)"/><path d="M30 40q3-14 6 0q4-18 8 0q3-12 6 0M150 120q3-14 6 0q4-18 8 0q3-12 6 0" fill="none" stroke="var(--d-pasto2)" stroke-width="5" stroke-linecap="round"/></pattern>
    <pattern id="acera" width="96" height="70" patternUnits="userSpaceOnUse"><rect width="96" height="70" fill="var(--d-acera)"/><path d="M0 0h96M0 0v70" stroke="var(--d-acera2)" stroke-width="5"/></pattern>
    <pattern id="cuadros" width="20" height="16" patternUnits="userSpaceOnUse"><rect width="10" height="8" fill="var(--d-cuadro)"/><rect x="10" y="8" width="10" height="8" fill="var(--d-cuadro)"/></pattern>
    <radialGradient id="lampara"><stop offset="0" stop-color="#FFD78A" stop-opacity=".75"/><stop offset="1" stop-color="#FFD78A" stop-opacity="0"/></radialGradient>
  </defs>`;

  /* ============================================================
     EL LOCAL: junta todo, lo acomoda y lo mantiene al día
     ============================================================ */
  class Local {
    constructor(host, op = {}) {
      this.host = host; this.op = op;
      this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      this.svg.setAttribute('class', 'local'); this.svg.setAttribute('role', 'group'); this.svg.setAttribute('aria-label', op.aria || 'Plano del restaurante');
      if (!document.getElementById('damero')) document.body.insertAdjacentHTML('afterbegin', '<svg width="0" height="0" style="position:absolute" aria-hidden="true">' + DEFS + '</svg>');
      this.svg.innerHTML = '<g data-c="cuarto"></g><g data-c="piso"></g><g data-c="obj"></g><g data-c="sobre"></g>';
      host.appendChild(this.svg);
      this.capa = Object.fromEntries([...this.svg.querySelectorAll('[data-c]')].map((g) => [g.dataset.c, g]));
      this.vivos = new Map(); this.r = null; this.cam = null;
      if (op.editar) this.gestos();
    }

    /** ¿Conviene girarlo? Igual que hoy: un teléfono es más alto que ancho. */
    girar() {
      return this.op.girar ?? (this.host.clientHeight > this.host.clientWidth * 1.05);
    }

    pintar(plano, estados = {}, extra = {}) {
      this.plano = plano; this.estados = estados; this.extra = extra;
      const g = this.girado = this.girar();
      const W = g ? 1000 : 1600, H = g ? 1600 : 1000;
      this.W = W; this.H = H;
      const pos = (x, y) => (g ? { x: (1 - y) * W, y: x * H } : { x: x * W, y: y * H });
      const nivel = extra.nivel ?? plano.levels[0].id;
      const exterior = /terraza|jard|patio|azotea|rooftop/i.test(plano.levels.find((l) => l.id === nivel)?.name || '');
      const mesas = plano.tables.filter((t) => t.level === nivel).map((t) => ({ ...t, ...pos(t.x, t.y) }));
      const refs = (plano.fixtures || []).filter((f) => f.level === nivel).map((f) => {
        const p = pos(f.x, f.y), w = (g ? f.h : f.w) * W, h = (g ? f.w : f.h) * H;
        return { ...f, w, h, cx: p.x, cy: p.y };
      });

      // Las mesas se achican solo si están muy juntas (misma regla del plano actual)
      let sep = Infinity;
      for (let i = 0; i < mesas.length; i++) for (let j = i + 1; j < mesas.length; j++) sep = Math.min(sep, Math.hypot(mesas[i].x - mesas[j].x, (mesas[i].y - mesas[j].y) * 1.12));
      const s = this.s = cl(sep / 232, 0.66, g ? 1.2 : 1.12);

      // 1 · Las paredes: abrazan lo que haya
      const cajas = [];
      mesas.forEach((m) => { const d = medidas(m.seats, m.shape, g); cajas.push([m.x - (d.w / 2 + 62) * s, m.y - (d.d / 2 + 84) * s, m.x + (d.w / 2 + 62) * s, m.y + (d.d / 2 + (g ? 128 : 100)) * s]); });
      refs.forEach((f) => { if (f.kind === 'entrance') return; const fijo = f.kind === 'cashier' || f.kind === 'reception'; const w = fijo ? 130 : f.w, h = fijo ? 90 : f.h; cajas.push([f.cx - w / 2 - (fijo ? 26 : 0), f.cy - h / 2 - (fijo ? 70 : 0), f.cx + w / 2 + (fijo ? 26 : 0), f.cy + h / 2 + (fijo ? 34 : 0)]); });
      let r;
      if (!cajas.length) r = { x0: W / 2 - 280, y0: H / 2 - 150, x1: W / 2 + 280, y1: H / 2 + 190 };
      else {
        r = { x0: Math.min(...cajas.map((c) => c[0])), y0: Math.min(...cajas.map((c) => c[1])), x1: Math.max(...cajas.map((c) => c[2])), y1: Math.max(...cajas.map((c) => c[3])) };
        const mw = Math.max(0, 560 - (r.x1 - r.x0)) / 2, mh = Math.max(0, 340 - (r.y1 - r.y0)) / 2;
        r = { x0: r.x0 - mw, x1: r.x1 + mw, y0: r.y0 - mh, y1: r.y1 + mh };
      }
      this.meta = r;

      // 2 · Las referencias buscan su pared
      const cxR = (r.x0 + r.x1) / 2, cyR = (r.y0 + r.y1) / 2, items = [], ocupaArriba = [];
      let puerta = null, pase = null;
      refs.forEach((f) => {
        if (f.kind === 'entrance') {
          const d = { arriba: f.cy - r.y0, abajo: r.y1 - f.cy, izq: f.cx - r.x0, der: r.x1 - f.cx };
          const pared = Object.keys(d).sort((a, b) => d[a] - d[b])[0];
          const x = pared === 'izq' ? r.x0 - 9 : pared === 'der' ? r.x1 + 9 : cl(f.cx, r.x0 + 110, r.x1 - 110), y = pared === 'arriba' ? r.y0 : pared === 'abajo' ? r.y1 + 2 : cl(f.cy, r.y0 + 90, r.y1 - 80);
          puerta = { pared, x, y }; if (pared === 'arriba') ocupaArriba.push([x - 66, x + 66]);
          items.push({ id: f.id, tipo: 'ref', f, x, y, z: pared === 'abajo' ? r.y1 + 200 : pared === 'arriba' ? r.y0 : y + 40, html: entrada(pared), caja: [-70, -120, 140, 170] });
          return;
        }
        const fijo = f.kind === 'cashier' || f.kind === 'reception';
        const w = fijo ? 130 : f.w, h = fijo ? 90 : f.h;
        const iman = f.kind === 'wall' ? 0 : 84;
        let x = f.cx - w / 2, y = f.cy - h / 2;
        if (!fijo) { if (x - r.x0 < iman) x = r.x0; else if (r.x1 - (x + w) < iman) x = r.x1 - w; if (y - r.y0 < iman) y = r.y0; else if (r.y1 - (y + h) < iman) y = r.y1 - h; }
        const arriba = Math.abs(y - r.y0) < 1 && !exterior, vertical = h > w * 1.1, lado = x + w / 2 > cxR ? 'izq' : 'der';
        let html, z = y + h;
        if (f.kind === 'kitchen') {
          html = cocina({ w, h, vertical, lado }, { enFuego: extra.enFuego ?? 2, listos: extra.listos ?? 0 });
          if (arriba) ocupaArriba.push([x - 8, x + w + 8]);
          pase = vertical ? { x: lado === 'izq' ? x - 30 : x + w + 30, y: y + h - 40 } : { x: x + w - 60, y: y + h + 34 };
        } else if (f.kind === 'bar') { html = barra({ w, h, arriba, vertical, lado }); if (arriba && !vertical) ocupaArriba.push([x, x + w]); }
        else if (f.kind === 'cashier') html = caja({ w, h });
        else if (f.kind === 'reception') html = recepcion({ w, h });
        else if (f.kind === 'restroom') { html = banos({ w, h, arriba }); if (arriba) { ocupaArriba.push([x - 8, x + w + 8]); z = y; } }
        else html = jardinera({ w, h });
        items.push({ id: f.id, tipo: 'ref', f, x, y, z, html, caja: [0, f.kind === 'wall' ? -30 : -110, w, h + (f.kind === 'wall' ? 30 : 118)] });
      });
      // Tramos libres de la pared del fondo
      const libres = []; let cur = r.x0 + 12;
      ocupaArriba.sort((a, b) => a[0] - b[0]).forEach(([a, b]) => { if (a > cur) libres.push([cur, a]); cur = Math.max(cur, b); });
      if (cur < r.x1 - 12) libres.push([cur, r.x1 - 12]);

      // 3 · Las mesas
      this.camara(g, r, exterior);
      const px = this.px;
      mesas.forEach((m) => {
        const e = estados[m.n] || { estado: 'libre' }, d = medidas(m.seats, m.shape, g);
        const datos = { ...e, n: m.n, sillas: m.seats, forma: m.shape, pie: g };
        items.push({ id: 'm' + m.n, tipo: 'mesa', n: m.n, x: m.x, y: m.y, s, z: m.y + d.d / 2 * s, html: mesa(datos, s, px), e: datos, d, caja: [-(d.w / 2 + 44), -(d.d / 2 + 92), d.w + 88, d.d + 142] });
      });

      // Afuera y en caja: domicilios que esperan moto y quien espera su bolsa
      this.fuera = [];
      if (extra.calle && !exterior) {
        const der = !puerta || puerta.x < cxR, n = (extra.motos || []).length;
        (extra.motos || []).slice(0, 4).forEach((t, i) => { const x = der ? r.x1 - 90 - i * 190 : r.x0 + 90 + i * 190, y = r.y1 + 140; items.push({ id: 'moto' + i, tipo: 'adorno', x, y, z: y + 500, s: 1.35, html: moto(), caja: [0, 0, 0, 0] }); this.fuera.push({ x, y: y + 14, txt: t }); });
        const cj = items.find((i) => i.f?.kind === 'cashier') || items.find((i) => i.f?.kind === 'reception');
        if (cj) (extra.esperan || []).slice(0, 2).forEach((e, i) => { items.push({ id: 'espera' + i, tipo: 'adorno', x: cj.x + cj.f.w + 34 + i * 64, y: cj.y + cj.f.h - 34, z: cj.z + 2, s: 0.95, html: parado(e.semilla, e.listo), caja: [0, 0, 0, 0] }); });
      }

      // 4 · Plantas en las esquinas que quedaron vacías
      if (mesas.length + refs.length > 1) {
        const cand = [[r.x0 + 44, r.y0 + 52], [r.x1 - 44, r.y0 + 52], [r.x0 + 44, r.y1 - 18], [r.x1 - 44, r.y1 - 18]];
        cand.forEach(([x, y], i) => {
          const choca = items.some((it) => { const k = it.s || 1; const g = it.tipo === 'ref' ? 48 : 16, a = it.x + it.caja[0] * k - g, b = a + it.caja[2] * k + g * 2, c = it.y + it.caja[1] * k, dd = c + it.caja[3] * k; return x > a && x < b && y > c - 10 && y < dd + (it.tipo === 'ref' ? 110 : 60); });
          if (!choca) items.push({ id: 'planta' + i, tipo: 'adorno', x, y, z: y, html: planta(0, 0, 1.05, i % 2), caja: [0, 0, 0, 0] });
        });
      }

      // Al dibujar
      this.pared(r, libres, puerta, { exterior, nombre: extra.nombre, hora: extra.hora, calle: extra.calle });
      this.piso(items, pase, px);
      this.objetos(items);
      this.rotulos(items, px);
      return { mesas: mesas.length, refs: refs.length };
    }

    /** La cámara: en vivo se acerca al local; en el editor se queda quieta. */
    camara(g, r, exterior) {
      const bw = Math.max(40, this.host.clientWidth), bh = Math.max(40, this.host.clientHeight);
      const m = this.op.editar ? { x0: -40, y0: -PARED - 30, x1: this.W + 40, y1: this.H + 140 }
        : { x0: r.x0 - 40, y0: r.y0 - (exterior ? 150 : PARED + 34), x1: r.x1 + 40, y1: r.y1 + (exterior ? 40 : this.extra?.calle ? 205 : 82) };
      let w = m.x1 - m.x0, h = m.y1 - m.y0;
      const g0 = this.extra?.margen || {}, ml = g0.l || 0, mr = g0.r || 0, mt = g0.t || 0, mb = g0.b || 0;
      const k = Math.min((bw - ml - mr) / w, (bh - mt - mb) / h);
      const vw = bw / k, vh = bh / k;
      this.px = k; this.svg.setAttribute('viewBox', [m.x0 - (vw - w) / 2 - (ml - mr) / 2 / k, m.y0 - (vh - h) / 2 - (mt - mb) / 2 / k, vw, vh].map(f1).join(' '));
    }

    /** Las paredes se corren con un movimiento corto cuando algo nuevo las empuja. */
    pared(r, libres, puerta, op) {
      const firma = JSON.stringify([r, libres, puerta, op.exterior, op.nombre, op.calle]);
      if (firma === this.firma) return; this.firma = firma;
      const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches || !this.r || this.exterior !== op.exterior || this.op.sinAnimar;
      const de = this.r || r; this.exterior = op.exterior;
      const t0 = performance.now(), D = quieto ? 0 : 260;
      cancelAnimationFrame(this.raf);
      const paso = (t) => {
        const u = D ? cl((t - t0) / D, 0, 1) : 1, e = 1 - Math.pow(1 - u, 3);
        const c = Object.fromEntries(Object.keys(r).map((k) => [k, de[k] + (r[k] - de[k]) * e]));
        this.r = c;
        this.capa.cuarto.innerHTML = cuarto(c, u < 1 ? [] : libres, puerta, op);
        if (u < 1) this.raf = requestAnimationFrame(paso);
      };
      paso(performance.now());
    }

    piso(items, pase, px) {
      let s = '';
      items.filter((i) => i.tipo === 'mesa' && i.e.estado === 'listo' && pase).forEach((i) => {
        const mx = (pase.x + i.x) / 2 + (i.x > pase.x ? -40 : 40), my = Math.max(pase.y, i.y - 40 * i.s) - Math.abs(pase.y - i.y) * 0.32;
        s += `<path d="M${f1(pase.x)} ${f1(pase.y)}Q${f1(mx)} ${f1(my)} ${f1(i.x)} ${f1(i.y - 6)}" class="camino" stroke-width="${f1(Math.max(9, 4 / px))}"/>`;
      });
      const sel = items.find((i) => i.tipo === 'mesa' && i.n === this.extra.sel);
      if (sel) s += `<ellipse cx="${f1(sel.x)}" cy="${f1(sel.y + 4)}" rx="${f1((sel.d.w / 2 + 58) * sel.s)}" ry="${f1((sel.d.d / 2 + 52) * sel.s)}" class="elegida" stroke-width="${f1(Math.max(6, 3 / px))}"/>`;
      this.capa.piso.innerHTML = s;
    }

    objetos(items) {
      const vistos = new Set();
      items.sort((a, b) => a.z - b.z);
      let previo = null;
      items.forEach((it) => {
        vistos.add(it.id);
        let g = this.vivos.get(it.id);
        if (!g) {
          g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.dataset.id = it.id;
          g.innerHTML = '<g class="pieza"></g>'; this.vivos.set(it.id, g);
          if (this.firme) g.classList.add('nace');
          if (it.tipo === 'mesa' && this.op.onMesa) {
            g.setAttribute('role', 'button'); g.setAttribute('tabindex', '0');
            g.addEventListener('click', () => this.op.onMesa(it.n));
            g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.op.onMesa(it.n); } });
          }
        }
        g.setAttribute('class', `item ${it.tipo}${g.classList.contains('nace') ? ' nace' : ''}${this.arrastra === it.id ? ' arrastra' : ''}`);
        g.setAttribute('transform', `translate(${f1(it.x)} ${f1(it.y)})${it.s && it.s !== 1 ? ` scale(${f1(it.s * 1000) / 1000})` : ''}`);
        if (it.tipo === 'mesa') g.setAttribute('aria-label', (this.op.aria1 || ((n) => `Mesa ${n}`))(it.n));
        if (g.__h !== it.html) {
          g.firstChild.innerHTML = it.html + (it.tipo === 'adorno' ? '' : `<rect x="${it.caja[0]}" y="${it.caja[1]}" width="${it.caja[2]}" height="${it.caja[3]}" class="toque"/>`);
          g.__h = it.html;
        }
        if (previo ? previo.nextSibling !== g : this.capa.obj.firstChild !== g) this.capa.obj.insertBefore(g, previo ? previo.nextSibling : this.capa.obj.firstChild);
        previo = g;
      });
      [...this.vivos].forEach(([id, g]) => { if (!vistos.has(id)) { g.remove(); this.vivos.delete(id); } });
      this.firme = true;
    }

    /** Lo que se lee: globos de quien espera y la etiqueta con tiempo y cuenta. */
    rotulos(items, px) {
      let s = '', globos = '';
      items.filter((i) => i.tipo === 'mesa').forEach((i) => {
        const e = i.e, k = i.s, alto = 13.5 / px;
        const bot = i.y + (i.d.d / 2 + ((i.e.sillas || 4) > 3 ? 42 : 24)) * k;
        const txt = i.d.w * k * px < 58 ? e.corto : e.etiqueta;
        if (txt) {
          const w = txt.length * alto * 0.5 + alto * 1.4;
          s += `<g class="etq" data-tono="${e.tono || ''}"><rect x="${f1(i.x - w / 2)}" y="${f1(bot - alto * 0.2)}" width="${f1(w)}" height="${f1(alto * 1.65)}" rx="${f1(alto * 0.4)}" stroke-width="${f1(2 / px)}"/><text x="${f1(i.x)}" y="${f1(bot + alto * 0.98)}" font-size="${f1(alto)}" text-anchor="middle">${txt}</text></g>`;
        }
        if (e.globo) {
          const q = Math.max(1, 0.54 / px), x = i.x + (i.d.w / 2 + 30) * k, y = i.y - (this.girado ? 0 : 16) * k;
          globos += `<g transform="translate(${f1(x)} ${f1(y)}) scale(${f1(q * 100) / 100})"><g class="globo" data-g="${e.globo}">${P('M-26 -44q0-12 12-12h28q12 0 12 12v18q0 12-12 12h-10l-14 14v-14h-4q-12 0-12-12z', '#FFFFFF')}${icono(e.globo)}</g></g>`;
        }
      });
      (this.fuera || []).forEach((m) => { const alto = 12.5 / px, w = m.txt.length * alto * 0.5 + alto * 1.4; s += `<g class="etq" data-tono="listo"><rect x="${f1(m.x - w / 2)}" y="${f1(m.y)}" width="${f1(w)}" height="${f1(alto * 1.65)}" rx="${f1(alto * 0.4)}" stroke-width="${f1(2 / px)}"/><text x="${f1(m.x)}" y="${f1(m.y + alto * 1.18)}" font-size="${f1(alto)}" text-anchor="middle">${m.txt}</text></g>`; });
      this.capa.sobre.innerHTML = globos + s; // la etiqueta manda: nunca la tapa un globo
    }

    /* ── Editor: arrastrar sobre el papel ─────────────────── */
    gestos() {
      const pt = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(this.svg.getScreenCTM().inverse()); return p; };
      const aPlano = (p) => (this.girado ? { x: p.y / this.H, y: 1 - p.x / this.W } : { x: p.x / this.W, y: p.y / this.H });
      this.svg.addEventListener('pointerdown', (e) => {
        const g = e.target.closest('[data-id]'); this.op.onElegir?.(g && !g.dataset.id.startsWith('planta') ? g.dataset.id : null);
        if (!g || g.dataset.id.startsWith('planta')) return;
        e.preventDefault(); this.svg.setPointerCapture(e.pointerId);
        const id = g.dataset.id, o = this.buscar(id); if (!o) return;
        const p = aPlano(pt(e)); this.arrastra = id; this.mov = { dx: o.x - p.x, dy: o.y - p.y };
      });
      this.svg.addEventListener('pointermove', (e) => {
        if (!this.arrastra) return;
        const o = this.buscar(this.arrastra), p = aPlano(pt(e)); if (!o) return;
        o.x = cl(p.x + this.mov.dx, 0.04, 0.96); o.y = cl(p.y + this.mov.dy, 0.05, 0.95);
        this.op.onCambio?.(false);
      });
      const fin = () => { if (!this.arrastra) return; this.arrastra = null; this.op.onCambio?.(true); };
      this.svg.addEventListener('pointerup', fin); this.svg.addEventListener('pointercancel', fin);
    }
    buscar(id) { return id.startsWith('m') && /^m\d+$/.test(id) ? this.plano.tables.find((t) => 'm' + t.n === id) : (this.plano.fixtures || []).find((f) => f.id === id); }
  }

  function icono(k) {
    if (k === 'cuenta') return P('M-9 -46l4-3 5 3 5-3 4 3v26l-4 3-5-3-5 3-4-3z', '#FFF1D6', 't3') + P('M-4 -38h8M-4 -31h8', 'none', 't2');
    if (k === 'listo') return P('M-14 -24c0-22 28-22 28 0z', '#E8A93C', 't3') + P('M-17 -22h34', 'none', 't') + E(0, -41, 3, 3, '#E8A93C', 't2');
    if (k === 'llamada') return T(0, -20, 32, '!', '#C0392B');
    return '';
  }

  /** Miniatura suelta de una pieza, para la bandeja del editor y las hojas. */
  function pieza(tipo, op = {}) {
    const caja = { mesa: [-110, -120, 220, 220], kitchen: [-14, -170, 408, 330], bar: [-6, -160, 332, 320], cashier: [-6, -44, 142, 150], reception: [-24, -76, 178, 186], entrance: [-110, -130, 220, 200], restroom: [-8, -58, 176, 170], wall: [-10, -34, 220, 100], planta: [-50, -112, 100, 124] }[tipo];
    const h = { mesa: () => mesa({ n: op.n ?? 4, sillas: op.sillas ?? 4, forma: op.forma, estado: op.estado ?? 'libre', pax: op.pax, reserva: op.reserva, llamada: op.llamada }, 1, op.px ?? 0.7), kitchen: () => cocina({ w: 380, h: 150 }, { enFuego: 3, listos: 1 }), bar: () => barra({ w: 320, h: 110, arriba: true }), cashier: () => caja2(), reception: () => recepcion({ w: 130, h: 90 }), entrance: () => entrada('abajo'), restroom: () => banos({ w: 160, h: 100 }), wall: () => jardinera({ w: 200, h: 50 }), planta: () => planta(0, 0) }[tipo]();
    return `<svg viewBox="${(op.caja || caja).join(' ')}" class="local mini" aria-hidden="true">${h}</svg>`;
  }
  const caja2 = () => caja({ w: 130, h: 90 });

  G.MotorLocal = { Local, pieza, DEFS, persona, campana, campanaPlato, planta, mesa, cocina, tiquete, medidas, cocinero, moto, bolsa, parado, uid, svg: { R, E, P, T, V, vapor, letrero, cocinero, botella } };
})(window);
