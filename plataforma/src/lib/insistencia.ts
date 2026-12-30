/* ============================================================
   insistencia.ts — el aviso que sigue sonando hasta que alguien atienda
   ------------------------------------------------------------
   Un solo reloj para los cuatro sonidos del panel. Cada pantalla dice QUÉ
   está sin atender (`porAtender`) y aquí se decide cuándo vuelve a sonar.
   Se calla sola en cuanto la lista queda vacía: quien atiende no tiene que
   apagar nada.

   Maqueta aprobada el 2026-12-29
   (docs/diseno/MAQUETA_AVISOS_SONIDO_2026-12-29.html).
   ============================================================ */

import { isAudioUnlocked, loadSoundSettings, sonarAviso, ultimoSonido, type SoundKind, type SoundSettings } from './sounds';

export const INSISTE_CADA_MS = 20_000;

/** Pasado esto, lo que nadie atendió deja de sonar: un panel olvidado no
    puede quedarse sonando toda la noche. */
export const INSISTE_TOPE_MS = 30 * 60_000;

/** Lo que acaba de llegar ya sonó al llegar: el primer recordatorio espera. */
const RECIEN_LLEGADO_MS = 3_000;

/* Separación entre dos tipos que toquen a la vez, para que no se encimen. */
const ENTRE_TIPOS_MS = 2_600;

const ORDEN: SoundKind[] = ['order', 'waiter', 'kitchen', 'attention'];

const INTERRUPTOR: Record<SoundKind, keyof Omit<SoundSettings, 'volume'>> = {
  order: 'orderNag', waiter: 'waiterNag', kitchen: 'kitchenNag', attention: 'kitchenNag',
};

/** ¿Toca volver a sonar? `desdes`: desde cuándo espera cada cosa. */
export function tocaInsistir(desdes: readonly number[], ultimo: number, ahora: number): boolean {
  if (ahora - ultimo < INSISTE_CADA_MS) return false;
  return desdes.some((d) => ahora - d < INSISTE_TOPE_MS);
}

const fuentes = new Map<SoundKind, readonly number[]>();
const intentos = new Map<SoundKind, number>();
let reloj: ReturnType<typeof setInterval> | null = null;

function latido(): void {
  /* Sin permiso de sonido no se encola nada: saldría todo junto al tocar. */
  if (!isAudioUnlocked()) return;
  const ajustes = loadSoundSettings();
  if (ajustes.volume <= 0) return;
  const ahora = Date.now();
  let turno = 0;
  for (const kind of ORDEN) {
    const desdes = fuentes.get(kind);
    if (!desdes || !ajustes[INTERRUPTOR[kind]]) continue;
    const ultimo = Math.max(intentos.get(kind) ?? 0, ultimoSonido(kind));
    if (!tocaInsistir(desdes, ultimo, ahora)) continue;
    intentos.set(kind, ahora);
    if (turno === 0) sonarAviso(kind);
    else setTimeout(() => { if (fuentes.has(kind)) sonarAviso(kind); }, turno * ENTRE_TIPOS_MS);
    turno += 1;
  }
}

/** Lo que de `kind` está sin atender ahora mismo (vacío = silencio). */
export function porAtender(kind: SoundKind, desdes: readonly number[]): void {
  if (desdes.length === 0) {
    fuentes.delete(kind);
  } else {
    fuentes.set(kind, desdes);
    if (Math.max(...desdes) > Date.now() - RECIEN_LLEGADO_MS) intentos.set(kind, Date.now());
  }
  if (fuentes.size > 0 && !reloj) reloj = setInterval(latido, 1_000);
  if (fuentes.size === 0 && reloj) { clearInterval(reloj); reloj = null; }
}

/** Desde cuándo espera algo: lo recién llegado, desde ahora (no depende del
    reloj del servidor); lo que ya estaba al abrir, desde que se creó. */
export function esperaDesde(creado: string, recien: boolean, ahora = Date.now()): number {
  if (recien) return ahora;
  const t = Date.parse(creado);
  return Number.isFinite(t) ? Math.min(t, ahora) : ahora;
}
