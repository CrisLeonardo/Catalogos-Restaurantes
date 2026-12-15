import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/* Las grabaciones de los avisos (public/sonidos) se piden por URL desde
   sounds.ts y sonido-enviado.ts, se precargan en el Service Worker y el proxy
   las deja pasar. Si alguien renombra un archivo en un solo lugar, el aviso
   caería en silencio al respaldo sintetizado sin que nadie lo note: esta
   prueba lo hace ruidoso. */

const RAIZ = join(__dirname, '..', '..');
const ARCHIVOS = ['pedido-nuevo', 'llamar-mesero', 'cocina', 'pedido-enviado'];

const leer = (ruta: string) => readFileSync(join(RAIZ, ruta), 'utf8');

describe('grabaciones de los avisos', () => {
  it.each(ARCHIVOS)('%s.mp3 existe y no está vacío', (nombre) => {
    const ruta = join(RAIZ, 'public', 'sonidos', `${nombre}.mp3`);
    expect(existsSync(ruta)).toBe(true);
    expect(statSync(ruta).size).toBeGreaterThan(1000);
  });

  it.each(ARCHIVOS)('%s.mp3 se precarga en el Service Worker', (nombre) => {
    expect(leer('public/sw.js')).toContain(`'/sonidos/${nombre}.mp3'`);
  });

  it('sounds.ts y sonido-enviado.ts piden archivos que existen', () => {
    const codigo = leer('src/lib/sounds.ts') + leer('src/lib/sonido-enviado.ts');
    const pedidos = [...codigo.matchAll(/'\/sonidos\/([\w-]+\.mp3)'/g)].map((m) => m[1]);
    expect(pedidos.length).toBe(ARCHIVOS.length);
    for (const archivo of pedidos) {
      expect(existsSync(join(RAIZ, 'public', 'sonidos', archivo))).toBe(true);
    }
  });

  it('el proxy no toca /sonidos/ (si no, en el subdominio del panel daría 404)', () => {
    expect(leer('src/proxy.ts')).toMatch(/\(\?!_next\/static\|_next\/image\|ocr\/\|sonidos\//);
  });
});
