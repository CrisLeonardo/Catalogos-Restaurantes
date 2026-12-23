/* La compilación falla si a las páginas legales les queda un dato por
   definir: `TODO(…)` nunca debe llegar a producción (D12-10). */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const archivos = ['src/app/terminos/page.tsx', 'src/app/privacidad/page.tsx', 'src/components/legal-page.tsx', 'src/lib/contacto.ts'];
const faltan = archivos.flatMap((a) => readFileSync(raiz + a, 'utf8').split(/\r?\n/)
  .flatMap((l, i) => (/TODO\(/.test(l) ? [`  ${a}:${i + 1}  ${l.trim()}`] : [])));
if (faltan.length > 0) {
  console.error(`Textos legales sin terminar:\n${faltan.join('\n')}`);
  process.exit(1);
}
