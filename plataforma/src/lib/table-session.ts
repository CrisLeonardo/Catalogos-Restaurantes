/* ============================================================
   MESA ESCANEADA — fuente única de verdad
   ------------------------------------------------------------
   El comensal "está en una mesa" solo si escaneó el QR de su mesa
   (la URL trae ?mesa=N). Ese número se guarda aquí y lo leen:
     · el botón flotante "Llamar al mesero" (solo aparece si hay mesa),
     · el checkout (la opción "Comer en local" solo aparece si hay mesa).

   No hay otra forma de estar en una mesa: ni escribiendo el número ni por
   el plan del local (dueño, 2026-12-30).

   La mesa vence sola a las 2 horas de lo último que se hizo en ella:
   escanear o enviar un pedido. Quien sigue sentado y pide otra ronda la
   conserva; quien ya se fue no la encuentra al volver.
   ============================================================ */

const STORAGE_PREFIX = 'qr-mesa-';
const TTL_MS = 2 * 60 * 60 * 1000; // 2 horas desde el último escaneo o pedido

function storageKey(restaurantId: string): string {
  return `${STORAGE_PREFIX}${restaurantId}`;
}

/** Cuándo se leyó la mesa de esta entrada del historial (en `history.state`). */
export const MARCA_MESA = 'mesaLeidaEn';

/**
 * Cuándo se escaneó la mesa que trae la dirección, o null si esa dirección ya
 * no cuenta como un escaneo.
 *
 * Que la carta abra como app NO descarta la mesa: en Android, la cámara le
 * entrega el QR a la app instalada (la de Leogin o la del restaurante) en vez
 * del navegador, y ese escaneo es tan real como el otro (dueño, 2026-12-28).
 *
 * Lo que sí se descarta es una dirección vieja que se vuelve a abrir sola:
 *  · el ícono de iPhone, que puede haber guardado la dirección con la mesa y
 *    nunca recibe un QR de la cámara;
 *  · la pestaña o la app que el teléfono restaura horas después, que trae en
 *    su historial la hora en que se leyó por primera vez.
 */
export function escaneadaEn(): number | null {
  if (typeof window === 'undefined') return null;
  if ((window.navigator as Navigator & { standalone?: boolean }).standalone === true) return null;
  const leida = (window.history.state as Record<string, unknown> | null)?.[MARCA_MESA];
  if (typeof leida !== 'number') return Date.now();
  return Date.now() - leida > TTL_MS ? null : leida;
}

/** Mesa escaneada por el comensal, o null si no escaneó el QR de mesa (o ya expiró). */
export function getScannedTable(restaurantId: string): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const key = storageKey(restaurantId);
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { table?: number; ts?: number };
    const n = parsed.table;
    const ts = parsed.ts;
    if (!Number.isFinite(n) || !n || n <= 0 || !Number.isFinite(ts)) {
      localStorage.removeItem(key);
      return null;
    }
    if (Date.now() - (ts as number) > TTL_MS) {
      localStorage.removeItem(key);
      return null;
    }
    return n as number;
  } catch {
    return null;
  }
}

/** Guarda la mesa escaneada (se llama desde el menú cuando llega ?mesa=N). */
export function setScannedTable(restaurantId: string, table: number, ts: number = Date.now()): void {
  if (typeof window === 'undefined') return;
  try {
    if (table > 0) {
      const key = storageKey(restaurantId);
      // En la misma mesa gana la hora más nueva: al recargar, la dirección trae
      // la del primer escaneo y no debe borrar lo que sumó un pedido.
      const antes = JSON.parse(localStorage.getItem(key) ?? 'null') as { table?: number; ts?: number } | null;
      const hora = antes?.table === table && Number.isFinite(antes.ts) ? Math.max(antes.ts as number, ts) : ts;
      localStorage.setItem(key, JSON.stringify({ table, ts: hora }));
    }
  } catch {
    /* localStorage no disponible */
  }
}

/** Tras un pedido a la mesa: sigue sentado, así que el plazo vuelve a empezar.
    Una mesa ya vencida no revive. */
export function renewScannedTable(restaurantId: string): void {
  const table = getScannedTable(restaurantId);
  if (table != null) setScannedTable(restaurantId, table);
}

/** Milisegundos hasta que expire la sesión de mesa vigente (null = no hay). */
export function scannedTableMsLeft(restaurantId: string): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(storageKey(restaurantId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number };
    if (!Number.isFinite(parsed.ts)) return null;
    const left = (parsed.ts as number) + TTL_MS - Date.now();
    return left > 0 ? left : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------
   Re-validación reactiva del TTL.
   El bug que esto corrige: getScannedTable() solo se leía AL MONTAR
   la página. En un teléfono real la PWA/pestaña queda viva en
   memoria horas o días — al reabrirla NO se vuelve a montar nada,
   así que "Llamar al mesero" y "Comer en local" seguían ofreciéndose
   aunque el plazo ya hubiera vencido. Estos helpers avisan
   cuándo re-leer: al volver la pestaña a primer plano (visibilitychange/
   focus/pageshow) y en el instante exacto en que vence el TTL.
   ------------------------------------------------------------ */

/**
 * Suscribe una re-validación de la mesa escaneada. Llama a `onChange` con el
 * valor vigente (número de mesa o null) cada vez que puede haber cambiado.
 * Devuelve la función de limpieza (para el return del useEffect).
 */
export function watchScannedTable(
  restaurantId: string,
  onChange: (table: number | null) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};

  let expiryTimer: ReturnType<typeof setTimeout> | null = null;

  const check = () => {
    onChange(getScannedTable(restaurantId));
    // Programa el flip exacto al vencer el TTL (si hay sesión activa) para
    // que la opción desaparezca incluso con la página abierta todo el rato.
    if (expiryTimer) clearTimeout(expiryTimer);
    const left = scannedTableMsLeft(restaurantId);
    if (left != null) {
      // +1s de margen; tope de 24h por sanidad de setTimeout.
      expiryTimer = setTimeout(check, Math.min(left + 1000, 86_400_000));
    }
  };

  const onVisible = () => { if (!document.hidden) check(); };

  // Primer check en el siguiente tick, NO síncrono: los efectos de React
  // corren hijo→padre, y es el padre (menu-shell) quien guarda el ?mesa=
  // recién escaneado en localStorage — un check síncrono aquí leería el
  // valor viejo y apagaría la mesa que se acaba de escanear.
  const firstCheck = setTimeout(check, 0);
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('focus', check);
  window.addEventListener('pageshow', check);

  return () => {
    clearTimeout(firstCheck);
    if (expiryTimer) clearTimeout(expiryTimer);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('focus', check);
    window.removeEventListener('pageshow', check);
  };
}
