import { describe, expect, it } from 'vitest';
import {
  conOrigen,
  enFrase,
  esOrigen,
  fraseDeOrigen,
  listoElDe,
  tocaRecordar,
  ORIGENES,
  mensajeWhatsApp,
  partir,
  pieDeRecibo,
  pieReciboEncendido,
  resumenDeOrigenes,
  premioGratis,
  ACERCA_MAXIMO,
  aplicarEdicion,
  limpiarEncuadre,
  catalogoDePiezas,
  colorDe,
  COLORES_EXTRA,
  estiloInicial,
  estilosPosibles,
  hora12,
  horarioDelDia,
  leerEdiciones,
  listaDePlatillos,
  paraBuscar,
  tiposDePublicacion,
  piezaSugerida,
  puntosDelPlatillo,
  textoParaAcompanar,
  textosDeBolsa,
  textosDePieza,
  type DatosAtrae,
  type Pieza,
  type PlatilloAtrae,
} from './atrae-clientes';

const BASE: DatosAtrae = {
  restaurantName: 'Rincón 502',
  direccion: 'rincon502.distleogin.com',
  enlace: 'https://rincon502.distleogin.com',
  enLinea: true,
  llevar: true,
  domicilio: true,
  lealtad: {
    puntosPorMonto: 1,
    monto: 10,
    montoTexto: 'Q10',
    premio: { titulo: 'Horchata', puntos: 100 },
    bienvenida: 50,
    primerDoble: true,
  },
  platillos: [
    plato('pepian', 'Pepián de pollo', { foto: '/f/pepian.jpg', masPedido: true }),
    plato('hilachas', 'Hilachas', { foto: '/f/hilachas.jpg' }),
    plato('tamal', 'Tamal colorado'),
  ],
  premios: [
    { id: 'p1', titulo: 'Horchata', puntos: 100, foto: '/f/horchata.jpg' },
    { id: 'p2', titulo: 'Postre gratis', puntos: 250, foto: null },
  ],
  horario: {
    semana: { '1': [['11:00', '21:00']], '6': [['08:00', '13:30'], ['17:00', '22:00']] },
    excepciones: { '2026-12-24': [['10:00', '15:00']] },
    zona: 'America/Guatemala',
  },
};

function plato(id: string, nombre: string, x: Partial<PlatilloAtrae> = {}): PlatilloAtrae {
  return { id, nombre, precioTexto: 'Q48.00', foto: null, puntos: 4, masPedido: false, nuevo: false, ...x };
}

const lunes = new Date(2026, 11, 7);
const martes = new Date(2026, 11, 8);
const sabado = new Date(2026, 11, 12);
const claves = (d: DatosAtrae, f = martes) => catalogoDePiezas(d, f).map((p) => p.clave);
const pieza = (d: DatosAtrae, clave: string, f = lunes): Pieza => {
  const p = catalogoDePiezas(d, f).find((x) => x.clave === clave);
  if (!p) throw new Error(`no hay ${clave}`);
  return p;
};

const SIN_LEALTAD: DatosAtrae = { ...BASE, lealtad: null };

describe('la galería (D5: solo lo encendido)', () => {
  it('una por platillo con foto, una por premio, los avisos y al final los platillos sin foto', () => {
    expect(claves(BASE)).toEqual([
      'platillo:pepian', 'platillo:hilachas', 'premio:p1', 'premio:p2', 'bienvenida', 'sin-llamar', 'platillo:tamal',
    ]);
  });

  it('el horario sale el día que abre', () => {
    expect(claves(BASE, lunes)).toContain('horario');
    expect(claves(BASE, martes)).not.toContain('horario');
  });

  it('sin Lealtad, sin premio o sin pedidos en línea no hay piezas de puntos', () => {
    const sinPuntos = (d: DatosAtrae) => claves(d).filter((c) => c.startsWith('premio') || c === 'bienvenida');
    expect(sinPuntos(SIN_LEALTAD)).toEqual([]);
    expect(sinPuntos({ ...BASE, lealtad: { ...BASE.lealtad!, premio: null } })).toEqual([]);
    expect(sinPuntos({ ...BASE, enLinea: false })).toEqual([]);
  });

  it('bienvenida solo con regalo o con primer pedido doble', () => {
    const sinNada = { ...BASE, lealtad: { ...BASE.lealtad!, bienvenida: 0, primerDoble: false } };
    expect(claves(sinNada)).not.toContain('bienvenida');
  });

  it('nunca queda vacía', () => {
    expect(claves({ ...SIN_LEALTAD, platillos: [], premios: [], horario: null, enLinea: false })).toEqual(['sin-llamar']);
  });

  it('las claves no se repiten', () => {
    const c = claves(BASE, lunes);
    expect(new Set(c).size).toBe(c.length);
  });
});

describe('la sugerida de hoy', () => {
  it('lunes un premio y el fin de semana la bienvenida', () => {
    expect(piezaSugerida(catalogoDePiezas(BASE, lunes), lunes)?.tipo).toBe('premio');
    expect(piezaSugerida(catalogoDePiezas(BASE, sabado), sabado)?.tipo).toBe('bienvenida');
  });

  it('si la del día no vale, toma otra; nunca un platillo sin foto', () => {
    const d = { ...SIN_LEALTAD, horario: null, platillos: [plato('tamal', 'Tamal colorado')] };
    for (let i = 0; i < 7; i++) {
      const f = new Date(2026, 11, 7 + i);
      expect(piezaSugerida(catalogoDePiezas(d, f), f)?.clave).toBe('sin-llamar');
    }
  });

  it('rota entre los platillos de un día a otro', () => {
    const miercoles = new Date(2026, 11, 9), siguiente = new Date(2026, 11, 16);
    const a = piezaSugerida(catalogoDePiezas(BASE, miercoles), miercoles)?.clave;
    const b = piezaSugerida(catalogoDePiezas(BASE, siguiente), siguiente)?.clave;
    expect([a, b].sort()).toEqual(['platillo:hilachas', 'platillo:pepian']);
  });
});

describe('el horario', () => {
  it('en hora de aquí', () => {
    expect(hora12('11:00')).toBe('11 a. m.');
    expect(hora12('21:30')).toBe('9:30 p. m.');
    expect(hora12('00:00')).toBe('12 a. m.');
  });

  it('con dos tramos y con excepción', () => {
    expect(horarioDelDia(BASE.horario, sabado)).toBe('De 8 a. m. a 1:30 p. m. y de 5 p. m. a 10 p. m.');
    expect(horarioDelDia(BASE.horario, new Date(2026, 11, 24))).toBe('De 10 a. m. a 3 p. m.');
    expect(horarioDelDia(null, lunes)).toBeNull();
  });
});

describe('editar una pieza', () => {
  const t = textosDePieza(pieza(BASE, 'platillo:pepian'), BASE);

  it('un campo vacío vuelve al original; precio y puntos se pueden quitar', () => {
    const e = aplicarEdicion(t, { antetitulo: '  ', titulo: 'Pepián de la abuela', verPrecio: false, verPuntos: false });
    expect(e.antetitulo).toBe(t.antetitulo);
    expect(e.titulo).toBe('Pepián de la abuela');
    expect(e.precio).toBeUndefined();
    expect(e.insignia).toBeUndefined();
    expect(aplicarEdicion(t, undefined)).toBe(t);
  });

  it('sin foto solo cabe el color liso', () => {
    expect(estilosPosibles(false)).toEqual(['color']);
    expect(estiloInicial(pieza(BASE, 'platillo:pepian'), true)).toBe('foto');
    expect(estiloInicial(pieza(BASE, 'premio:p1'), true)).toBe('tarjeta');
    expect(estiloInicial(pieza(BASE, 'premio:p1'), false)).toBe('color');
  });

  it('el color 0 es el de la marca', () => {
    expect(colorDe(undefined, '#C2542F')).toBe('#C2542F');
    expect(colorDe({ color: 1 }, '#C2542F')).toBe(COLORES_EXTRA[0]);
    expect(colorDe({ color: 99 }, '#C2542F')).toBe('#C2542F');
  });

  it('lo que se guardó con un cartel que ya no se ofrece pasa al que lo reemplaza', () => {
    expect(leerEdiciones({ a: { formato: 'camioneta' }, b: { formato: 'recibo' }, c: { formato: 'periodico' }, d: { formato: 'loteria', frase: '¡Corre y se va!' }, e: { formato: 'servilleta' }, f: { formato: 'lucha' } })).toEqual({
      a: { formato: 'cruce' }, b: { formato: 'galeria' }, c: { formato: 'grito' }, d: { formato: 'galeria' },
      e: { formato: 'resena' }, f: { formato: 'cual' },
    });
  });

  it('el encuadre no se sale de sus límites y el de siempre no se guarda', () => {
    expect(limpiarEncuadre({ z: 9, x: -1, y: 0.4 })).toEqual({ z: ACERCA_MAXIMO, x: 0, y: 0.4 });
    expect(limpiarEncuadre({ z: 1, x: 0.5, y: 0.5 })).toBeUndefined();
    expect(limpiarEncuadre({ z: 1.5, x: NaN, y: 0.5 })).toBeUndefined();
    expect(leerEdiciones({ a: { encuadre: { z: 1.5, x: 0.2, y: 0.8 }, luz: false } })).toEqual({ a: { encuadre: { z: 1.5, x: 0.2, y: 0.8 }, luz: false } });
  });

  it('la frase que nombra un día o una comida no se guarda: otro día mentiría', () => {
    expect(leerEdiciones({ a: { formato: 'fechas', frases: { fechas: 'Mamá no cocina\nel 10 de mayo.', viernes: 'Sábado', yaesta: 'Ya está\nla cena', limon: 'Más limón' } } }))
      .toEqual({ a: { formato: 'fechas', frases: { limon: 'Más limón' } } });
    expect(leerEdiciones({ a: { formato: 'grito', frases: { grito: 'Ya es\nviernes.' } }, b: { formato: 'grito', frases: { grito: 'Hoy\nsí.' } } }))
      .toEqual({ a: { formato: 'grito' }, b: { formato: 'grito', frases: { grito: 'Hoy\nsí.' } } });
  });

  it('lo guardado en el aparato se limpia', () => {
    expect(leerEdiciones('basura')).toEqual({});
    expect(leerEdiciones({
      a: { formato: 'redondo', frases: { redondo: 'Se acaba\nrápido', inventado: 'x', mordida: 7 }, tonos: { redondo: 0, yaesta: 99, palabras: 'azul' }, otros: ['p2', 'p3'] },
      b: { formato: 'clasico' },
      c: { formato: 'inventado', frases: 7, tonos: [], encuadre: { z: 'mucho' }, luz: 'sí', otros: ['p2', 5] },
    })).toEqual({
      a: { formato: 'galeria', frases: { redondo: 'Se acaba\nrápido' }, tonos: { redondo: 0 }, otros: ['p2', 'p3'] },
      b: { formato: 'clasico' },
    });
    expect(leerEdiciones({
      'platillo:pepian': { titulo: 'x'.repeat(200), estilo: 'neón', color: 2, verPrecio: 'sí', fotoDe: 'hilachas' },
      vacia: { nada: 1 },
    })).toEqual({ 'platillo:pepian': { titulo: 'x'.repeat(90), color: 2, fotoDe: 'hilachas' } });
  });
});

describe('lo que dice cada pieza', () => {
  it('el premio usa el premio y la regla reales', () => {
    const t = textosDePieza(pieza(BASE, 'premio:p1'), BASE);
    expect(t.titulo).toBe('Horchata gratis con 100 puntos');
    expect(t.cuerpo).toBe('Cada Q10 que pides en nuestra carta en línea te da 1 punto.');
    expect(t.tarjeta).toEqual({ lleva: 70, meta: 100 });
  });

  it('no repite «gratis»', () => {
    expect(premioGratis('Postre gratis')).toBe('Postre gratis');
  });

  it('el platillo dice los modos encendidos y los puntos solo con Lealtad', () => {
    expect(textosDePieza(pieza(BASE, 'platillo:pepian'), { ...BASE, domicilio: false }).cuerpo).toBe('Pídelo sin llamar: para llevar.');
    expect(textosDePieza(pieza(BASE, 'platillo:pepian'), BASE).insignia).toBe('+4 puntos');
    expect(textosDePieza(pieza(SIN_LEALTAD, 'platillo:pepian'), SIN_LEALTAD).insignia).toBeUndefined();
    expect(textosDePieza(pieza(BASE, 'platillo:pepian'), { ...BASE, enLinea: false }).cuerpo).toBe('Míralo con foto en nuestra carta.');
  });

  it('la bienvenida sin regalo habla del primer pedido doble', () => {
    const doble = { ...BASE, lealtad: { ...BASE.lealtad!, bienvenida: 0 } };
    expect(textosDePieza(pieza(BASE, 'bienvenida'), BASE).titulo).toBe('50 puntos de regalo en tu primer pedido');
    expect(textosDePieza(pieza(doble, 'bienvenida'), doble).titulo).toBe('Tu primer pedido suma el doble de puntos');
  });

  it('sin pedidos en línea, «Pide sin llamar» invita a ver la carta', () => {
    expect(textosDePieza(pieza(BASE, 'sin-llamar'), { ...BASE, enLinea: false }).titulo).toBe('Nuestra carta, con fotos y precios');
  });
});

describe('textos para copiar', () => {
  it('el mensaje promete puntos solo si los hay', () => {
    expect(mensajeWhatsApp(BASE)).toContain('con 100 puntos te llevas horchata gratis');
    expect(mensajeWhatsApp(BASE)).toContain('te regalamos 50 puntos');
    expect(mensajeWhatsApp(SIN_LEALTAD)).not.toContain('puntos');
    expect(mensajeWhatsApp({ ...SIN_LEALTAD, enLinea: false })).toBe('¡Hola! Aquí está nuestra carta con fotos y precios: https://rincon502.distleogin.com?o=mensaje');
  });

  it('el mensaje no lleva firma de Leogin', () => {
    expect(mensajeWhatsApp(BASE).toLowerCase()).not.toContain('leogin ');
    expect(mensajeWhatsApp(BASE)).not.toContain('hecho con');
  });

  it('cada texto lleva el enlace con su origen', () => {
    for (const p of catalogoDePiezas(BASE, lunes)) expect(textoParaAcompanar(p, BASE)).toContain(`${BASE.enlace}?o=estado`);
  });

  it('las marcas con mayúsculas se respetan dentro de la frase', () => {
    expect(enFrase('Horchata gratis')).toBe('horchata gratis');
    expect(enFrase('Coca-Cola gratis')).toBe('Coca-Cola gratis');
    expect(enFrase('Alitas BBQ')).toBe('alitas BBQ');
    expect(enFrase('Doble Bacon')).toBe('Doble Bacon');
  });
});

describe('puntos de un platillo (misma regla que al acreditar)', () => {
  it('los propios mandan; si no, la regla general redondeada hacia abajo', () => {
    expect(puntosDelPlatillo(48, null, 1, 10)).toBe(4);
    expect(puntosDelPlatillo(48, 7, 1, 10)).toBe(7);
    expect(puntosDelPlatillo(9, null, 1, 10)).toBe(0);
    expect(puntosDelPlatillo(48, null, 1, 0)).toBe(0);
  });
});

describe('la tarjetita de la bolsa', () => {
  it('con premio promete los puntos reales', () => {
    expect(textosDeBolsa(BASE)).toEqual({
      titulo: 'Tu próximo pedido, directo con nosotros',
      cuerpo: 'Sin llamar y ganas puntos: con 100 puntos, horchata gratis.',
    });
  });

  it('sin premio no habla de puntos', () => {
    const t = textosDeBolsa(SIN_LEALTAD);
    expect(t.cuerpo).toBe('Sin llamar: pide a domicilio o para llevar desde tu teléfono.');
    expect(t.cuerpo).not.toMatch(/punto/);
  });

  it('solo para llevar lo dice así', () => {
    expect(textosDeBolsa({ ...SIN_LEALTAD, domicilio: false }).cuerpo).toBe('Sin llamar: pide para llevar desde tu teléfono.');
  });

  it('sin pedidos en línea no invita a pedir ni promete puntos', () => {
    const t = textosDeBolsa({ ...BASE, enLinea: false });
    expect(t.titulo).toBe('Nuestra carta, siempre a mano');
    expect(`${t.titulo} ${t.cuerpo}`).not.toMatch(/pide|punto/i);
  });
});

describe('el pie del recibo', () => {
  const PIE = {
    puntos: 13,
    cuenta: null,
    delPersonal: true,
    premio: { titulo: 'Horchata', puntos: 100 },
    enlace: 'https://rincon502.distleogin.com',
    direccion: 'rincon502.distleogin.com',
  };
  const todo = (p: ReturnType<typeof pieDeRecibo>) => [...p.titulo, ...p.detalle].join(' ');

  it('venta del personal sin cuenta: lo que habría ganado pidiendo en línea, con QR', () => {
    const p = pieDeRecibo(PIE);
    expect(p.titulo).toEqual(['Pidiendo en línea, esta compra', 'te habría dado 13 puntos']);
    expect(p.qr).toBe('https://rincon502.distleogin.com?o=ticket');
    expect(p.detalle).toEqual(['rincon502.distleogin.com', 'Con 100 puntos: horchata gratis']);
  });

  it('pedido en línea sin cuenta: no dice «pidiendo en línea», pide entrar con Google', () => {
    const p = pieDeRecibo({ ...PIE, delPersonal: false });
    expect(todo(p)).toMatch(/^Con tu cuenta de Google, este pedido te habría dado 13 puntos/);
  });

  it('sin cifra (sin conexión o compra chica) queda la invitación sola', () => {
    expect(pieDeRecibo({ ...PIE, puntos: null }).titulo).toEqual(['Pide en línea y junta puntos']);
    expect(pieDeRecibo({ ...PIE, puntos: 0 }).titulo).toEqual(['Pide en línea y junta puntos']);
  });

  it('cliente con cuenta: suma, lleva y cuánto le falta, sin QR', () => {
    const p = pieDeRecibo({ ...PIE, cuenta: { saldo: 81, yaSumado: false } });
    expect(p.titulo).toEqual(['Sumas 13 puntos · llevas 94']);
    expect(p.detalle[0]).toBe('Te faltan 6 para tu horchata');
    expect(p.qr).toBeNull();
  });

  it('si los puntos ya se acreditaron no los cuenta dos veces', () => {
    const p = pieDeRecibo({ ...PIE, cuenta: { saldo: 94, yaSumado: true } });
    expect(p.titulo).toEqual(['Sumas 13 puntos · llevas 94']);
  });

  it('cuando le alcanza, se lo dice', () => {
    const p = pieDeRecibo({ ...PIE, cuenta: { saldo: 95, yaSumado: false } });
    expect(p.detalle[0]).toBe('Ya te alcanza para tu horchata');
  });

  it('ningún renglón pasa de 32 columnas, ni con un premio de nombre largo', () => {
    const largo = { ...PIE, premio: { titulo: 'Combo familiar de pepián con tortillas y refresco', puntos: 1250 } };
    for (const d of [largo, { ...largo, delPersonal: false }, { ...largo, cuenta: { saldo: 3, yaSumado: false } }]) {
      const p = pieDeRecibo(d);
      for (const l of [...p.titulo, ...p.detalle]) expect(l.length).toBeLessThanOrEqual(32);
    }
  });

  it('partir no corta palabras', () => {
    expect(partir('uno dos tres', 7)).toEqual(['uno dos', 'tres']);
  });

  it('el interruptor llega encendido y solo lo apaga un «false» explícito', () => {
    expect(pieReciboEncendido(null)).toBe(true);
    expect(pieReciboEncendido({ loyalty: { enabled: true } })).toBe(true);
    expect(pieReciboEncendido({ loyalty: { enabled: true, pieRecibo: false } })).toBe(false);
  });
});

describe('el origen del pedido', () => {
  it('añade ?o= o &o= sin tocar lo demás', () => {
    expect(conOrigen('https://x.distleogin.com', 'estado')).toBe('https://x.distleogin.com?o=estado');
    expect(conOrigen('https://x.distleogin.com/m/x?mesa=3', 'bolsa')).toBe('https://x.distleogin.com/m/x?mesa=3&o=bolsa');
    expect(conOrigen('https://x.distleogin.com#carta', 'ticket')).toBe('https://x.distleogin.com?o=ticket#carta');
  });
  it('solo acepta las cuatro piezas', () => {
    for (const o of ORIGENES) expect(esOrigen(o)).toBe(true);
    expect(esOrigen('inventado')).toBe(false);
    expect(esOrigen(undefined)).toBe(false);
  });
  it('la cifra se dice solo cuando hay algo que contar', () => {
    expect(fraseDeOrigen('mensaje', 12, 30)).toBe('12 pedidos llegaron por tu mensaje en los últimos 30 días');
    expect(fraseDeOrigen('estado', 1, 30)).toBe('1 pedido llegó por tus estados y publicaciones en los últimos 30 días');
    expect(fraseDeOrigen('bolsa', 0, 30)).toBeNull();
  });
  it('en la computadora, los de una pestaña caben en un renglón', () => {
    expect(resumenDeOrigenes([{ origen: 'bolsa', pedidos: 13 }, { origen: 'ticket', pedidos: 10 }], 30)).toBe('13 pedidos por las tarjetitas y 10 por el recibo en 30 días');
    expect(resumenDeOrigenes([{ origen: 'bolsa', pedidos: 0 }, { origen: 'ticket', pedidos: 1 }], 30)).toBe('1 pedido por el recibo en 30 días');
    expect(resumenDeOrigenes([{ origen: 'estado', pedidos: 0 }], 30)).toBeNull();
  });
});

describe('el recordatorio de Hoy', () => {
  it('lee el día guardado y descarta lo que no es una fecha', () => {
    expect(listoElDe({ atrae: { listoEl: '2026-12-07' } })).toBe('2026-12-07');
    expect(listoElDe({ atrae: { listoEl: 'ayer' } })).toBeNull();
    expect(listoElDe({ loyalty: { pieRecibo: true } })).toBeNull();
    expect(listoElDe(null)).toBeNull();
  });
  it('toca salvo que hoy ya quedó listo', () => {
    expect(tocaRecordar(null, '2026-12-07')).toBe(true);
    expect(tocaRecordar('2026-12-06', '2026-12-07')).toBe(true);
    expect(tocaRecordar('2026-12-07', '2026-12-07')).toBe(false);
  });
});

describe('Redes en dos pasos (maqueta 2026-12-08 §3)', () => {
  const LUNES = new Date(2026, 11, 7, 10);
  it('un mosaico por tipo, en orden, con su cuenta', () => {
    const piezas = catalogoDePiezas(BASE, LUNES);
    const tipos = tiposDePublicacion(piezas, piezaSugerida(piezas, LUNES));
    expect(tipos.map((t) => t.tipo)).toEqual(['sin-llamar', 'platillo', 'premio', 'bienvenida', 'horario']);
    expect(tipos[0]).toMatchObject({ nombre: 'Pide en línea', detalle: 'Que todos se enteren' });
    expect(tipos[1].detalle).toBe('3 en tu carta');
    expect(tipos[2].detalle).toBe('2 premios');
  });
  it('la muestra es la sugerida cuando es de ese tipo', () => {
    const piezas = catalogoDePiezas(BASE, LUNES);
    const sug = piezas.find((p) => p.clave === 'premio:p2')!;
    expect(tiposDePublicacion(piezas, sug).find((t) => t.tipo === 'premio')?.muestra.clave).toBe('premio:p2');
  });
  it('sugerido, los más pedidos y el resto, sin repetir', () => {
    const platillos = [
      plato('a', 'A', { lugar: 1 }), plato('b', 'B', { lugar: 0 }), plato('c', 'C'), plato('d', 'D', { lugar: 2 }),
    ];
    const l = listaDePlatillos(platillos, 'b');
    expect(l.sugerido?.id).toBe('b');
    expect(l.masPedidos.map((p) => p.id)).toEqual(['a', 'd']);
    expect(l.resto.map((p) => p.id)).toEqual(['c']);
  });
  it('busca sin acentos ni mayúsculas', () => {
    expect(paraBuscar('  Piña ')).toBe('pina');
    const l = listaDePlatillos([plato('x', 'Licuado de piña'), plato('y', 'Pepián')], 'y', 'PINA');
    expect(l.sugerido).toBeNull();
    expect(l.resto.map((p) => p.id)).toEqual(['x']);
  });
});
