/* ============================================================
   BORRADOR DEL CHECKOUT (auditoría 28-nov, CHK-02)
   ------------------------------------------------------------
   Al recargar a mitad del checkout se conservaba el carrito pero se
   perdían el nombre, el teléfono, la dirección y las notas: solo se
   guardaban después del primer pedido. Ahora lo escrito se guarda en
   el teléfono, por restaurante, mientras se escribe, y se borra al
   confirmar. Caduca en un día: un borrador de la semana pasada ya no
   es de este pedido. Nunca en el kiosko (el aparato es de todos).
   ============================================================ */

export interface BorradorCheckout {
  name?: string;
  phone?: string;
  address?: string;
  notes?: string;
  zone?: string;
}

const CADUCA_MS = 24 * 3_600_000;
const clave = (restaurantId: string) => `leogin_borrador_checkout_${restaurantId}`;

export function leerBorrador(restaurantId: string, ahora = Date.now()): BorradorCheckout | null {
  try {
    const raw = localStorage.getItem(clave(restaurantId));
    if (!raw) return null;
    const b = JSON.parse(raw) as BorradorCheckout & { t?: number };
    if (typeof b.t !== 'number' || ahora - b.t > CADUCA_MS) {
      localStorage.removeItem(clave(restaurantId));
      return null;
    }
    const limpio: BorradorCheckout = {};
    for (const k of ['name', 'phone', 'address', 'notes', 'zone'] as const) {
      if (typeof b[k] === 'string' && b[k]!.trim()) limpio[k] = b[k]!.slice(0, 500);
    }
    return Object.keys(limpio).length ? limpio : null;
  } catch {
    return null;
  }
}

export function guardarBorrador(restaurantId: string, b: BorradorCheckout, ahora = Date.now()): void {
  try {
    const algo = Object.values(b).some((v) => typeof v === 'string' && v.trim());
    if (!algo) { localStorage.removeItem(clave(restaurantId)); return; }
    localStorage.setItem(clave(restaurantId), JSON.stringify({ ...b, t: ahora }));
  } catch { /* sin almacenamiento: el formulario sigue igual */ }
}

export function borrarBorrador(restaurantId: string): void {
  try { localStorage.removeItem(clave(restaurantId)); } catch { /* nada */ }
}
