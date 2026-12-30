'use client';

/* ============================================================
   BLOQUEO DE PANTALLA (2026-12-29)
   ------------------------------------------------------------
   El aparato cuenta su rato sin uso y, al pasar el tiempo de Ajustes, tapa
   el panel. La página sigue montada debajo: los pedidos llegan y suenan, y
   al volver todo está donde quedó. La sesión no se cierra.

   El servidor guarda la marca (lib/auth/bloqueo.ts) para que recargar no la
   abra. Sin internet no se bloquea solo: no habría cómo desbloquear.

   Maqueta: docs/diseno/MAQUETA_BLOQUEO_CON_PIN_2026-12-28.html
   ============================================================ */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { PuntosPin, TecladoPin } from '@/components/admin/teclado-pin';
import { Button } from '@/components/ui/button';
import { AvisoFlotante } from '@/components/ui/aviso-flotante';
import { datosDelBloqueo, desbloquear, type DatosDelBloqueo } from '@/lib/actions/bloqueo';
import { getPendingNewOrders } from '@/lib/actions/orders';
import { changeOperatorUser } from '@/lib/actions/operator';
import { verifyStaffPin, type PinStaffMember } from '@/lib/actions/staff-pin';
import { AVISO_DE_USO_MS, type MinutosDeBloqueo } from '@/lib/bloqueo-opciones';
import { primerNombre } from '@/lib/personal-acceso';
import { PIN_LENGTH } from '@/lib/staff-pin-constants';
import pin from '../staff-pin-login.module.css';
import s from './bloqueo.module.css';

const RUTA = '/api/sesion/pantalla';
const EVENTO = 'leogin:bloquear';
const CANAL = 'leogin-pantalla';

/** «Bloquear ahora», desde el menú de la cuenta. */
export const bloquearAhora = () => window.dispatchEvent(new Event(EVENTO));

/* Para quién quedó bloqueada en esta pestaña: el botón «atrás» puede montar
   otra pantalla con datos de antes de bloquear. */
let bloqueadaPara: string | null = null;

/* Con la pantalla bloqueada ningún atajo de atrás puede actuar. Se apunta al
   cargar el módulo para ir antes que los de las pantallas. */
let teclas: ((e: KeyboardEvent) => void) | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    if (!teclas) return;
    e.stopImmediatePropagation();
    teclas(e);
  }, true);
}

async function estado(method: 'GET' | 'POST' = 'GET'): Promise<{ usuario: string | null; sinUsoMs?: number }> {
  const r = await fetch(RUTA, { method, cache: 'no-store' });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

interface Props {
  userId: string;
  minutos: MinutosDeBloqueo;
  /** El servidor no tiene marca vigente para esta persona. */
  bloqueada: boolean;
  /** Nombre que se enseña arriba: el restaurante, o «Mi cuenta». */
  local: string;
  restaurantId: string | null;
}

export default function BloqueoDePantalla({ userId, minutos, bloqueada, local, restaurantId }: Props) {
  const [cerrada, setCerrada] = useState(() => minutos > 0 && (bloqueada || bloqueadaPara === userId));
  const [sinInternet, setSinInternet] = useState(false);
  const ultima = useRef(0);
  const avisado = useRef(0);
  const canal = useRef<BroadcastChannel | null>(null);

  const cerrar = useCallback((decirlo = true) => {
    bloqueadaPara = userId;
    setCerrada(true);
    if (!decirlo) return;
    void fetch(RUTA, { method: 'DELETE', keepalive: true }).catch(() => {});
    canal.current?.postMessage('cerrada');
  }, [userId]);

  const abrir = useCallback((decirlo = true) => {
    bloqueadaPara = null;
    ultima.current = Date.now();
    setCerrada(false);
    if (decirlo) canal.current?.postMessage('abierta');
  }, []);

  // El servidor dice que ya no hay marca (venció, o se bloqueó en otra parte).
  const [vista, setVista] = useState(bloqueada);
  if (vista !== bloqueada) {
    setVista(bloqueada);
    if (bloqueada && minutos > 0) setCerrada(true);
  }

  useEffect(() => { if (cerrada) bloqueadaPara = userId; }, [cerrada, userId]);

  useEffect(() => {
    if (!minutos) { bloqueadaPara = null; return; }
    const limite = minutos * 60_000;
    let revisando = false;
    ultima.current = Date.now();

    async function revisar() {
      if (bloqueadaPara || revisando || Date.now() - ultima.current < limite || !navigator.onLine) return;
      revisando = true;
      try {
        const e = await estado();
        // Otra ventana pudo estar en uso: el servidor sabe cuándo fue lo último.
        if (e.usuario === userId && (e.sinUsoMs ?? 0) < limite) ultima.current = Date.now() - (e.sinUsoMs ?? 0);
        else cerrar();
      } catch {
        /* Sin internet no se bloquea solo. */
      } finally {
        revisando = false;
      }
    }

    function usar() {
      if (bloqueadaPara) return;
      const ahora = Date.now();
      // Tocar un aparato que llevaba rato solo no cuenta como uso.
      if (ahora - ultima.current >= limite) { void revisar(); return; }
      ultima.current = ahora;
      if (ahora - avisado.current < AVISO_DE_USO_MS) return;
      avisado.current = ahora;
      estado('POST').then((e) => { if (e.usuario !== userId) cerrar(); }).catch(() => {});
    }

    function pedido() {
      if (navigator.onLine) cerrar();
      else setSinInternet(true);
    }

    const bc = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CANAL);
    canal.current = bc;
    if (bc) {
      bc.onmessage = (ev) => {
        if (ev.data === 'cerrada') cerrar(false);
        else estado().then((e) => { if (e.usuario === userId) abrir(false); }).catch(() => {});
      };
    }

    // Quedó puesta por el botón «atrás»: si ya se entró de nuevo, se quita.
    if (bloqueadaPara === userId) estado().then((e) => { if (e.usuario === userId) abrir(false); }).catch(() => {});

    const usos = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'touchmove', 'wheel'] as const;
    usos.forEach((n) => window.addEventListener(n, usar, { capture: true, passive: true }));
    window.addEventListener(EVENTO, pedido);
    window.addEventListener('focus', revisar);
    document.addEventListener('visibilitychange', revisar);
    const reloj = setInterval(revisar, 5_000);
    return () => {
      usos.forEach((n) => window.removeEventListener(n, usar, { capture: true }));
      window.removeEventListener(EVENTO, pedido);
      window.removeEventListener('focus', revisar);
      document.removeEventListener('visibilitychange', revisar);
      clearInterval(reloj);
      bc?.close();
      canal.current = null;
    };
  }, [minutos, userId, cerrar, abrir]);

  return (
    <>
      {sinInternet && (
        <AvisoFlotante
          tono="error"
          titulo="Sin internet no se puede bloquear"
          detalle="No habría cómo desbloquear hasta que vuelva."
          onCerrar={() => setSinInternet(false)}
        />
      )}
      {cerrada && minutos > 0 && (
        <PantallaBloqueada local={local} restaurantId={restaurantId} onAbrir={() => abrir()} onSalir={() => { bloqueadaPara = null; }} />
      )}
    </>
  );
}

/* ── Lo que se ve ─────────────────────────────────────────── */

export function PantallaBloqueada({ local, restaurantId, onAbrir, onSalir, inicial = null }: {
  local: string;
  restaurantId: string | null;
  onAbrir: () => void;
  onSalir: () => void;
  /** Para pintarla sin preguntar al servidor. */
  inicial?: DatosDelBloqueo | null;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const [datos, setDatos] = useState<DatosDelBloqueo | null>(inicial);
  /* 'yo' = quien la dejó; 'elegir' = los nombres; alguien = su PIN. */
  const [quien, setQuien] = useState<'yo' | 'elegir' | PinStaffMember>('yo');
  const [marcado, setMarcado] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [probando, setProbando] = useState(false);

  /* Modal: deja inerte todo lo demás. Si después se abre otro diálogo, vuelve
     a ponerse encima. */
  useLayoutEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    const subir = () => { d.close(); d.showModal(); titulo.current?.focus(); };
    if (!d.open) d.showModal();
    titulo.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const otros = new MutationObserver((cambios) => {
      if (cambios.some((c) => c.target !== d && c.target instanceof HTMLDialogElement && c.target.matches(':modal'))) subir();
    });
    otros.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
    return () => {
      otros.disconnect();
      document.body.style.overflow = overflow;
      d.close();
    };
  }, []);

  useEffect(() => {
    if (inicial) return;
    datosDelBloqueo(restaurantId).then((r) => { if (r) setDatos(r); }).catch(() => {});
  }, [restaurantId, inicial]);

  async function probar(completo: string) {
    setProbando(true);
    setError(null);
    try {
      if (typeof quien === 'object') {
        const fd = new FormData();
        fd.set('restaurantId', restaurantId ?? '');
        fd.set('profileId', quien.id);
        fd.set('pin', completo);
        const r = await verifyStaffPin(null, fd);
        if (r && 'url' in r) { onSalir(); window.location.assign(r.url); return; }
        setError(r && 'error' in r ? r.error : 'No se pudo entrar.');
      } else {
        const r = await desbloquear(completo);
        if ('ok' in r) { onAbrir(); return; }
        if (r.sinSesion) { onSalir(); window.location.reload(); return; }
        setError(r.error);
      }
    } catch {
      setError('Sin conexión. Inténtalo de nuevo.');
    }
    setMarcado('');
    setProbando(false);
  }

  function digito(d: string) {
    if (probando || marcado.length >= PIN_LENGTH) return;
    const siguiente = marcado + d;
    setError(null);
    setMarcado(siguiente);
    if (siguiente.length === PIN_LENGTH) void probar(siguiente);
  }
  const borrar = () => { if (!probando) { setError(null); setMarcado((p) => p.slice(0, -1)); } };

  // El teclado de la PC también marca el PIN.
  useEffect(() => {
    teclas = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || quien === 'elegir') return;
      if (/^\d$/.test(e.key)) { e.preventDefault(); digito(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); borrar(); }
    };
    return () => { teclas = null; };
  });

  function cambiarA(siguiente: 'yo' | 'elegir' | PinStaffMember) {
    setQuien(siguiente);
    setMarcado('');
    setError(null);
    requestAnimationFrame(() => titulo.current?.focus());
  }

  /* Salir de verdad: se cierra la sesión de este aparato y se vuelve a entrar. */
  const salir = (texto: string, boton = false) => (
    <form action={changeOperatorUser} onSubmit={onSalir} className={boton ? s.ancho : undefined}>
      {boton
        ? <Button type="submit" size="action" className="w-full">{texto}</Button>
        : <button type="submit" className={pin.enlace}>{texto}</button>}
    </form>
  );

  const sinPin = datos?.tienePin === false;
  const nombre = primerNombre(typeof quien === 'object' ? quien.full_name : datos?.nombre ?? null);
  const gente = datos?.gente ?? [];

  return (
    <dialog
      ref={dialogo}
      className={s.pantalla}
      aria-label="Pantalla bloqueada"
      onCancel={(e) => e.preventDefault()}
      // Dos Escape seguidos la cierran aunque se cancele: se vuelve a abrir.
      onClose={(e) => { const d = e.currentTarget; if (d.isConnected && !d.open) d.showModal(); }}
    >
      <div className={s.dentro}>
        <div className={s.lado}>
          <p className={s.local}><Icon name="lock" size={16} />{local} · pantalla bloqueada</p>
          <Reloj />
          {restaurantId && <Esperando restaurantId={restaurantId} />}
        </div>

        <div className={pin.pin}>
          {quien === 'elegir' ? (
            <>
              <h2 className={pin.titulo} ref={titulo} tabIndex={-1}>¿Quién eres?</h2>
              <div className={`${pin.nombres} ${s.ancho}`} style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', marginTop: 16 }}>
                {gente.map((m) => (
                  <button key={m.id} type="button" className={pin.nombre} onClick={() => cambiarA(m)}>
                    <b>{m.full_name || 'Sin nombre'}</b>
                    {m.puesto && <span>{m.puesto}</span>}
                  </button>
                ))}
              </div>
              <div className={s.enlaces}>
                {salir('Entrar con correo o Google')}
                <button type="button" className={pin.enlace} onClick={() => cambiarA('yo')}>Volver</button>
              </div>
            </>
          ) : sinPin && quien === 'yo' ? (
            <>
              <h2 className={pin.titulo} ref={titulo} tabIndex={-1}>{nombre ? `Hola, ${nombre}` : 'Hola'}</h2>
              <p className={pin.texto} style={{ margin: '8px 0 20px' }}>Todavía no tienes PIN. Entra otra vez con tu cuenta para seguir.</p>
              {salir('Entrar con mi cuenta', true)}
              {gente.length > 0 && <button type="button" className={pin.enlace} onClick={() => cambiarA('elegir')}>Soy otra persona</button>}
            </>
          ) : (
            <>
              <h2 className={pin.titulo} ref={titulo} tabIndex={-1}>{nombre ? `Hola, ${nombre}` : 'Hola'}</h2>
              <PuntosPin escritos={marcado.length} />
              <p className={pin.aviso} role="status" data-error={error ? '' : undefined}>
                {error ?? (probando ? 'Abriendo…' : `Marca tu PIN de ${PIN_LENGTH} dígitos.`)}
              </p>
              <TecladoPin onDigito={digito} onBorrar={borrar} ocupado={probando} />
              {typeof quien === 'object'
                ? <button type="button" className={pin.enlace} onClick={() => cambiarA('elegir')} disabled={probando}>Volver</button>
                : gente.length > 0
                  ? <button type="button" className={pin.enlace} onClick={() => cambiarA('elegir')} disabled={probando}>Soy otra persona</button>
                  : salir('Soy otra persona')}
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}

function Reloj() {
  const [ahora, setAhora] = useState<Date | null>(null);
  useEffect(() => {
    const tic = () => setAhora(new Date());
    const primero = setTimeout(tic, 0);
    const cada = setInterval(tic, 10_000);
    return () => { clearTimeout(primero); clearInterval(cada); };
  }, []);
  if (!ahora) return null;
  const fecha = ahora.toLocaleDateString('es-GT', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  return (
    <div className={s.reloj}>
      <b>{ahora.toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit', hour12: false })}</b>
      <span>{fecha.charAt(0).toUpperCase() + fecha.slice(1)}</span>
    </div>
  );
}

/** Cuántos pedidos esperan. Sin nombres ni dinero; sin ninguno, nada. */
function Esperando({ restaurantId }: { restaurantId: string }) {
  const [nuevos, setNuevos] = useState<{ cuantos: number; hace: number } | null>(null);
  useEffect(() => {
    let vivo = true;
    const mirar = () => getPendingNewOrders(restaurantId).then((lista) => {
      if (!vivo || !lista) return;
      const ultimo = lista.at(-1);
      setNuevos(ultimo ? { cuantos: lista.length, hace: Math.floor((Date.now() - Date.parse(ultimo.created_at)) / 60_000) } : null);
    }).catch(() => {});
    void mirar();
    const cada = setInterval(mirar, 15_000);
    return () => { vivo = false; clearInterval(cada); };
  }, [restaurantId]);

  if (!nuevos) return null;
  return <AvisoDeNuevos {...nuevos} />;
}

export function AvisoDeNuevos({ cuantos, hace }: { cuantos: number; hace: number }) {
  return (
    <div className={s.nuevos} role="status">
      <i aria-hidden="true" />
      <div>
        <b>{cuantos === 1 ? '1 pedido nuevo' : `${cuantos} pedidos nuevos`}</b>
        <span>{hace < 1 ? 'ahora mismo' : `hace ${hace} min`}</span>
      </div>
    </div>
  );
}
