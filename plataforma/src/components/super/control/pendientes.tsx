'use client';

/* La lista de Hoy: tres momentos y un botón por asunto. */

import { useState, useTransition, type ReactNode } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { useToastManager } from '@/components/ui/toast';
import { reabrirAsunto } from '@/lib/actions/super-cola';
import { diaMes } from '@/lib/dates';
import { antiguedad, MOMENTOS, type Asunto, type Pospuesto, type TipoAsunto } from '@/lib/super/cola';
import HojaAsunto, { type Contacto } from './hoja-asunto';
import { Eti, Vacio } from './piezas';
import s from './control.module.css';

export const ICONO_DE_ASUNTO: Record<TipoAsunto, string> = {
  servicio: 'monitor', revision: 'receipt', cobranza: 'wallet', activacion: 'libroAbierto', seguimiento: 'clock', visita: 'mapPin',
};

export default function Pendientes({ asuntos, pospuestos, contactos, ahora, guarda, completo }: {
  asuntos: Asunto[];
  pospuestos: Pospuesto[];
  contactos: Record<string, Contacto>;
  ahora: number;
  guarda: boolean;
  /** Todo se leyó bien. Sin esto no se puede decir que no hay nada. */
  completo: boolean;
}) {
  const [abierto, setAbierto] = useState<Asunto | null>(null);
  return (
    <div>
      {MOMENTOS.map(({ cuando, titulo }) => {
        const deAqui = asuntos.filter((a) => a.cuando === cuando);
        if (!deAqui.length) return null;
        return (
          <section key={cuando} aria-label={titulo}>
            <Eti n={deAqui.length}>{titulo}</Eti>
            <ul className={s.tarj}>
              {deAqui.map((a) => (
                <li key={a.clave} className={s.fila}>
                  <Abrir asunto={a} alAbrir={() => setAbierto(a)}>
                    <span className={s.senal}><Icon name={ICONO_DE_ASUNTO[a.tipo]} size={20} strokeWidth={1.5} /></span>
                    <span>
                      <b>{a.nombre}</b>
                      <time>{[a.plazo ?? antiguedad(a.desde, ahora), a.volvio === 'evidencia' ? 'volvió con algo nuevo' : a.volvio === 'fecha' ? 'volvió a salir' : null].filter(Boolean).join(', ')}</time>
                      <p>{a.frase}</p>
                    </span>
                  </Abrir>
                  {a.mensaje !== null
                    ? <button type="button" className={`${s.boton} ${cuando === 'ahora' ? s.principal : ''}`} onClick={() => setAbierto(a)}>{a.boton}</button>
                    : <Link className={`${s.boton} ${cuando === 'ahora' ? s.principal : ''}`} href={a.href}>{a.boton}</Link>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {asuntos.length === 0 && completo && (
        <Vacio titulo="Nada pendiente.">Sin servicio caído, pagos por revisar ni pruebas por vencer.</Vacio>
      )}
      {pospuestos.length > 0 && <Pospuestos lista={pospuestos} />}
      {abierto && (
        <HojaAsunto
          asunto={abierto} guarda={guarda} alCerrar={() => setAbierto(null)}
          contacto={abierto.restaurantId ? contactos[abierto.restaurantId] : undefined}
        />
      )}
    </div>
  );
}

/** Una visita se atiende en la hoja del prospecto, que es donde se mueve su fecha. */
function Abrir({ asunto, alAbrir, children }: { asunto: Asunto; alAbrir: () => void; children: ReactNode }) {
  const nombre = `Ver ${asunto.nombre}`;
  if (asunto.tipo === 'visita') return <Link className={s.abre} href={asunto.href} aria-label={nombre}>{children}</Link>;
  return <button type="button" className={s.abre} aria-label={nombre} onClick={alAbrir}>{children}</button>;
}

function Pospuestos({ lista }: { lista: Pospuesto[] }) {
  const toast = useToastManager();
  const [pendiente, start] = useTransition();
  return (
    <details className={`${s.mas} ${s.pospuestos}`}>
      <summary><Icon name="chevronRight" size={18} strokeWidth={1.5} />{lista.length === 1 ? '1 asunto pospuesto' : `${lista.length} asuntos pospuestos`}</summary>
      <ul className={s.tarj}>
        {lista.map((p) => (
          <li key={p.clave} className={s.lin}>
            <div><b>{p.nombre}</b><small>{p.frase} Vuelve el {diaMes(p.hasta)}.</small></div>
            <button
              type="button" className={s.boton} disabled={pendiente}
              onClick={() => start(async () => {
                const r = await reabrirAsunto({ clave: p.clave, restaurantId: p.restaurantId });
                if ('error' in r) toast.add({ title: r.error, type: 'error' });
              })}
            >
              Traer de vuelta
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
