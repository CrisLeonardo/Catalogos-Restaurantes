// Matriz del QR real que apunta al menú de la demo → src/app-propia/qr-matriz.json
import { writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { url } = JSON.parse(readFileSync(join(RAIZ, 'src', 'app-propia', 'tiempos.json'), 'utf8'));
const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
const n = qr.modules.size;
const filas = [];
for (let y = 0; y < n; y++) {
  let s = '';
  for (let x = 0; x < n; x++) s += qr.modules.get(x, y) ? '1' : '0';
  filas.push(s);
}
writeFileSync(join(RAIZ, 'src', 'app-propia', 'qr-matriz.json'), JSON.stringify({ n, filas }));
console.log('QR', n, 'x', n);
