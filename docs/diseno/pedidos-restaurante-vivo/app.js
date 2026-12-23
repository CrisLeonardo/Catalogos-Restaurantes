/* Maqueta de Pedidos: Ahora, Mesas, Cocina, Tomar pedido, Cobrar y el editor del
   plano comparten los mismos pedidos. Nada se guarda. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const min = 60000, TARDE = 20, AVISO = 12;

  /* ── Datos de ejemplo ───────────────────────────────────── */
  const CARTA = [
    ['pepian', 'Pepián de pollo', 'Fuertes', 78, 'cocina'], ['kakik', 'Kak’ik de pavo', 'Fuertes', 92, 'cocina'], ['jocon', 'Jocón', 'Fuertes', 74, 'cocina'],
    ['hilachas', 'Hilachas', 'Fuertes', 72, 'cocina'], ['puyazo', 'Puyazo a la brasa', 'Fuertes', 128, 'cocina'], ['rellenos', 'Chiles rellenos', 'Entradas', 46, 'cocina'],
    ['guacamol', 'Guacamol con chicharrón', 'Entradas', 38, 'cocina'], ['garnachas', 'Garnachas', 'Entradas', 34, 'cocina'], ['rellenitos', 'Rellenitos', 'Postres', 28, 'cocina'],
    ['horchata', 'Horchata', 'Bebidas', 18, 'barra'], ['chan', 'Limonada con chan', 'Bebidas', 22, 'barra'], ['cafe', 'Café de olla', 'Bebidas', 16, 'barra'],
  ].map(([id, n, cat, p, est]) => ({ id, n, cat, p, est }));
  const FAV = ['pepian', 'puyazo', 'jocon', 'guacamol', 'garnachas', 'horchata', 'chan', 'rellenitos', 'cafe'];
  const plat = (id) => CARTA.find((c) => c.id === id);
  let nid = 0;
  const L = (id, q = 1, op = {}) => ({ k: ++nid, id, q, ...op });
  const ahora = () => Date.now();
  const plano0 = () => ({
    enabled: true, levels: [{ id: 's', name: 'Salón' }, { id: 't', name: 'Terraza' }],
    tables: [
      [1, .09, .47, 2, 's'], [2, .26, .47, 4, 's'], [3, .43, .47, 4, 's'], [4, .09, .70, 4, 's'], [5, .26, .70, 4, 's'], [6, .43, .70, 2, 's'],
      [7, .70, .47, 6, 's'], [8, .92, .47, 4, 's'], [9, .70, .70, 8, 's'], [10, .92, .70, 4, 's'], [11, .70, .92, 4, 's'], [12, .92, .92, 2, 's'],
      [13, .24, .32, 4, 't'], [14, .50, .32, 4, 't'], [15, .76, .32, 2, 't'], [16, .36, .64, 6, 't'], [17, .70, .64, 4, 't'],
    ].map(([n, x, y, seats, level]) => ({ n, x, y, seats, level, shape: 'circle' })),
    fixtures: [
      ['k', 'kitchen', .18, .15, .36, .22, 's'], ['b', 'bar', .56, .11, .32, .13, 's'], ['w', 'restroom', .91, .10, .16, .12, 's'], ['e', 'entrance', .42, .98, .16, .08, 's'],
      ['r', 'reception', .24, .92, .11, .07, 's'], ['c', 'cashier', .08, .92, .11, .07, 's'], ['p', 'wall', .555, .62, .012, .30, 's'], ['b2', 'bar', .06, .48, .10, .44, 't'],
    ].map(([id, kind, x, y, w, h, level]) => ({ id, kind, x, y, w, h, level })),
  });
  const pedidos0 = () => {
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
  };
  const mesas0 = () => ({ 1: { pax: 2 }, 2: { pax: 4 }, 4: { pax: 3 }, 5: { pax: 4, cuenta: 1 }, 7: { pax: 5 }, 8: { pax: 3, t0: ahora() - 4 * min }, 9: { pax: 7, llamada: 1 }, 10: { sucia: 1 }, 11: { reserva: '7:30' }, 14: { pax: 3 }, 16: { pax: 5 } });

  const S = {
    vista: 'mesas', marco: innerWidth < 760 ? 'tel' : 'pc', tema: 'claro', epoca: 'propuesta', filtro: 'todos', nivel: 's', sel: null, estacion: 'todas', resalta: null,
    lista: false, borrador: [], mesaPedido: 8, cat: 'Favoritos', hoja: null, cobro: null, toast: null, cerrados: 34, abierto: null, plano: plano0(), pedidos: pedidos0(), mesas: mesas0(), elegido: null, nueva: null, vacio: false,
  };

  /* ── Reglas ─────────────────────────────────────────────── */
  const q = (n, d = 2) => 'Q' + n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const total = (o) => o.items.reduce((s, i) => s + plat(i.id).p * i.q, 0) + (o.envio || 0);
  const mins = (t) => Math.max(0, Math.floor((ahora() - t) / min));
  const nivelDe = (m) => (m >= TARDE ? 'tarde' : m >= AVISO ? 'aviso' : 'bien');
  const vivosDe = (n) => S.pedidos.filter((o) => o.mesa === n && o.etapa !== 'cerrado');
  const platos = (o) => o.items.reduce((a, i) => a + i.q, 0);
  function mesaDe(n) {
    const m = S.mesas[n] || {}, os = vivosDe(n), tt = os.reduce((s, o) => s + total(o), 0), viejo = os.length ? Math.min(...os.map((o) => o.t0)) : m.t0, t = viejo ? mins(viejo) : null;
    const r = { n, pax: m.pax || 0, min: t, total: tt, pedidos: os, mesero: os[0]?.mesero, llamada: !!m.llamada };
    const pon = (estado, dice, tono, corto = '', pide = 0) => Object.assign(r, { estado, dice, tono, corto, pide });
    if (m.sucia) pon('sucia', 'Por limpiar', 'sucia', 'Limpiar');
    else if (os.some((o) => o.etapa === 'listo')) pon('listo', 'Comida lista', 'listo', 'Lista', 1);
    else if (os.some((o) => o.etapa === 'nuevo' || o.etapa === 'cocina')) pon('cocina', 'Falta servir', t >= TARDE ? 'tarde' : 'ocupada', `${t} min`, t >= TARDE);
    else if (os.length) m.cuenta ? pon('cuenta', 'Pide cuenta', 'cuenta', 'Cuenta', 1) : pon('comiendo', 'Comiendo', 'ocupada', `${t} min`);
    else if (m.pax) pon('sentada', 'Sin pedir', 'ocupada', `${t} min`);
    else if (m.reserva) pon('reserva', `Reserva ${m.reserva}`, 'reserva', m.reserva);
    else pon('libre', '', 'libre');
    if (m.llamada) Object.assign(r, { dice: 'Te llama', corto: 'Llama', tono: 'tarde', pide: 1 });
    return r;
  }
  const DICE = { libre: 'Libre', sentada: 'Sin pedir', cocina: 'Falta servir', listo: 'Comida lista', comiendo: 'Por cobrar', cuenta: 'Pidió la cuenta', sucia: 'Por limpiar', reserva: 'Reservada' };
  const enCocina = () => (S.vacio ? [] : S.pedidos.filter((o) => o.etapa === 'cocina').sort((a, b) => a.t0 - b.t0));
  const listos = () => (S.vacio ? [] : S.pedidos.filter((o) => o.etapa === 'listo').sort((a, b) => a.listo - b.listo));
  /** Lo que el salón le pide al mesero, en el orden en que conviene atenderlo. */
  function pendientes() {
    const out = [];
    S.plano.tables.forEach(({ n }) => {
      const m = mesaDe(n), o = m.pedidos.find((x) => x.etapa === 'listo');
      if (m.llamada) out.push([0, n, 'Te llama', 'Ya voy', 'atendi:' + n]);
      if (m.estado === 'listo') out.push([1, n, `Comida lista hace ${mins(o.listo)} min`, 'Servida', 'llevar:' + n]);
      if (m.estado === 'cuenta') out.push([2, n, `Pide la cuenta · ${q(m.total)}`, 'Cobrar', 'cobrar:' + n]);
      if (m.estado === 'sentada' && m.min >= 3) out.push([3, n, `${m.min} min sin pedir`, 'Tomar pedido', 'pedir:' + n]);
      if (m.estado === 'sucia') out.push([4, n, 'Por limpiar', 'Ya está', 'limpia:' + n]);
    });
    return S.vacio ? [] : out.sort((a, b) => a[0] - b[0]);
  }

  /* ── Piezas ─────────────────────────────────────────────── */
  const I = {
    mas: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 13l4.5 4.5L19 7', puntos: 'M6 12h.01M12 12h.01M18 12h.01', plano: 'M4 5h16v14H4zM4 11h7M11 5v14', lista: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    lupa: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l4.5 4.5', micro: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M6 11a6 6 0 0 0 12 0M12 17v4', luna: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z', campana: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
    reloj: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', bolsa: 'M6 8h12l1 12H5zM9 8a3 3 0 0 1 6 0', pedidos: 'M5 6h14M5 10h14M5 14h14M5 18h14', gente: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3.5 19c.5-3 2.7-4.500 5.500-4.500s5 1.500 5.500 4.500M16 11a2.500 2.500 0 1 0-1-4.800M17 14.500c2 .3 3.200 1.600 3.500 3.500', barras: 'M5 20V12M12 20V5M19 20V9',
    engrane: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400', volver: 'M15 5l-7 7 7 7', sonido: 'M5 10v4h3l4 4V6l-4 4zM16 9a4 4 0 0 1 0 6', basura: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', mesa: 'M4 9h16M6 9v9M18 9v9M8 9V6h8v3', moto: 'M6 18a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5M18 18a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5M8.500 15.500h7L13 8h3', persona: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M5 20c.8-3.500 3.500-5 7-5s6.200 1.500 7 5',
  };
  const ic = (k, s = 18) => `<svg class="ic ${k === 'puntos' ? 'pts' : ''}" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
  const btn = (a, txt, c = '', extra = '') => `<button type="button" data-a="${a}" class="b ${c}" ${extra}>${txt}</button>`;
  const chip = (a, on, t, n) => `<button type="button" class="chip" data-a="${a}" aria-pressed="${on}">${t}${n != null && n !== '' ? ` <span>${n}</span>` : ''}</button>`;
  const reloj = (m) => `<span class="reloj" data-n="${nivelDe(m)}">${m} min</span>`;
  const ICONO = { mesa: ['mesa', 'Comer en local'], recoger: ['bolsa', 'Para llevar'], domicilio: ['moto', 'A domicilio'] };
  const SIG = { nuevo: ['cocina', () => 'Enviar a cocina', 'pri'], cocina: ['listo', () => 'Marcar listo', ''], listo: ['fuera', (o) => (o.tipo === 'mesa' ? 'Servido en mesa' : o.tipo === 'recoger' ? 'Entregado' : 'Salió a entregar'), 'ok'] };
  const notas = (i) => (i.nota ? `<em>${i.nota}</em>` : '') + (i.alergia ? `<em class="alerta">Alergia: ${i.alergia}</em>` : '');

  /* ── AHORA ──────────────────────────────────────────────── */
  const deEtapa = (e) => (S.vacio ? [] : S.pedidos.filter((o) => o.etapa === e && (S.filtro === 'todos' || o.tipo === S.filtro)).sort((a, b) => a.t0 - b.t0));
  const lineas = (o) => `<ul class="lin">${o.items.map((i) => `<li><b>${i.q}×</b><span>${plat(i.id).n}${notas(i)}</span><i>${q(plat(i.id).p * i.q)}</i></li>`).join('')}</ul>`;
  const reparte = (o) => (o.tipo === 'domicilio' && o.etapa !== 'nuevo' ? `<button type="button" class="reparte" data-a="reparte:${o.num}"><span>Repartidor</span><b>${o.lleva || 'Sin asignar'}</b></button>` : '');
  function comanda(o) {
    const m = mins(o.t0), n = nivelDe(m), s = SIG[o.etapa], [ico, tipo] = ICONO[o.tipo];
    return `<article class="tk" id="p${o.num}" data-n="${n}"><div class="tk-c"><div><h3>${o.quien}</h3><p><span title="${tipo}">${ic(ico, 14)}</span>${[o.tipo === 'mesa' ? '' : tipo, o.mesero || (o.nota && 'Pidió por QR') || o.donde].filter(Boolean).join(' · ')} <u>${String(o.num).padStart(4, '0')}</u></p></div>${reloj(m)}</div><div class="edad" data-n="${n}"><i style="width:${Math.min(100, m / TARDE * 100)}%"></i></div>
      <div class="tk-b">${lineas(o)}${reparte(o)}<div class="tk-t"><span>${o.pagado ? '<mark>Pagado</mark>' : 'Total'}</span><strong>${q(total(o))}</strong></div><footer>${btn('avanzar:' + o.num, s[1](o), s[2] + ' g')}${btn('nada', ic('puntos'), 'ico', 'aria-label="Más acciones"')}</footer></div></article>`;
  }
  function fila(o) {
    const m = mins(o.t0), s = SIG[o.etapa], ab = S.abierto === o.num;
    return `<article class="tk fila" id="p${o.num}" data-n="${nivelDe(m)}"><div class="f1"><button type="button" class="f-t" data-a="abrir:${o.num}" aria-expanded="${ab}"><b>${o.quien}</b><small>${platos(o)} platillos · ${q(total(o))}</small>${reloj(m)}</button>${btn('avanzar:' + o.num, s[1](o), s[2])}</div>${ab ? `<div class="tk-b">${lineas(o)}${reparte(o)}</div>` : ''}</article>`;
  }
  function vistaAhora(tel) {
    const et = [['nuevo', 'Nuevos'], ['cocina', 'En cocina'], ['listo', 'Listos']], orden = tel ? [et[2], et[0], et[1]] : et;
    const cuenta = (t) => (S.vacio ? '' : S.pedidos.filter((o) => ['nuevo', 'cocina', 'listo'].includes(o.etapa) && (t === 'todos' || o.tipo === t)).length);
    const barra = `<div class="fila-m"><div class="chips">${[['todos', 'Todos'], ['mesa', 'Comer en local'], ['recoger', 'Para llevar'], ['domicilio', 'A domicilio']].map(([k, t]) => chip('filtro:' + k, S.filtro === k, t, cuenta(k))).join('')}</div>${tel ? '' : `<button type="button" class="sutil" data-a="nada">${S.cerrados} cerrados hoy</button>`}</div>`;
    if (!et.some(([e]) => deEtapa(e).length)) return barra + `<div class="nada"><h3>Todo al día</h3><p>No hay pedidos en curso. El próximo aparece aquí con su sonido.</p></div>`;
    return barra + `<div class="cols">${orden.map(([e, t]) => { const c = deEtapa(e); return `<section class="col"><header><h2>${t}</h2><b class="n" data-e="${e}">${c.length}</b>${e === 'nuevo' && c.length > 1 ? btn('lote', `Enviar los ${c.length}`, 'chico') : ''}</header>${c.map(tel ? fila : comanda).join('') || '<p class="hueco">Nada por ahora</p>'}</section>`; }).join('')}</div>${tel ? `<button type="button" class="sutil" data-a="nada">${S.cerrados} cerrados hoy</button>` : ''}`;
  }

  /* ── MESAS ──────────────────────────────────────────────── */
  const ocupadas = (id) => { const t = S.plano.tables.filter((x) => x.level === id); return `${S.vacio ? 0 : t.filter((x) => (S.mesas[x.n] || {}).pax).length}/${t.length}`; };
  const niveles = () => S.plano.levels.map((l) => chip('nivel:' + l.id, S.nivel === l.id, l.name, S.vista === 'editor' ? '' : ocupadas(l.id))).join('');
  const sinCobrar = () => (S.vacio ? 0 : S.plano.tables.reduce((s, t) => s + mesaDe(t.n).total, 0));
  function pide(lista) {
    if (!lista.length) return '<p class="calma">Nadie te espera.</p>';
    return `<ul class="pide">${lista.map(([k, n, t, b, a], i) => `<li><button type="button" class="p-n" data-a="mesa:${n}" aria-label="Ver mesa ${n}">${n}</button><button type="button" class="p-t" data-a="mesa:${n}"><b>Mesa ${n}</b><span data-k="${k}">${t}</span></button>${btn(a, b, i ? '' : 'pri')}</li>`).join('')}</ul>`;
  }
  const HAZ = (m) => ({ libre: ['sentar', 'Sentar aquí'], reserva: ['sentar', 'Ya llegaron'], sentada: ['pedir', 'Tomar pedido'], cocina: ['pedir', 'Agregar algo'], listo: ['llevar', 'Servido en mesa'], comiendo: ['cobrar', 'Cobrar ' + q(m.total)], cuenta: ['cobrar', 'Cobrar ' + q(m.total)], sucia: ['limpia', 'Ya está limpia'] }[m.estado]);
  function cuentaMesa(n) {
    const m = mesaDe(n), t = S.plano.tables.find((x) => x.n === n), h = HAZ(m), items = m.pedidos.flatMap((o) => o.items);
    const sub = [DICE[m.estado], m.pax ? `${m.pax} personas` : `${t.seats} sillas`, m.min != null && `${m.min} min`, m.mesero].filter(Boolean).join(' · ');
    return `<div class="cta"><header><div><h2>Mesa ${n}</h2><p>${sub}</p></div>${btn('cerrar', ic('x'), 'ico', 'aria-label="Cerrar"')}</header>${m.llamada ? `<div class="aviso"><span>Te está llamando</span>${btn('atendi:' + n, 'Ya la atendí')}</div>` : ''}
      ${items.length ? `<ul class="lin">${items.map((i) => `<li><b>${i.q}×</b><span>${plat(i.id).n}${notas(i)}</span><i>${q(plat(i.id).p * i.q)}</i></li>`).join('')}</ul><div class="tk-t"><span>Total</span><strong>${q(m.total)}</strong></div>` : '<p class="calma">Todavía no hay nada en la cuenta.</p>'}
      <footer>${btn(h[0] + ':' + n, h[1], (h[0] === 'llevar' ? 'ok' : 'pri') + ' g')}${['comiendo', 'cuenta', 'listo'].includes(m.estado) ? btn('pedir:' + n, 'Agregar algo', 'g') : ''}</footer></div>`;
  }
  function listaMesas() {
    const peso = { listo: 0, cuenta: 1, cocina: 2, sentada: 3, comiendo: 4, sucia: 5, reserva: 6, libre: 7 };
    return `<ul class="tabla">${S.plano.tables.filter((t) => t.level === S.nivel).map((t) => [t, mesaDe(t.n)]).sort((a, b) => (a[1].llamada ? -1 : peso[a[1].estado]) - (b[1].llamada ? -1 : peso[b[1].estado]) || a[0].n - b[0].n).map(([t, m]) => `<li><button type="button" data-a="mesa:${t.n}" aria-current="${S.sel === t.n}"><b class="p-n">${t.n}</b><span><b>${m.llamada ? 'Te llama' : DICE[m.estado]}</b><small>${[m.mesero, m.pax ? `${m.pax} personas` : `${t.seats} sillas`, m.min != null && `${m.min} min`].filter(Boolean).join(' · ')}</small></span><i>${m.total ? q(m.total) : ''}</i></button></li>`).join('')}</ul>`;
  }
  function vistaMesas(tel) {
    const pend = pendientes(), cuerpo = S.lista ? listaMesas() : '<div class="host" data-local="mesas"></div>';
    const ver = `<div class="seg" role="group" aria-label="Cómo ver el salón"><button type="button" data-a="lista:0" aria-pressed="${!S.lista}">${ic('plano')}<span>Plano</span></button><button type="button" data-a="lista:1" aria-pressed="${!!S.lista}">${ic('lista')}<span>Lista</span></button></div>`;
    const barra = `<div class="fila-m"><div class="chips">${niveles()}</div>${ver}${tel ? '' : btn('ir:editor', 'Acomodar', '')}</div>`;
    if (tel) return barra + (pend.length ? `<div class="tira">${pide(pend)}</div>` : '') + cuerpo + (S.sel ? `<div class="velo" data-a="cerrar"></div><div class="hoja">${cuentaMesa(S.sel)}</div>` : '');
    return barra + `<div class="salon">${cuerpo}<aside class="lado">${S.sel ? cuentaMesa(S.sel) : `<div class="cta"><header><h2>Te necesitan</h2>${pend.length ? `<b class="n">${pend.length}</b>` : ''}</header>${pide(pend)}<div class="tk-t"><span>Sin cobrar</span><strong>${q(sinCobrar())}</strong></div></div>`}</aside></div>`;
  }

  /* ── COCINA ─────────────────────────────────────────────── */
  const deEst = (i) => S.estacion === 'todas' || plat(i.id).est === S.estacion;
  function vistaCocina(tel) {
    const os = enCocina().filter((o) => o.items.some(deEst)), ls = listos(), suma = {};
    os.forEach((o) => o.items.filter((i) => !i.ok && deEst(i)).forEach((i) => { suma[i.id] = (suma[i.id] || 0) + i.q; }));
    const cu = (e) => enCocina().filter((o) => o.items.some((i) => !i.ok && (e === 'todas' || plat(i.id).est === e))).length || '';
    const porHacer = Object.entries(suma).sort((a, b) => b[1] - a[1]);
    const barra = `<div class="fila-m"><div class="chips">${[['todas', 'Todo'], ['cocina', 'Cocina'], ['barra', 'Barra']].map(([k, t]) => chip('estacion:' + k, S.estacion === k, t, cu(k))).join('')}</div>${btn('nada', ic('puntos'), 'ico', 'aria-label="Más opciones"')}</div>`;
    const suman = porHacer.length ? `<div class="suman"><b>Por hacer</b><div>${porHacer.map(([id, n]) => `<button type="button" data-a="resalta:${id}" aria-pressed="${S.resalta === id}"><strong>${n}</strong>${plat(id).n}</button>`).join('')}</div></div>` : '';
    const salir = ls.length && tel ? `<div class="tira"><ul class="pide">${ls.map((o) => `<li><div class="p-t"><b>${o.quien}</b><span data-k="1">Lista hace ${mins(o.listo)} min</span></div>${btn('avanzar:' + o.num, 'Confirmar salida', 'ok')}</li>`).join('')}</ul></div>` : ls.length ? `<section class="salir"><h2>Por salir <b class="n" data-e="listo">${ls.length}</b></h2>${ls.map((o) => `<div class="sale"><div><b>${o.quien}</b><small>Lista hace ${mins(o.listo)} min</small></div>${btn('avanzar:' + o.num, 'Confirmar salida', 'ok')}</div>`).join('')}</section>` : '';
    const kds = os.map((o) => { const m = mins(o.t0), its = o.items.filter(deEst), hay = S.resalta && its.some((i) => i.id === S.resalta && !i.ok); return `<article class="kds" data-n="${nivelDe(m)}" ${S.resalta ? `data-r="${hay ? 1 : 0}"` : ''}><header><div><h3>${o.quien}</h3><p>${[o.tipo === 'mesa' ? '' : ICONO[o.tipo][1], o.mesero, String(o.num).padStart(4, '0')].filter(Boolean).join(' · ')}</p></div><strong>${m}<small>min</small></strong></header><ul>${its.map((i) => `<li data-r="${S.resalta === i.id ? 1 : 0}"><button type="button" data-a="plato:${o.num}:${i.k}" aria-pressed="${!!i.ok}"><span class="caja">${i.ok ? ic('check', 18) : ''}</span><b>${i.q}</b><span>${plat(i.id).n}${notas(i)}</span></button></li>`).join('')}</ul><footer>${btn('kds:' + o.num, 'Marcar todo listo', 'pri g')}</footer></article>`; }).join('');
    return barra + (tel ? salir + suman : suman) + (os.length || ls.length ? `<div class="linea"><div class="kdss">${kds || '<p class="hueco">Nada por preparar</p>'}</div>${tel ? '' : salir}</div>` : '<div class="nada"><h3>Cocina al día</h3><p>Lo nuevo aparece aquí con su sonido.</p></div>');
  }

  /* ── TOMAR PEDIDO ───────────────────────────────────────── */
  const tarjetas = (l) => l.map((p, i) => { const n = S.borrador.filter((x) => x.id === p.id).reduce((a, x) => a + x.q, 0); return `<button type="button" class="plato" data-a="mas:${p.id}" data-on="${n ? 1 : 0}"><b>${p.n}</b><span>${q(p.p)}</span>${n ? `<i>${n}</i>` : S.marco === 'pc' && i < 9 ? `<kbd>${i + 1}</kbd>` : ''}</button>`; }).join('');
  const deCat = () => (S.cat === 'Favoritos' ? FAV.map(plat) : CARTA.filter((c) => c.cat === S.cat));
  const totB = () => S.borrador.reduce((s, i) => s + plat(i.id).p * i.q, 0), nB = () => S.borrador.reduce((s, i) => s + i.q, 0);
  const pasos = () => `<ul class="pasos">${S.borrador.map((i) => `<li><div>${btn('menos:' + i.id, '−', 'paso', `aria-label="Quitar ${plat(i.id).n}"`)}<b>${i.q}</b>${btn('mas:' + i.id, '+', 'paso', `aria-label="Agregar ${plat(i.id).n}"`)}</div><span>${plat(i.id).n}<button type="button" data-a="nada">Agregar nota</button></span><i>${q(plat(i.id).p * i.q)}</i></li>`).join('')}</ul>`;
  const nomPed = () => ({ recoger: 'Para llevar', domicilio: 'A domicilio' }[S.mesaPedido] || `Mesa ${S.mesaPedido}`);
  function vistaTomar(tel) {
    const m = +S.mesaPedido ? mesaDe(S.mesaPedido) : null, quien = [m ? (m.pax ? `${m.pax} personas` : 'Nueva') : 'Se cobra al entregar', 'Ana'].join(' · ');
    const barra = `<div class="fila-m">${btn('ir:mesas', ic('volver') + (tel ? '' : 'Mesas'), tel ? 'ico' : '', 'aria-label="Volver a Mesas"')}<label class="busca">${ic('lupa')}<input type="search" placeholder="Buscar platillo" aria-label="Buscar platillo"></label>${btn('nada', ic('micro'), 'ico', 'aria-label="Dictar"')}</div>`;
    const cats = `<div class="chips cats">${['Favoritos', 'Fuertes', 'Entradas', 'Postres', 'Bebidas'].map((c) => chip('cat:' + c, S.cat === c, c)).join('')}</div>`;
    const carta = `<div class="carta">${tarjetas(deCat())}</div>`;
    if (tel) return `<div class="para"><b>${nomPed()}</b><span>${quien}</span></div>` + barra + cats + carta + (nB() ? `<div class="pie">${btn('revisar', `<span>Revisar pedido · ${nB()}</span><span>${q(totB())}</span>`, 'pri g')}</div>` : '');
    return `<div class="salon tomar"><div>${barra}${cats}${carta}</div><aside class="lado"><div class="cta"><header><div><h2>${nomPed()}</h2><p>${quien}</p></div></header>${nB() ? pasos() : '<p class="calma">Toca un platillo y aparece aquí.</p>'}<div class="tk-t"><span>Total</span><strong>${q(totB())}</strong></div><footer>${btn('revisar', nB() ? `Revisar pedido · ${nB()}` : 'Revisar pedido', 'pri g', nB() ? '' : 'disabled')}</footer></div></aside></div>`;
  }

  /* ── EDITOR ─────────────────────────────────────────────── */
  const PIEZAS = [['m2', 'Mesa de 2'], ['m4', 'Mesa de 4'], ['m6', 'Mesa de 6'], ['kitchen', 'Cocina'], ['bar', 'Barra'], ['reception', 'Recepción'], ['cashier', 'Caja'], ['restroom', 'Baños'], ['entrance', 'Entrada'], ['wall', 'Muro']];
  function vistaEditor(tel) {
    const el = S.elegido, m = el && S.plano.tables.find((t) => 'm' + t.n === el), f = el && S.plano.fixtures.find((x) => x.id === el);
    const sobre = m || f ? `<div class="mando"><b>${m ? `Mesa ${m.n}` : PIEZAS.find(([k]) => k === f.kind)[1]}</b>${m ? `<div class="mm">${btn('sillas:-1', '−', 'paso', 'aria-label="Menos sillas"')}<span>${m.seats} sillas</span>${btn('sillas:1', '+', 'paso', 'aria-label="Más sillas"')}</div>` : f.kind === 'entrance' ? '' : `<div class="mm">${btn('ancho:-1', '−', 'paso', 'aria-label="Más chico"')}<span>Tamaño</span>${btn('ancho:1', '+', 'paso', 'aria-label="Más grande"')}</div>`}${btn('quitar', ic('basura') + (tel ? '' : 'Quitar'), '', 'aria-label="Quitar"')}</div>` : '';
    const barra = `<div class="fila-m"><div class="chips">${niveles()}</div>${btn('acomodar', 'Alinear', '')}${btn('ir:mesas', 'Listo', 'pri')}</div>`;
    const tray = `<div class="bandeja">${PIEZAS.map(([k, t]) => `<button type="button" data-a="poner:${k}">${Plano.muestra(k)}<span>${t}</span></button>`).join('')}</div>`;
    return barra + `<div class="taller">${tray}<div class="lienzo"><div class="host" data-local="editor"></div><div class="base">${sobre || '<p>Toca una pieza para agregarla. Arrástrala y las paredes la siguen.</p>'}</div></div></div>`;
  }

  /* ── Hojas ──────────────────────────────────────────────── */
  function hoja() {
    if (S.hoja === 'quien') return `<div class="velo" data-a="cerrar"></div><div class="hoja centro" role="dialog" aria-modal="true" aria-label="¿Para quién es?"><div class="cta"><header><div><h2>¿Para quién es?</h2></div>${btn('cerrar', ic('x'), 'ico', 'aria-label="Cerrar"')}</header><div class="dos-b">${btn('pedir:recoger', ic('bolsa') + 'Para llevar', 'g')}${btn('pedir:domicilio', ic('moto') + 'A domicilio', 'g')}</div>${S.plano.levels.map((l) => `<p class="etq">${l.name}</p><div class="nums">${S.plano.tables.filter((t) => t.level === l.id).sort((a, b) => a.n - b.n).map((t) => `<button type="button" data-a="pedir:${t.n}" data-on="${mesaDe(t.n).pax ? 1 : 0}" aria-label="Mesa ${t.n}, ${mesaDe(t.n).pax ? 'ocupada' : 'libre'}">${t.n}</button>`).join('')}</div>`).join('')}</div></div>`;
    if (S.hoja === 'revisar') return `<div class="velo" data-a="cerrar"></div><div class="hoja centro" role="dialog" aria-modal="true" aria-label="Revisar pedido"><div class="cta"><header><div><h2>${nomPed()}</h2><p>Así sale a cocina</p></div>${btn('cerrar', ic('x'), 'ico', 'aria-label="Cerrar"')}</header>${pasos()}<div class="tk-t"><span>Total</span><strong>${q(totB())}</strong></div><footer>${btn('enviar', 'Enviar a cocina', 'pri g')}${btn('cerrar', 'Seguir apuntando', 'g')}</footer></div></div>`;
    if (S.hoja === 'cobro') {
      const c = S.cobro, billetes = [...new Set([c.total, Math.ceil(c.total / 50) * 50, Math.ceil(c.total / 100) * 100, Math.ceil(c.total / 200) * 200])].sort((a, b) => a - b).slice(0, 4), vuelto = c.recibe - c.total;
      if (c.pagado) return `<div class="velo"></div><div class="hoja centro" role="dialog" aria-modal="true" aria-label="Cobrado"><div class="cta listo-c"><span class="ok-c">${ic('check', 26)}</span><h2>Mesa ${c.mesa} cobrada</h2>${c.vuelto > 0 ? `<p>Entrega de vuelto</p><strong class="gr">${q(c.vuelto)}</strong>` : `<p>${q(c.total)} con ${c.metodo.toLowerCase()}</p>`}<footer>${btn('fincobro', 'Listo', 'pri g')}${btn('nada', 'Imprimir recibo', 'g')}</footer></div></div>`;
      return `<div class="velo" data-a="cerrar"></div><div class="hoja centro" role="dialog" aria-modal="true" aria-label="Cobrar"><div class="cta"><header><div><h2>Cobrar mesa ${c.mesa}</h2></div>${btn('cerrar', ic('x'), 'ico', 'aria-label="Cerrar"')}</header><strong class="gr">${q(c.total)}</strong><div class="seg an" role="group" aria-label="Forma de pago">${['Efectivo', 'Tarjeta', 'Transferencia'].map((t) => `<button type="button" data-a="metodo:${t}" aria-pressed="${c.metodo === t}">${t}</button>`).join('')}</div>${c.metodo === 'Efectivo' ? `<p class="etq">¿Con cuánto paga?</p><div class="bill">${billetes.map((b, i) => btn('recibe:' + b, i ? q(b, 0) : 'Exacto', '', `aria-pressed="${c.recibe === b}"`)).join('')}</div><div class="tk-t vuelto"><span>Vuelto</span><strong>${c.recibe ? q(vuelto) : '–'}</strong></div>` : ''}<footer>${btn('pagar', `Cobrar ${q(c.total)}`, 'pri g', c.metodo === 'Efectivo' && !c.recibe ? 'disabled' : '')}${btn('nada', 'Dividir cuenta', 'g')}</footer></div></div>`;
    }
    return '';
  }

  /* ── Armazón: el del panel de hoy ───────────────────────── */
  const NAV = [['reloj', 'Hoy'], ['pedidos', 'Pedidos'], ['bolsa', 'Menú'], ['gente', 'Clientes'], ['barras', 'Negocio'], ['engrane', 'Ajustes']];
  const marco = $('#marco'), caja = $('#caja');
  function pintarLocal(cual, mueve) {
    const h = $(`[data-local=${cual}]`, marco); if (!h) return;
    const tel = S.marco === 'tel', ed = cual === 'editor';
    const libre = () => ({ tono: 'libre', dice: '', corto: '' });
    const op = { plano: S.plano, nivel: S.nivel, girar: tel, corto: tel, editor: ed, sel: S.sel, elegido: S.elegido, nueva: S.nueva, listos: ed ? 0 : listos().length, estado: ed || S.vacio ? libre : mesaDe };
    h._B = pintarLocal.B; const r = mueve ? Plano.animar(h, op) : (cancelAnimationFrame(h._raf), Plano.dibujar(h, op)); if (r) pintarLocal.B = r.B; else setTimeout(() => { pintarLocal.B = h._B; }, 300);
    pintarLocal.op = op;
  }
  function render() {
    const tel = S.marco === 'tel', raiz = document.documentElement; raiz.dataset.tema = S.tema; marco.dataset.m = S.marco; marco.dataset.v = S.vista; marco.dataset.hoy = S.epoca === 'hoy' ? 1 : 0;
    const antes = $('.main', marco)?.scrollTop || 0, misma = render.v === S.vista + S.marco; render.v = S.vista + S.marco;
    if (S.epoca === 'hoy') {
      const v = `${S.vista}-${S.marco}`; marco.innerHTML = `<img class="captura" src="${(window.HOY || {})[v] || `hoy-${v}.jpg`}" alt="Así se ve hoy">`;
    } else {
      const v = { ahora: vistaAhora, mesas: vistaMesas, cocina: vistaCocina, tomar: vistaTomar, editor: vistaEditor }[S.vista](tel), en = ['tomar', 'editor'].includes(S.vista) ? 'mesas' : S.vista;
      const n = { ahora: S.vacio ? '' : ['nuevo', 'cocina', 'listo'].reduce((s, e) => s + S.pedidos.filter((o) => o.etapa === e).length, 0), mesas: pendientes().length || '', cocina: enCocina().length || '' };
      const tabs = `<nav class="tabs" aria-label="Pedidos">${[['ahora', 'Ahora'], ['mesas', 'Mesas'], ['cocina', 'Cocina']].map(([k, t]) => `<button type="button" data-a="ir:${k}" ${en === k ? 'aria-current="page"' : ''}>${t}${n[k] ? `<span>${n[k]}</span>` : ''}</button>`).join('')}</nav>`;
      marco.innerHTML = (tel ? `<header class="top">${tabs}${btn('nada', ic('campana'), 'ico', 'aria-label="Avisos"')}${btn('nada', ic('puntos'), 'ico', 'aria-label="Más"')}</header>`
        : `<aside class="side"><div class="marca"><b>R</b><div><strong>Rincón 502</strong><small>Panel</small></div></div><div class="buscar">${ic('lupa', 16)}Buscar<kbd>Ctrl K</kbd></div>${NAV.map(([i, t]) => `<span class="nv" ${t === 'Pedidos' ? 'aria-current="page"' : ''}>${ic(i)}${t}</span>`).join('')}<div class="yo">${ic('persona')}<b>Administrador</b></div></aside><header class="top"><h1>Pedidos</h1>${tabs}<span class="esp"></span>${btn('nada', ic('sonido'), 'ico', 'aria-label="Sonido"')}${btn('tema', ic('luna'), 'ico', 'aria-label="Día o noche"')}${btn('nada', ic('campana'), 'ico', 'aria-label="Avisos"')}${['tomar', 'cocina'].includes(S.vista) ? '' : btn('pedir:' + (S.sel || ''), ic('mas') + 'Tomar pedido', 'pri')}</header>`)
        + `<main class="main">${v}</main>` + (tel ? `<nav class="abajo">${[['reloj', 'Hoy'], ['pedidos', 'Pedidos'], null, ['bolsa', 'Menú'], ['puntos', 'Más']].map((x) => (x ? `<span ${x[1] === 'Pedidos' ? 'aria-current="page"' : ''}>${ic(x[0], 20)}${x[1]}</span>` : `<button type="button" class="fab" data-a="pedir:${S.sel || ''}" aria-label="Tomar pedido"><i>${ic('mas', 24)}</i>Tomar pedido</button>`)).join('')}</nav>` : '')
        + hoja() + (S.toast ? `<div class="toast" role="status"><span>${S.toast.t}</span>${S.toast.d ? btn('deshacer', 'Deshacer') : ''}</div>` : '');
      encajar(); if (misma) $('.main', marco).scrollTop = antes;
      pintarLocal(S.vista === 'editor' ? 'editor' : 'mesas', S.vista === 'editor');
    }
    $$('[data-doc]').forEach((b) => { const [k, v] = b.dataset.doc.split(':'); b.setAttribute('aria-pressed', String(S[k]) === v); });
    encajar();
  }
  function encajar() {
    const w = S.marco === 'pc' ? 1280 : 390, h = 800, k = Math.min(1, caja.clientWidth / w);
    marco.style.width = w + 'px'; marco.style.height = h + 'px'; caja.classList.add('viva'); marco.style.transform = `scale(${k})`; caja.style.height = h * k + 'px'; marco.style.marginLeft = Math.max(0, (caja.clientWidth - w * k) / 2) + 'px';
  }

  /* ── Acciones ───────────────────────────────────────────── */
  let tt; const decir = (t, d) => { S.toast = { t, d }; clearTimeout(tt); tt = setTimeout(() => { S.toast = null; render(); }, 5000); };
  const ped = (n) => S.pedidos.find((o) => o.num === +n);
  const foto = () => JSON.stringify([S.pedidos, S.mesas, S.cerrados]);
  function act(a) {
    const [k, v, v2] = a.split(':'), atras = foto(), tel = S.marco === 'tel'; S.nueva = null;
    if (k === 'nada') return;
    if (k === 'tema') S.tema = S.tema === 'claro' ? 'oscuro' : 'claro';
    if (k === 'ir') { S.vista = v; S.sel = null; S.hoja = null; S.elegido = null; }
    if (k === 'filtro') S.filtro = v;
    if (k === 'nivel') { S.nivel = v; S.sel = null; S.elegido = null; pintarLocal.B = null; }
    if (k === 'lista') S.lista = v === '1';
    if (k === 'estacion') { S.estacion = v; S.resalta = null; }
    if (k === 'resalta') S.resalta = S.resalta === v ? null : v;
    if (k === 'cat') S.cat = v;
    if (k === 'abrir') S.abierto = S.abierto === +v ? null : +v;
    if (k === 'mesa') { S.nivel = S.plano.tables.find((x) => x.n === +v).level; S.sel = S.sel === +v && !tel ? null : +v; }
    if (k === 'cerrar') { S.hoja = null; if (S.vista === 'mesas') S.sel = null; }
    if (k === 'avanzar' || k === 'kds' || k === 'llevar') {
      const o = k === 'llevar' ? vivosDe(+v).find((x) => x.etapa === 'listo') : ped(v); if (!o) return;
      const s = SIG[o.etapa][0];
      if (s === 'cocina') { o.etapa = 'cocina'; decir(`${o.quien} va a cocina`, atras); }
      else if (s === 'listo') { o.etapa = 'listo'; o.listo = ahora(); o.items.forEach((i) => { i.ok = 1; }); decir(`${o.quien}: pedido listo`, atras); }
      else if (o.tipo === 'mesa') { o.etapa = 'servido'; decir(`${o.quien} servida`, atras); } else { o.etapa = 'cerrado'; S.cerrados++; decir(o.tipo === 'recoger' ? 'Entregado' : 'Va en camino', atras); }
    }
    if (k === 'reparte') { const o = ped(v), R3 = ['Kevin', 'Josué', undefined]; o.lleva = R3[(R3.indexOf(o.lleva) + 1) % 3]; }
    if (k === 'lote') { const nn = S.pedidos.filter((o) => o.etapa === 'nuevo'); nn.forEach((o) => { o.etapa = 'cocina'; }); decir(`${nn.length} pedidos van a cocina`, atras); }
    if (k === 'plato') { const i = ped(v).items.find((x) => x.k === +v2); i.ok = i.ok ? 0 : 1; }
    if (k === 'atendi') { delete S.mesas[v].llamada; decir(`Mesa ${v} atendida`, atras); }
    if (k === 'sentar') { S.mesas[v] = { pax: Math.min(4, S.plano.tables.find((t) => t.n === +v).seats), t0: ahora() }; decir(`Mesa ${v} ocupada`, atras); }
    if (k === 'limpia') { delete S.mesas[v]; S.sel = null; decir(`Mesa ${v} libre`, atras); }
    if (k === 'pedir' && !v) S.hoja = 'quien';
    if (k === 'pedir' && v) { S.hoja = null; S.mesaPedido = +v || v; S.borrador = []; S.vista = 'tomar'; S.sel = null; S.cat = 'Favoritos'; }
    if (k === 'mas') { const i = S.borrador.find((x) => x.id === v); if (i) i.q++; else S.borrador.push(L(v)); }
    if (k === 'menos') { const i = S.borrador.find((x) => x.id === v); if (--i.q <= 0) S.borrador = S.borrador.filter((x) => x !== i); if (!S.borrador.length) S.hoja = null; }
    if (k === 'revisar') S.hoja = 'revisar';
    if (k === 'enviar') {
      const n = S.mesaPedido, enMesa = +n > 0; if (enMesa) S.mesas[n] = { pax: 2, ...S.mesas[n] }; S.pedidos.push({ num: Math.max(...S.pedidos.map((o) => o.num)) + 1, tipo: enMesa ? 'mesa' : n, mesa: enMesa ? n : null, quien: enMesa ? 'Mesa ' + n : 'Mostrador', mesero: 'Ana', etapa: 'cocina', t0: ahora(), items: S.borrador });
      S.borrador = []; S.hoja = null; S.vista = enMesa ? 'mesas' : 'ahora'; if (enMesa) S.nivel = S.plano.tables.find((t) => t.n === n).level; decir(`${enMesa ? 'Mesa ' + n : 'El pedido'} va a cocina`, atras);
    }
    if (k === 'cobrar') { S.cobro = { mesa: +v, total: mesaDe(+v).total, metodo: 'Efectivo', recibe: 0 }; S.hoja = 'cobro'; }
    if (k === 'metodo') S.cobro.metodo = v;
    if (k === 'recibe') S.cobro.recibe = +v;
    if (k === 'pagar') { S.cobro.vuelto = S.cobro.metodo === 'Efectivo' ? S.cobro.recibe - S.cobro.total : 0; S.cobro.pagado = 1; vivosDe(S.cobro.mesa).forEach((o) => { o.etapa = 'cerrado'; S.cerrados++; }); S.mesas[S.cobro.mesa] = { sucia: 1 }; }
    if (k === 'fincobro') { S.hoja = null; S.sel = null; }
    if (k === 'deshacer') { if (S.toast?.d) [S.pedidos, S.mesas, S.cerrados] = JSON.parse(S.toast.d); S.toast = null; }
    if (k === 'poner') agregar(v);
    if (k === 'acomodar') { alinear(); S.elegido = null; }
    if (k === 'quitar') { const p = S.plano; p.tables = p.tables.filter((t) => 'm' + t.n !== S.elegido); p.fixtures = p.fixtures.filter((f) => f.id !== S.elegido); S.elegido = null; }
    if (k === 'sillas') { const m = S.plano.tables.find((t) => 'm' + t.n === S.elegido); m.seats = Math.max(2, Math.min(8, m.seats + +v)); }
    if (k === 'ancho') { const f = S.plano.fixtures.find((x) => x.id === S.elegido), e = 1 + .12 * +v; if (f.kind === 'wall') { if (f.w > f.h) f.w *= e; else f.h *= e; } else { f.w = Math.max(.08, Math.min(.6, f.w * e)); f.h = Math.max(.06, Math.min(.5, f.h * (1 + .07 * +v))); } }
    render();
  }

  /* ── Editor: poner, alinear y arrastrar ─────────────────── */
  const TAM = { kitchen: [.34, .22], bar: [.30, .13], reception: [.11, .07], cashier: [.11, .07], restroom: [.16, .12], entrance: [.12, .08], wall: [.24, .014] };
  const LUGAR = { kitchen: [.18, .13], bar: [.56, .10], reception: [.24, .92], cashier: [.08, .92], restroom: [.91, .09], entrance: [.42, .98], wall: [.5, .58] };
  function agregar(k) {
    const p = S.plano, lib = (x, y) => p.tables.every((t) => t.level !== S.nivel || Math.hypot((t.x - x) * 1.2, t.y - y) > .19) && p.fixtures.every((f) => f.level !== S.nivel || Math.abs(f.x - x) > f.w / 2 + .075 || Math.abs(f.y - y) > f.h / 2 + .10);
    if (/^m/.test(k)) {
      const n = Math.max(0, ...p.tables.map((t) => t.n)) + 1; let en = null;
      busca: for (const y of [.47, .70, .92, .24, .12]) for (const x of [.09, .26, .43, .60, .76, .92]) if (lib(x, y)) { en = [x, y]; break busca; }
      // Sin fila libre: el punto con más aire alrededor.
      if (!en) { let m = -1; for (let y = .1; y < .95; y += .03) for (let x = .06; x < .95; x += .03) { const d = Math.min(1, ...p.tables.filter((t) => t.level === S.nivel).map((t) => Math.hypot((t.x - x) * 1.1, t.y - y) - .07), ...p.fixtures.filter((f) => f.level === S.nivel).map((f) => Math.hypot(Math.max(0, Math.abs(f.x - x) - f.w / 2) * 1.1, Math.max(0, Math.abs(f.y - y) - f.h / 2)))); if (d > m) { m = d; en = [x, y]; } } }
      p.tables.push({ n, x: en[0], y: en[1], seats: +k[1], level: S.nivel, shape: 'circle' }); S.nueva = S.elegido = 'm' + n; return;
    }
    const [w, h] = TAM[k], id = k[0] + Date.now().toString(36), [x, y] = LUGAR[k], ya = p.fixtures.filter((f) => f.kind === k && f.level === S.nivel).length;
    p.fixtures.push({ id, kind: k, x: Math.min(.9, x + ya * .12), y, w, h, level: S.nivel }); S.nueva = S.elegido = id;
  }
  function alinear() {
    const ts = S.plano.tables.filter((t) => t.level === S.nivel), junta = (eje, tol) => { const o = [...ts].sort((a, b) => a[eje] - b[eje]); let g = []; const fin = () => { const m = g.reduce((s, t) => s + t[eje], 0) / g.length; g.forEach((t) => { t[eje] = Math.round(m * 100) / 100; }); }; o.forEach((t) => { if (g.length && t[eje] - g[0][eje] > tol) { fin(); g = []; } g.push(t); }); if (g.length) fin(); };
    junta('x', .07); junta('y', .09);
  }
  let arr = null;
  marco.addEventListener('pointerdown', (e) => {
    const g = e.target.closest('[data-local=editor] [data-id]'), l = e.target.closest('[data-local=editor]'); if (!l) return;
    if (!g) { if (S.elegido) { S.elegido = null; render(); } return; }
    const id = g.dataset.id, o = S.plano.tables.find((t) => 'm' + t.n === id) || S.plano.fixtures.find((f) => f.id === id), s = $('svg', l), m = s.getScreenCTM().inverse(), pt = (ev) => { const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m); return S.marco === 'tel' ? [p.y / Plano.W, 1 - p.x / l._H] : [p.x / Plano.W, p.y / l._H]; };
    const [x, y] = pt(e); arr = { o, pt, dx: o.x - x, dy: o.y - y, movio: 0 }; S.elegido = id; S.nueva = null; e.preventDefault();
    const mv = (ev) => { const [a, b] = pt(ev); arr.movio = 1; o.x = Math.max(.05, Math.min(.95, a + arr.dx)); o.y = Math.max(.06, Math.min(.98, b + arr.dy)); pintarLocal('editor', true); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); arr = null; render(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); pintarLocal('editor', true);
  });
  let rodando = 0;
  function pelicula() {
    const turno = ++rodando, fin = plano0(); Object.assign(S, { vista: 'editor', nivel: 's', elegido: null, epoca: 'propuesta', hoja: null, sel: null });
    S.plano = { ...fin, tables: fin.tables.filter((t) => t.level !== 's'), fixtures: fin.fixtures.filter((f) => f.level !== 's') }; pintarLocal.B = null; render();
    const t = fin.tables.filter((x) => x.level === 's'), f = (id) => fin.fixtures.find((x) => x.id === id);
    const orden = [t[1], t[2], f('e'), t[4], t[5], f('k'), t[0], t[3], f('c'), f('r'), f('b'), t[6], f('p'), t[8], t[7], t[9], f('w'), t[10], t[11]];
    const paso = (i) => { if (turno !== rodando) return; if (S.vista !== 'editor') { S.plano = plano0(); return; } if (i >= orden.length) return; const o = orden[i]; (o.kind ? S.plano.fixtures : S.plano.tables).push(o); S.nueva = o.kind ? o.id : 'm' + o.n; pintarLocal('editor', true); setTimeout(() => paso(i + 1), 480); };
    setTimeout(() => paso(0), 400);
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]'), b = e.target.closest('[data-doc]'), g = e.target.closest('[data-demo]');
    if (a && !a.disabled) return act(a.dataset.a);
    if (b) { const [k, v] = b.dataset.doc.split(':'); S[k] = v; if (k === 'vista') { S.sel = null; S.hoja = null; S.elegido = null; } pintarLocal.B = null; render(); }
    if (g) {
      const d = g.dataset.demo;
      if (d === 'pedido') { S.pedidos.push({ num: Math.max(...S.pedidos.map((x) => x.num)) + 1, tipo: 'domicilio', quien: 'Rosa Aldana', donde: 'Barrio El Centro', etapa: 'nuevo', t0: ahora(), items: [L('pepian', 2), L('horchata', 2)], envio: 15 }); S.vacio = false; S.epoca = 'propuesta'; S.vista = 'ahora'; decir('Pedido nuevo de Rosa Aldana'); }
      if (d === 'vacio') { S.vacio = !S.vacio; S.epoca = 'propuesta'; }
      if (d === 'reinicia') Object.assign(S, { plano: plano0(), pedidos: pedidos0(), mesas: mesas0(), cerrados: 34, sel: null, hoja: null, toast: null, borrador: [], vacio: false, elegido: null, epoca: 'propuesta' });
      if (d === 'dibuja') { marco.scrollIntoView({ block: 'center', behavior: 'smooth' }); return pelicula(); }
      render();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (S.hoja || S.sel != null)) return act('cerrar');
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('.p-mesa[data-a]')) { e.preventDefault(); return act(e.target.closest('.p-mesa').dataset.a); }
    if (S.vista === 'tomar' && !S.hoja && /^[1-9]$/.test(e.key) && !e.target.closest('input')) { const p = $$('.plato', marco)[+e.key - 1]; if (p) act(p.dataset.a); }
  });
  const llano = (t) => t.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '');
  document.addEventListener('input', (e) => { if (e.target.closest('.busca')) { const v = llano(e.target.value.trim()), l = v ? CARTA.filter((c) => llano(c.n).includes(v)) : deCat(); $('.carta', marco).innerHTML = tarjetas(l) || '<p class="hueco">No hay platillos con ese nombre</p>'; } });
  addEventListener('resize', encajar);
  setInterval(() => { if (!S.hoja && !arr && !['editor', 'tomar'].includes(S.vista)) render(); }, 30000);

  $('#medida').innerHTML = [['Ahora', 563, 201], ['Mesas', 273, 149], ['Cocina', 267, 203]].map(([t, a, b]) => `<div><b>${t}</b><span style="--n:${a}">Hoy ${a}</span><span style="--n:${b}">Propuesta ${b}</span></div>`).join('');
  new URLSearchParams(location.hash.slice(1)).forEach((v, k) => { if (k in S) S[k] = v === 'true' ? true : /^\d+$/.test(v) ? +v : v; });
  window.maqueta = { S, act, render };
  (document.fonts?.ready || Promise.resolve()).then(render);
})();
