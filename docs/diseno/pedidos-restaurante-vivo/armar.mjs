// Junta la maqueta en UN solo archivo: node armar.mjs [ruta/a/playwright]
// Con Playwright deja además la primera pantalla ya dibujada, por si el visor no corre JavaScript.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const aqui = dirname(fileURLToPath(import.meta.url));
const lee = (f) => readFileSync(join(aqui, f), 'utf8');
const sale = join(aqui, '..', 'MAQUETA_PEDIDOS_RESTAURANTE_VIVO_2026-12-22.html');

let html = lee('fuente.html')
  .replace(/<link rel="stylesheet" href="(?!https)([^"]+)">/g, (_, f) => `<style>\n${lee(f)}</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${lee(f)}</script>`);
const hoy = Object.fromEntries(readdirSync(aqui).filter((f) => /^hoy-.*\.jpg$/.test(f))
  .map((f) => [f.slice(4, -4), 'data:image/jpeg;base64,' + readFileSync(join(aqui, f)).toString('base64')]));

if (process.argv[2]) {
  const { chromium } = createRequire(import.meta.url)(resolve(process.argv[2]));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(pathToFileURL(join(aqui, 'fuente.html')).href); await p.waitForTimeout(1200);
  const d = await p.evaluate(() => {
    const m = document.querySelector('#marco'); m.style.transform = ''; m.style.marginLeft = '';
    return { marco: m.outerHTML, leyenda: document.querySelector('#leyenda').innerHTML, medida: document.querySelector('#medida').innerHTML, leo: document.querySelector('#leo-doc').innerHTML, defs: document.querySelector('#damero').closest('svg').outerHTML };
  });
  await b.close();
  html = html.replace('<div id="marco"></div>', () => d.marco).replace('id="leyenda"></ul>', () => `id="leyenda">${d.leyenda}</ul>`)
    .replace('id="medida"></div>', () => `id="medida">${d.medida}</div>`).replace('id="leo-doc" aria-hidden="true"></svg>', () => `id="leo-doc" aria-hidden="true">${d.leo}</svg>`)
    .replace('<body>', () => '<body>\n' + d.defs);
}
html = html.replace(/<script>\n\/\* Leo v5/, () => `<script>window.HOY=${JSON.stringify(hoy)}</script>\n<script>\n/* Leo v5`);
writeFileSync(sale, html);
console.log(Math.round(html.length / 1024) + ' KB', sale);
