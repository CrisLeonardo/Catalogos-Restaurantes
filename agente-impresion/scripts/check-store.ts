// Comprobación del almacén del hub ante fallos de disco, SIN NUBE.
//
//   npm test
//
// Repite los dos P0 de la auditoría externa del 16-dic-2026:
//   · H84: una sola lectura fallida (archivo ocupado por el antivirus o un
//     respaldo) hacía que el almacén se leyera «vacío» y la siguiente
//     escritura borrara en bloque los pedidos pendientes.
//   · H1: un guardado fallido solo se anotaba en el registro y el hub
//     confirmaba igual un pedido que no tenía guardado en ningún lado.
//
// Corre en una carpeta temporal propia (LOCALAPPDATA apunta ahí): nunca
// toca el almacén real de esta PC. Los fallos de lectura se simulan
// reemplazando `fs.readFileSync` y publicándolo a los import ESM con
// `syncBuiltinESMExports`.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { mkdtempSync, rmSync, mkdirSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const raiz = mkdtempSync(join(tmpdir(), 'leogin-check-store-'));
process.env.LOCALAPPDATA = raiz;
const carpeta = join(raiz, 'Leogin', 'Agente');
const archivo = join(carpeta, 'hub-store.json');

const store = await import('../src/store.ts');
const { acceptOfflineOrder } = await import('../src/order-intake.ts');
type PendingOrder = import('../src/store.ts').PendingOrder;
type MenuSnapshot = import('../src/store.ts').MenuSnapshot;

let hechas = 0;
async function prueba(nombre: string, fn: () => void | Promise<void>): Promise<void> {
  // Cada prueba arranca con la carpeta vacía.
  rmSync(carpeta, { recursive: true, force: true });
  mkdirSync(carpeta, { recursive: true });
  await fn();
  hechas++;
  console.log(`✓ ${nombre}`);
}

const MENU: MenuSnapshot = {
  restaurantName: 'Prueba',
  kitchenTarget: null, // sin destino: no se intenta imprimir
  categories: [{ id: 'c-sopas', name: 'Sopas', icon: null, sort_order: 0 }],
  products: [{ id: 'p-sopa', category_id: 'c-sopas', name: 'Sopa', price: 25, is_available: true, options: null }],
};

function pedido(n: number): PendingOrder {
  return { clientId: `cli-${n}`, payload: { n }, orderNumber: `L-${n}`, status: 'pending', createdAt: new Date().toISOString() };
}

function cuerpo(clientId: string) {
  return {
    clientId,
    items: [{ productId: 'p-sopa', name: 'Sopa', quantity: 1, price: 25 }],
    customer: { name: 'Ana', type: 'PICKUP' },
  };
}

/** Hace que las próximas `veces` lecturas del almacén fallen con EBUSY. */
function lecturasOcupadas(veces: number): () => void {
  const original = fs.readFileSync;
  let quedan = veces;
  fs.readFileSync = ((ruta: fs.PathOrFileDescriptor, ...resto: unknown[]) => {
    if (quedan > 0 && String(ruta) === archivo) {
      quedan--;
      throw Object.assign(new Error(`EBUSY: resource busy or locked, open '${archivo}'`), { code: 'EBUSY' });
    }
    return (original as (...a: unknown[]) => unknown)(ruta, ...resto);
  }) as typeof fs.readFileSync;
  syncBuiltinESMExports();
  return () => {
    fs.readFileSync = original;
    syncBuiltinESMExports();
  };
}

function sembrarTresPedidos(): void {
  store.saveMenuSnapshot(MENU);
  for (const n of [1, 2, 3]) store.enqueuePendingOrder(pedido(n));
  assert.equal(store.getPendingOrders().length, 3);
}

await prueba('sin archivo todavía, el almacén arranca vacío (primera vez)', () => {
  assert.equal(existsSync(archivo), false);
  assert.deepEqual(store.getPendingOrders(), []);
  assert.equal(store.getMenuSnapshot(), null);
});

await prueba('H84 · una lectura ocupada se reintenta y NO borra la cola', () => {
  sembrarTresPedidos();
  const restaurar = lecturasOcupadas(1);
  try {
    store.saveMenuSnapshot({ ...MENU, restaurantName: 'Prueba 2' });
  } finally {
    restaurar();
  }
  assert.equal(store.getPendingOrders().length, 3);
  assert.equal(store.getMenuSnapshot()?.restaurantName, 'Prueba 2');
});

await prueba('H84 · si la lectura sigue fallando, refrescar la carta LANZA y no pisa nada', () => {
  sembrarTresPedidos();
  const restaurar = lecturasOcupadas(100);
  try {
    assert.throws(() => store.saveMenuSnapshot({ ...MENU, restaurantName: 'Otra' }), store.StoreUnavailableError);
    assert.throws(() => store.getPendingOrders(), store.StoreUnavailableError);
  } finally {
    restaurar();
  }
  assert.equal(store.getPendingOrders().length, 3);
  assert.equal(store.getMenuSnapshot()?.restaurantName, 'Prueba');
});

await prueba('H84 · con la lectura fallando no se inventa otro token del hub', () => {
  const token = store.getHubOrderToken();
  sembrarTresPedidos();
  const restaurar = lecturasOcupadas(100);
  try {
    assert.throws(() => store.getHubOrderToken(), store.StoreUnavailableError);
  } finally {
    restaurar();
  }
  assert.equal(store.getHubOrderToken(), token);
  assert.equal(store.getPendingOrders().length, 3);
});

await prueba('H1 · control: con disco sano el pedido se acepta y queda en cola', async () => {
  store.saveMenuSnapshot(MENU);
  const r = await acceptOfflineOrder(cuerpo('ok-1'));
  assert.equal(r.ok, true);
  assert.ok(store.getPendingOrders().some((o) => o.clientId === 'ok-1'));
});

await prueba('H1 · si no se puede guardar, el hub NO confirma el pedido', async () => {
  store.saveMenuSnapshot(MENU);
  // Mismo truco que la auditoría: el .tmp convertido en carpeta hace
  // fallar la escritura (EISDIR) mientras la carta sigue legible.
  mkdirSync(`${archivo}.tmp`);
  const r = await acceptOfflineOrder(cuerpo('perdido-1'));
  rmSync(`${archivo}.tmp`, { recursive: true, force: true });
  assert.equal(r.ok, false);
  assert.equal(r.ok === false && r.status, 503);
  assert.ok(!store.getPendingOrders().some((o) => o.clientId === 'perdido-1'));
  // Y al reintentar con el disco sano, entra una sola vez.
  const otra = await acceptOfflineOrder(cuerpo('perdido-1'));
  assert.equal(otra.ok, true);
  assert.equal(store.getPendingOrders().filter((o) => o.clientId === 'perdido-1').length, 1);
});

await prueba('H1 · con la lectura fallando, el pedido se rechaza en vez de confirmarse', async () => {
  sembrarTresPedidos();
  const restaurar = lecturasOcupadas(100);
  let r;
  try {
    r = await acceptOfflineOrder(cuerpo('ocupado-1'));
  } finally {
    restaurar();
  }
  assert.equal(r.ok, false);
  assert.equal(store.getPendingOrders().length, 3);
});

await prueba('archivo dañado: se aparta una copia y el hub sigue funcionando', () => {
  writeFileSync(archivo, '{"pendingOrders": [ esto no es JSON', 'utf8');
  assert.deepEqual(store.getPendingOrders(), []);
  const copias = readdirSync(carpeta).filter((f) => f.startsWith('hub-store.json.danado-'));
  assert.equal(copias.length, 1);
  store.enqueuePendingOrder(pedido(9));
  assert.equal(store.getPendingOrders().length, 1);
  // Las lecturas siguientes ya no apartan más copias.
  assert.equal(readdirSync(carpeta).filter((f) => f.startsWith('hub-store.json.danado-')).length, 1);
});

rmSync(raiz, { recursive: true, force: true });
console.log(`\n${hechas} comprobaciones del almacén, todas bien.`);
