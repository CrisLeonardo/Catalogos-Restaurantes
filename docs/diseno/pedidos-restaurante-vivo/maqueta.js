/* Maqueta «El restaurante vivo»: Ahora, Mesas, Cocina, Tomar pedido, Cobrar y el
   editor del local comparten los mismos pedidos. Nada se guarda. */
(function () {
  'use strict';
  const M = window.MotorLocal, { R, E, P, T, V, vapor } = M.svg;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const min = 60000, TARDE = 20, AVISO = 12;

  /* ── Datos de ejemplo ───────────────────────────────────── */
  const CARTA = [
    ['pepian', 'Pepián de pollo', 'Fuertes', 78, 'cocina', '#7A3B1E'], ['kakik', 'Kak’ik de pavo', 'Fuertes', 92, 'cocina', '#C2452A'], ['jocon', 'Jocón', 'Fuertes', 74, 'cocina', '#5E8C3A'],
    ['hilachas', 'Hilachas', 'Fuertes', 72, 'cocina', '#B4481F'], ['puyazo', 'Puyazo a la brasa', 'Fuertes', 128, 'cocina', '#6B2F1C'], ['rellenos', 'Chiles rellenos', 'Entradas', 46, 'cocina', '#3F7A4C'],
    ['guacamol', 'Guacamol con chicharrón', 'Entradas', 38, 'cocina', '#8DB04F'], ['garnachas', 'Garnachas', 'Entradas', 34, 'cocina', '#D3592E'], ['rellenitos', 'Rellenitos', 'Postres', 28, 'cocina', '#4A2A1C'],
    ['horchata', 'Horchata', 'Bebidas', 18, 'barra', '#FFF1D6'], ['chan', 'Limonada con chan', 'Bebidas', 22, 'barra', '#CFE08A'], ['cafe', 'Café de olla', 'Bebidas', 16, 'barra', '#5A3420'],
  ].map(([id, n, cat, p, est, c]) => ({ id, n, cat, p, est, c }));
  const plat = (id) => CARTA.find((c) => c.id === id);
  let nid = 0;
  const L = (id, q = 1, op = {}) => ({ k: ++nid, id, q, ...op });
  const ahora = () => Date.now();

  function plano0() {
    return {
      enabled: true, levels: [{ id: 's', name: 'Salón' }, { id: 't', name: 'Terraza' }],
      tables: [
        [1, .10, .45, 2, 's'], [2, .27, .45, 4, 's'], [3, .45, .45, 4, 's'], [4, .10, .69, 4, 's'], [5, .27, .69, 4, 's'], [6, .45, .69, 2, 's'],
        [7, .70, .45, 6, 's'], [8, .91, .45, 4, 's'], [9, .70, .69, 8, 's'], [10, .91, .69, 4, 's'], [11, .70, .91, 4, 's'], [12, .91, .91, 2, 's'],
        [13, .24, .40, 4, 't'], [14, .50, .40, 4, 't'], [15, .76, .40, 2, 't'], [16, .36, .68, 6, 't'], [17, .68, .68, 4, 't'],
      ].map(([n, x, y, seats, level]) => ({ n, x, y, seats, level, shape: 'circle' })),
      fixtures: [
        ['k', 'kitchen', .20, .13, .36, .21, 's'], ['b', 'bar', .58, .10, .30, .12, 's'], ['w', 'restroom', .90, .08, .14, .10, 's'], ['e', 'entrance', .37, .98, .16, .08, 's'],
        ['r', 'reception', .24, .92, .1, .1, 's'], ['c', 'cashier', .08, .92, .1, .1, 's'], ['p', 'wall', .575, .62, .03, .34, 's'], ['b2', 'bar', .10, .56, .05, .42, 't'],
      ].map(([id, kind, x, y, w, h, level]) => ({ id, kind, x, y, w, h, level })),
    };
  }
  function pedidos0() {
    const t = ahora();
    return [
      { num: 47, tipo: 'domicilio', quien: 'Sofía Marroquín', donde: 'Col. Las Flores', etapa: 'nuevo', t0: t - 1 * min, items: [L('kakik'), L('rellenitos', 2), L('horchata', 2)], envio: 15 },
      { num: 46, tipo: 'mesa', mesa: 14, quien: 'Mesa 14', nota: 'QR', etapa: 'nuevo', t0: t - 3 * min, items: [L('guacamol'), L('chan', 3)] },
      { num: 45, tipo: 'mesa', mesa: 2, quien: 'Mesa 2', mesero: 'Ana', etapa: 'cocina', t0: t - 9 * min, items: [L('pepian', 2), L('jocon', 1, { nota: 'Sin cilantro' }), L('hilachas'), L('chan', 4, { ok: 1 })] },
      { num: 44, tipo: 'recoger', quien: 'Marco Tulio', etapa: 'cocina', t0: t - 13 * min, items: [L('puyazo', 2, { nota: 'Término medio' }), L('garnachas', 1, { ok: 1 })], pagado: 1 },
      { num: 42, tipo: 'mesa', mesa: 9, quien: 'Mesa 9', mesero: 'Luis', etapa: 'cocina', t0: t - 24 * min, items: [L('pepian', 3), L('rellenos', 2, { alergia: 'Maní' }), L('puyazo', 2, { ok: 1 }), L('horchata', 5, { ok: 1 })] },
      { num: 43, tipo: 'mesa', mesa: 4, quien: 'Mesa 4', mesero: 'Ana', etapa: 'listo', t0: t - 16 * min, listo: t - 2 * min, items: [L('kakik', 2, { ok: 1 }), L('jocon', 1, { ok: 1 })] },
      { num: 41, tipo: 'domicilio', quien: 'Familia Paz', donde: 'Barrio El Porvenir', etapa: 'listo', t0: t - 19 * min, listo: t - 4 * min, items: [L('hilachas', 2, { ok: 1 }), L('garnachas', 2, { ok: 1 })], envio: 15, pagado: 1 },
      { num: 36, tipo: 'mesa', mesa: 1, quien: 'Mesa 1', mesero: 'Ana', etapa: 'servido', t0: t - 38 * min, items: [L('pepian'), L('jocon'), L('cafe', 2)] },
      { num: 38, tipo: 'mesa', mesa: 7, quien: 'Mesa 7', mesero: 'Luis', etapa: 'servido', t0: t - 44 * min, items: [L('puyazo', 3), L('kakik', 2), L('guacamol', 2), L('horchata', 5)] },
      { num: 35, tipo: 'mesa', mesa: 5, quien: 'Mesa 5', mesero: 'Ana', etapa: 'servido', t0: t - 52 * min, items: [L('puyazo', 2), L('pepian', 2), L('rellenitos', 2), L('chan', 4)] },
      { num: 39, tipo: 'mesa', mesa: 16, quien: 'Mesa 16', mesero: 'Luis', etapa: 'servido', t0: t - 31 * min, items: [L('hilachas', 3), L('chan', 3)] },
    ];
  }
  const mesas0 = () => ({
    1: { pax: 2 }, 2: { pax: 4 }, 4: { pax: 3 }, 5: { pax: 4, cuenta: 1 }, 7: { pax: 5 }, 8: { pax: 3, t0: ahora() - 4 * min }, 9: { pax: 7, llamada: 1 }, 10: { sucia: 1 }, 11: { reserva: '7:30' },
    14: { pax: 3 }, 16: { pax: 5 },
  });

  const S = {
    vista: 'mesas', marco: innerWidth < 760 ? 'tel' : 'pc', tema: 'claro', epoca: 'propuesta', filtro: 'todos', nivel: 's', sel: null, estacion: 'todas', resalta: null, plancha: false,
    lista: false, borrador: [], mesaPedido: 8, cat: 'Favoritos', hoja: null, cobro: null, toast: null, aviso: null, cerrados: 34, abierto: 42, plano: plano0(), pedidos: pedidos0(), mesas: mesas0(), elegido: null, vacio: false,
  };

  /* ── Reglas ─────────────────────────────────────────────── */
  const q = (n, d = 2) => 'Q' + n.toLocaleString('es-GT', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/\s/g, ',');
  const total = (o) => o.items.reduce((s, i) => s + plat(i.id).p * i.q, 0) + (o.envio || 0);
  const mins = (t) => Math.max(0, Math.floor((ahora() - t) / min));
  const vivosDe = (n) => S.pedidos.filter((o) => o.mesa === n && o.etapa !== 'cerrado');
  const nivelDe = (m) => (m >= TARDE ? 'tarde' : m >= AVISO ? 'aviso' : 'bien');
  function mesaDe(n) {
    const m = S.mesas[n] || {}, os = vivosDe(n), tt = os.reduce((s, o) => s + total(o), 0);
    const viejo = os.length ? Math.min(...os.map((o) => o.t0)) : m.t0, t = viejo ? mins(viejo) : null;
    let e = 'libre', etiqueta = '', corto = '', tono = '', globo = null;
    if (m.sucia) { e = 'limpieza'; etiqueta = 'Por limpiar'; corto = 'Limpiar'; }
    else if (os.some((o) => o.etapa === 'listo')) { e = 'listo'; etiqueta = 'Lista para llevar'; corto = 'Llevar'; tono = 'listo'; globo = 'listo'; }
    else if (os.some((o) => o.etapa === 'nuevo' || o.etapa === 'cocina')) { e = 'cocina'; etiqueta = `${t} min · ${q(tt, 0)}`; corto = `${t} min`; if (t >= TARDE) tono = 'tarde'; }
    else if (os.length) { e = m.cuenta ? 'cuenta' : 'comiendo'; etiqueta = m.cuenta ? `Cobrar ${q(tt, 0)}` : `${t} min · ${q(tt, 0)}`; corto = m.cuenta ? q(tt, 0) : `${t} min`; if (m.cuenta) globo = 'cuenta'; }
    else if (m.pax) { e = 'sentada'; etiqueta = `${t ?? 0} min sin pedir`; corto = `${t ?? 0} min`; }
    else if (m.reserva) { e = 'reserva'; etiqueta = `Reserva ${m.reserva}`; corto = 'Reserva'; }
    if (m.llamada) globo = 'llamada';
    return { estado: e, pax: m.pax, etiqueta, corto, tono, globo, llamada: !!m.llamada, total: tt, min: t, pedidos: os, mesero: os[0]?.mesero };
  }
  const DICE = { libre: 'Libre', sentada: 'Sin pedir', cocina: 'Falta servir', listo: 'Lista para llevar', comiendo: 'Por cobrar', cuenta: 'Pidió la cuenta', limpieza: 'Por limpiar', reserva: 'Reservada' };
  const enCocina = () => S.pedidos.filter((o) => o.etapa === 'cocina');
  const listos = () => S.pedidos.filter((o) => o.etapa === 'listo');

  /* ── Dibujos sueltos ────────────────────────────────────── */
  const Gr = (x, y, k, b) => `<g transform="translate(${x} ${y}) scale(${k})">${b}</g>`;
  const svg = (vb, body, c = '') => `<svg viewBox="${vb}" class="local mini ${c}" aria-hidden="true">${body}</svg>`;
  const bolsa = () => svg('-34 -62 68 70', M.bolsa());
  const moto = () => svg('-58 -72 116 80', M.moto());
  const mesita = (n, e = {}) => { const t = S.plano.tables.find((x) => x.n === n); return M.pieza('mesa', { n, sillas: 4, forma: 'circle', estado: e.estado || 'libre', pax: e.pax, px: .3, caja: [-98, -98, 196, 172] }); };
  const dibujoDe = (o) => (o.tipo === 'mesa' ? mesita(o.mesa, { estado: { nuevo: 'sentada', cocina: 'cocina', listo: 'listo' }[o.etapa] || 'comiendo' }) : o.tipo === 'recoger' ? bolsa() : moto());
  function comida(p) {
    if (p.cat === 'Bebidas') return svg('-30 -58 60 64', E(0, 2, 18, 5, V('sombra'), 'n') + P('M-16 -44h32l-5 44h-22z', '#EAF3F2') + P(`M-14 -34h28l-4 32h-20z`, p.c, 'n') + P('M-16 -44h32l-5 44h-22z', 'none') + P('M4 -44l7-14', 'none', 't') + (p.id === 'cafe' ? vapor(0, -48, .6) : ''));
    const s = p.id.length;
    return svg('-46 -40 92 56', E(0, 2, 42, 13, V('sombra'), 'n') + E(0, -8, 42, 22, '#fff') + E(0, -9, 29, 14, p.c, 't3') + E(-9 + s % 4, -14, 8, 5, '#FFF1D6', 't2') + E(9, -7, 6, 4, s % 2 ? '#5E8C3A' : '#E8A93C', 't2') + P('M-16 -5q4 4 9 1', 'none', 't2 claro'));
  }
  /** Lo que está al fuego, con el número pintado encima: se lee desde lejos. */
  const olla = (p, n) => svg('-56 -78 112 96', (p.est === 'barra'
    ? P('M34 -44c22-2 22 34-4 32', 'none', 'brazo') + P('M-36 -56h72l-8 70h-56z', '#EAF6F8') + P('M-33 -40h66l-6 52h-54z', p.c, 'n') + P('M-36 -56h72l-8 70h-56z')
    : `<g class="llama">${P('M-34 16q4-16 12-5 5-18 14-3 6-18 15 2 7-13 16 6z', V('terra'), 't2')}</g>` + P('M-46 -42h92l-8 44q-38 14-76 0z', p.c) + P('M-46 -30h-9M46 -30h9', 'none', 'brazo') + E(0, -42, 46, 12, V('metal')) + E(0, -42, 36, 8, p.c, 't2') + vapor(-14, -52, .8) + vapor(16, -52, .8))
    + (n ? `<text x="0" y="-3" text-anchor="middle" class="rot num">${n}</text>` : ''));
  /** Reloj de cocina: el aro se llena hasta los 20 minutos. */
  function dial(m, lim = TARDE) {
    const c = 2 * Math.PI * 21, f = Math.min(1, m / lim);
    return `<span class="dial" data-n="${nivelDe(m)}" role="img" aria-label="${m} minutos"><svg viewBox="-31 -36 62 66" aria-hidden="true"><path d="M-7 -34h14v8h-14z" class="dt"/><circle r="27" class="dt"/><circle r="21" class="da"/><circle r="21" class="db" transform="rotate(-90)" stroke-dasharray="${(c * f).toFixed(1)} 200"/><circle r="15.500" class="dc"/><text y="${m > 99 ? 5 : 3}" class="rot">${m}</text><text y="12" class="dm">min</text></svg></span>`;
  }
  const fuegoAbajo = '<span class="fuego" aria-hidden="true"></span>';
  const I = { // iconos de línea del panel
    mas: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 13l4.5 4.5L19 7', puntos: 'M6 12h.01M12 12h.01M18 12h.01', lapiz: 'M4 20l4-1 11-11-3-3L5 16zM14 7l3 3', plano: 'M4 5h16v14H4zM4 11h7M11 5v14', lista: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    lupa: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l4.500 4.500', micro: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M6 11a6 6 0 0 0 12 0M12 17v4',
    luna: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z', campana: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
    reloj: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', bolsa: 'M6 8h12l1 12H5zM9 8a3 3 0 0 1 6 0', gente: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3.5 19c.5-3 2.700-4.500 5.500-4.500s5 1.500 5.500 4.500M16 11a2.500 2.500 0 1 0-1-4.800M17 14.500c2 .3 3.200 1.600 3.500 3.500', tienda: 'M4 10l1.500-5h13L20 10M5 10v9h14v-9M4 10h16', engrane: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400', volver: 'M15 5l-7 7 7 7', sonido: 'M5 10v4h3l4 4V6l-4 4zM16 9a4 4 0 0 1 0 6', basura: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', imprimir: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z',
  };
  const ic = (k, s = 18) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
  const btn = (a, txt, c = '', extra = '') => `<button type="button" data-a="${a}" class="b ${c}" ${extra}>${txt}</button>`;

  /* ── AHORA ──────────────────────────────────────────────── */
  const ETAPAS = [['nuevo', 'Nuevos'], ['cocina', 'En cocina'], ['listo', 'Listos']];
  const lote = (e, c) => (e === 'nuevo' && c.length > 1 ? btn('lote', `Enviar los ${c.length}`, 'chico') : '');
  const SIG = { nuevo: ['cocina', () => 'Enviar a cocina'], cocina: ['listo', () => 'Marcar listo'], listo: ['fuera', (o) => (o.tipo === 'mesa' ? 'Servido en mesa' : o.tipo === 'recoger' ? 'Entregado' : 'Salió a entregar')] };
  const deEtapa = (e) => (S.vacio ? [] : S.pedidos.filter((o) => o.etapa === e && (S.filtro === 'todos' || o.tipo === S.filtro)).sort((a, b) => a.t0 - b.t0));
  const nombre = (o) => o.quien;
  // Quién atiende cada tramo del mostrador: asoman detrás del riel.
  const GENTE = {
    nuevo: () => `<svg viewBox="4 2 80 62" class="leo">${LEO.saluda}</svg>`,
    cocina: () => svg('-96 -62 192 96', Gr(-46, 6, 1, `<g class="bota">${M.cocinero(3)}</g>`) + Gr(48, 8, 1, `<g class="bota" style="animation-delay:-.5s">${M.cocinero(6)}</g>`)),
    listo: () => svg('-88 -72 176 114', Gr(-46, 38, 1.5, M.campanaPlato(0, 0)) + Gr(18, 40, 1.35, M.bolsa()) + Gr(62, 40, .9, M.campanaPlato(0, 0))),
  };

  function lineas(o, max = 99) {
    return `<ul class="lin">${o.items.slice(0, max).map((i) => `<li><b>${i.q}</b><span>${plat(i.id).n}${i.nota ? `<em>${i.nota}</em>` : ''}${i.alergia ? `<em class="alerta">Alergia: ${i.alergia}</em>` : ''}</span></li>`).join('')}</ul>`;
  }
  const reparte = (o) => (o.tipo === 'domicilio' && o.etapa !== 'nuevo' ? `<button type="button" class="reparte" data-a="reparte:${o.num}"><span>Repartidor</span><b>${o.lleva || 'Sin asignar'}</b></button>` : '');
  const TIPO = { mesa: '', recoger: 'Para llevar', domicilio: 'A domicilio' };
  const datos = (o) => [`#${o.num}`, TIPO[o.tipo], o.mesero, o.donde, o.nota && 'Pidió por QR'].filter(Boolean).join(' · ');
  function comanda(o) {
    const m = mins(o.t0), n = nivelDe(m), s = SIG[o.etapa];
    return `<article class="papel" id="p${o.num}" data-n="${n}"><span class="pinza"></span><header><span class="dib">${dibujoDe(o)}</span><div class="quien"><h3 data-l="${nombre(o).length > 12 ? 1 : 0}">${nombre(o)}</h3><p>${datos(o)}</p></div>${dial(m)}</header><div class="cuerpo">${lineas(o)}${o.pagado ? '<span class="sello">Pagado</span>' : ''}</div>${reparte(o)}
      <footer>${btn('nada', ic('puntos'), 'ico', 'aria-label="Más acciones"')}<strong class="tot">${q(total(o))}</strong>${btn('avanzar:' + o.num, s[1](o), 'pri')}</footer>${n === 'tarde' ? fuegoAbajo : ''}</article>`;
  }
  function filaTel(o) {
    const m = mins(o.t0), n = nivelDe(m), s = SIG[o.etapa], ab = S.abierto === o.num;
    return `<article class="papel fila" id="p${o.num}" data-n="${n}"><span class="pinza"></span><header><button type="button" class="fila-t" data-a="abrir:${o.num}" aria-expanded="${ab}"><span class="dib">${dibujoDe(o)}</span><span class="quien"><b>${nombre(o)}</b><small>${o.items.reduce((a, i) => a + i.q, 0)} platos · ${q(total(o))}</small></span>${dial(m)}</button></header>${ab ? lineas(o) + reparte(o) : ''}<footer>${ab ? btn('nada', ic('puntos'), 'ico', 'aria-label="Más acciones"') : ''}${btn('avanzar:' + o.num, s[1](o), 'pri')}</footer>${n === 'tarde' ? fuegoAbajo : ''}</article>`;
  }
  const cabeza = (e, t, c) => `<header class="tramo"><div class="asoma" data-e="${e}">${GENTE[e]()}</div><h2 class="pintado">${t}</h2>${lote(e, c) || `<b class="cuantas">${c.length}</b>`}</header>`;
  function vistaAhora(tel) {
    const cols = ETAPAS.map(([e]) => deEtapa(e)), n = cols.flat().length;
    const cuenta = (t) => (S.vacio ? 0 : S.pedidos.filter((o) => ['nuevo', 'cocina', 'listo'].includes(o.etapa) && (t === 'todos' || o.tipo === t)).length);
    const chips = [['todos', 'Todos'], ['mesa', 'Comer en local'], ['recoger', 'Para llevar'], ['domicilio', 'A domicilio']].map(([k, t]) => `<button type="button" class="chip" data-a="filtro:${k}" aria-pressed="${S.filtro === k}">${t}${cuenta(k) ? ` <span>${cuenta(k)}</span>` : ''}</button>`).join('');
    const barra = `<div class="barra"><div class="chips">${chips}</div>${tel ? '' : '<span class="esp"></span>' + pincho()}</div>`;
    if (!n) return barra + `<div class="vacio"><svg viewBox="0 0 100 100" class="leo">${LEO.duerme}</svg><h3 class="pintado">Todo al día</h3><p>No hay pedidos en curso. El próximo suena y cuelga de aquí.</p></div>` + (tel ? pincho() : '');
    if (tel) return barra + ETAPAS.map(([e, t], i) => (cols[i].length ? `<section class="grupo">${cabeza(e, t, cols[i])}<div class="riel"></div><div class="col">${cols[i].map(filaTel).join('')}</div></section>` : '')).join('') + pincho();
    return barra + `<div class="tablero">${ETAPAS.map(([e, t], i) => `<section>${cabeza(e, t, cols[i])}</section>`).join('')}</div><div class="riel"></div><div class="tablero cuelga">${cols.map((c) => `<div class="col">${c.map(comanda).join('') || '<p class="nada">Nada por aquí</p>'}</div>`).join('')}</div>`;
  }
  const pincho = () => `<button type="button" class="pincho" data-a="nada">${svg('-34 -56 68 62', E(0, 2, 24, 6, V('madera')) + P('M0 0v-54', 'none', 't') + [0, 1, 2, 3].map((i) => `<g transform="translate(0 ${-10 - i * 9}) rotate(${[-6, 5, -3, 7][i]})">${P('M-22 0l5-3 5 3 5-3 5 3 5-3 5 3 5-3 9 3v-7h-44z', '#fff', 't2')}</g>`).join(''))}<span><b>${S.cerrados}</b> cerrados hoy</span></button>`;

  /* ── MESAS ──────────────────────────────────────────────── */
  function vistaMesas(tel) {
    const nums = S.plano.tables.map((t) => t.n), todas = nums.map((n) => [n, S.vacio ? { estado: 'libre', total: 0 } : mesaDe(n)]);
    const urg = todas.filter(([, m]) => m.globo).sort((a, b) => (b[1].min || 0) - (a[1].min || 0));
    const niv = S.plano.levels.map((l) => { const d = todas.filter(([n]) => S.plano.tables.find((t) => t.n === n).level === l.id); return `<button type="button" class="chip" data-a="nivel:${l.id}" aria-pressed="${S.nivel === l.id}">${l.name} <span>${d.filter(([, m]) => !['libre', 'reserva'].includes(m.estado)).length}/${d.length}</span></button>`; }).join('');
    const modo = `<div class="seg" role="group" aria-label="Cómo ver el salón"><button type="button" data-a="lista:0" aria-pressed="${!S.lista}" aria-label="Plano">${ic('plano')}</button><button type="button" data-a="lista:1" aria-pressed="${S.lista}" aria-label="Lista">${ic('lista')}</button></div>`;
    const barra = `<div class="barra hud"><div class="chips">${niv}</div><span class="esp"></span>${tel ? modo : ''}</div>${tel ? '' : `<div class="barra hud2">${modo}${btn('ir:editor', ic('lapiz') + 'Cambiar', '')}</div>`}`;
    const aviso = urg.length ? `<div class="urg" role="group" aria-label="Te necesitan">${tel ? '' : '<h2 class="pintado">Te necesitan</h2>'}${urg.map(([n, m]) => `<button type="button" data-a="mesa:${n}" data-g="${m.globo}"><span class="dib">${svg('-24 -60 48 52', globoIcono(m.globo))}</span><span><b data-n="${n}">Mesa ${n}</b><small>${m.globo === 'llamada' ? 'Te llama' : m.globo === 'cuenta' ? 'Pide la cuenta' : 'Comida lista'}</small></span></button>`).join('')}</div>` : '';
    const cuerpo = S.lista
      ? `<div class="lista"><p class="falta">Sin cobrar <strong>${q(todas.reduce((a, [, m]) => a + m.total, 0))}</strong></p>${todas.filter(([n]) => S.plano.tables.find((t) => t.n === n).level === S.nivel).sort((a, b) => (!!b[1].globo - !!a[1].globo) || (b[1].min || -1) - (a[1].min || -1)).map(([n, m]) => `<button type="button" data-a="mesa:${n}"><span class="dib">${mesita(n, m)}</span><span class="quien"><b>${DICE[m.estado]}</b><small>${[m.mesero, m.pax && m.pax + ' personas', m.min != null && m.min + ' min'].filter(Boolean).join(' · ') || (S.plano.tables.find((t) => t.n === n).seats + ' sillas')}</small></span><strong>${m.total ? q(m.total) : ''}</strong></button>`).join('')}</div>`
      : `<div class="host" data-local="vivo"></div>`;
    const panel = S.sel != null && !tel ? cuentaMesa(S.sel, tel) : '';
    return `<div class="mesas" data-panel="${panel ? 1 : 0}" data-lista="${S.lista ? 1 : 0}">${cuerpo}${barra}${aviso}${panel}</div>`;
  }
  function globoIcono(g) {
    return g === 'cuenta' ? P('M-14 -54l5-4 5 4 5-4 5 4 5-4 3 4v38l-5 4-5-4-5 4-5-4-5 4-3-4z', '#fff', 't3') + P('M-7 -42h14M-7 -32h14M-7 -22h8', 'none', 't2') : g === 'listo' ? P('M-20 -20c0-30 40-30 40 0z', V('oro'), 't3') + P('M-22 -18h44', 'none', 't') + E(0, -45, 4, 4, V('oro'), 't2') : T(0, -14, 50, '!', '#C2201A');
  }
  function cuentaMesa(n, tel) {
    const m = mesaDe(n), t = S.plano.tables.find((x) => x.n === n), pasos = ['sentada', 'cocina', 'listo', 'comiendo', 'cuenta'], i = pasos.indexOf(m.estado);
    const acc = { libre: ['sentar:' + n, 'Sentar aquí'], reserva: ['sentar:' + n, 'Ya llegaron'], sentada: ['pedir:' + n, 'Tomar pedido'], cocina: ['pedir:' + n, 'Agregar algo'], listo: ['llevar:' + n, 'Servido en mesa'], comiendo: ['cobrar:' + n, 'Cobrar ' + q(m.total)], cuenta: ['cobrar:' + n, 'Cobrar ' + q(m.total)], limpieza: ['limpia:' + n, 'Ya está limpia'] }[m.estado];
    const items = m.pedidos.flatMap((o) => o.items);
    return `<aside class="cuenta" aria-label="Mesa ${n}"><div class="escena">${M.pieza('mesa', { n, sillas: t.seats, forma: 'circle', estado: m.estado, pax: m.pax, llamada: m.llamada, px: .8, caja: t.seats > 4 ? [-226, -152, 452, 240] : [-190, -122, 380, 206] })}${btn('cerrar', ic('x'), 'ico cerrar', 'aria-label="Cerrar"')}</div>
      <div class="cuenta-c"><div class="cuenta-t"><h2>Mesa ${n}</h2><p>${m.llamada ? 'Te llama · ' : ''}${DICE[m.estado]}${m.min != null ? ` · ${m.min} min` : ''}</p></div>${i >= 0 ? `<ol class="pasos" aria-label="En qué va">${['Se sentó', 'Pidió', 'Lista', 'Come', 'Cuenta'].map((x, k) => `<li data-e="${k < i ? 'ya' : k === i ? 'aqui' : ''}">${x}</li>`).join('')}</ol>` : ''}
      ${items.length ? `<ul class="lin precio">${items.map((x) => `<li><b>${x.q}</b><span>${plat(x.id).n}</span><i>${q(plat(x.id).p * x.q)}</i></li>`).join('')}</ul>` : `<p class="menor">${t.seats} sillas${m.estado === 'reserva' ? ` · Familia Ortiz, 4 personas a las ${S.mesas[n].reserva}` : ''}</p>`}</div>
      <footer>${m.estado === 'comiendo' || m.estado === 'cuenta' ? btn('pedir:' + n, 'Agregar') + btn('nada', 'Dividir') : ''}${m.llamada ? btn('atendi:' + n, 'Ya la atendí') : ''}${btn(acc[0], acc[1], 'pri alto')}</footer></aside>`;
  }

  /* ── COCINA ─────────────────────────────────────────────── */
  const HUMO = {
    bien: () => svg('-28 -50 56 56', P('M-22 -16h44l-5 18h-34z', V('verde')) + vapor(-7, -22, 1) + vapor(9, -22, .9)),
    aviso: () => svg('-28 -50 56 56', `<g class="llama">${P('M-20 2c-7-18 7-20 7-34 9 5 9 14 9 16 5-5 7-13 5-22 15 9 19 27 14 40z', V('oro'))}</g>`),
    tarde: () => svg('-28 -50 56 56', `<g class="llama">${P('M-23 2c-9-20 7-23 7-40 10 5 10 16 10 18 5-6 8-16 6-28 18 12 25 32 18 50z', V('terra'))}${P('M-9 2c-3-10 4-13 7-19 9 5 12 12 9 19z', V('oro'), 't2')}</g>`),
  };
  function vistaCocina(tel) {
    const os = S.vacio ? [] : enCocina().sort((a, b) => a.t0 - b.t0), est = (i) => S.estacion === 'todas' || plat(i.id).est === S.estacion;
    const conEst = os.filter((o) => o.items.some(est)), pase = S.vacio ? [] : listos();
    const suma = {}; os.forEach((o) => o.items.filter((i) => !i.ok && est(i)).forEach((i) => { suma[i.id] = (suma[i.id] || 0) + i.q; }));
    const fuego = Object.entries(suma).sort((a, b) => b[1] - a[1]);
    const pend = (e) => os.filter((o) => o.items.some((i) => !i.ok && (e === 'todas' || plat(i.id).est === e))).length;
    const barra = `<div class="barra"><div class="chips">${[['todas', 'Todo'], ['cocina', 'Cocina'], ['barra', 'Barra']].map(([k, t]) => `<button type="button" class="chip" data-a="estacion:${k}" aria-pressed="${S.estacion === k}">${t}${pend(k) ? ` <span>${pend(k)}</span>` : ''}</button>`).join('')}</div><span class="esp"></span>${tel ? btn('plancha', 'Al fuego' + (fuego.length ? ` · ${fuego.reduce((a, f) => a + f[1], 0)}` : ''), '', `aria-expanded="${S.plancha}"`) : ''}${btn('nada', ic('puntos'), 'ico', 'aria-label="Más opciones"')}</div>`;
    if (!conEst.length && !pase.length) return barra + `<div class="vacio"><svg viewBox="0 0 100 100" class="leo">${LEO.duerme}</svg><h3 class="pintado">Sin comandas</h3><p>La próxima suena y cuelga de este riel.</p></div>`;
    const t = (o) => {
      const m = mins(o.t0), n = nivelDe(m), its = o.items.filter(est), falta = its.filter((i) => !i.ok).length;
      return `<article class="papel kds" data-n="${n}"><span class="pinza"></span><header><span class="humo">${HUMO[n]()}</span><div class="quien"><h3>${nombre(o)}</h3><p>#${o.num}${o.mesero ? ' · ' + o.mesero : o.tipo === 'recoger' ? ' · Para llevar' : o.tipo === 'domicilio' ? ' · A domicilio' : ''}</p></div><b class="kmin">${m}<i>min</i></b></header>
        <ul class="klin">${its.map((i) => `<li><button type="button" data-a="plato:${o.num}:${i.k}" aria-pressed="${!!i.ok}" data-luz="${S.resalta === i.id ? 1 : 0}"><span class="caja">${i.ok ? ic('check', 20) : ''}</span><b>${i.q}</b><span class="kp"><span>${plat(i.id).n}</span>${S.estacion === 'todas' && plat(i.id).est === 'barra' ? '<small>Barra</small>' : ''}${i.nota ? `<em>${i.nota}</em>` : ''}${i.alergia ? `<em class="alerta">Alergia: ${i.alergia}</em>` : ''}</span></button></li>`).join('')}</ul>
        <footer>${btn('kds:' + o.num, falta ? 'Marcar todo listo' : 'Al pase', 'pri alto')}</footer>${n === 'tarde' ? fuegoAbajo : ''}</article>`;
    };
    const alPase = pase.length ? `<section class="pase"><h2>En el pase</h2><div>${pase.map((o) => `<button type="button" data-a="avanzar:${o.num}"><span class="dib">${svg('-32 -34 64 44', M.campanaPlato(0, 0))}</span><span class="quien"><b>${nombre(o)}</b><small>hace ${mins(o.listo)} min</small></span><em>Confirmar salida</em></button>`).join('')}</div></section>` : '';
    const ollas = `<section class="fuegos" aria-label="Al fuego: cuánto falta de cada plato">${fuego.map(([id, n]) => `<button type="button" data-a="resalta:${id}" aria-pressed="${S.resalta === id}" aria-label="${n} ${plat(id).n}"><span class="dib">${olla(plat(id), n)}</span><span>${plat(id).n}</span></button>`).join('') || '<p class="nada2">Nada al fuego</p>'}</section>`;
    const colgadas = `<div class="riel"></div><div class="colgador">${conEst.map(t).join('')}</div>`;
    if (tel) return barra + (S.plancha ? `<div class="estufa">${ollas}</div>` : '') + alPase + colgadas;
    return `<div class="cocina"><div class="cocina-a">${barra}${colgadas}</div><div class="estufa">${ollas}${alPase}</div></div>`;
  }

  /* ── TOMAR PEDIDO ───────────────────────────────────────── */
  const FAVORITOS = ['pepian', 'puyazo', 'jocon', 'guacamol', 'garnachas', 'horchata', 'chan', 'rellenitos'];
  const platos = (l) => l.map((p, i) => { const k = S.borrador.find((x) => x.id === p.id); return `<button type="button" class="plato" data-a="mas:${p.id}" data-c="${p.cat}"><span class="dib">${comida(p)}</span>${S.cat === 'Favoritos' && S.marco === 'pc' ? `<kbd>${i + 1}</kbd>` : ''}<span class="pn">${p.n}</span><span class="pp">${q(p.p)}</span>${k ? `<b class="cuantos">${k.q}</b>` : ''}</button>`; }).join('') || '<p class="nada2">Ningún platillo con ese nombre.</p>';
  const deCat = () => (S.cat === 'Favoritos' ? FAVORITOS.map(plat) : CARTA.filter((c) => c.cat === S.cat));
  function vistaTomar(tel) {
    const n = S.mesaPedido, cats = ['Favoritos', ...new Set(CARTA.map((c) => c.cat))], b = S.borrador, tt = b.reduce((s, i) => s + plat(i.id).p * i.q, 0), uds = b.reduce((s, i) => s + i.q, 0);
    const barra = `<div class="barra">${btn('ir:mesas', ic('volver') + 'Mesas')}<label class="busca">${ic('lupa')}<input type="search" placeholder="Buscar platillo" aria-label="Buscar platillo"></label>${btn('nada', ic('micro'), 'ico', 'aria-label="Dictar el pedido"')}</div><div class="barra"><div class="chips">${cats.map((c) => `<button type="button" class="chip" data-a="cat:${c}" aria-pressed="${S.cat === c}">${c}</button>`).join('')}</div></div>`;
    const carta = `<div class="carta">${platos(deCat())}</div>`;
    const papel = `<div class="libreta"><header>${mesita(n, mesaDe(n))}<div><h2>Mesa ${n}</h2><p>${mesaDe(n).pax || 2} personas · Ana</p></div></header><div class="ranura"></div><div class="papel recibo">${b.length ? `<ul class="lin precio">${b.map((i) => `<li><span class="paso"><button type="button" data-a="menos:${i.id}" aria-label="Quitar uno">−</button><b>${i.q}</b><button type="button" data-a="mas:${i.id}" aria-label="Agregar uno">+</button></span><span>${plat(i.id).n}</span><i>${q(plat(i.id).p * i.q)}</i></li>`).join('')}</ul><p class="recibo-t"><span>Total</span><strong>${q(tt)}</strong></p>` : '<p class="nada2">Toca un plato y se apunta aquí.</p>'}</div><footer>${btn('revisar', uds ? `Revisar pedido · ${uds}` : 'Revisar pedido', 'pri alto', b.length ? '' : 'disabled')}</footer></div>`;
    if (tel) return barra + carta + (b.length ? `<div class="pie">${btn('revisar', `Revisar pedido · ${uds} <b>${q(tt)}</b>`, 'pri alto')}</div>` : '');
    return `<div class="tomar"><div>${barra}${carta}</div>${papel}</div>`;
  }

  /* ── HOJAS: revisar y cobrar ────────────────────────────── */
  function hoja() {
    if (S.hoja === 'revisar') {
      const b = S.borrador;
      return `<div class="velo" data-a="cerrar"></div><div class="hoja" role="dialog" aria-label="Revisar pedido"><div class="papel recibo grande"><header><span class="dib">${mesita(S.mesaPedido, mesaDe(S.mesaPedido))}</span><div class="quien"><h3>Mesa ${S.mesaPedido}</h3><p>Así sale a cocina</p></div></header><ul class="lin">${b.map((i) => `<li><b>${i.q}</b> <span>${plat(i.id).n}</span></li>`).join('')}</ul></div><footer>${btn('cerrar', 'Seguir apuntando', 'sec')}${btn('enviar', 'Enviar a cocina', 'pri alto')}</footer></div>`;
    }
    if (S.hoja === 'cobro') {
      const c = S.cobro, bill = [50, 100, 200, 500].map((x) => Math.ceil(c.total / x) * x).filter((x, i, a) => x > c.total && a.indexOf(x) === i).slice(0, 3), vuelto = c.recibe ? c.recibe - c.total : 0;
      const reg = svg('-150 -196 300 232', E(0, 4, 130, 12, V('sombra'), 'n') + `<g class="gaveta" data-ab="${c.pagado ? 1 : 0}">${R(-112, -40, 224, 40, 6, V('madera2'))}${[0, 1, 2, 3].map((i) => R(-100 + i * 52, -33, 44, 14, 3, ['#8DB04F', '#D3592E', '#6F8FA6', '#E8A93C'][i], 't2')).join('')}</g>` + R(-122, -50, 244, 46, 8, V('madera')) + E(0, -27, 10, 7, V('oro'), 't3') + P('M-104 -50l18-64h172l18 64z', V('oro')) + [0, 1, 2].map((f) => [0, 1, 2, 3, 4].map((k) => E(-60 + k * 30 + (f - 1) * -2, -100 + f * 18, 9, 6, f === 1 && k === 4 ? V('terra') : '#fff', 't2')).join('')).join('') + R(-78, -190, 156, 78, 14, V('verde')) + R(-64, -178, 128, 44, 6, '#1D2B27', 't3') + `<text x="0" y="-146" text-anchor="middle" class="cifra" font-size="32" fill="#FFD36B">${c.pagado ? '¡LISTO!' : q(c.total)}</text>` + T(0, -119, 13, c.pagado ? 'GRACIAS' : 'MESA ' + c.mesa, '#FFF1D6'));
      return `<div class="velo" data-a="cerrar"></div><div class="hoja cobro" role="dialog" aria-label="Cobrar"><div class="caja-dib">${reg}</div>${c.pagado ? `<p class="vuelto">${c.vuelto > 0 ? `Vuelto <strong>${q(c.vuelto)}</strong>` : 'Cobrado completo'}</p><footer>${btn('fincobro', 'Listo', 'pri alto')}</footer>` : `<div class="seg ancho" role="group" aria-label="Con qué paga">${['Efectivo', 'Tarjeta', 'Transferencia'].map((k) => `<button type="button" data-a="metodo:${k}" aria-pressed="${c.metodo === k}">${k}</button>`).join('')}</div>${c.metodo === 'Efectivo' ? `<div class="billetes"><button type="button" class="chip" data-a="recibe:${c.total}" aria-pressed="${c.recibe === c.total}">Exacto</button>${bill.map((x) => `<button type="button" class="chip" data-a="recibe:${x}" aria-pressed="${c.recibe === x}">${q(x, 0)}</button>`).join('')}</div>` : ''}<p class="vuelto">${c.metodo === 'Efectivo' && c.recibe > c.total ? `Vuelto <strong>${q(vuelto)}</strong>` : '&nbsp;'}</p><footer>${btn('pagar', 'Cobrar ' + q(c.total), 'pri alto', c.metodo === 'Efectivo' && !c.recibe ? 'disabled' : '')}</footer>`}</div>`;
    }
    return '';
  }

  /* ── EDITOR ─────────────────────────────────────────────── */
  const BANDEJA = [['mesa2', 'Mesa de 2'], ['mesa4', 'Mesa de 4'], ['mesa6', 'Mesa de 6'], ['kitchen', 'Cocina'], ['bar', 'Barra'], ['reception', 'Recepción'], ['cashier', 'Caja'], ['restroom', 'Baños'], ['entrance', 'Entrada'], ['wall', 'Jardinera']];
  const TAM = { kitchen: [.34, .21], bar: [.30, .12], cashier: [.1, .1], reception: [.1, .1], entrance: [.16, .08], restroom: [.14, .10], wall: [.2, .05] };
  const SITIO = { kitchen: [[.20, .13], [.80, .13]], bar: [[.56, .10], [.84, .10]], restroom: [[.90, .08], [.10, .08]], entrance: [[.5, .97]], reception: [[.38, .90], [.62, .90]], cashier: [[.08, .90], [.92, .90]], wall: [[.5, .56], [.2, .56]] };
  const enNivel = (a) => a.filter((x) => x.level === S.nivel);
  function agregar(k) {
    const p = S.plano;
    if (k.startsWith('mesa')) {
      const seats = +k.slice(4), usados = new Set(p.tables.map((t) => t.n)); let n = 1; while (usados.has(n)) n++;
      let sitio = [.5, .5], mejor = -1;
      const quietos = [...enNivel(p.tables).map((t) => [t.x, t.y, .085, .1]), ...enNivel(p.fixtures).filter((f) => f.kind !== 'entrance').map((f) => [f.x, f.y, f.w / 2 + .05, f.h / 2 + .09])];
      for (const y of [.45, .69, .91]) for (const x of [.10, .27, .45, .62, .79, .92]) {
        const dd = Math.min(9, ...quietos.map(([a, b, rx, ry]) => Math.max((Math.abs(a - x) - rx) / .085, (Math.abs(b - y) - ry) / .1)));
        if (dd > .35) { sitio = [x, y]; mejor = 1; break; } if (dd > mejor) { mejor = dd; sitio = [x, y]; }
        if (mejor === 1) break;
      }
      const libre = buscarSitio(quietos); if (libre) sitio = libre;
      p.tables.push({ n, x: sitio[0], y: sitio[1], seats, level: S.nivel, shape: 'circle' }); S.elegido = 'm' + n;
    } else {
      const ya = enNivel(p.fixtures).filter((f) => f.kind === k).length, [x, y] = SITIO[k][ya % SITIO[k].length], [w, h] = TAM[k], id = M.uid();
      p.fixtures.push({ id, kind: k, x, y, w, h, level: S.nivel }); S.elegido = id;
    }
  }
  function buscarSitio(quietos) {
    for (const y of [.45, .69, .91]) for (const x of [.10, .27, .45, .62, .79, .92]) if (quietos.every(([a, b, rx, ry]) => Math.abs(a - x) > rx + .07 || Math.abs(b - y) > ry + .1)) return [x, y];
    return null;
  }
  function acomodar() {
    const p = S.plano, f = enNivel(p.fixtures), t = enNivel(p.tables).sort((a, b) => a.n - b.n);
    const top = ['kitchen', 'bar', 'restroom'].flatMap((k) => f.filter((x) => x.kind === k)); let x = .02;
    top.forEach((o) => { const [w, h] = TAM[o.kind]; o.w = w; o.h = h; o.x = x + w / 2; o.y = h / 2 + .02; x += w + .04; });
    f.filter((o) => o.kind === 'entrance').forEach((o) => { o.x = .5; o.y = .97; });
    f.filter((o) => o.kind === 'reception').forEach((o) => { o.x = .38; o.y = .92; });
    f.filter((o) => o.kind === 'cashier').forEach((o) => { o.x = .08; o.y = .92; });
    const abajo = f.some((o) => ['reception', 'cashier', 'entrance'].includes(o.kind)), ys = top.length ? .45 : .22, ye = abajo ? .69 : .91;
    const filas = Math.max(1, Math.min(t.length > 6 ? Math.round((ye - ys) / .24) + 1 : 1 + (t.length > 4), 4)), cols = Math.ceil(t.length / filas) || 1;
    const ancho = (m) => (m.seats > 6 ? 1.75 : m.seats > 4 ? 1.45 : 1); // cada mesa pide el lugar que ocupa
    for (let r = 0; r < filas; r++) {
      const fila = t.slice(r * cols, (r + 1) * cols), suma = fila.reduce((a, m) => a + ancho(m), 0), paso = Math.min(.96 / suma, .2); let x0 = .5 - suma * paso / 2;
      fila.forEach((m) => { m.x = x0 + ancho(m) * paso / 2; m.y = ys + r * .24; x0 += ancho(m) * paso; });
    }
    f.filter((o) => o.kind === 'wall').forEach((o, i) => { o.w = .2; o.h = .05; o.x = .75 - i * .3; o.y = .94; });
  }
  function vistaEditor(tel) {
    const el = S.elegido, m = el && /^m\d+$/.test(el) ? S.plano.tables.find((t) => 'm' + t.n === el) : null, f = el && !m ? S.plano.fixtures.find((x) => x.id === el) : null;
    const nom = m ? `Mesa ${m.n}` : f ? BANDEJA.find((b) => b[0] === f.kind)[1] : '';
    const barra = `<div class="barra">${btn('ir:mesas', ic('volver') + 'Mesas', 'sec')}<div class="chips">${S.plano.levels.map((l) => `<button type="button" class="chip" data-a="nivel:${l.id}" aria-pressed="${S.nivel === l.id}">${l.name}</button>`).join('')}</div><span class="esp"></span>${tel ? '' : btn('verdibujar', 'Ver cómo se dibuja', 'sec')}${btn('acomodar', tel ? 'Acomodar' : 'Acomodar solo', 'sec')}</div>`;
    const bandeja = `<div class="bandeja" role="group" aria-label="Agregar al local">${BANDEJA.map(([k, t]) => `<button type="button" data-a="poner:${k}"><span class="dib">${k.startsWith('mesa') ? M.pieza('mesa', { n: '', sillas: +k.slice(4), px: 9, caja: [-128, -92, 256, 160] }) : M.pieza(k)}</span><span>${t}</span></button>`).join('')}</div>`;
    const mando = nom ? `<div class="mando"><b>${nom}</b>${m ? `<span class="paso"><button type="button" data-a="sillas:-2" aria-label="Menos sillas" ${m.seats <= 2 ? 'disabled' : ''}>−</button><i>${m.seats} sillas</i><button type="button" data-a="sillas:2" aria-label="Más sillas" ${m.seats >= 8 ? 'disabled' : ''}>+</button></span>` : f && !['entrance', 'cashier', 'reception'].includes(f.kind) ? `<span class="paso"><button type="button" data-a="ancho:-1" aria-label="Más chico">−</button><i>Tamaño</i><button type="button" data-a="ancho:1" aria-label="Más grande">+</button></span>` : ''}${btn('quitar', ic('basura') + 'Quitar', 'sec')}</div>` : `<p class="pista">Toca una pieza para agregarla. Arrástrala y las paredes la siguen.</p>`;
    return barra + `<div class="editor">${bandeja}<div class="mesa-dibujo"><div class="host" data-local="editor"></div>${mando}</div></div>`;
  }

  /* ── Armazón ────────────────────────────────────────────── */
  const VISTAS = { ahora: vistaAhora, mesas: vistaMesas, cocina: vistaCocina, tomar: vistaTomar, editor: vistaEditor };
  const hosts = { vivo: null, editor: null }, locales = {};
  function local(k) {
    if (!hosts[k]) {
      hosts[k] = document.createElement('div'); hosts[k].className = 'host'; hosts[k].dataset.local = k;
    }
    return hosts[k];
  }
  function pintarLocal(k) {
    const h = hosts[k]; if (!h || !h.isConnected || !h.clientWidth) return;
    if (!locales[k]) {
      locales[k] = new M.Local(h, k === 'vivo'
        ? { onMesa: (n) => act('mesa:' + n), aria1: (n) => { const m = mesaDe(n); return `Mesa ${n}, ${DICE[m.estado]}${m.etiqueta ? ', ' + m.etiqueta : ''}`; } }
        : { editar: true, onElegir: (id) => { if (S.elegido !== id) { S.elegido = id; setTimeout(render); } }, onCambio: (fin) => { if (fin) render(); else pintarLocal('editor'); } });
      if (k === 'vivo') locales[k].svg.classList.add('vivo');
    }
    const est = {}; if (k === 'vivo') S.plano.tables.forEach((t) => { est[t.n] = S.vacio ? { estado: 'libre' } : mesaDe(t.n); });
    locales[k].pintar(S.plano, est, { nivel: S.nivel, nombre: 'Rincón 502', enFuego: k === 'editor' || S.vacio ? 0 : enCocina().length, listos: k === 'editor' || S.vacio ? 0 : listos().length, sel: k === 'vivo' ? S.sel : null,
      ...(k === 'vivo' ? { calle: true, margen: S.marco === 'tel' ? { t: 132, b: 18 } : { l: S.sel != null ? 82 : 216, r: S.sel != null ? 350 : 0, t: S.sel != null ? 84 : 34, b: 0 },
        motos: S.vacio ? [] : listos().filter((o) => o.tipo === 'domicilio').map((o) => o.quien), esperan: S.vacio ? [] : S.pedidos.filter((o) => o.tipo === 'recoger' && ['cocina', 'listo'].includes(o.etapa)).map((o) => ({ semilla: o.num, listo: o.etapa === 'listo' })) } : {}) });
  }
  const marco = $('#marco'), caja = $('#caja');
  function render() {
    const tel = S.marco === 'tel', scr = $('.cont', marco)?.scrollTop || 0, antes = marco.dataset.v;
    document.documentElement.dataset.tema = S.tema; marco.dataset.m = S.marco; marco.dataset.v = S.vista;
    const activa = S.vista === 'tomar' || S.vista === 'editor' ? 'mesas' : S.vista, vivos = S.vacio ? 0 : S.pedidos.filter((o) => ['nuevo', 'cocina', 'listo'].includes(o.etapa)).length;
    const cuantos = { ahora: vivos, mesas: S.vacio ? 0 : S.plano.tables.filter((t) => mesaDe(t.n).globo).length, cocina: S.vacio ? 0 : enCocina().length };
    const arr = tel ? [['campana', 'Avisos'], ['puntos', 'Más']] : [['sonido', 'Sonido'], ['luna', 'Tema'], ['campana', 'Avisos']];
    const tabs = `<div class="viga"><nav aria-label="Pedidos">${[['ahora', 'Ahora'], ['mesas', 'Mesas'], ['cocina', 'Cocina']].map(([k, t]) => `<button type="button" class="rotulo" data-a="ir:${k}" ${activa === k ? 'aria-current="page"' : ''}>${t}${cuantos[k] ? `<b>${cuantos[k]}</b>` : ''}</button>`).join('')}</nav><span class="esp"></span>${arr.map(([k, t]) => `<button type="button" class="tico" data-a="${k === 'luna' ? 'tema' : 'nada'}" aria-label="${t}">${ic(k, 21)}</button>`).join('')}${!tel && ['ahora', 'mesas'].includes(S.vista) ? btn('ir:tomar', ic('mas') + 'Tomar pedido', 'pri') : ''}</div><div class="toldo" aria-hidden="true"></div>`;
    const lat = [['reloj', 'Hoy'], ['bolsa', 'Pedidos'], ['lista', 'Menú'], ['gente', 'Clientes'], ['tienda', 'Negocio'], ['engrane', 'Ajustes']].map(([k, t], i) => `<span data-on="${i === 1 ? 1 : 0}">${ic(k, 22)}${t}</span>`).join('');
    const foto = window.HOY?.[`${S.vista}-${S.marco}`] || `hoy-${S.vista}-${S.marco}.jpg`;
    const hoy = S.epoca === 'hoy';
    encajar(); // antes de dibujar: el local mide su espacio
    marco.innerHTML = hoy ? `<div class="hoy"><img src="${foto}" alt="Así está hoy" onerror="this.parentNode.innerHTML='<p class=nada2>Sin captura de esta pantalla.</p>'"></div>`
      : tel ? `${tabs}<main class="cont">${VISTAS[S.vista](true)}</main><nav class="abajo" aria-hidden="true">${[['reloj', 'Hoy'], ['bolsa', 'Pedidos'], ['mas', 'Tomar pedido'], ['lista', 'Menú'], ['puntos', 'Más']].map(([k, t], i) => `<span data-on="${i === 1 ? 1 : 0}" data-mas="${i === 2 ? 1 : 0}">${ic(k, 20)}${t}</span>`).join('')}</nav>`
        : `<aside class="lat" aria-hidden="true"><i class="casa">R</i>${lat}</aside><div class="der">${tabs}<main class="cont">${VISTAS[S.vista](false)}</main></div>`;
    if (!hoy) {
      marco.insertAdjacentHTML('beforeend', (tel && S.vista === 'mesas' && S.sel != null && !S.hoja ? `<div class="velo" data-a="cerrar"></div><div class="hoja mesa-h">${cuentaMesa(S.sel, true)}</div>` : '') + hoja()
        + (S.aviso ? `<div class="llega" role="status"><svg viewBox="0 0 100 100" class="leo">${LEO.saluda}</svg><div class="globo-l"><b>Pedido nuevo</b><p>${S.aviso.quien} · ${q(total(S.aviso))}</p><div>${btn('aviso-ver', 'Ver pedido', 'pri')}</div></div></div>` : '')
        + (S.toast ? `<div class="toast" role="status"><span>${S.toast.t}</span>${S.toast.d ? btn('deshacer', 'Deshacer') : ''}</div>` : ''));
      const ph = $('[data-local]', marco); if (ph) { const h = local(ph.dataset.local); ph.replaceWith(h); pintarLocal(ph.dataset.local); }
      if (antes === S.vista) $('.cont', marco).scrollTop = scr;
    }
    document.querySelectorAll('[data-doc]').forEach((b) => { const [k, v] = b.dataset.doc.split(':'); b.setAttribute('aria-pressed', String(S[k]) === v); });
  }
  function encajar() {
    const w = S.marco === 'pc' ? 1280 : 390, h = S.marco === 'pc' ? 800 : 800, k = Math.min(1, caja.clientWidth / w);
    marco.style.width = w + 'px'; marco.style.height = h + 'px'; caja.classList.add('viva'); marco.style.transform = `scale(${k})`; caja.style.height = h * k + 'px'; marco.style.marginLeft = Math.max(0, (caja.clientWidth - w * k) / 2) + 'px';
  }

  /* ── Acciones ───────────────────────────────────────────── */
  let tt; const decir = (t, d) => { S.toast = { t, d }; clearTimeout(tt); tt = setTimeout(() => { S.toast = null; render(); }, 5000); };
  const ped = (n) => S.pedidos.find((o) => o.num === +n);
  const foto = () => JSON.stringify([S.pedidos, S.mesas, S.cerrados]);
  function act(a) {
    const [k, v, v2] = a.split(':');
    const atras = foto(), tel = S.marco === 'tel';
    if (k === 'nada') { return; }
    if (k === 'tema') S.tema = S.tema === 'claro' ? 'oscuro' : 'claro';
    if (k === 'ir') { S.vista = v; S.sel = null; S.hoja = null; if (v === 'editor') S.elegido = null; }
    if (k === 'filtro') S.filtro = v;
    if (k === 'nivel') { S.nivel = v; S.sel = null; S.elegido = null; }
    if (k === 'lista') S.lista = v === '1';
    if (k === 'estacion') S.estacion = v;
    if (k === 'plancha') S.plancha = !S.plancha;
    if (k === 'resalta') S.resalta = S.resalta === v ? null : v;
    if (k === 'cat') S.cat = v;
    if (k === 'abrir') S.abierto = S.abierto === +v ? null : +v;
    if (k === 'mesa') { const t = S.plano.tables.find((x) => x.n === +v); S.nivel = t.level; S.sel = S.sel === +v && !tel ? null : +v; }
    if (k === 'cerrar') { S.hoja = null; if (S.vista === 'mesas') S.sel = null; }
    if (k === 'verpedido') { S.abierto = +v; render(); const p = $('#p' + v, marco); p?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); p?.classList.add('brilla'); return; }
    if (k === 'avanzar' || k === 'kds' || k === 'llevar') {
      const o = k === 'llevar' ? vivosDe(+v).find((x) => x.etapa === 'listo') : ped(v); if (!o) return;
      if (k === 'kds') o.items.forEach((i) => { i.ok = 1; });
      const s = SIG[o.etapa][0];
      if (s === 'cocina') { o.etapa = 'cocina'; decir(`${nombre(o)} va a cocina`, atras); }
      else if (s === 'listo') { o.etapa = 'listo'; o.listo = ahora(); o.items.forEach((i) => { i.ok = 1; }); decir(`${nombre(o)} está en el pase`, atras); }
      else if (o.tipo === 'mesa') { o.etapa = 'servido'; decir(`${nombre(o)} ya tiene su comida`, atras); } else { o.etapa = 'cerrado'; S.cerrados++; decir(o.tipo === 'recoger' ? 'Entregado' : 'Va en camino', atras); }
      if (S.aviso && S.aviso.num === o.num) S.aviso = null;
    }
    if (k === 'reparte') { const o = ped(v), R3 = ['Kevin', 'Josué', undefined]; o.lleva = R3[(R3.indexOf(o.lleva) + 1) % 3]; }
    if (k === 'lote') { const nn = S.pedidos.filter((o) => o.etapa === 'nuevo'); nn.forEach((o) => { o.etapa = 'cocina'; }); S.aviso = null; decir(`${nn.length} pedidos van a cocina`, atras); }
    if (k === 'plato') { const i = ped(v).items.find((x) => x.k === +v2); i.ok = i.ok ? 0 : 1; }
    if (k === 'atendi') { delete S.mesas[v].llamada; decir(`Mesa ${v} atendida`, atras); }
    if (k === 'sentar') { S.mesas[v] = { pax: Math.min(4, S.plano.tables.find((t) => t.n === +v).seats), t0: ahora() }; decir(`Mesa ${v} ocupada`, atras); }
    if (k === 'limpia') { delete S.mesas[v]; S.sel = null; decir(`Mesa ${v} libre`, atras); }
    if (k === 'pedir') { S.mesaPedido = +v; S.borrador = []; S.vista = 'tomar'; S.sel = null; }
    if (k === 'mas') { const i = S.borrador.find((x) => x.id === v); if (i) i.q++; else S.borrador.push(L(v)); }
    if (k === 'menos') { const i = S.borrador.find((x) => x.id === v); if (--i.q <= 0) S.borrador = S.borrador.filter((x) => x !== i); }
    if (k === 'revisar') S.hoja = 'revisar';
    if (k === 'enviar') {
      const n = S.mesaPedido; S.mesas[n] = { pax: 2, ...S.mesas[n] }; S.pedidos.push({ num: Math.max(...S.pedidos.map((o) => o.num)) + 1, tipo: 'mesa', mesa: n, quien: 'Mesa ' + n, mesero: 'Ana', etapa: 'cocina', t0: ahora(), items: S.borrador });
      S.borrador = []; S.hoja = null; S.vista = 'mesas'; S.nivel = S.plano.tables.find((t) => t.n === n).level; decir(`Mesa ${n} va a cocina`, atras);
    }
    if (k === 'cobrar') { S.cobro = { mesa: +v, total: mesaDe(+v).total, metodo: 'Efectivo', recibe: 0 }; S.hoja = 'cobro'; }
    if (k === 'metodo') { S.cobro.metodo = v; }
    if (k === 'recibe') S.cobro.recibe = +v;
    if (k === 'pagar') { S.cobro.vuelto = S.cobro.metodo === 'Efectivo' ? S.cobro.recibe - S.cobro.total : 0; S.cobro.pagado = 1; vivosDe(S.cobro.mesa).forEach((o) => { o.etapa = 'cerrado'; S.cerrados++; }); S.mesas[S.cobro.mesa] = { sucia: 1 }; }
    if (k === 'fincobro') { S.hoja = null; S.sel = null; }
    if (k === 'deshacer') { if (S.toast?.d) [S.pedidos, S.mesas, S.cerrados] = JSON.parse(S.toast.d); S.toast = null; }
    if (k === 'aviso-ver') { S.vista = 'ahora'; S.abierto = S.aviso.num; S.aviso = null; }
    // Editor
    if (k === 'poner') agregar(v);
    if (k === 'acomodar') { acomodar(); S.elegido = null; }
    if (k === 'quitar') { const p = S.plano; p.tables = p.tables.filter((t) => 'm' + t.n !== S.elegido); p.fixtures = p.fixtures.filter((f) => f.id !== S.elegido); S.elegido = null; }
    if (k === 'sillas') { const m = S.plano.tables.find((t) => 'm' + t.n === S.elegido); m.seats = Math.max(2, Math.min(8, m.seats + +v)); }
    if (k === 'ancho') { const f = S.plano.fixtures.find((x) => x.id === S.elegido), e = 1 + .14 * +v; f.w = Math.max(.05, Math.min(.7, f.w * e)); if (f.kind !== 'wall') f.h = Math.max(.07, Math.min(.5, f.h * (1 + .07 * +v))); }
    if (k === 'verdibujar') return peliculita();
    render();
  }
  let rodando = 0;
  function peliculita() {
    const turno = ++rodando, fin = plano0(); S.vista = 'editor'; S.nivel = 's'; S.elegido = null; S.epoca = 'propuesta';
    S.plano = { ...fin, tables: fin.tables.filter((t) => t.level !== 's'), fixtures: fin.fixtures.filter((f) => f.level !== 's') }; render();
    const t = fin.tables.filter((x) => x.level === 's'), f = (id) => fin.fixtures.find((x) => x.id === id);
    const pasos = [t[1], t[2], f('r'), f('e'), t[4], f('k'), t[0], t[3], f('b'), t[5], f('c'), t[6], f('p'), t[7], f('w'), t[8], t[9], t[10], t[11]];
    const paso = (i) => { if (turno !== rodando || S.vista !== 'editor') { S.plano = plano0(); return; } if (i >= pasos.length) return; const o = pasos[i]; (o.kind ? S.plano.fixtures : S.plano.tables).push(o); pintarLocal('editor'); setTimeout(() => paso(i + 1), 520); };
    setTimeout(() => paso(0), 500);
  }

  document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) act(b.dataset.a); });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-doc]'), g = e.target.closest('[data-demo]');
    if (b) { const [k, v] = b.dataset.doc.split(':'); S[k] = v === 'true' ? true : v === 'false' ? false : v; if (k === 'vista') { S.sel = null; S.hoja = null; } if (k === 'marco') Object.keys(locales).forEach((x) => { locales[x].firme = false; }); render(); }
    if (g) {
      if (g.dataset.demo === 'pedido') { const o = { num: Math.max(...S.pedidos.map((x) => x.num)) + 1, tipo: 'domicilio', quien: 'Rosa Aldana', donde: 'Barrio El Centro', etapa: 'nuevo', t0: ahora(), items: [L('pepian', 2), L('horchata', 2)], envio: 15 }; S.pedidos.push(o); S.aviso = o; S.vacio = false; S.epoca = 'propuesta'; }
      if (g.dataset.demo === 'reinicia') Object.assign(S, { plano: plano0(), pedidos: pedidos0(), mesas: mesas0(), cerrados: 34, sel: null, hoja: null, aviso: null, toast: null, borrador: [], vacio: false, elegido: null });
      if (g.dataset.demo === 'dibuja') { $('#marco').scrollIntoView({ block: 'center', behavior: 'smooth' }); return peliculita(); }
      render();
    }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (S.hoja || S.sel != null)) act('cerrar'); });
  document.addEventListener('keydown', (e) => { if (S.vista === 'tomar' && !S.hoja && /^[1-9]$/.test(e.key) && !e.target.closest('input')) { const p = $$('.plato', marco)[+e.key - 1]; if (p) act(p.dataset.a); } });
  const llano = (t) => t.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '');
  document.addEventListener('input', (e) => { if (e.target.closest('.busca')) { const v = llano(e.target.value.trim()); if (v) $('.carta', marco).innerHTML = platos(CARTA.filter((c) => llano(c.n).includes(v))); else render(); } });
  addEventListener('resize', encajar);
  setInterval(() => { if (!S.hoja && !locales.editor?.arrastra && !['editor', 'tomar'].includes(S.vista)) render(); }, 30000);

  // Láminas del documento
  $('#leyenda').innerHTML = [['libre', 'Libre', 'Madera a la vista y sillas metidas.', {}], ['sentada', 'Sin pedir', 'Mantel azul y la carta en la mano.', { pax: 3 }], ['cocina', 'Falta servir', 'Mantel mostaza y platos vacíos.', { pax: 4 }], ['listo', 'Lista para llevar', 'Mantel verde y un camino desde la cocina.', { pax: 3 }], ['comiendo', 'Por cobrar', 'Mantel blanco y platos servidos.', { pax: 4 }], ['cuenta', 'Pidió la cuenta', 'Mantel negro. Falta cobrar.', { pax: 4 }], ['limpieza', 'Por limpiar', 'Platos sucios y sillas movidas.', {}]]
    .map(([e, t, d, op]) => `<li>${M.pieza('mesa', { n: 4, sillas: 4, estado: e, px: .8, caja: [-108, -116, 216, 196], ...op })}<b>${t}</b><span>${d}</span></li>`).join('');
  $('#medida').innerHTML = [['Ahora', 563, 307], ['Mesas', 273, 116], ['Cocina', 267, 219]].map(([t, a, b]) => `<div><b>${t}</b><span style="--n:${a}">Hoy ${a}</span><span style="--n:${b}">Propuesta ${b}</span></div>`).join('');
  $('#leo-doc').innerHTML = LEO.saluda;
  const h = new URLSearchParams(location.hash.slice(1)); h.forEach((v, k) => { if (k in S) S[k] = v === 'true' ? true : /^\d+$/.test(v) ? +v : v; });
  window.maqueta = { S, act, render };
  (document.fonts?.ready || Promise.resolve()).then(render);
})();
