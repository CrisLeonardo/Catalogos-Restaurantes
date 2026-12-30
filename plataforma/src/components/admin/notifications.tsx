'use client';

/* ============================================================
   NOTIFICACIONES DEL ADMIN — la campana y la hoja «Avisos»
   ------------------------------------------------------------
   Dos capas:
   1. In-app (Realtime): sonido y tarjeta mientras Leogin está abierto.
   2. Push (Web Push/VAPID) o notificación de Windows: llega aunque la
      app esté cerrada o en segundo plano.

   Una sola campana (maqueta aprobada 2026-12-29,
   docs/diseno/MAQUETA_AVISOS_SONIDO_2026-12-29.html): abre «Avisos», donde
   están el volumen del aparato, qué avisos insisten hasta que alguien
   atienda y el interruptor de las notificaciones. El punto rojo sale solo
   cuando el sonido está apagado.

   Este componente no suena por su cuenta: cada aviso tiene un dueño único,
   para que dos componentes no suenen encimados por el mismo evento.
   · Pedido nuevo  → new-orders-alert.tsx
   · Llamar mesero → waiter-calls-alert.tsx
   · Cocina        → kitchen-display.tsx
   Quién insiste y hasta cuándo: lib/insistencia.ts.
   Aquí se traducen los INSERT de Realtime a eventos DOM (`order-new`,
   `waiter-call-new`) que esos dueños escuchan, más la notificación del
   sistema.

   kitchenMode=true → sin aviso de llamada al mesero en la pantalla de
   cocina (por diseño: la cocina no atiende mesas).
   ============================================================ */

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { syncRealtimeAuth } from '@/lib/supabase/realtime-auth';
import { vigilarEntrega } from '@/lib/supabase/canal-rechazado';
import { Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { Switch } from '@/components/ui/switch';
import { friendlyError } from '@/lib/friendly-error';
import {
  primeAudio,
  sonarAviso,
  loadSoundSettings,
  saveSoundSettings,
  isAudioUnlocked,
  tryAutoUnlockAudio,
  DEFAULT_SOUND_SETTINGS,
  EVENTO_ABRIR_AVISOS,
  type SoundKind,
  type SoundSettings,
} from '@/lib/sounds';
import type { Order } from '@/types';
import { usePathname as useRutaNavegador } from 'next/navigation';
import { panelBaseFrom, panelHref } from '@/lib/panel-links';
import { shortOrderNumber } from '@/lib/order-number';
import s from './avisos.module.css';

/* ── Leogin Desktop (Tauri): notificaciones nativas ──────────────────────
   Dentro del webview de escritorio, Notification.requestPermission()/
   new Notification() de la Web API NO se resuelven de forma fiable (el
   WebView2 no tiene el mismo manejo de permisos que un navegador real) —
   por eso el plugin tauri-plugin-notification expone su propia API bajo
   window.__TAURI__.notification (habilitado por withGlobalTauri en
   tauri.conf.json). Cuando corre dentro de Leogin Desktop, este componente
   usa esa API en vez de la Web Notification API/Push; fuera de ahí (navegador
   normal) el flujo de abajo sigue sin cambios. */
interface TauriNotificationApi {
  isPermissionGranted: () => Promise<boolean>;
  requestPermission: () => Promise<'granted' | 'denied' | 'default'>;
  sendNotification: (options: { title: string; body?: string }) => void;
}
function getTauriNotification(): TauriNotificationApi | null {
  if (typeof window === 'undefined') return null;
  const t = (window as unknown as { __TAURI__?: { notification?: TauriNotificationApi } }).__TAURI__;
  return t?.notification ?? null;
}

/* ── Web Push helpers ────────────────────────────────────────────────── */
function urlBase64ToUint8Array(b64: string): ArrayBuffer {
  const padding = '='.repeat((4 - (b64.length % 4)) % 4);
  const base64  = (b64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw     = atob(base64);
  const arr     = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr.buffer as ArrayBuffer;
}

async function trySubscribePush(
  reg: ServiceWorkerRegistration,
): Promise<{ sub: PushSubscription | null; errorMsg: string | null }> {
  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapidKey) return { sub: null, errorMsg: 'VAPID_MISSING' };
  try {
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey),
    });
    return { sub, errorMsg: null };
  } catch (e) {
    return { sub: null, errorMsg: e instanceof Error ? e.message : String(e) };
  }
}

async function saveSub(
  sub: PushSubscription,
  restaurantId: string,
  repaso = false,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const json = sub.toJSON();
    const res  = await fetch('/api/push/subscribe', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        restaurantId,
        repaso,
        endpoint: sub.endpoint,
        keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' },
      }),
    });
    if (res.ok) return { ok: true };
    const data = await res.json().catch(() => ({})) as { error?: string };
    return { ok: false, error: data.error ?? `HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Error de red' };
  }
}

async function deleteSub(sub: PushSubscription): Promise<void> {
  try {
    await sub.unsubscribe();
    await fetch('/api/push/subscribe', {
      method:  'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    });
  } catch {}
}

/* ── Tipos ───────────────────────────────────────────────────────────── */
type BellState = 'off' | 'basic' | 'on' | 'blocked' | 'busy';

/** Flag local: el usuario ya activó las notificaciones nativas de Leogin
    Desktop en este dispositivo (permite re-detectarlas en silencio al
    recargar el webview — ver "Detectar estado inicial"). */
const DESKTOP_NOTIF_KEY = 'leogin-desktop-notif-enabled';

/* ── Los avisos que pueden insistir ──────────────────────────────────── */
const AVISOS = [
  { kind: 'order',   clave: 'orderNag',   nombre: 'Pedido nuevo',      insiste: 'Insiste hasta que lo acepten' },
  { kind: 'waiter',  clave: 'waiterNag',  nombre: 'Llamada de mesa',   insiste: 'Insiste hasta «Atendido»' },
  { kind: 'kitchen', clave: 'kitchenNag', nombre: 'Comanda en cocina', insiste: 'Insiste hasta que la reciban' },
] as const;

/* ── Componente principal ────────────────────────────────────────────── */
export default function AdminNotifications({
  restaurantId,
  kitchenMode = false,
  conMesa = true,
  conCocina = true,
}: {
  restaurantId: string;
  kitchenMode?: boolean;
  /** El local recibe llamadas de mesa. */
  conMesa?: boolean;
  /** Esta persona usa la pantalla de Cocina. */
  conCocina?: boolean;
}) {
  const router = useRouter();
  /* Prefijo del origen unico ('' en el subdominio de hoy). Ver lib/panel-links.ts. */
  const base = panelBaseFrom(useRutaNavegador());

  const [state,        setState]        = useState<BellState>('off');
  const [toast,        setToast]        = useState<string | null>(null);
  const [mensaje,      setMensaje]      = useState<{ texto: string; mal?: boolean } | null>(null);
  const [abierta,      setAbierta]      = useState(false);
  const [ajustes,      setAjustes]      = useState<SoundSettings>(DEFAULT_SOUND_SETTINGS);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [sonando,      setSonando]      = useState<SoundKind | null>(null);
  // Diferido a un efecto (no calculado directo en el render) para no
  // desalinear el HTML del servidor con el del cliente al hidratar.
  const [isTauri,      setIsTauri]      = useState(false);
  useEffect(() => { setIsTauri(Boolean(getTauriNotification())); }, []);

  const toastTimer   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sonandoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const kitchenRef   = useRef(kitchenMode);
  const swRegRef     = useRef<ServiceWorkerRegistration | null>(null);

  /* El coalescer de router.refresh() que vivía aquí se fue a NewOrdersAlert,
     que ahora es el dueño único del evento "pedido nuevo" (sonido, tarjeta y
     refresco). Tener dos coalescers separados reaccionando al mismo INSERT
     disparaba dos re-renders del server component por pedido. */

  useEffect(() => { kitchenRef.current = kitchenMode;  }, [kitchenMode]);

  const activarSonido = useCallback(() => {
    primeAudio();
    void tryAutoUnlockAudio().then((listo) => setAudioBlocked(!listo));
  }, []);

  const abrirHoja = useCallback(() => {
    setAjustes(loadSoundSettings());
    setMensaje(null);
    setAbierta(true);
    activarSonido();
  }, [activarSonido]);

  /* «Avisos y sonido» desde otra pantalla (Cocina › ⋯). */
  useEffect(() => {
    window.addEventListener(EVENTO_ABRIR_AVISOS, abrirHoja);
    return () => window.removeEventListener(EVENTO_ABRIR_AVISOS, abrirHoja);
  }, [abrirHoja]);

  /* Desbloquear AudioContext con el primer gesto del usuario (click, tecla o
     toque) en cualquier parte de la página. Sin un gesto previo, el navegador
     deja el AudioContext "suspended": los eventos Realtime que lleguen antes
     (típico justo tras cargar/recargar el panel) muestran el toast/tarjeta
     con normalidad pero suenan en silencio. Mientras siga bloqueado, la
     campana lleva un punto rojo y «Avisos» lo dice. */
  useEffect(() => {
    let cancelled = false;
    setAudioBlocked(!isAudioUnlocked());
    // tryAutoUnlockAudio() espera de verdad el resultado de resume() antes de
    // reportar el estado — un chequeo síncrono aquí mismo casi siempre daría
    // "bloqueado" aunque el contexto termine reanudándose solo un instante
    // después (p. ej. dentro del WebView de Leogin Desktop, que no exige un
    // gesto real). Sin este await, el punto rojo quedaba encendido en cada
    // apertura de la app aunque el sonido sonara con normalidad.
    tryAutoUnlockAudio().then((unlocked) => { if (!cancelled) setAudioBlocked(!unlocked); });
    const events: (keyof DocumentEventMap)[] = ['click', 'pointerdown', 'keydown', 'touchstart'];
    const handler = () => {
      primeAudio();
      setAudioBlocked(!isAudioUnlocked());
      events.forEach((ev) => document.removeEventListener(ev, handler));
    };
    events.forEach((ev) => document.addEventListener(ev, handler, { once: true }));
    return () => {
      cancelled = true;
      events.forEach((ev) => document.removeEventListener(ev, handler));
    };
  }, []);

  /* ── Detectar estado inicial ─────────────────────────────────────── */
  useEffect(() => {
    const tn = getTauriNotification();
    if (tn) {
      // Leogin Desktop: isPermissionGranted() del plugin puede devolver false
      // en cada nueva carga del webview AUNQUE Windows ya haya concedido el
      // permiso — por eso, tras entrar a Cocina y volver (recarga de página)
      // o reabrir la app entera, la campana aparecía apagada un momento
      // (o de plano se quedaba así) y había que "activar" de nuevo aunque las
      // notificaciones reales seguían funcionando. Si el usuario ya las
      // activó antes en este dispositivo (flag local), se muestra 'on' desde
      // el primer render — optimista — y se confirma/corrige en silencio:
      // Windows responde 'granted' al instante sin mostrar ningún diálogo.
      let enabledBefore = false;
      try { enabledBefore = localStorage.getItem(DESKTOP_NOTIF_KEY) === '1'; } catch {}
      if (enabledBefore) setState('on');

      tn.isPermissionGranted()
        .then(async (granted) => {
          if (granted) { setState('on'); return; }
          if (!enabledBefore) { setState('off'); return; }
          try {
            const perm = await tn.requestPermission();
            setState(perm === 'granted' ? 'on' : 'off');
          } catch { setState('off'); }
        })
        .catch(() => { if (!enabledBefore) setState('off'); });
      return;
    }
    if (typeof Notification === 'undefined') return;
    const perm = Notification.permission;
    if (perm === 'denied')   { setState('blocked'); return; }
    if (perm !== 'granted')  { setState('off');     return; }

    if (!('serviceWorker' in navigator)) { setState('basic'); return; }

    navigator.serviceWorker.register('/sw.js').then(async (reg) => {
      swRegRef.current = reg;
      const existing   = await reg.pushManager.getSubscription();
      setState(existing ? 'on' : 'basic');
      // Con dos locales, la campana en verde tiene que valer también para este.
      if (existing) void saveSub(existing, restaurantId, true);
    }).catch(() => setState('basic'));
  }, [restaurantId]);

  /** Notificación de fondo (pedido nuevo / llamada al mesero): dentro de
      Leogin Desktop usa el plugin nativo de Tauri; en navegador, Push/SW si
      hay suscripción activa, si no la Notification API directa. */
  function notifyUser(
    title: string,
    body: string,
    opts?: { tag?: string; url?: string; vibrate?: number[]; requireInteraction?: boolean },
  ) {
    const tn = getTauriNotification();
    if (tn) {
      try { tn.sendNotification({ title, body }); } catch {}
      return;
    }
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    try {
      const reg = swRegRef.current;
      if (reg) {
        reg.showNotification(title, {
          body, icon: '/icon-192.png', badge: '/badge.svg',
          tag: opts?.tag,
          data: opts?.url ? { url: opts.url } : undefined,
          vibrate: opts?.vibrate,
          requireInteraction: opts?.requireInteraction,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any);
      } else {
        const n = new Notification(title, { body, tag: opts?.tag });
        if (opts?.url) n.onclick = () => { window.focus(); router.push(opts.url!); };
      }
    } catch {}
  }

  /* ── Realtime: pedidos y llamadas al mesero ──────────────────────── */
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let retryDelay = 2000;
    const { ready, stop: stopAuthSync } = syncRealtimeAuth(supabase);

    function connect() {
      // Guarda contra re-entradas: unsubscribe()/removeChannel() puede disparar
      // el mismo callback de status de forma síncrona (p. ej. pasa a 'CLOSED'
      // en la misma pila que lo originó) — sin este freno, `closing` seguiría
      // siendo false y se llamaría a sí mismo indefinidamente hasta reventar
      // el stack ("Maximum call stack size exceeded").
      let closing = false;
      const ch = supabase
        .channel(`orders-notify-${restaurantId}-${crypto.randomUUID().slice(0, 8)}`)

        /* ── Pedido nuevo ── */
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${restaurantId}` }, (payload) => {
          const order = payload.new as Order;
          if (order.restaurant_id !== restaurantId) return;
          /* Un pedido con mesero lo tomó una persona del local y ya salió a
             cocina: no hay nada que avisar. Hay que mirarlo AQUÍ y no por el
             estado, porque `place_order` lo inserta en NEW y lo pasa a PREP
             en un UPDATE aparte — el INSERT llega diciendo NEW, y cada
             comanda que mandaba un mesero hacía sonar «Pedido nuevo», con
             tarjeta fija que tapaba «Cobrar y cerrar mesa» hasta que alguien
             pulsara «Visto». */
          if (order.waiter_id) return;

          // Avisa a NewOrdersAlert en el mismo tick (sin esperar su propio
          // canal). NewOrdersAlert es la única fuente de verdad del SONIDO y
          // de la tarjeta de pedido nuevo: combina este evento con su canal de
          // respaldo, el sondeo de 12 s y el puente del push, y dispara el
          // audio una sola vez sin importar por cuál vía se enteró. Antes este
          // componente sonaba por su cuenta y mostraba un toast de 5 s: si el
          // socket se caía no pasaba nada, y si nadie miraba en esos 5 s el
          // pedido quedaba invisible.
          window.dispatchEvent(new CustomEvent('order-new', { detail: order }));

          // Notificación de fondo (en navegador, refuerza el push que ya
          // disparó el servidor; en Leogin Desktop es la única vía real).
          {
            const typeLabel =
              order.order_type === 'DELIVERY' ? 'A domicilio'
              : order.order_type === 'DINE_IN' ? 'Comer en local' : 'Para llevar';
            const body = `${shortOrderNumber(order.order_number)} · ${order.customer_name} · ${typeLabel}`;
            notifyUser('🛎 Nuevo pedido', body, { tag: order.id, url: panelHref(base, '/admin/pedidos'), vibrate: [200, 100, 200] });
          }
        })

        /* ── Llamada al mesero ── */
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'waiter_calls', filter: `restaurant_id=eq.${restaurantId}` }, (payload) => {
          const call = payload.new as {
            id: string; restaurant_id: string; table_number: number | null;
            created_at: string; resolved_at: string | null;
          };
          if (call.restaurant_id !== restaurantId || call.resolved_at) return;

          // Avisa al WaiterCallsAlert en el mismo tick (sin esperar su propio canal).
          // WaiterCallsAlert es la única fuente de verdad para el SONIDO de mesero:
          // combina este evento con su propio canal de respaldo y el polling de 20s,
          // así que dispara el audio una sola vez sin importar por cuál vía se enteró.
          window.dispatchEvent(new CustomEvent('waiter-call-new', { detail: call }));

          // En modo cocina NO llegan alertas de llamada al mesero.
          if (kitchenRef.current) return;

          const tableLabel = call.table_number ? ` · Mesa ${call.table_number}` : '';

          if (toastTimer.current) clearTimeout(toastTimer.current);
          setToast(`Llamada al mesero${tableLabel}`);
          toastTimer.current = setTimeout(() => setToast(null), 8000);

          {
            const body = `Un cliente${tableLabel} necesita atención.`;
            notifyUser('🔔 Llamada al mesero', body, {
              url: panelHref(base, '/admin/mesas'),
              vibrate: [300, 100, 300, 100, 300, 200, 600],
              requireInteraction: true,
            });
          }
        });
      // El socket puede caerse en silencio (red inestable, laptop en
      // suspensión, JWT que tarda en refrescar) y el canal no se
      // reconecta solo — sin esto, el toast/sonido deja de llegar hasta
      // recargar la página. Reintentar con backoff exponencial (máx 30s).
      const caido = () => {
        if (cancelled || closing) return;
        closing = true;
        supabase.removeChannel(ch);
        retryTimer = setTimeout(() => { if (!cancelled) connect(); }, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 30_000);
      };
      vigilarEntrega(ch, { entrega: () => { retryDelay = 2000; }, rechazo: caido }).subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') caido();
      });
      channel = ch;
    }

    (async () => {
      await ready;
      if (cancelled) return;
      connect();
    })();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (channel) supabase.removeChannel(channel);
      stopAuthSync();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId, router]);

  function cambiar(parte: Partial<SoundSettings>) {
    const siguiente = { ...ajustes, ...parte };
    setAjustes(siguiente);
    saveSoundSettings(siguiente);
  }

  async function probar(kind: SoundKind) {
    primeAudio();
    const listo = isAudioUnlocked() || await tryAutoUnlockAudio();
    setAudioBlocked(!listo);
    if (!listo) return;
    if (ajustes.volume <= 0) { setMensaje({ texto: 'Sube el volumen para oírlo.' }); return; }
    setMensaje(null);
    sonarAviso(kind, { force: true });
    setSonando(kind);
    if (sonandoTimer.current) clearTimeout(sonandoTimer.current);
    sonandoTimer.current = setTimeout(() => setSonando(null), 1600);
  }

  /* ── Avisar con Leogin cerrado ───────────────────────────────────── */
  const informar = (texto: string) => setMensaje({ texto });
  const fallar = (texto: string) => setMensaje({ texto, mal: true });

  async function alternarNotificaciones(activar: boolean) {
    if (state === 'busy') return;
    primeAudio();
    setMensaje(null);

    // Leogin Desktop: permiso nativo de Windows, sin Push/Service Worker.
    const tn = getTauriNotification();
    if (tn) {
      if (!activar) { informar('En la computadora se quitan desde Windows: Configuración → Sistema → Notificaciones.'); return; }
      if (state === 'blocked') { fallar('Actívalas en Windows: Configuración → Sistema → Notificaciones → Leogin.'); return; }
      setState('busy');
      let perm: 'granted' | 'denied' | 'default';
      try { perm = await tn.requestPermission(); } catch { perm = 'denied'; }
      if (perm === 'granted') {
        setState('on');
        try { localStorage.setItem(DESKTOP_NOTIF_KEY, '1'); } catch {}
        try { tn.sendNotification({ title: 'Notificaciones activadas', body: 'Te avisaremos aquí cuando entre un pedido nuevo.' }); } catch {}
      } else {
        setState('blocked');
        try { localStorage.removeItem(DESKTOP_NOTIF_KEY); } catch {}
        fallar('Actívalas en Windows: Configuración → Sistema → Notificaciones → Leogin.');
      }
      return;
    }

    if (!activar) {
      setState('busy');
      try {
        const reg = swRegRef.current ?? await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) await deleteSub(sub);
      } catch {}
      setState('basic');
      return;
    }

    if (typeof Notification === 'undefined' || !('serviceWorker' in navigator)) {
      fallar('Este navegador no permite avisar con Leogin cerrado.');
      return;
    }
    if (state === 'blocked') {
      fallar('El navegador las bloqueó. Toca el candado de la barra de direcciones y elige «Permitir».');
      return;
    }

    setState('busy');

    let perm: NotificationPermission;
    try {
      perm = await Notification.requestPermission();
    } catch {
      perm = 'default';
    }

    if (perm === 'denied') {
      setState('blocked');
      fallar('El navegador las bloqueó. Toca el candado de la barra de direcciones y elige «Permitir».');
      return;
    }
    if (perm !== 'granted') {
      setState('off');
      informar('Acepta el permiso de notificaciones para continuar.');
      return;
    }

    try {
      let reg = swRegRef.current;
      if (!reg) {
        reg = await navigator.serviceWorker.register('/sw.js');
        swRegRef.current = reg;
      }
      await navigator.serviceWorker.ready;

      const { sub, errorMsg } = await trySubscribePush(reg);

      if (sub) {
        const result = await saveSub(sub, restaurantId);
        if (result.ok) {
          setState('on');
          reg.showNotification('Notificaciones activadas', {
            body: 'Te avisaremos aquí cuando entre un pedido nuevo.',
            icon: '/icon-192.png',
            badge: '/badge.svg',
          });
        } else {
          setState('basic');
          fallar(`No se pudo guardar: ${result.error ?? 'intenta de nuevo'}.`);
        }
      } else {
        setState('basic');
        if (errorMsg === 'VAPID_MISSING') {
          fallar('Falta NEXT_PUBLIC_VAPID_PUBLIC_KEY en el servidor.');
        } else if (errorMsg?.includes('registration failed') || errorMsg?.includes('not https')) {
          fallar('Las notificaciones requieren HTTPS en el dominio principal.');
        } else {
          fallar(`No se pudo activar: ${errorMsg ?? 'error desconocido'}.`);
        }
      }
    } catch (e) {
      setState('basic');
      fallar(friendlyError(e));
    }
  }

  const notificaciones =
    state === 'busy'    ? 'Configurando…' :
    state === 'blocked' ? (isTauri ? 'Bloqueadas por Windows' : 'Bloqueadas por el navegador') :
    state === 'on'      ? 'Llega como notificación a este aparato' :
    'Apagado: solo con Leogin abierto';

  const filas = AVISOS.filter((a) => (a.kind !== 'waiter' || conMesa) && (a.kind !== 'kitchen' || conCocina || kitchenMode));
  const volumen = Math.round(ajustes.volume * 100);

  return (
    <>
      <button
        type="button"
        onClick={abrirHoja}
        className="glass-quiet press tap44"
        title="Avisos"
        aria-label={audioBlocked ? 'Avisos: el sonido está apagado' : 'Avisos'}
        aria-haspopup="dialog"
        style={{
          width: 42, height: 42, borderRadius: 'var(--radius-lg)', border: 'none', background: 'none',
          display: 'grid', placeItems: 'center', color: 'var(--u-text)', cursor: 'pointer', position: 'relative',
        }}
      >
        <Icon name="bell" size={19} />
        {audioBlocked && <span className={s.punto} aria-hidden="true" />}
      </button>

      {/* Portal: en pantalla completa la barra de arriba se oculta. */}
      {abierta && createPortal(
        <HojaOperativa label="Avisos" resumen={<span className={s.rotulo}>En este aparato</span>} className={s.hoja} onClose={() => setAbierta(false)}>
          {audioBlocked && (
            <div className={s.alerta}>
              <i aria-hidden="true" />
              <span role="status">El sonido está apagado</span>
              <Button type="button" size="touch" onClick={activarSonido}>Activar</Button>
            </div>
          )}

          <p className={s.rotulo}>Volumen</p>
          <div className={s.volumen}>
            <Icon name="volume" size={18} aria-hidden />
            <input
              type="range" min={0} max={100} step={5} value={volumen} aria-label="Volumen" aria-valuetext={`${volumen} %`}
              onChange={(e) => cambiar({ volume: Number(e.target.value) / 100 })}
            />
            <output>{volumen}%</output>
          </div>

          <p className={s.rotulo}>Sigue sonando si nadie atiende · cada 20 s</p>
          <ul className={s.lista}>
            {filas.map((a) => (
              <li key={a.kind} className={s.fila}>
                <button type="button" className={s.probar} data-sonando={sonando === a.kind || undefined}
                  aria-label={`Probar ${a.nombre}`} title="Probar" onClick={() => void probar(a.kind)}>
                  <Icon name="play" size={16} aria-hidden />
                </button>
                <label className={s.toca}>
                  <span className={s.texto}>
                    <strong>{a.nombre}</strong>
                    <small>{ajustes[a.clave] ? a.insiste : 'Solo suena al llegar'}</small>
                  </span>
                  <Switch checked={ajustes[a.clave]} onCheckedChange={(v) => cambiar({ [a.clave]: v })} />
                </label>
              </li>
            ))}
          </ul>

          <div className={s.aparte}>
            <div className={s.fila}>
              <label className={s.toca}>
                <span className={s.texto}>
                  <strong>Avisar con Leogin cerrado</strong>
                  <small>{notificaciones}</small>
                </span>
                <Switch checked={state === 'on'} disabled={state === 'busy'} onCheckedChange={(v) => void alternarNotificaciones(v)} />
              </label>
            </div>
          </div>
          {mensaje && <p className={s.mensaje} data-mal={mensaje.mal || undefined} role={mensaje.mal ? 'alert' : 'status'}>{mensaje.texto}</p>}
        </HojaOperativa>,
        document.body,
      )}

      {/* ── Toast pedido/mesero ── */}
      {toast && (
        <div
          className="glass anim-slide-up"
          style={{
            /* Centrado con márgenes, no con `translateX(-50%)`: la clase
               `anim-slide-up` anima `transform` con `both` y se queda con
               la última palabra — el aviso acababa con el canto izquierdo
               en el centro. Y por encima de la barra de destinos del
               teléfono, que a 24 px del suelo lo tapaba entero. */
            position: 'fixed', left: 0, right: 0, marginInline: 'auto', width: 'max-content',
            bottom: 'calc(24px + var(--adm-nav-h) + env(safe-area-inset-bottom, 0px))',
            zIndex: 80, padding: '12px 20px', borderRadius: 'var(--radius-full)',
            fontSize: 13, fontWeight: 600, color: 'var(--u-text)', whiteSpace: 'nowrap',
            pointerEvents: 'none', maxWidth: '92vw', overflow: 'hidden', textOverflow: 'ellipsis',
          }}
        >
          {toast}
        </div>
      )}
    </>
  );
}
