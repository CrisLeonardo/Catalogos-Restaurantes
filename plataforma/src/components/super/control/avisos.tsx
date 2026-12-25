'use client';

/* Los avisos al celular: en qué aparatos y de qué. Mismo service worker y
   misma clave que los avisos de los restaurantes; otra lista (mig. 138). */

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { guardarAviso } from '@/lib/actions/control-ajustes';
import { AVISOS, type TipoDeAviso } from '@/lib/super/avisos';
import { Interruptor, useAccion } from './formulario';
import s from './control.module.css';

const CLAVE = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function claveEnBytes(b64: string): ArrayBuffer {
  const crudo = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(crudo, (c) => c.charCodeAt(0)).buffer as ArrayBuffer;
}

type Aqui = 'mirando' | 'no-se-puede' | 'sin-clave' | 'bloqueado' | 'apagado' | 'encendido';

const TEXTO: Record<Aqui, string> = {
  mirando: 'Mirando este aparato…',
  'no-se-puede': 'Este navegador no puede recibir avisos. En iPhone, primero agrega Leogin a la pantalla de inicio.',
  'sin-clave': 'Falta poner en el servidor las claves para mandar avisos.',
  bloqueado: 'Este navegador tiene bloqueados los avisos de Leogin. Permítelos en sus ajustes y recarga.',
  apagado: 'Aquí no te llega nada todavía.',
  encendido: 'Aquí ya te llegan.',
};

export function AvisosAqui({ aparatos }: { aparatos: string[] | null }) {
  const router = useRouter();
  const [aqui, setAqui] = useState<Aqui>('mirando');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    (async (): Promise<Aqui> => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return 'no-se-puede';
      if (!CLAVE) return 'sin-clave';
      if (Notification.permission === 'denied') return 'bloqueado';
      const registro = await navigator.serviceWorker.register('/sw.js');
      const sub = await registro.pushManager.getSubscription();
      // El navegador puede tener la suscripción de un restaurante: manda la lista de la base.
      return sub && aparatos?.includes(sub.endpoint) ? 'encendido' : 'apagado';
    })().catch((): Aqui => 'no-se-puede').then((e) => { if (vivo) setAqui(e); });
    return () => { vivo = false; };
  }, [aparatos]);

  async function cambiar(encender: boolean) {
    setOcupado(true); setError(null);
    try {
      if (encender && (await Notification.requestPermission()) !== 'granted') { setAqui('bloqueado'); return; }
      const registro = await navigator.serviceWorker.ready;
      const sub = (await registro.pushManager.getSubscription())
        ?? (encender ? await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveEnBytes(CLAVE!) }) : null);
      // Al apagar no se da de baja la del navegador: puede ser también de un restaurante.
      const r = sub && await fetch('/api/push/super', {
        method: encender ? 'POST' : 'DELETE', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: sub.endpoint, keys: sub.toJSON().keys }),
      });
      if (r && !r.ok) { setError('No se pudo guardar. Inténtalo de nuevo.'); return; }
      setAqui(encender ? 'encendido' : 'apagado');
      router.refresh();
    } catch {
      setError('No se pudo cambiar. Revisa la conexión e inténtalo de nuevo.');
    } finally {
      setOcupado(false);
    }
  }

  const otros = aparatos ? aparatos.length - (aqui === 'encendido' ? 1 : 0) : 0;
  return (
    <section className={s.tarj}>
      <div className={s.lin}>
        <div>
          <b>En este aparato</b>
          <small>{TEXTO[aqui]}{otros > 0 && ` También ${otros === 1 ? 'te llegan en otro aparato' : `te llegan en otros ${otros} aparatos`}.`}</small>
        </div>
        {aqui === 'apagado' && <button type="button" className={`${s.boton} ${s.principal}`} disabled={ocupado} onClick={() => void cambiar(true)}>{ocupado ? 'Encendiendo…' : 'Avisarme aquí'}</button>}
        {aqui === 'encendido' && <button type="button" className={s.boton} disabled={ocupado} onClick={() => void cambiar(false)}>Dejar de avisarme</button>}
        {error && <p className={`${s.error} ${s.entero}`} role="alert">{error}</p>}
      </div>
    </section>
  );
}

export function QueAvisa({ apagados: alEntrar }: { apagados: TipoDeAviso[] | null }) {
  const [apagados, setApagados] = useState(alEntrar ?? []);
  const { correr, pendiente, error } = useAccion();
  const cambiar = (tipo: TipoDeAviso, encendido: boolean) => correr(() => guardarAviso(tipo, encendido), {
    alTerminar: () => setApagados((a) => (encendido ? a.filter((t) => t !== tipo) : [...a, tipo])),
  });
  return (
    <section className={s.tarj}>
      {AVISOS.map((a) => (
        <Interruptor
          key={a.tipo} nombre={a.nombre} detalle={a.detalle} bloqueado={a.fijo || pendiente || !alEntrar}
          encendido={!apagados.includes(a.tipo)} alCambiar={(v) => cambiar(a.tipo, v)}
        />
      ))}
      {error && <p className={`${s.error} ${s.caja}`} role="alert">{error}</p>}
    </section>
  );
}
