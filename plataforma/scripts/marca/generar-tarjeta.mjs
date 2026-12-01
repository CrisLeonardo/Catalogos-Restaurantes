/* Genera la tarjeta de presentación de Leogin (90 × 50 mm, frente y reverso,
   versiones crema y tinta).

   Salidas, en docs/negocio/:
     · tarjeta-leogin.html            fuente de la tarjeta; ábrela para verla
     · tarjeta-leogin.pdf             para imprenta: 96 × 56 mm (3 mm de sangrado por lado)
     · tarjeta-leogin-con-marcas.pdf  106 × 66 mm: lo mismo con marcas de corte
     · tarjeta-leogin-para-recortar.pdf  96 × 56 mm con un marco fino alrededor
                                      de cada tarjeta, solo como guía para
                                      recortarla a mano (no es para la imprenta)

   Cuatro páginas por PDF, en este orden: crema frente, crema reverso,
   tinta frente, tinta reverso. Maqueta aprobada:
   docs/diseno/MAQUETA_TARJETA_PRESENTACION_2026-11-30.html.

   Uso (desde plataforma/):  node scripts/marca/generar-tarjeta.mjs
   Necesita Chrome instalado (Playwright lo abre por su canal «chrome») y
   conexión a internet: Geist se carga de Google Fonts al renderizar y
   queda incrustada en el PDF.

   Si cambias el teléfono, el correo, el Instagram, la frase o el destino del
   QR, edita DATOS aquí abajo y vuelve a correrlo. Si cambia el logo, edita
   src/lib/marca/trazos.mjs. */

import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import { chromium } from 'playwright';
import * as T from '../../src/lib/marca/trazos.mjs';

const RAIZ = path.resolve(import.meta.dirname, '../../..');
const SALIDA = path.join(RAIZ, 'docs/negocio');

const DATOS = {
  nombre: 'Cristopher Leonardo Zepeda',
  cargo: 'CEO / Fundador',
  telefono: '4492 2337',
  correo: 'leogin.gt@gmail.com',
  web: 'distleogin.com',
  instagram: '@leogin.gt',
  frase: 'Tu restaurante bajo control.',
  apoyo: 'Empieza gratis.',
  /* El QR abre la página web de Leogin (decisión del dueño, 2026-11-30); lleva
     el logo al centro, como los QR de los restaurantes. */
  urlQr: 'https://distleogin.com',
  pieQr: 'Escanéalo y<br>conoce Leogin',
};

const PAPELES = {
  crema: { fondo: '#F2F1EE', coral: '#C2542F' },
  tinta: { fondo: '#17161A', coral: '#D9683F' },
};

/* ---------- piezas de marca ---------- */
const marca = (h, color) =>
  `<svg width="${(h * 100) / 110}" height="${h}" viewBox="${T.COMANDA_VIEWBOX}" fill="none" aria-hidden="true" style="display:block;flex:none"><path fill-rule="evenodd" clip-rule="evenodd" d="${h < T.ALTO_MINIMO_NORMAL ? T.COMANDA_CHICA : T.COMANDA_NORMAL}" fill="${color}"/></svg>`;
const nombreLogo = (letra) => {
  const alto = letra * T.NOMBRE_ALTO_POR_EM;
  return `<svg width="${alto * T.NOMBRE_PROPORCION}" height="${alto}" viewBox="${T.NOMBRE_VIEWBOX}" aria-hidden="true" style="display:block;flex:none"><path d="${T.NOMBRE_D}" fill="currentColor"/></svg>`;
};
const logo = (h, color) =>
  `<span role="img" aria-label="Leogin" style="display:inline-flex;align-items:center;gap:${(h * 0.83 * 0.3).toFixed(1)}px">${marca(h, color)}${nombreLogo(h * 0.83)}</span>`;

/* QR con el logo al centro, igual que el de los restaurantes
   (src/lib/documents/qr-art.ts): corrección de errores alta (H, aguanta ~30 %
   tapado), un cuadro blanco redondeado de 22 % del lado y la marca adentro con
   12 % de margen. La marca es la versión chica (sin plato): a este tamaño la
   normal se empasta. */
const crudoQr = await QRCode.toString(DATOS.urlQr, {
  type: 'svg', errorCorrectionLevel: 'H', margin: 0, color: { dark: '#17161A', light: '#ffffff' },
});
const lado = Number(crudoQr.match(/viewBox="0 0 (\d+) \d+"/)[1]); // módulos por lado
const caja = lado * 0.22;
const ini = (lado - caja) / 2;
const margen = caja * 0.12;
const dentro = caja - margen * 2;
const logoQr = `<rect x="${ini}" y="${ini}" width="${caja}" height="${caja}" rx="${caja * 0.2}" fill="#ffffff" shape-rendering="geometricPrecision"/>
<svg x="${ini + margen}" y="${ini + margen}" width="${dentro}" height="${dentro}" viewBox="${T.COMANDA_VIEWBOX}" preserveAspectRatio="xMidYMid meet" shape-rendering="geometricPrecision"><path fill-rule="evenodd" clip-rule="evenodd" d="${T.COMANDA_CHICA}" fill="${PAPELES.crema.coral}"/></svg>`;
const svgQr = crudoQr
  .replace('</svg>', `${logoQr}</svg>`)
  .replace('<svg ', '<svg aria-hidden="true" style="display:block;width:100%;height:100%" shape-rendering="crispEdges" ');

const ICONOS = {
  tel: '<path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.13.96.36 1.9.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0122 16.92z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/>',
  web: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/>',
  ig: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6"/>',
};
const fila = (k, t) =>
  `<div class="fila"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS[k]}</svg><span>${t}</span></div>`;

/* ---------- las dos caras. Se dibujan a 4 px por mm (360 × 200) ---------- */
const frente = (v) => `<div class="t ${v}">
  <div class="frente">
    ${logo(60, PAPELES[v].coral)}
    <p class="lema"><b>${DATOS.frase}</b>${DATOS.apoyo}</p>
  </div></div>`;

const reverso = (v) => `<div class="t ${v}">
  <div class="reverso">
    <div class="izq">
      <div class="quien"><b>${DATOS.nombre}</b><span>${DATOS.cargo}</span></div>
      <div class="datos">${fila('tel', DATOS.telefono)}${fila('mail', DATOS.correo)}${fila('web', DATOS.web)}${fila('ig', DATOS.instagram)}</div>
    </div>
    <div class="der">
      <div class="qr">${svgQr}</div>
      <span class="pie">${DATOS.pieQr}</span>
    </div>
  </div></div>`;

/* ---------- hoja de imprenta ----------
   Sangrado: el color llena 96 × 56 mm; el corte final (90 × 50) queda 3 mm
   adentro. Con marcas, la hoja crece 5 mm por lado para ponerlas afuera. */
const ESCALA = (90 * 96) / 25.4 / 360; // 90 mm expresados en px de CSS, entre los 360 px del dibujo
/* Marco para recortar a mano: un filete de 0,2 mm que rodea el corte final
   (90 × 50 mm), por fuera de él. Si se corta por el borde interior del filete,
   en la tarjeta no queda nada de la línea. Solo es una guía: no va en el PDF
   de imprenta. El color contrasta con el papel de cada versión. */
const marcoDeCorte = (v) =>
  `<svg class="marcas" viewBox="0 0 96 56" width="96mm" height="56mm" aria-hidden="true" fill="none" stroke="${v === 'crema' ? '#6F6E73' : '#B9B6B0'}" stroke-width=".2"><rect x="2.9" y="2.9" width="90.2" height="50.2"/></svg>`;

const hoja = (v, cara, conMarcas, vista = false, recorte = false) => {
  const S = conMarcas ? 5 : 0;
  const W = 96 + 2 * S;
  const H = 56 + 2 * S;
  const x0 = S + 3, y0 = S + 3, x1 = x0 + 90, y1 = y0 + 50;
  const marcas = conMarcas
    ? `<svg class="marcas" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm" aria-hidden="true" fill="none" stroke="#000" stroke-width=".1">
        ${[y0, y1].map((y) => `<path d="M0 ${y}H4M${W - 4} ${y}H${W}"/>`).join('')}
        ${[x0, x1].map((x) => `<path d="M${x} 0V4M${x} ${H - 4}V${H}"/>`).join('')}
      </svg>`
    : '';
  /* Sin marcas el PDF es de 96 × 56 mm, pero Chrome redondea la página hacia
     arriba (unas décimas de mm). La sombra pinta el papel hasta el borde real
     para que no quede una franja blanca; no cuenta para el largo de la hoja,
     así que no abre páginas de más. */
  const relleno = conMarcas || vista ? 'none' : `0 0 0 2mm ${PAPELES[v].fondo}`;
  return `<section class="hoja" style="width:${W}mm;height:${H}mm;overflow:${conMarcas ? 'hidden' : 'visible'}" aria-label="${v}, ${cara}">
    <div class="sangre" style="left:${S}mm;top:${S}mm;background:${PAPELES[v].fondo};box-shadow:${relleno}"></div>
    <div class="corte" style="left:${x0}mm;top:${y0}mm">${cara === 'frente' ? frente(v) : reverso(v)}</div>
    ${marcas}${recorte ? marcoDeCorte(v) : ''}
  </section>`;
};

const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:Geist,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.hoja{position:relative;overflow:hidden;break-after:page;page-break-after:always}
.sangre{position:absolute;width:96mm;height:56mm}
.corte{position:absolute;width:90mm;height:50mm}
.marcas{position:absolute;left:0;top:0}

.t{width:360px;height:200px;position:relative;overflow:hidden;transform-origin:0 0;transform:scale(${ESCALA.toFixed(6)})}
.t.crema{background:#F2F1EE;color:#17161A;--c:#C2542F;--m:#55545A}
.t.tinta{background:#17161A;color:#F5F3EF;--c:#D9683F;--m:#B9B6B0}
.frente{height:100%;padding:28px;display:flex;flex-direction:column;justify-content:space-between}
.lema{font-size:13px;line-height:1.35;max-width:310px;text-wrap:balance;color:var(--m);font-weight:500}
.lema b{font-size:21px;line-height:1.2;letter-spacing:-.02em;font-weight:700;display:block;margin-bottom:3px}
.t.crema .lema b{color:#17161A}
.t.tinta .lema b{color:#F5F3EF}
.reverso{height:100%;padding:24px 24px 24px 28px;display:flex;gap:16px}
.izq{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:space-between}
.quien{display:grid;gap:2px}
.quien b{font-size:13px;font-weight:700;letter-spacing:-.005em;white-space:nowrap}
.quien span{font-size:10.5px;font-weight:600;color:var(--c)}
.datos{display:grid;gap:5px}
.fila{display:flex;align-items:center;gap:7px;font-size:11px;font-weight:500;white-space:nowrap}
.fila svg{width:12px;height:12px;color:var(--c);flex:none}
.der{width:96px;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px}
.qr{width:96px;height:96px;background:#fff;border-radius:8px;padding:10px}
.pie{font-size:9.5px;line-height:1.3;font-weight:600;text-align:center;color:var(--m)}
`;

const FUENTES = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700;800&display=swap" rel="stylesheet">';

function documento(conMarcas, { vista, recorte = false }) {
  const S = conMarcas ? 5 : 0;
  const hojas = ['crema', 'tinta'].flatMap((v) => ['frente', 'reverso'].map((c) => hoja(v, c, conMarcas, vista, recorte))).join('\n');
  /* En pantalla (vista) las hojas se ven sobre gris, una bajo otra; al imprimir
     cada una ocupa su página sin margen. */
  const pantalla = vista
    ? `@media screen{body{background:#cfcdc8;padding:24px;display:flex;flex-direction:column;align-items:center;gap:20px}.hoja{box-shadow:0 2px 14px rgba(0,0,0,.25)}}`
    : '';
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tarjeta de presentación — Leogin</title>
${FUENTES}
<style>
@page{size:${96 + 2 * S}mm ${56 + 2 * S}mm;margin:0}
${CSS}
${pantalla}
</style>
</head>
<body>
${hojas}
</body>
</html>
`;
}

/* ---------- escribir y renderizar ---------- */
const fuente = documento(false, { vista: true });
fs.writeFileSync(path.join(SALIDA, 'tarjeta-leogin.html'), fuente);

const navegador = await chromium.launch({ channel: 'chrome' });
try {
  const PDFS = [
    { conMarcas: false, recorte: false, archivo: 'tarjeta-leogin.pdf' },
    { conMarcas: true, recorte: false, archivo: 'tarjeta-leogin-con-marcas.pdf' },
    { conMarcas: false, recorte: true, archivo: 'tarjeta-leogin-para-recortar.pdf' },
  ];
  for (const { conMarcas, recorte, archivo } of PDFS) {
    const pagina = await navegador.newPage();
    await pagina.setContent(documento(conMarcas, { vista: false, recorte }), { waitUntil: 'networkidle' });
    await pagina.evaluate(async () => {
      await Promise.all([400, 500, 600, 700].map((w) => document.fonts.load(`${w} 14px Geist`)));
      await document.fonts.ready;
    });
    const familia = await pagina.evaluate(() => document.fonts.check('700 14px Geist'));
    if (!familia) throw new Error('Geist no cargó: revisa la conexión a internet y vuelve a correr el script.');
    const S = conMarcas ? 5 : 0;
    await pagina.pdf({
      path: path.join(SALIDA, archivo),
      width: `${96 + 2 * S}mm`,
      height: `${56 + 2 * S}mm`,
      printBackground: true,
    });
    await pagina.close();
    console.log('ok', archivo);
  }
} finally {
  await navegador.close();
}
console.log('ok tarjeta-leogin.html');
