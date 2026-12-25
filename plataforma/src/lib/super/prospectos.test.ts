import { describe, expect, it } from 'vitest';
import type { Cliente } from './clientes';
import { armarProspecto, caminoDeVenta, cuandoToca, esFijo, leerProspectos, repartir, visitaPorHacer, type Prospecto } from './prospectos';

const HOY = '2026-12-24'; // jueves
const fila = (p: Record<string, unknown> = {}) => ({
  id: 'p1', nombre: 'Café La Esquina', tipo: 'Cafetería', lugar: 'Jutiapa', direccion: null, contacto: null, telefono: '5555-1234',
  usa: null, etapa: 'contactar', sigue: null, volver_el: null, notas: null, muestra_id: null, prospecto_visitas: [], ...p,
});
const cliente = (p: Partial<Cliente>) => ({ id: 'r1', slug: 'cafe', etapa: 'muestra', platillos: 0, mensualidad: 0, pruebaDias: null, ...p }) as Cliente;
const armar = (f: Record<string, unknown> = {}, ...cs: Cliente[]) => armarProspecto(fila(f), new Map(cs.map((c) => [c.id, c])), (x) => `https://${x}.test`);

describe('un prospecto', () => {
  it('a un teléfono fijo no se le ofrece WhatsApp', () => {
    expect(esFijo('7844 1234')).toBe(true);
    expect(esFijo('+502 2222-3333')).toBe(true);
    expect(esFijo('5555-1234')).toBe(false);
    expect(armar({ telefono: '7844 1234' }).whatsapp).toBeNull();
    expect(armar().whatsapp).toBe('50255551234');
    expect(armar({ telefono: null }).whatsapp).toBeNull();
  });

  it('su carta no está lista hasta que tiene platillos, y entonces pasa sola', () => {
    expect(armar({ muestra_id: 'r1' }, cliente({ platillos: 0 }))).toMatchObject({ etapa: 'contactar', muestra: { vacia: true } });
    expect(armar({ muestra_id: 'r1' }, cliente({ platillos: 12 }))).toMatchObject({ etapa: 'carta', muestra: { vacia: false, url: 'https://cafe.test' } });
    // Ya visitado o descartado no retrocede por tener carta.
    expect(armar({ etapa: 'visitado', muestra_id: 'r1' }, cliente({ platillos: 12 })).etapa).toBe('visitado');
    expect(armar({ muestra_id: 'borrada' }).muestra).toBeNull();
  });

  it('las visitas salen de la más nueva a la más vieja', () => {
    const v = (id: string, creada_en: string) => ({ id, resultado: 'interesa', nota: null, creada_en });
    expect(armar({ prospecto_visitas: [v('a', '2026-12-01T00:00:00Z'), v('b', '2026-12-20T00:00:00Z')] }).visitas.map((x) => x.id)).toEqual(['b', 'a']);
  });
});

describe('a quién toca ir a ver', () => {
  const p = (id: string, volverEl: string | null, etapa: Prospecto['etapa'] = 'carta') => ({ ...armar(), id, volverEl, etapa });

  it('primero lo que tiene fecha, lo más viejo arriba', () => {
    const { conFecha, sinFecha } = repartir([p('a', null), p('b', '2026-12-30'), p('c', '2026-12-20'), p('d', null)]);
    expect(conFecha.map((x) => x.id)).toEqual(['c', 'b']);
    expect(sinFecha.map((x) => x.id)).toEqual(['a', 'd']);
  });

  it('dice el día como se habla', () => {
    expect(cuandoToca('2026-12-24', HOY)).toBe('Hoy');
    expect(cuandoToca('2026-12-25', HOY)).toBe('Mañana');
    expect(cuandoToca('2026-12-28', HOY)).toBe('Lunes 28 dic');
    expect(cuandoToca('2026-12-20', HOY)).toBe('Era el 20 dic');
  });

  it('a Hoy sube lo de hoy y lo atrasado, y avisa lo de los próximos siete días', () => {
    expect(visitaPorHacer(p('a', '2026-12-20'), HOY)).toBe('ahora');
    expect(visitaPorHacer(p('a', HOY), HOY)).toBe('ahora');
    expect(visitaPorHacer(p('a', '2026-12-31'), HOY)).toBe('semana');
    expect(visitaPorHacer(p('a', '2027-01-01'), HOY)).toBeNull();
    expect(visitaPorHacer(p('a', null), HOY)).toBeNull();
    expect(visitaPorHacer(p('a', HOY, 'no'), HOY)).toBeNull();
  });

  it('la franja va de por contactar a los que pagan, sin contar muestras', () => {
    const pasos = caminoDeVenta(
      [p('a', null, 'contactar'), p('b', '2026-12-30'), p('c', null), p('d', null, 'no')],
      [cliente({}), cliente({ etapa: 'prueba', pruebaDias: 3 }), cliente({ etapa: 'paga', mensualidad: 149 }), cliente({ etapa: 'paga', mensualidad: 299 })],
    );
    expect(pasos.map((x) => [x.titulo, x.n, x.detalle])).toEqual([
      ['Por contactar', 1, 'Sin fecha todavía'], ['Carta lista', 2, '1 con fecha'], ['Visitados', 0, ''],
      ['En prueba', 1, '1 termina en 7 días'], ['Pagan', 2, 'Q448 al mes'],
    ]);
  });
});

describe('leer el Excel de prospección', () => {
  const titulos = ['#', 'Prioridad', 'Negocio', 'Pueblo', 'Tipo', 'Teléfono', 'WhatsApp', 'Dirección', 'Estado', 'Próximo paso', 'Fecha próximo paso', 'Enlace carta demo', 'Notas'];
  const hojas = [
    [['Cómo usar este libro'], ['Llena una fila por negocio']],
    [
      titulos,
      [1, 'A', 'Café La Esquina', 'Jutiapa', 'Cafetería', '5555 1234', 'Abrir chat', '4a Calle', 'Carta lista', 'Enviar carta', '', 'https://cafe-la-esquina.distleogin.com', ''],
      [2, 'B', 'Pupusería Ana', 'El Progreso', 'Pupusería', '', '', '', 'Por preparar carta', 'Armar su carta demo', '', '', 'Sin teléfono en Maps'],
      [3, 'B', 'Comedor Luz', 'El Progreso', '', '', '', '', 'Respondió', 'Visitarlo', '29/12/2026', '', ''],
      [4, 'C', 'pupusería ana', 'El Progreso', '', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', '', '', '', '', ''],
    ],
  ];

  it('encuentra la hoja con la lista y salta las repetidas y las vacías', () => {
    const filas = leerProspectos(hojas)!;
    expect(filas.map((f) => f.nombre)).toEqual(['Café La Esquina', 'Pupusería Ana', 'Comedor Luz']);
    expect(filas[0]).toMatchObject({ lugar: 'Jutiapa', tipo: 'Cafetería', telefono: '5555 1234', direccion: '4a Calle', etapa: 'carta', carta: 'cafe-la-esquina', sigue: null, orden: 1 });
    expect(filas[1]).toMatchObject({ etapa: 'contactar', telefono: null, notas: 'Sin teléfono en Maps', carta: null });
    expect(filas[2]).toMatchObject({ etapa: 'visitado', sigue: 'Visitarlo', volver_el: '2026-12-29' });
  });

  it('sin una columna con el nombre no inventa nada', () => {
    expect(leerProspectos([[['Fecha', 'Monto'], ['2026-12-01', 5]]])).toBeNull();
    expect(leerProspectos([])).toBeNull();
  });
});
