/* Maqueta «El restaurante vivo»: Ahora, Mesas, Cocina, Tomar pedido, Cobrar y el
   editor del local comparten los mismos pedidos. Nada se guarda. */
(function () {
  'use strict';
  const M = window.MotorLocal, { R, E, P, T, V, vapor } = M.svg;
  const $ = (s, r = document) => r.querySelector(s);
  const min = 60000, TARDE = 20, AVISO = 12;

  /* ── Datos de ejemplo ───────────────────────────────────── */
  const CARTA = [
    ['pepian', 'Pepián de pollo', 'Fuertes', 78, 'cocina', '#7A3B1E'], ['kakik', 'Kak’ik de pavo', 'Fuertes', 92, 'cocina', '#C2452A'], ['jocon', 'Jocón', 'Fuertes', 74, 'cocina', '#5E8C3A'],
    ['hilachas', 'Hilachas', 'Fuertes', 72, 'cocina', '#B4481F'], ['puyazo', 'Puyazo a la brasa', 'Fuertes', 128, 'cocina', '#6B2F1C'], ['rellenos', 'Chiles rellenos', 'Entradas', 46, 'cocina', '#3F7A4C'],
    ['guacamol', 'Guacamol con chicharrón', 'Entradas', 38, 'cocina', '#8DB04F'], ['garnachas', 'Garnachas', 'Entradas', 34, 'cocina', '#D3592E'], ['rellenitos', 'Rellenitos', 'Postres', 28, 'cocina', '#4A2A1C'],
    ['horchata', 'Horchata', 'Bebidas', 18, 'barra', '#F3E2C5'], ['chan', 'Limonada con chan', 'Bebidas', 22, 'barra', '#CFE08A'], ['cafe', 'Café de olla', 'Bebidas', 16, 'barra', '#5A3420'],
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
  const svg = (vb, body, c = '') => `<svg viewBox="${vb}" class="local mini ${c}" aria-hidden="true">${body}</svg>`;
  const bolsa = (n) => svg('-34 -62 68 70', E(0, 2, 26, 6, V('sombra'), 'n') + P('M-14 -44c0-18 28-18 28 0', 'none', 't') + P('M-25 -46h50l-3 46h-44z', '#E4BE86') + P('M-25 -46l6 7 6-7 6 7 6-7 6 7 6-7 6 7 8-7', 'none', 't2') + E(0, -18, 11, 11, V('terra'), 't3') + P('M-4 -18l3 4 6-8', 'none', 't3 claro'));
  const moto = () => svg('-58 -72 116 80', E(0, 3, 48, 6, V('sombra'), 'n') + P('M-22 -52h-26v26h26z', V('terra')) + P('M-41 -39h12', 'none', 't3 claro') + P('M-46 -22h44l8 8h16l8-26h-8', 'none', 'brazo') + P('M-46 -26h38q6 0 6 8v6h-44z', V('verde')) + P('M14 -14l10-30h12', 'none', 't') + E(26, -44, 5, 5, V('oro'), 't3') + E(-30, -8, 12, 12, '#38302B') + E(-30, -8, 4, 4, '#FFFDF8', 'n') + E(34, -8, 12, 12, '#38302B') + E(34, -8, 4, 4, '#FFFDF8', 'n'));
  const mesita = (n, e = {}) => { const t = S.plano.tables.find((x) => x.n === n); return M.pieza('mesa', { n, sillas: 4, forma: 'circle', estado: e.estado || 'libre', pax: e.pax, px: .3, caja: [-98, -98, 196, 172] }); };
  const dibujoDe = (o) => (o.tipo === 'mesa' ? mesita(o.mesa, { estado: { nuevo: 'sentada', cocina: 'cocina', listo: 'listo' }[o.etapa] || 'comiendo' }) : o.tipo === 'recoger' ? bolsa() : moto());
  function comida(p) {
    if (p.cat === 'Bebidas') return svg('-30 -58 60 64', E(0, 2, 18, 5, V('sombra'), 'n') + P('M-16 -44h32l-5 44h-22z', '#EAF3F2') + P(`M-14 -34h28l-4 32h-20z`, p.c, 'n') + P('M-16 -44h32l-5 44h-22z', 'none') + P('M4 -44l7-14', 'none', 't') + (p.id === 'cafe' ? vapor(0, -48, .6) : ''));
    const s = p.id.length;
    return svg('-46 -40 92 56', E(0, 2, 42, 13, V('sombra'), 'n') + E(0, -8, 42, 22, '#FFFDF8') + E(0, -9, 29, 14, p.c, 't3') + E(-9 + s % 4, -14, 8, 5, '#F3E2C5', 't2') + E(9, -7, 6, 4, s % 2 ? '#5E8C3A' : '#E8A93C', 't2') + P('M-16 -5q4 4 9 1', 'none', 't2 claro'));
  }
  const olla = (p, n) => svg('-46 -66 92 84', `<g class="llama">${P('M-24 14q3-13 9-4 4-15 11-3 5-14 11 2 6-9 13 5z', V('terra'), 't2')}</g>` + (p.est === 'barra' ? '' : P('M-34 -30h68l-6 32q-28 10-56 0z', V('verde')) + P('M-34 -22h-8M34 -22h8', 'none', 'brazo') + E(0, -30, 34, 10, p.c) + vapor(-8, -40, .8) + vapor(12, -40, .7)));
  function dial(m, lim = TARDE) {
    const f = Math.min(.999, m / lim), a = f * Math.PI * 2, n = nivelDe(m);
    const arc = `M0 0V-15A15 15 0 ${f > .5 ? 1 : 0} 1 ${(Math.sin(a) * 15).toFixed(2)} ${(-Math.cos(a) * 15).toFixed(2)}Z`;
    return `<span class="dial" data-n="${n}"><svg viewBox="-20 -24 40 44" aria-hidden="true"><path d="M-4 -20h8v-3h-8z" class="di"/><circle r="17" class="da"/><path d="${m ? arc : ''}" class="db"/><circle r="17" class="dc"/></svg><b>${m}<i> min</i></b></span>`;
  }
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
  const lote = (e, c) => (e === 'nuevo' && c.length > 1 ? btn('lote', `Enviar los ${c.length}`, 'sec chico') : '');
  const SIG = { nuevo: ['cocina', () => 'Enviar a cocina'], cocina: ['listo', () => 'Marcar listo'], listo: ['fuera', (o) => (o.tipo === 'mesa' ? 'Servido en mesa' : o.tipo === 'recoger' ? 'Entregado' : 'Salió a entregar')] };
  const deEtapa = (e) => (S.vacio ? [] : S.pedidos.filter((o) => o.etapa === e && (S.filtro === 'todos' || o.tipo === S.filtro)).sort((a, b) => a.t0 - b.t0));
  const nombre = (o) => o.quien;

  function tira(o) {
    const m = mins(o.t0), alto = 40 + Math.min(m, 28) * 2.5;
    return `<button type="button" class="tira" data-a="verpedido:${o.num}" data-n="${nivelDe(m)}" style="height:${alto}px" aria-label="${nombre(o)}, ${m} minutos"><i></i><span>${o.tipo === 'mesa' ? o.mesa : o.tipo === 'recoger' ? ic('bolsa', 16) : `<em>${moto()}</em>`}</span><small>${m}</small></button>`;
  }
  function riel(cols) {
    return `<div class="riel" aria-label="Cuánto lleva esperando cada pedido">${cols.map((c) => `<div class="riel-tramo">${c.map(tira).join('')}</div>`).join('')}<div class="riel-raya"><span>${TARDE} min</span></div></div>`;
  }
  function lineas(o, max = 99) {
    const l = o.items.slice(0, max).map((i) => `<li><b>${i.q}</b> <span>${plat(i.id).n}${i.nota ? `<em>${i.nota}</em>` : ''}${i.alergia ? `<em class="alerta">Alergia: ${i.alergia}</em>` : ''}</span></li>`).join('');
    return `<ul class="lin">${l}</ul>${o.items.length > max ? `<p class="menor">y ${o.items.length - max} más</p>` : ''}`;
  }
  const reparte = (o) => (o.tipo === 'domicilio' && o.etapa !== 'nuevo' ? `<button type="button" class="reparte" data-a="reparte:${o.num}"><span>Repartidor</span><b>${o.lleva || 'Sin asignar'}</b></button>` : '');
  function comanda(o) {
    const m = mins(o.etapa === 'listo' ? o.listo : o.t0), s = SIG[o.etapa];
    return `<article class="papel" id="p${o.num}" data-n="${nivelDe(mins(o.t0))}"><header><span class="dib">${dibujoDe(o)}</span><div class="quien"><h3>${nombre(o)}</h3><p>#${o.num}${o.mesero ? ' · ' + o.mesero : ''}${o.donde ? ' · ' + o.donde : ''}${o.nota ? ' · Pidió por QR' : ''}</p></div>${dial(mins(o.t0))}</header>${lineas(o)}${reparte(o)}
      <footer><strong class="tot">${q(total(o))}</strong>${o.pagado ? '<span class="sello">Pagado</span>' : ''}<span class="esp"></span>${btn('nada', ic('puntos'), 'ico', 'aria-label="Más acciones"')}${btn('avanzar:' + o.num, s[1](o), 'pri')}</footer></article>`;
  }
  function filaTel(o) {
    const s = SIG[o.etapa], ab = S.abierto === o.num;
    return `<article class="papel fila" id="p${o.num}" data-n="${nivelDe(mins(o.t0))}"><button type="button" class="fila-t" data-a="abrir:${o.num}" aria-expanded="${ab}"><span class="dib">${dibujoDe(o)}</span><span class="quien"><b>${nombre(o)}</b><small>${o.items.reduce((a, i) => a + i.q, 0)} platos · ${q(total(o))}</small></span>${dial(mins(o.t0))}</button>${ab ? lineas(o) + reparte(o) : ''}<footer>${ab ? btn('nada', ic('puntos'), 'ico', 'aria-label="Más acciones"') : ''}${btn('avanzar:' + o.num, s[1](o), 'pri')}</footer></article>`;
  }
  function vistaAhora(tel) {
    const cols = ETAPAS.map(([e]) => deEtapa(e)), n = cols.flat().length;
    const cuenta = (t) => S.vacio ? 0 : S.pedidos.filter((o) => ['nuevo', 'cocina', 'listo'].includes(o.etapa) && (t === 'todos' || o.tipo === t)).length;
    const chips = [['todos', 'Todos'], ['mesa', 'Comer en local'], ['recoger', 'Para llevar'], ['domicilio', 'A domicilio']].map(([k, t]) => `<button type="button" class="chip" data-a="filtro:${k}" aria-pressed="${S.filtro === k}">${t}${cuenta(k) ? ` <span>${cuenta(k)}</span>` : ''}</button>`).join('');
    const barra = `<div class="barra"><div class="chips">${chips}</div>${tel ? '' : `<span class="esp"></span>${btn('ir:tomar', ic('mas') + 'Nuevo pedido', 'pri')}`}</div>`;
    if (!n) return barra + `<div class="vacio"><svg viewBox="0 0 100 100" class="leo">${LEO.duerme}</svg><h3>Todo al día</h3><p>No hay pedidos en curso. El próximo suena y aparece aquí.</p></div>` + pincho();
    const icono = { nuevo: svg('-30 -40 60 50', M.campana(0, 0, false)), cocina: olla(plat('pepian')), listo: svg('-32 -34 64 44', M.campanaPlato(0, 0)) };
    if (tel) return barra + riel(cols) + ETAPAS.map(([e, t], i) => (cols[i].length ? `<section class="grupo"><h2><span class="hi">${icono[e]}</span>${t} <b>${cols[i].length}</b>${lote(e, cols[i])}</h2>${cols[i].map(filaTel).join('')}</section>` : '')).join('') + pincho();
    return barra + `<div class="tablero-cab">${ETAPAS.map(([e, t], i) => `<h2><span class="hi">${icono[e]}</span>${t} <b>${cols[i].length}</b>${lote(e, cols[i])}</h2>`).join('')}</div>${riel(cols)}<div class="tablero">${cols.map((c) => `<div class="col">${c.map(comanda).join('') || '<p class="nada">Nada por aquí</p>'}</div>`).join('')}</div>` + pincho();
  }
  const pincho = () => `<button type="button" class="pincho" data-a="nada">${svg('-34 -56 68 62', E(0, 2, 24, 6, V('madera')) + P('M0 0v-54', 'none', 't') + [0, 1, 2, 3].map((i) => `<g transform="translate(0 ${-10 - i * 9}) rotate(${[-6, 5, -3, 7][i]})">${P('M-22 0l5-3 5 3 5-3 5 3 5-3 5 3 5-3 9 3v-7h-44z', '#FFFDF8', 't2')}</g>`).join(''))}<span><b>${S.cerrados}</b> cerrados hoy</span></button>`;

  /* ── MESAS ──────────────────────────────────────────────── */
  function vistaMesas(tel) {
    const nums = S.plano.tables.map((t) => t.n), todas = nums.map((n) => [n, mesaDe(n)]);
    const urg = todas.filter(([, m]) => m.globo).sort((a, b) => (b[1].min || 0) - (a[1].min || 0));
    const niv = S.plano.levels.map((l) => { const d = S.plano.tables.filter((t) => t.level === l.id); return `<button type="button" class="chip" data-a="nivel:${l.id}" aria-pressed="${S.nivel === l.id}">${l.name} <span>${d.filter((t) => !['libre', 'reserva'].includes(mesaDe(t.n).estado)).length}/${d.length}</span></button>`; }).join('');
    const barra = `<div class="barra"><div class="chips">${niv}</div><span class="esp"></span><div class="seg" role="group" aria-label="Cómo ver el salón"><button type="button" data-a="lista:0" aria-pressed="${!S.lista}" aria-label="Plano">${ic('plano')}</button><button type="button" data-a="lista:1" aria-pressed="${S.lista}" aria-label="Lista">${ic('lista')}</button></div>${tel ? '' : btn('ir:editor', ic('lapiz'), 'ico', 'aria-label="Cambiar el local" title="Cambiar el local"') + btn('ir:tomar', ic('mas') + 'Tomar pedido', 'pri')}</div>`;
    const aviso = urg.length ? `<div class="urg" role="group" aria-label="Te necesitan">${urg.map(([n, m]) => `<button type="button" data-a="mesa:${n}" data-g="${m.globo}"><span class="dib">${svg('-32 -62 64 66', P('M-26 -44q0-12 12-12h28q12 0 12 12v18q0 12-12 12h-10l-14 14v-14h-4q-12 0-12-12z', '#FFFDF8') + globoIcono(m.globo))}</span><b>Mesa ${n}</b><small>${m.globo === 'llamada' ? 'Te llama' : m.globo === 'cuenta' ? 'Pide la cuenta' : 'Comida lista'}</small></button>`).join('')}</div>` : '';
    const cuerpo = S.lista
      ? `<div class="lista"><p class="falta">Sin cobrar <strong>${q(todas.reduce((a, [, m]) => a + m.total, 0))}</strong></p>${todas.filter(([n]) => S.plano.tables.find((t) => t.n === n).level === S.nivel).sort((a, b) => (!!b[1].globo - !!a[1].globo) || (b[1].min || -1) - (a[1].min || -1)).map(([n, m]) => `<button type="button" data-a="mesa:${n}"><span class="dib">${mesita(n, m)}</span><span class="quien"><b>${DICE[m.estado]}</b><small>${[m.mesero, m.pax && m.pax + ' personas', m.min != null && m.min + ' min'].filter(Boolean).join(' · ') || (S.plano.tables.find((t) => t.n === n).seats + ' sillas')}</small></span><strong>${m.total ? q(m.total) : ''}</strong></button>`).join('')}</div>`
      : `<div class="salon"><div class="host" data-local="vivo"></div></div>`;
    const panel = S.sel != null ? cuentaMesa(S.sel, tel) : '';
    return `<div class="mesas" data-panel="${S.sel != null && !tel ? 1 : 0}"><div class="mesas-izq">${barra}${aviso}${cuerpo}</div>${tel ? '' : panel}</div>`;
  }
  function globoIcono(g) {
    return g === 'cuenta' ? P('M-9 -46l4-3 5 3 5-3 4 3v26l-4 3-5-3-5 3-4-3z', '#F3E2C5', 't3') + P('M-4 -38h8M-4 -31h8', 'none', 't2') : g === 'listo' ? P('M-14 -24c0-22 28-22 28 0z', '#E8A93C', 't3') + P('M-17 -22h34', 'none', 't') + E(0, -41, 3, 3, '#E8A93C', 't2') : T(0, -20, 32, '!', '#C0392B');
  }
  function cuentaMesa(n, tel) {
    const m = mesaDe(n), t = S.plano.tables.find((x) => x.n === n), pasos = ['sentada', 'cocina', 'listo', 'comiendo', 'cuenta'], i = pasos.indexOf(m.estado);
    const acc = { libre: ['sentar:' + n, 'Sentar aquí'], reserva: ['sentar:' + n, 'Ya llegaron'], sentada: ['pedir:' + n, 'Tomar pedido'], cocina: ['pedir:' + n, 'Agregar algo'], listo: ['llevar:' + n, 'Servido en mesa'], comiendo: ['cobrar:' + n, 'Cobrar ' + q(m.total)], cuenta: ['cobrar:' + n, 'Cobrar ' + q(m.total)], limpieza: ['limpia:' + n, 'Ya está limpia'] }[m.estado];
    const items = m.pedidos.flatMap((o) => o.items);
    return `<aside class="cuenta" aria-label="Mesa ${n}"><div class="escena">${M.pieza('mesa', { n, sillas: t.seats, forma: 'circle', estado: m.estado, pax: m.pax, llamada: m.llamada, px: .8, caja: t.seats > 4 ? [-226, -152, 452, 240] : [-190, -122, 380, 206] })}${btn('cerrar', ic('x'), 'ico cerrar', 'aria-label="Cerrar"')}</div>
      <div class="cuenta-c"><div class="cuenta-t"><h2>Mesa ${n}</h2><p>${m.llamada ? 'Te llama · ' : ''}${DICE[m.estado]}${m.min != null ? ` · ${m.min} min` : ''}</p></div>${i >= 0 ? `<ol class="pasos" aria-label="En qué va">${['Se sentó', 'Pidió', 'Lista', 'Come', 'Cuenta'].map((x, k) => `<li data-e="${k < i ? 'ya' : k === i ? 'aqui' : ''}">${x}</li>`).join('')}</ol>` : ''}
      ${items.length ? `<ul class="lin precio">${items.map((x) => `<li><b>${x.q}</b> <span>${plat(x.id).n}</span><i>${q(plat(x.id).p * x.q)}</i></li>`).join('')}</ul>` : `<p class="menor">${t.seats} sillas${m.estado === 'reserva' ? ` · Familia Ortiz, 4 personas a las ${S.mesas[n].reserva}` : ''}</p>`}</div>
      <footer>${m.estado === 'comiendo' || m.estado === 'cuenta' ? btn('pedir:' + n, 'Agregar', 'sec') + btn('nada', 'Dividir', 'sec') : ''}${m.llamada ? btn('atendi:' + n, 'Ya la atendí', 'sec') : ''}${btn(acc[0], acc[1], 'pri alto')}</footer></aside>`;
  }

  /* ── COCINA ─────────────────────────────────────────────── */
  function vistaCocina(tel) {
    const os = S.vacio ? [] : enCocina().sort((a, b) => a.t0 - b.t0), est = (i) => S.estacion === 'todas' || plat(i.id).est === S.estacion;
    const conEst = os.filter((o) => o.items.some(est)), pase = S.vacio ? [] : listos();
    const suma = {}; os.forEach((o) => o.items.filter((i) => !i.ok && est(i)).forEach((i) => { suma[i.id] = (suma[i.id] || 0) + i.q; }));
    const fuego = Object.entries(suma).sort((a, b) => b[1] - a[1]);
    const pend = (e) => os.filter((o) => o.items.some((i) => !i.ok && (e === 'todas' || plat(i.id).est === e))).length;
    const barra = `<div class="barra"><div class="chips">${[['todas', 'Todo'], ['cocina', 'Cocina'], ['barra', 'Barra']].map(([k, t]) => `<button type="button" class="chip" data-a="estacion:${k}" aria-pressed="${S.estacion === k}">${t}${pend(k) ? ` <span>${pend(k)}</span>` : ''}</button>`).join('')}</div><span class="esp"></span>${tel ? btn('plancha', 'Al fuego' + (fuego.length ? ` · ${fuego.reduce((a, f) => a + f[1], 0)}` : ''), 'sec', `aria-expanded="${S.plancha}"`) : ''}${btn('nada', ic('puntos'), 'ico', 'aria-label="Más opciones"')}</div>`;
    const plancha = `<aside class="plancha" aria-label="Cuánto hay que hacer de cada plato"><h2>Al fuego</h2>${fuego.map(([id, n]) => `<button type="button" data-a="resalta:${id}" aria-pressed="${S.resalta === id}"><span class="dib">${plat(id).est === 'barra' ? comida(plat(id)) : olla(plat(id))}</span><b>${n}</b><span>${plat(id).n}</span></button>`).join('') || '<p class="menor">Nada al fuego.</p>'}</aside>`;
    if (!conEst.length && !pase.length) return barra + `<div class="vacio"><svg viewBox="0 0 100 100" class="leo">${LEO.duerme}</svg><h3>Sin comandas</h3><p>La próxima suena y cuelga de este riel.</p></div>`;
    const t = (o) => {
      const m = mins(o.t0), n = nivelDe(m), its = o.items.filter(est), falta = its.filter((i) => !i.ok).length;
      return `<article class="papel kds" data-n="${n}"><span class="pinza"></span><header><div class="quien"><h3>${nombre(o)}</h3><p>#${o.num}${o.mesero ? ' · ' + o.mesero : o.tipo === 'recoger' ? ' · Para llevar' : ''}</p></div><span class="humo" data-n="${n}">${n === 'bien' ? svg('-24 -42 48 46', P('M-20 -14h40l-4 16h-32z', V('verde'), 't3') + vapor(-6, -18, .9) + vapor(8, -18, .8)) : n === 'aviso' ? svg('-24 -42 48 46', `<g class="llama">${P('M-18 2c-6-16 6-18 6-30 8 4 8 12 8 14 4-4 6-12 4-20 14 8 18 24 14 36z', V('oro'), 't3')}</g>`) : svg('-24 -42 48 46', `<g class="llama">${P('M-20 2c-8-18 6-20 6-34 9 4 9 14 9 16 4-5 7-14 5-24 16 10 22 28 16 42z', V('terra'), 't3')}${P('M-8 2c-3-9 4-11 6-17 8 4 11 11 8 17z', V('oro'), 't2')}</g>`)}</span><b class="kmin">${m}<i>min</i></b></header>
        <ul class="klin">${its.map((i) => `<li><button type="button" data-a="plato:${o.num}:${i.k}" aria-pressed="${!!i.ok}" data-luz="${S.resalta === i.id ? 1 : 0}"><span class="caja">${i.ok ? ic('check', 16) : ''}</span><b>${i.q}</b><span class="kp">${plat(i.id).n}${S.estacion === 'todas' && plat(i.id).est === 'barra' ? '<small>Barra</small>' : ''}${i.nota ? `<em>${i.nota}</em>` : ''}${i.alergia ? `<em class="alerta">Alergia: ${i.alergia}</em>` : ''}</span></button></li>`).join('')}</ul>
        <footer>${btn('kds:' + o.num, falta ? 'Marcar todo listo' : 'Al pase', 'pri alto')}</footer></article>`;
    };
    const alPase = pase.length ? `<section class="pase"><div><h2>En el pase</h2>${pase.map((o) => `<button type="button" data-a="avanzar:${o.num}"><span class="dib">${svg('-32 -34 64 44', M.campanaPlato(0, 0))}</span><span class="quien"><b>${nombre(o)}</b><small>hace ${mins(o.listo)} min</small></span><em>Confirmar salida</em></button>`).join('')}</div></section>` : '';
    return barra + `<div class="kds-c">${tel ? (S.plancha ? plancha : '') : plancha}<div class="kds-d">${alPase}<div class="colgador">${conEst.map(t).join('')}</div></div></div>`;
  }

  /* ── TOMAR PEDIDO ───────────────────────────────────────── */
  const FAVORITOS = ['pepian', 'puyazo', 'jocon', 'guacamol', 'garnachas', 'horchata', 'chan', 'rellenitos'];
  const platos = (l) => l.map((p) => { const k = S.borrador.find((i) => i.id === p.id); return `<button type="button" class="plato" data-a="mas:${p.id}"><span class="dib">${comida(p)}</span><span class="pn">${p.n}</span><span class="pp">${q(p.p)}</span>${k ? `<b class="cuantos">${k.q}</b>` : ''}</button>`; }).join('') || '<p class="nada2">Ningún platillo con ese nombre.</p>';
  function vistaTomar(tel) {
    const n = S.mesaPedido, cats = ['Favoritos', ...new Set(CARTA.map((c) => c.cat))], b = S.borrador, tt = b.reduce((s, i) => s + plat(i.id).p * i.q, 0), uds = b.reduce((s, i) => s + i.q, 0);
    const barra = `<div class="barra">${btn('ir:mesas', ic('volver') + 'Mesas', 'sec')}<label class="busca">${ic('lupa')}<input type="search" placeholder="Buscar platillo" aria-label="Buscar platillo"></label>${btn('nada', ic('micro'), 'ico', 'aria-label="Dictar el pedido"')}</div><div class="barra"><div class="chips">${cats.map((c) => `<button type="button" class="chip" data-a="cat:${c}" aria-pressed="${S.cat === c}">${c}</button>`).join('')}</div></div>`;
    const carta = `<div class="carta">${platos(CARTA.filter((c) => (S.cat === 'Favoritos' ? FAVORITOS.includes(c.id) : c.cat === S.cat)))}</div>`;
    const papel = `<div class="impresora"><div class="imp-top">${mesita(n, mesaDe(n))}<div><h2>Mesa ${n}</h2><p class="menor">${mesaDe(n).pax || 2} personas · Ana</p></div></div><div class="ranura"></div><div class="papel recibo">${b.length ? `<ul class="lin precio">${b.map((i) => `<li><span class="paso"><button type="button" data-a="menos:${i.id}" aria-label="Quitar uno">−</button><b>${i.q}</b><button type="button" data-a="mas:${i.id}" aria-label="Agregar uno">+</button></span><span>${plat(i.id).n}</span><i>${q(plat(i.id).p * i.q)}</i></li>`).join('')}</ul><p class="recibo-t"><span>Total</span><strong>${q(tt)}</strong></p>` : '<p class="nada2">Toca un plato y se apunta aquí.</p>'}</div><footer>${btn('revisar', uds ? `Revisar pedido · ${uds}` : 'Revisar pedido', 'pri alto', b.length ? '' : 'disabled')}</footer></div>`;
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
      const reg = svg('-150 -196 300 232', E(0, 4, 130, 12, V('sombra'), 'n') + `<g class="gaveta" data-ab="${c.pagado ? 1 : 0}">${R(-112, -40, 224, 40, 6, V('madera2'))}${[0, 1, 2, 3].map((i) => R(-100 + i * 52, -33, 44, 14, 3, ['#8DB04F', '#D3592E', '#6F8FA6', '#E8A93C'][i], 't2')).join('')}</g>` + R(-122, -50, 244, 46, 8, V('madera')) + E(0, -27, 10, 7, V('oro'), 't3') + P('M-104 -50l18-64h172l18 64z', V('oro')) + [0, 1, 2].map((f) => [0, 1, 2, 3, 4].map((k) => E(-60 + k * 30 + (f - 1) * -2, -100 + f * 18, 9, 6, f === 1 && k === 4 ? V('terra') : '#FFFDF8', 't2')).join('')).join('') + R(-78, -190, 156, 78, 14, V('verde')) + R(-64, -178, 128, 44, 6, '#1D2B27', 't3') + `<text x="0" y="-146" text-anchor="middle" class="rot" font-size="25" fill="#FFD78A">${c.pagado ? '¡LISTO!' : q(c.total)}</text>` + T(0, -119, 13, c.pagado ? 'GRACIAS' : 'MESA ' + c.mesa, '#F3E2C5'));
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
    locales[k].pintar(S.plano, est, { nivel: S.nivel, nombre: 'Rincón 502', enFuego: k === 'editor' || S.vacio ? 0 : enCocina().length, listos: k === 'editor' || S.vacio ? 0 : listos().length, sel: k === 'vivo' ? S.sel : null });
  }
  const marco = $('#marco'), caja = $('#caja');
  function render() {
    const tel = S.marco === 'tel', scr = $('.cont', marco)?.scrollTop || 0, antes = marco.dataset.v;
    document.documentElement.dataset.tema = S.tema; marco.dataset.m = S.marco; marco.dataset.v = S.vista;
    const activa = S.vista === 'tomar' || S.vista === 'editor' ? 'mesas' : S.vista;
    const arr = tel ? [['campana', 'Avisos'], ['puntos', 'Más']] : [['luna', 'Tema'], ['campana', 'Avisos'], ['sonido', 'Sonido']];
    const tabs = `<nav class="tabs" aria-label="Pedidos">${[['ahora', 'Ahora'], ['mesas', 'Mesas'], ['cocina', 'Cocina']].map(([k, t]) => `<button type="button" data-a="ir:${k}" ${activa === k ? 'aria-current="page"' : ''}>${t}</button>`).join('')}<span class="esp"></span>${arr.map(([k, t]) => `<button type="button" class="tico" data-a="nada" aria-label="${t}">${ic(k, 20)}</button>`).join('')}</nav>`;
    const lat = [['reloj', 'Hoy'], ['bolsa', 'Pedidos'], ['lista', 'Menú'], ['gente', 'Clientes'], ['tienda', 'Negocio'], ['engrane', 'Ajustes']].map(([k, t], i) => `<span data-on="${i === 1 ? 1 : 0}">${ic(k, 20)}${t}</span>`).join('');
    const foto = `pedidos-restaurante-vivo/hoy-${S.vista}-${S.marco}.jpg`;
    const hoy = S.epoca === 'hoy';
    encajar(); // antes de dibujar: el local mide su espacio
    marco.innerHTML = hoy ? `<div class="hoy"><img src="${foto}" alt="Así está hoy" onerror="this.parentNode.innerHTML='<p class=nada2>Sin captura de esta pantalla.</p>'"></div>`
      : tel ? `${tabs}<main class="cont">${VISTAS[S.vista](true)}</main><nav class="abajo" aria-hidden="true">${[['reloj', 'Hoy'], ['bolsa', 'Pedidos'], ['mas', 'Tomar pedido'], ['lista', 'Menú'], ['puntos', 'Más']].map(([k, t], i) => `<span data-on="${i === 1 ? 1 : 0}" data-mas="${i === 2 ? 1 : 0}">${ic(k, 20)}${t}</span>`).join('')}</nav>`
        : `<aside class="lat" aria-hidden="true"><div class="casa"><i>R</i><b>Rincón 502</b></div>${lat}</aside><div class="der">${tabs}<main class="cont">${VISTAS[S.vista](false)}</main></div>`;
    if (!hoy) {
      marco.insertAdjacentHTML('beforeend', (tel && S.vista === 'mesas' && S.sel != null ? `<div class="velo" data-a="cerrar"></div><div class="hoja mesa-h">${cuentaMesa(S.sel, true)}</div>` : '') + hoja()
        + (S.aviso ? `<div class="llega" role="status"><svg viewBox="0 0 100 100" class="leo">${LEO.saluda}</svg><div class="papel"><b>Pedido nuevo</b><p>${S.aviso.quien} · ${q(total(S.aviso))}</p><div>${btn('aviso-ver', 'Ver pedido', 'pri')}</div></div></div>` : '')
        + (S.toast ? `<div class="toast" role="status"><span>${S.toast.t}</span>${S.toast.d ? btn('deshacer', 'Deshacer') : ''}</div>` : ''));
      const ph = $('[data-local]', marco); if (ph) { const h = local(ph.dataset.local); ph.replaceWith(h); pintarLocal(ph.dataset.local); }
      if (antes === S.vista) $('.cont', marco).scrollTop = scr;
    }
    document.querySelectorAll('[data-doc]').forEach((b) => { const [k, v] = b.dataset.doc.split(':'); b.setAttribute('aria-pressed', String(S[k]) === v); });
  }
  function encajar() {
    const w = S.marco === 'pc' ? 1280 : 390, h = S.marco === 'pc' ? 800 : 800, k = Math.min(1, caja.clientWidth / w);
    marco.style.width = w + 'px'; marco.style.height = h + 'px'; marco.style.transform = `scale(${k})`; caja.style.height = h * k + 'px'; marco.style.marginLeft = Math.max(0, (caja.clientWidth - w * k) / 2) + 'px';
  }

  /* ── Acciones ───────────────────────────────────────────── */
  let tt; const decir = (t, d) => { S.toast = { t, d }; clearTimeout(tt); tt = setTimeout(() => { S.toast = null; render(); }, 5000); };
  const ped = (n) => S.pedidos.find((o) => o.num === +n);
  const foto = () => JSON.stringify([S.pedidos, S.mesas, S.cerrados]);
  function act(a) {
    const [k, v, v2] = a.split(':');
    const atras = foto(), tel = S.marco === 'tel';
    if (k === 'nada') { return; }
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
  const llano = (t) => t.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '');
  document.addEventListener('input', (e) => { if (e.target.closest('.busca')) { const v = llano(e.target.value.trim()); if (v) $('.carta', marco).innerHTML = platos(CARTA.filter((c) => llano(c.n).includes(v))); else render(); } });
  addEventListener('resize', encajar);
  setInterval(() => { if (!S.hoja && !locales.editor?.arrastra && !['editor', 'tomar'].includes(S.vista)) render(); }, 30000);

  // Láminas del documento
  $('#leyenda').innerHTML = [['libre', 'Libre', 'Sillas metidas, mesa de madera.', {}], ['sentada', 'Sin pedir', 'Mantel azul y la carta en la mano.', { pax: 3 }], ['cocina', 'Falta servir', 'Mantel ámbar y platos vacíos.', { pax: 4 }], ['listo', 'Lista para llevar', 'Mantel verde, campana y camino desde la cocina.', { pax: 3 }], ['comiendo', 'Por cobrar', 'Mantel blanco y platos servidos.', { pax: 4 }], ['cuenta', 'Pidió la cuenta', 'Mantel negro. Falta cobrar.', { pax: 4 }], ['limpieza', 'Por limpiar', 'Platos sucios y sillas movidas.', {}]]
    .map(([e, t, d, op]) => `<li>${M.pieza('mesa', { n: 4, sillas: 4, estado: e, px: .8, caja: [-108, -116, 216, 196], ...op })}<b>${t}</b><span>${d}</span></li>`).join('');
  $('#leo-doc').innerHTML = LEO.saluda;
  const h = new URLSearchParams(location.hash.slice(1)); h.forEach((v, k) => { if (k in S) S[k] = v === 'true' ? true : /^\d+$/.test(v) ? +v : v; });
  window.maqueta = { S, act, render };
  (document.fonts?.ready || Promise.resolve()).then(render);
})();
