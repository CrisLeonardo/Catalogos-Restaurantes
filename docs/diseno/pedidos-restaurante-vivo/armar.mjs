// Junta la maqueta en UN solo archivo: node armar.mjs [ruta/a/playwright]
// Con Playwright deja además la primera pantalla ya dibujada, por si el visor no corre JavaScript.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const aqui = dirname(fileURLToPath(import.meta.url));
const lee = (f) => readFileSync(join(aqui, f), 'utf8');
const b64 = (f) => readFileSync(join(aqui, f)).toString('base64');
const sale = join(aqui, '..', 'MAQUETA_PEDIDOS_RESTAURANTE_VIVO_2026-12-22.html');
const hoy = Object.fromEntries(readdirSync(aqui).filter((f) => /^hoy-.*\.jpg$/.test(f)).map((f) => [f.slice(4, -4), 'data:image/jpeg;base64,' + b64(f)]));

let html = lee('fuente.html')
  .replace('<link rel="stylesheet" href="estilo.css">', () => `<style>\n${lee('estilo.css').replace(/url\((\w+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${b64(f)})`)}</style>`)
  .replace('<script src="plano.js"></script>', () => `<script>window.HOY=${JSON.stringify(hoy)}</script>\n<script>\n${lee('plano.js')}</script>`)
  .replace('<script src="app.js"></script>', () => `<script>\n${lee('app.js')}</script>`);

if (process.argv[2]) {
  const { chromium } = createRequire(import.meta.url)(resolve(process.argv[2]));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(pathToFileURL(join(aqui, 'fuente.html')).href); await p.waitForTimeout(700);
  const d = await p.evaluate(() => { const m = document.querySelector('#marco'); m.style.transform = ''; m.style.marginLeft = ''; return { marco: m.outerHTML, medida: document.querySelector('#medida').innerHTML }; });
  await b.close();
  html = html.replace('<div id="marco"></div>', () => d.marco).replace('<div id="medida"></div>', () => `<div id="medida">${d.medida}</div>`);
}
writeFileSync(sale, html);
console.log(Math.round(html.length / 1024) + ' KB', sale);
