/* ============================================================
   sounds.ts — Sonidos de notificación del panel admin
   Cliente only — usa Web Audio API (AudioContext).

   Un solo AudioContext global compartido por todos los importadores
   en la misma pestaña del navegador. Se desbloquea con primeAudio()
   que debe llamarse desde un gesto del usuario (click, keydown…).

   Todo el audio pasa por un BUS MAESTRO con limitador (ver getBus):
   antes cada oscilador se conectaba directo a ctx.destination y las
   voces se sumaban sin control. Los golpes de campana de una misma
   ráfaga se solapan a propósito, así que la suma se pasaba del máximo
   de la salida y el navegador recortaba la onda en seco. Medido con
   OfflineAudioContext en el aviso de mesero: pico 1.006 con el volumen
   por defecto y 1.333 con el slider al 100%, con 3.6 ms de onda
   recortada por ráfaga — distorsión audible. Con el limitador el pico
   se queda en 0.92 y no se recorta nada.

   Los avisos son grabaciones (public/sonidos/, ver «Grabaciones de la
   familia sonora de Leogin» más abajo) con la síntesis como respaldo.
   ============================================================ */

/* ── Singleton AudioContext ──────────────────────────────────────────── */
let _ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!_ctx || _ctx.state === 'closed') {
      _ctx = new AudioContext();
      // Las grabaciones se bajan y decodifican ya (no hace falta gesto para
      // eso): cuando llegue el primer aviso estarán listas.
      void cargarGrabaciones(_ctx);
    }
    // Chrome (sobre todo en móvil) auto-suspende el AudioContext tras un
    // rato sin actividad para ahorrar batería. Si un evento Realtime llega
    // después de esa siesta, el contexto sigue "desbloqueado" pero
    // suspendido y no se oye nada. Reintentar resume() en cada acceso —
    // no solo en primeAudio() — evita ese silencio intermitente.
    if (_ctx.state === 'suspended') _ctx.resume().catch(() => {});
    return _ctx;
  } catch { return null; }
}

/* ── Bus maestro: masterGain → limitador → destination ───────────────── */
let _bus: GainNode | null = null;

/**
 * Nodo al que se conectan TODAS las voces. Entre él y la salida hay un
 * DynamicsCompressor configurado como limitador (ratio alto, knee 0, ataque
 * muy corto): cuando dos o tres campanas se solapan —lo normal, están
 * diseñadas así— la suma pasa de 1.0 y sin limitador el navegador la recorta
 * en seco. Ese recorte es lo que hacía sonar el aviso de mesero como una
 * alarma distorsionada en vez de una campanilla.
 */
function getBus(ctx: AudioContext): GainNode {
  if (_bus && _bus.context === ctx) return _bus;

  const bus = ctx.createGain();
  bus.gain.value = 0.95;

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -4.5;
  limiter.knee.value      = 0;
  limiter.ratio.value     = 20;
  limiter.attack.value    = 0.003;
  limiter.release.value   = 0.25;

  bus.connect(limiter);
  limiter.connect(ctx.destination);
  _bus = bus;

  // El contexto es nuevo: su reloj arranca en 0 y los tiempos de la cola
  // (scheduledUntil) pertenecían al contexto anterior. Sin este reset se
  // quedarían "en el futuro" para siempre y toda petición se descartaría.
  (Object.keys(scheduledUntil) as SoundKind[]).forEach((k) => { scheduledUntil[k] = 0; });

  return bus;
}

/**
 * Desbloquea el AudioContext del navegador.
 * Los navegadores modernos suspenden el contexto hasta recibir un gesto
 * del usuario. Llamar esto en cualquier onClick/onKeyDown antes de
 * necesitar sonido garantiza que los posteriores plays funcionen.
 */
export function primeAudio(): void {
  const ctx = getCtx();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  try {
    getBus(ctx);
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
  } catch {}
}

/**
 * ¿El AudioContext está desbloqueado (puede sonar de verdad)?
 * Crear el contexto no requiere gesto del usuario, pero Chrome/Firefox/Safari
 * lo dejan en 'suspended' hasta el primer click/tap/tecla — sin eso, cualquier
 * sonido programado se pierde en silencio (RS visual sigue funcionando: el
 * toast y la tarjeta no dependen del audio). Usar esto para avisarle al
 * usuario que falta un toque cuando el panel se acaba de cargar/recargar.
 */
export function isAudioUnlocked(): boolean {
  const ctx = getCtx();
  return ctx?.state === 'running';
}

/**
 * Intenta desbloquear el AudioContext SIN esperar un gesto del usuario y
 * espera el resultado real de resume() antes de responder.
 * getCtx()/isAudioUnlocked() disparan resume() pero no esperan la promesa,
 * así que un chequeo síncrono justo después casi siempre reporta "bloqueado"
 * aunque el resume() termine resolviendo solo un instante después (algunos
 * entornos —como el WebView de Leogin Desktop— no exigen un gesto real y
 * lo resuelven solos). Ese hueco es lo que hacía ver el botón de sonido
 * como "apagado" en cada apertura de la app aunque el audio funcionara.
 * Devuelve el estado ya resuelto para que el llamador actualice su UI.
 */
export async function tryAutoUnlockAudio(): Promise<boolean> {
  const ctx = getCtx();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    try { await ctx.resume(); } catch { /* requiere gesto real, se resolverá con el listener */ }
  }
  return ctx.state === 'running';
}

/* ── Cola de reproducción por tipo de evento ─────────────────────────── */

export type SoundKind = 'order' | 'waiter' | 'kitchen' | 'attention';

/* Momento (en el reloj del AudioContext) en que termina lo último que se
   programó de cada tipo. Un aviso nuevo se encola DESPUÉS de ese momento en
   vez de empezar en ctx.currentTime y encimarse con el que sigue sonando:
   dos campanas del mismo tipo sonando a la vez no se entienden como "dos
   pedidos", se entienden como un sonido roto. El freno anterior comparaba
   solo el instante de inicio contra un hueco fijo (2.5 s para pedidos) más
   corto que la duración real del sonido (hasta 2.98 s con repetición 3), así
   que se solapaban de todas formas. */
const scheduledUntil: Record<SoundKind, number> = { order: 0, waiter: 0, kitchen: 0, attention: 0 };

/* Separación mínima entre el final de un aviso y el inicio del siguiente:
   sin este silencio se oirían como un solo sonido continuo. */
const QUEUE_GAP = 0.35;

/* Tope de cola: si ya hay más de esto esperando, el aviso se descarta. Con
   media sala llamando a la vez (o 15 pedidos encolados offline que sincronizan
   de golpe al volver la señal) encolar N avisos sería una alarma continua de
   medio minuto. El NÚMERO real lo comunican las tarjetas y el contador en
   pantalla; el sonido solo tiene que llamar la atención. */
const MAX_QUEUE_AHEAD = 1.5;

/**
 * Reserva un hueco en la cola de `kind` para un sonido de `duration` segundos.
 * Devuelve el instante de inicio, o null si hay que descartarlo por cola llena.
 */
function claimSlot(kind: SoundKind, ctx: AudioContext, duration: number): number | null {
  const now   = ctx.currentTime;
  const start = Math.max(now, scheduledUntil[kind] + QUEUE_GAP);
  if (start - now > MAX_QUEUE_AHEAD) return null;
  scheduledUntil[kind] = start + duration;
  return start;
}

/* ── Dedup entre pestañas ────────────────────────────────────────────── */
const CLAIM_KEY = 'leogin-notif-claims-v1';
const CLAIM_TTL = 20_000;

/**
 * ¿Le toca a ESTA pestaña sonar por este evento?
 *
 * Es normal tener el panel abierto en varias pestañas (resumen + pedidos, o
 * el navegador restaurando la sesión anterior). Cada pestaña recibe el mismo
 * evento Realtime con unos milisegundos de diferencia y sonaba por su cuenta:
 * dos o tres campanas desfasadas suenan exactamente como "llegaron varias
 * notificaciones a la vez". La primera pestaña que reclama el id gana; las
 * demás se quedan calladas pero SÍ muestran la tarjeta (lo visual nunca se
 * suprime). Si localStorage falla, se devuelve true: es mejor que suene dos
 * veces que quedarse mudo.
 */
export function claimSoundEvent(kind: SoundKind, eventId: string): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const key = `${kind}:${eventId}`;
    const now = Date.now();
    const raw = localStorage.getItem(CLAIM_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};

    let mine = true;
    if (typeof map[key] === 'number' && now - map[key] < CLAIM_TTL) mine = false;

    // Purga de entradas viejas para que la clave no crezca sin límite.
    for (const k of Object.keys(map)) {
      if (now - map[k] > CLAIM_TTL) delete map[k];
    }
    if (mine) map[key] = now;
    localStorage.setItem(CLAIM_KEY, JSON.stringify(map));
    return mine;
  } catch { return true; }
}

/* ── Grabaciones de la familia sonora de Leogin ─────────────────────────

   Los avisos son grabaciones reales (marimba, celesta, campanilla de bronce,
   bloque de madera) generadas con ElevenLabs y afinadas todas en do mayor por
   scripts/sonidos/componer.py. Comparten un motivo propio, do · sol · la:
     · pedido nuevo     → el motivo completo, rápido (llegó algo)
     · llamar al mesero → la campanilla de mostrador, ding-ding (alguien llama)
     · comanda (cocina) → do → sol, más lento y con cuerpo (entra trabajo)
     · atención cocina  → toc-toc y el motivo bajando (algo cambió, mira)
   Se descargan una vez (≈80 KB entre todas) al crear el AudioContext y se
   decodifican a AudioBuffer; reproducirlas no vuelve a tocar la red. Si la
   descarga falla o tarda, suena la versión sintetizada de siempre: un aviso
   nunca se queda mudo por culpa de un archivo. */

interface Grabacion {
  url: string;
  /** Segundos entre el inicio de una repetición y la siguiente. */
  cada: number;
  /** Lo que ocupa en la cola: el golpe y lo principal de la cola, no el último eco. */
  audible: number;
}

const GRABACIONES: Record<SoundKind, Grabacion> = {
  order:     { url: '/sonidos/pedido-nuevo.mp3',    cada: 1.3,  audible: 1.0 },
  waiter:    { url: '/sonidos/llamar-mesero.mp3',   cada: 0.95, audible: 0.75 },
  kitchen:   { url: '/sonidos/comanda-cocina.mp3',  cada: 1.55, audible: 1.2 },
  attention: { url: '/sonidos/atencion-cocina.mp3', cada: 1.4,  audible: 1.0 },
};

/* Tiempo máximo que un aviso espera a que terminen de bajar las grabaciones
   (solo pasa con el primer aviso tras abrir la página). Pasado esto suena la
   versión sintetizada y la descarga sigue para los siguientes. */
const ESPERA_CARGA_MS = 1200;

let _buffers: Partial<Record<SoundKind, AudioBuffer>> = {};
let _buffersCtx: AudioContext | null = null;
let _carga: Promise<void> | null = null;

function cargarGrabaciones(ctx: AudioContext): Promise<void> {
  if (_carga && _buffersCtx === ctx) return _carga;
  _buffersCtx = ctx;
  _buffers = {};
  _carga = Promise.all(
    (Object.keys(GRABACIONES) as SoundKind[]).map(async (kind) => {
      try {
        const res = await fetch(GRABACIONES[kind].url);
        if (!res.ok) return;
        const buf = await ctx.decodeAudioData(await res.arrayBuffer());
        if (_buffersCtx === ctx) _buffers[kind] = buf;
      } catch { /* queda la versión sintetizada */ }
    }),
  ).then(() => undefined);
  return _carga;
}

function grabacionLista(ctx: AudioContext, kind: SoundKind): AudioBuffer | null {
  return _buffersCtx === ctx ? (_buffers[kind] ?? null) : null;
}

function tocarBuffer(ctx: AudioContext, buf: AudioBuffer, t: number, volume: number): void {
  const src  = ctx.createBufferSource();
  const gain = ctx.createGain();
  src.buffer = buf;
  gain.gain.value = volume;
  src.connect(gain);
  gain.connect(getBus(ctx));
  src.start(t);
}

type Sintesis = (ctx: AudioContext, base: number, reps: number, volume: number) => void;

/**
 * Reproduce `kind` con su grabación; si aún no bajó, la espera un momento y,
 * si no llega, usa `sintesis`. Reserva el hueco de la cola justo antes de
 * sonar, con la duración de lo que de verdad va a sonar.
 */
function reproducir(
  kind: SoundKind, volume: number, reps: number, force: boolean,
  sintesis: Sintesis, spanSintesis: number,
): void {
  const ctx = getCtx();
  if (!ctx) return;

  const tocar = () => {
    const buf = grabacionLista(ctx, kind);
    const g   = GRABACIONES[kind];
    const dur = buf ? (reps - 1) * g.cada + g.audible : spanSintesis;
    const base = force ? ctx.currentTime : claimSlot(kind, ctx, dur);
    if (base == null) return;
    if (buf) for (let r = 0; r < reps; r++) tocarBuffer(ctx, buf, base + r * g.cada, volume);
    else sintesis(ctx, base, reps, volume);
  };

  if (grabacionLista(ctx, kind)) { tocar(); return; }
  let hecho = false;
  const una = () => { if (!hecho) { hecho = true; tocar(); } };
  cargarGrabaciones(ctx).then(una);
  setTimeout(una, ESPERA_CARGA_MS);
}

/* ── Versión sintetizada (respaldo sin red) ──────────────────────────── */

/**
 * Un solo "golpe de campana": oscilador fundamental + un parcial armónico
 * breve (relación inarmónica ~2.4×, típica de campanas y carrillones reales)
 * que decae más rápido que el fundamental. Solo suena si las grabaciones no
 * pudieron bajar (sin red la primera vez, archivo bloqueado…).
 */
function bellStrike(
  ctx: AudioContext,
  freq: number,
  t: number,
  volume: number,
  opts?: { duration?: number; partial?: number; partialGain?: number; wave?: OscillatorType },
): void {
  const duration    = opts?.duration    ?? 0.5;
  const partial     = opts?.partial     ?? 2.42;
  const partialGain = opts?.partialGain ?? 0.32;
  const wave        = opts?.wave        ?? 'sine';
  const bus         = getBus(ctx);

  const osc  = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(bus);
  osc.frequency.value = freq;
  osc.type = wave;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.start(t);
  osc.stop(t + duration);

  const osc2  = ctx.createOscillator();
  const gain2 = ctx.createGain();
  osc2.connect(gain2);
  gain2.connect(bus);
  osc2.frequency.value = freq * partial;
  osc2.type = 'sine';
  gain2.gain.setValueAtTime(0, t);
  gain2.gain.linearRampToValueAtTime(volume * partialGain, t + 0.006);
  gain2.gain.exponentialRampToValueAtTime(0.001, t + duration * 0.42);
  osc2.start(t);
  osc2.stop(t + duration * 0.42);
}

/* Geometría del respaldo sintetizado: sirve para tocarlo Y para calcular su
   duración real (la cola necesita saber cuánto ocupa). Sigue el mismo motivo
   que las grabaciones (do · sol · la) para que el respaldo no suene a otro
   producto. */
const ORDER_NOTES     = [523, 784, 880];          // do5 → sol5 → la5
const ORDER_STEP      = 0.105;
const ORDER_DUR       = 0.55;
const ORDER_BURST     = 1.3;

const WAITER_NOTES    = [1047, 1047];             // do6, dos golpes de campanilla
const WAITER_STEP     = 0.165;
const WAITER_DUR      = 0.45;
const WAITER_BURST    = 0.95;

const KITCHEN_NOTES   = [523, 784];               // do5 → sol5
const KITCHEN_STEP    = 0.2;
const KITCHEN_DUR     = 0.7;
const KITCHEN_BURST   = 1.55;

const ATTENTION_NOTES = [880, 659];               // la5 → mi5, bajando
const ATTENTION_STEP  = 0.14;
const ATTENTION_DUR   = 0.6;

function spanOf(notes: number, step: number, dur: number, burst: number, repeat: number): number {
  return (repeat - 1) * burst + (notes - 1) * step + dur;
}

function rafagas(
  notes: number[], step: number, burst: number,
  strike: { duration: number; partial: number; partialGain: number; wave: OscillatorType },
): Sintesis {
  return (ctx, base, reps, volume) => {
    for (let r = 0; r < reps; r++) {
      const t0 = base + r * burst;
      notes.forEach((freq, i) => bellStrike(ctx, freq, t0 + i * step, volume, strike));
    }
  };
}

const sintetizarPedido   = rafagas(ORDER_NOTES, ORDER_STEP, ORDER_BURST,
  { duration: ORDER_DUR, partial: 2.42, partialGain: 0.3, wave: 'sine' });
const sintetizarMesero   = rafagas(WAITER_NOTES, WAITER_STEP, WAITER_BURST,
  { duration: WAITER_DUR, partial: 2.42, partialGain: 0.38, wave: 'sine' });
const sintetizarCocina   = rafagas(KITCHEN_NOTES, KITCHEN_STEP, KITCHEN_BURST,
  { duration: KITCHEN_DUR, partial: 2.0, partialGain: 0.25, wave: 'triangle' });
const sintetizarAtencion = rafagas(ATTENTION_NOTES, ATTENTION_STEP, 1,
  { duration: ATTENTION_DUR, partial: 2.0, partialGain: 0.25, wave: 'triangle' });

/* ── Avisos ──────────────────────────────────────────────────────────── */

/**
 * 🛎 Pedido nuevo — la firma de Leogin: do · sol · la en marimba doblada por
 * celesta. Sube una quinta (llegó algo) y da un paso más, en vez del arpegio
 * do-mi-sol que suena en cualquier aparato.
 * `force` salta la cola — para el botón "Probar" del panel de sonidos: sin
 * esto, el segundo clic seguido caía en el hueco de la cola y parecía roto.
 */
export function playOrderSound(volume = 0.6, repeat = 1, opts?: { force?: boolean }): void {
  const reps = Math.max(1, Math.min(3, Math.round(repeat)));
  reproducir('order', volume, reps, !!opts?.force, sintetizarPedido,
    spanOf(ORDER_NOTES.length, ORDER_STEP, ORDER_DUR, ORDER_BURST, reps));
}

/**
 * 🔔 Llamar al mesero — la campanilla de bronce de mostrador, ding-ding: el
 * objeto que el comensal tocaría si lo tuviera en la mesa. Agudo y metálico,
 * inconfundible con los avisos de marimba. Repetida hasta 3 veces con casi
 * un segundo entre ráfagas para que se oiga UNA llamada insistente y no
 * varias llamadas encimadas.
 */
export function playWaiterSound(volume = 0.75, repeat = 3, opts?: { force?: boolean }): void {
  const reps = Math.max(1, Math.min(3, Math.round(repeat)));
  reproducir('waiter', volume, reps, !!opts?.force, sintetizarMesero,
    spanOf(WAITER_NOTES.length, WAITER_STEP, WAITER_DUR, WAITER_BURST, reps));
}

/**
 * 👨‍🍳 Comanda nueva en la pantalla de cocina — el comienzo de la firma
 * (do → sol), más lento, en octavas y con un filo de campanilla por debajo:
 * más cuerpo y más brillo para atravesar el extractor y la plancha.
 */
export function playKitchenSound(volume = 0.5, repeat = 1, opts?: { force?: boolean }): void {
  const reps = Math.max(1, Math.min(2, Math.round(repeat)));
  reproducir('kitchen', volume, reps, !!opts?.force, sintetizarCocina,
    spanOf(KITCHEN_NOTES.length, KITCHEN_STEP, KITCHEN_DUR, KITCHEN_BURST, reps));
}

/**
 * ⚠ Atención en cocina — una comanda aceptada se canceló, o una nueva lleva
 * más de un minuto sin que nadie la vea. Toc-toc de madera y la firma
 * bajando (la → mi): «algo cambió, mira la pantalla». Antes se usaba la
 * campanilla del mesero, que en cocina se confundía con una llamada de mesa.
 */
export function playKitchenAttentionSound(volume = 0.5, opts?: { force?: boolean }): void {
  reproducir('attention', volume, 1, !!opts?.force, sintetizarAtencion,
    spanOf(ATTENTION_NOTES.length, ATTENTION_STEP, ATTENTION_DUR, 1, 1));
}

/* ── Recordatorio insistente de pedido sin atender ───────────────────── */

/**
 * Mientras haya un pedido nuevo que nadie ha atendido, el aviso se repite
 * cada NAG_EVERY_MS. Un solo chime se pierde con facilidad: si el encargado
 * estaba en la bodega, atendiendo a alguien en la caja o el local está
 * ruidoso, ese único sonido ya pasó y el pedido queda invisible hasta que
 * alguien se acuerde de mirar la pantalla.
 *
 * Singleton a propósito: dos componentes montados a la vez no pueden crear
 * dos recordatorios que se pisen. Tiene tope (MAX_NAGS) para que un panel
 * abandonado toda la noche no quede sonando indefinidamente.
 */
const NAG_EVERY_MS = 22_000;
const MAX_NAGS     = 10;

let nagTimer: ReturnType<typeof setInterval> | null = null;
let nagCount = 0;

/* Throttle compartido entre pestañas para el recordatorio. claimSoundEvent no
   sirve aquí porque no hay un id de evento: el recordatorio no es un pedido
   concreto sino "sigue habiendo algo sin atender". Con dos pestañas abiertas,
   cada una con su propio intervalo desfasado, se oirían recordatorios el doble
   de seguido y a contratiempo — justo el efecto de "suenan varias a la vez".
   La primera que llega en cada ventana toca; la otra se calla ese turno. */
const NAG_TICK_KEY = 'leogin-notif-nag-order-at';

function nagTickIsMine(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const now  = Date.now();
    const prev = Number(localStorage.getItem(NAG_TICK_KEY) ?? 0);
    // 0.8× para que una sola pestaña nunca se bloquee a sí misma por la
    // deriva normal de setInterval.
    if (Number.isFinite(prev) && now - prev < NAG_EVERY_MS * 0.8) return false;
    localStorage.setItem(NAG_TICK_KEY, String(now));
    return true;
  } catch { return true; }
}

export function startOrderNag(volume: number, repeat: number): void {
  stopOrderNag();
  nagCount = 0;
  nagTimer = setInterval(() => {
    nagCount += 1;
    if (nagCount > MAX_NAGS) { stopOrderNag(); return; }
    if (!nagTickIsMine()) return;
    playOrderSound(volume, repeat);
  }, NAG_EVERY_MS);
}

export function stopOrderNag(): void {
  if (nagTimer) { clearInterval(nagTimer); nagTimer = null; }
  nagCount = 0;
}

/* ── Configuración de sonido (localStorage) ──────────────────────────── */
const SETTINGS_KEY = 'notif-sound-v1';

export interface SoundSettings {
  orderVolume:   number; // 0-1
  waiterVolume:  number;
  kitchenVolume: number;
  orderRepeat:   number; // 1-3
  waiterRepeat:  number;
  kitchenRepeat: number;
  /** Repetir el aviso de pedido nuevo hasta que alguien lo atienda. */
  orderNag:      boolean;
}

export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  orderVolume:   0.7,
  waiterVolume:  0.75,
  kitchenVolume: 0.5,
  orderRepeat:   2,
  waiterRepeat:  3,
  kitchenRepeat: 1,
  orderNag:      true,
};

export function loadSoundSettings(): SoundSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SOUND_SETTINGS };
    return { ...DEFAULT_SOUND_SETTINGS, ...(JSON.parse(raw) as Partial<SoundSettings>) };
  } catch { return { ...DEFAULT_SOUND_SETTINGS }; }
}

export function saveSoundSettings(s: SoundSettings): void {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch {}
}
