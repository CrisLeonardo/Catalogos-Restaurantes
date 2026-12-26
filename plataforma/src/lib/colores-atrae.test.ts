import { describe, expect, it } from 'vitest';
import { coloresDe, contrasteEntre, cuantosColores, elQueLeVa, muestraDe, type Colores, type ConColor } from './colores-atrae';
import { TIPOS_DE_PLATILLO } from './frases-atrae';

const TODOS: ConColor[] = ['redondo', 'yaesta', 'palabras', 'mordida', 'mitades', 'cual', 'limon', 'postre', 'viernes', 'horno', 'resena', 'quedan', 'hora', 'suma', 'etiqueta', 'hola', 'letrero', 'llamada'];
const FOTO = { tono: 20, luz: 110 };
const MARCAS = ['#C2542F', '#FFD23F', '#1F6F5C', '#000000', '#FFFFFF', '#7FD0F5', '#8E2C48', '#808080', '#00FF00', '#0000FF'];

/** Lo que se escribe sobre cada color tiene que leerse en el sol, en un teléfono barato. */
function legible(id: ConColor, p: Colores, de: string) {
  expect(contrasteEntre(p.tinta, p.fondo), `${de} tinta`).toBeGreaterThanOrEqual(4.5);
  expect(contrasteEntre(p.enFranja, p.franja), `${de} franja`).toBeGreaterThanOrEqual(4.5);
  // En «La mordida» y «La hora del antojo» el acento es la etiqueta del precio, con letra blanca; en los demás se escribe con él, en grande.
  if (id === 'mordida' || id === 'hora') expect(contrasteEntre('#FFFFFF', p.acento), `${de} etiqueta`).toBeGreaterThanOrEqual(4.5);
  else expect(contrasteEntre(p.acento, p.fondo), `${de} acento`).toBeGreaterThanOrEqual(3);
}

describe('los colores de los carteles', () => {
  it('todos los que trae cada uno se leen', () => {
    for (const id of TODOS) for (let tono = 1; tono <= cuantosColores(id); tono++) legible(id, coloresDe(id, { tono, foto: FOTO }), `${id} ${tono}`);
  });

  it('con el color de cualquier marca también', () => {
    for (const id of TODOS) for (const marca of MARCAS) legible(id, coloresDe(id, { tono: 0, marca, foto: FOTO }), `${id} ${marca}`);
  });

  it('la etiqueta, el letrero y la burbuja saltan del fondo con cualquier marca', () => {
    for (const id of ['etiqueta', 'letrero', 'llamada'] as const) for (const marca of MARCAS) {
      const p = coloresDe(id, { tono: 0, marca, foto: FOTO });
      expect(contrasteEntre(p.franja, p.fondo), `${id} ${marca}`).toBeGreaterThanOrEqual(1.2);
    }
  });

  it('una marca que no es un color cae en el que le va a la foto', () => {
    const suyo = coloresDe('redondo', { foto: FOTO });
    expect(coloresDe('redondo', { tono: 0, marca: 'rojo', foto: FOTO })).toEqual(suyo);
    expect(coloresDe('redondo', { tono: 0, foto: FOTO })).toEqual(suyo);
    expect(coloresDe('redondo', { tono: 99, foto: FOTO })).toEqual(suyo);
  });

  it('siempre escoge uno que existe, sea cual sea la foto y el platillo', () => {
    for (const id of TODOS) for (const tipo of TIPOS_DE_PLATILLO) for (let tono = 0; tono < 360; tono += 15) for (const deNoche of [false, true]) {
      const n = elQueLeVa(id, { tono, luz: 90 }, tipo, deNoche);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(cuantosColores(id));
    }
  });

  it('en el editor cada opción se distingue de las demás', () => {
    for (const id of TODOS) {
      const m = Array.from({ length: cuantosColores(id) }, (_, i) => muestraDe(id, i + 1));
      expect(new Set(m).size).toBe(m.length);
    }
  });
});
