'use client';

/* La hoja de un asunto: las pruebas, el mensaje ya escrito y las dos salidas,
   «Ya quedó» o que vuelva a salir otro día. La usan Hoy y la ficha. */

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { useToastManager } from '@/components/ui/toast';
import { posponerAsunto, resolverAsunto, type ResultadoCola } from '@/lib/actions/super-cola';
import type { Asunto } from '@/lib/super/cola';
import s from './control.module.css';

export type Contacto = { dueno: string | null; telefono: string | null; whatsapp: string | null };

const PLAZOS = [{ texto: 'Mañana', dias: 1 }, { texto: 'En una semana', dias: 7 }, { texto: 'En un mes', dias: 30 }];

/** Las 8 de la mañana de Guatemala, dentro de tantos días. */
function enDias(dias: number): string {
  const d = new Date(Date.now() - 6 * 3_600_000 + dias * 86_400_000);
  return `${d.toISOString().slice(0, 10)}T14:00:00Z`;
}

export default function HojaAsunto({ asunto, contacto, guarda, alCerrar, enSuFicha }: {
  asunto: Asunto;
  contacto?: Contacto;
  /** false si no se pudo leer lo guardado: se ve, pero no se cambia nada. */
  guarda: boolean;
  alCerrar: () => void;
  enSuFicha?: boolean;
}) {
  const toast = useToastManager();
  const [mensaje, setMensaje] = useState(asunto.mensaje ?? '');
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();
  const id = { clave: asunto.clave, restaurantId: asunto.restaurantId, firma: asunto.firma };
  const quien = [contacto?.dueno, contacto?.telefono].filter(Boolean).join(', ');

  function hacer(accion: () => Promise<ResultadoCola>, aviso: string) {
    setError(null);
    start(async () => {
      const r = await accion().catch(() => ({ error: 'No se pudo guardar. Revisa la conexión e inténtalo de nuevo.' }));
      if ('error' in r) { setError(r.error); return; }
      alCerrar();
      toast.add({ title: aviso, type: 'success' });
    });
  }

  return (
    <HojaOperativa
      className={s.hoja} label={asunto.nombre} onClose={alCerrar}
      resumen={asunto.frase}
      footer={(
        <>
          <button type="button" className={s.boton} disabled={pendiente || !guarda} onClick={() => hacer(() => resolverAsunto(id), `Listo: ${asunto.nombre}`)}>Ya quedó</button>
          {asunto.mensaje !== null && contacto?.whatsapp && (
            <a className={`${s.boton} ${s.principal}`} href={`https://wa.me/${contacto.whatsapp}?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer">
              <Icon name="whatsapp" size={18} strokeWidth={1.5} />Abrir WhatsApp
            </a>
          )}
          {asunto.mensaje !== null && !contacto?.whatsapp && asunto.restaurantId && (
            <Link className={`${s.boton} ${s.principal}`} href={`/super/restaurantes/${asunto.restaurantId}/informacion`}>Poner su WhatsApp</Link>
          )}
          {asunto.mensaje === null && <Link className={`${s.boton} ${s.principal}`} href={asunto.href}>{asunto.boton}</Link>}
        </>
      )}
    >
      <dl className={s.datos}>
        {asunto.evidencia.map((e, i) => <div key={i}><dt>{e.etiqueta}</dt><dd>{e.texto}</dd></div>)}
        {asunto.restaurantId && (
          <div>
            <dt>Dueño</dt>
            <dd>{quien || 'Sin dueño ni teléfono'}{!enSuFicha && <Link className={s.enlace} href={`/super/restaurantes/${asunto.restaurantId}`}>Ver su ficha</Link>}</dd>
          </div>
        )}
      </dl>
      {asunto.mensaje !== null && contacto?.whatsapp && (
        <label className={s.campo}>Mensaje
          <textarea rows={6} value={mensaje} onChange={(e) => setMensaje(e.target.value)} />
        </label>
      )}
      <div>
        <h3 className={s.sub}>Que vuelva a salir</h3>
        <div className={s.opciones} data-tres="">
          {PLAZOS.map((p) => (
            <button key={p.dias} type="button" disabled={pendiente || !guarda} onClick={() => hacer(() => posponerAsunto({ ...id, hasta: enDias(p.dias) }), `Vuelve a salir ${p.texto.toLowerCase()}`)}>{p.texto}</button>
          ))}
        </div>
      </div>
      {!guarda && <p className={s.t3}>No se pudo leer lo que ya habías resuelto, así que ahora no se puede guardar.</p>}
      {error && <p className={s.error} role="alert">{error}</p>}
    </HojaOperativa>
  );
}
