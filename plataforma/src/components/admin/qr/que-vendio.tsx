'use client';

import { useState, useTransition } from 'react';
import AssetImage from '@/components/asset-image';
import { quitarOferta } from '@/lib/actions/carteles';
import { estadoOferta, fraseDeVisitas, horaDe, mejorFormato, type ResultadoCartel } from '@/lib/cartel';
import { esFormato, formatoPorId } from '@/lib/formatos-atrae';
import { NOMBRE_TIPO, type DatosAtrae, type TipoPieza } from '@/lib/atrae-clientes';
import { fmtMoney } from '@/lib/money';
import s from './redes.module.css';

const PRIMEROS = 3;
const fecha = (iso: string) => new Intl.DateTimeFormat('es-GT', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso)).replace(/\./g, '');

/* Lo que trajo cada cartel de los últimos treinta días: el que más vendió
   arriba. Una oferta puesta se quita desde aquí. Sin carteles, no se dice. */
export function QueVendio({ restaurantId, resultados, atrae, zona, ahora }: {
  restaurantId: string; resultados: readonly ResultadoCartel[]; atrae: DatosAtrae; zona: string; ahora: number;
}) {
  const [todos, setTodos] = useState(false);
  const [quitadas, setQuitadas] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [quitando, empezar] = useTransition();
  if (!resultados.length) return null;

  const conOferta = (r: ResultadoCartel) => (r.oferta && !quitadas.includes(r.codigo) && estadoOferta(r.oferta, ahora) !== 'terminada' ? r.oferta : null);
  // Con oferta puesta, arriba: es lo único que se puede necesitar quitar.
  const orden = [...resultados].sort((a, b) => Number(!!conOferta(b)) - Number(!!conOferta(a)) || b.pedidos - a.pedidos || b.visitas - a.visitas || b.creado.localeCompare(a.creado));
  const ganador = mejorFormato(resultados);
  const pedidos = resultados.reduce((n, r) => n + r.pedidos, 0);

  return (
    <section className={s.vendio} aria-label="Lo que trajeron tus carteles">
      <h3 className={s.pregunta}>{pedidos === 0 ? 'Tus carteles' : pedidos === 1 ? 'Tus carteles trajeron 1 pedido' : `Tus carteles trajeron ${pedidos} pedidos`}</h3>
      {esFormato(ganador) && <p className={s.ayuda}>«{formatoPorId(ganador).nombre}» es el que más pedidos te trae.</p>}
      <ul className={s.opciones}>
        {(todos ? orden : orden.slice(0, PRIMEROS)).map((r) => {
          const foto = r.productId ? atrae.platillos.find((p) => p.id === r.productId)?.foto ?? null : null;
          const oferta = conOferta(r);
          return (
            <li key={r.codigo} className={s.fila}>
              <span className={s.opcionFoto} data-vacia={!foto || undefined}>
                {foto ? <AssetImage src={foto} alt="" fill sizes="48px" style={{ objectFit: 'cover' }} /> : <span aria-hidden>{r.nombre.charAt(0)}</span>}
              </span>
              <span className={s.opcionTexto}>
                <b>{r.nombre}</b>
                <small>{esFormato(r.formato) ? formatoPorId(r.formato).nombre : NOMBRE_TIPO[r.tipo as TipoPieza] ?? 'Cartel'} · {fecha(r.creado)}</small>
                <small>{fraseDeVisitas(r.visitas)}</small>
                {oferta && (
                  <small className={s.ofertaPuesta}>
                    Oferta de {horaDe(oferta.desde, zona)} a {horaDe(oferta.hasta, zona)}
                    <button type="button" className={s.enlace} disabled={quitando} onClick={() => empezar(async () => {
                      setError(null);
                      const x = await quitarOferta(restaurantId, r.codigo).catch(() => ({ error: 'No se pudo quitar. Revisa tu conexión.' }));
                      if ('error' in x) setError(x.error); else setQuitadas((q) => [...q, r.codigo]);
                    })}>Quitar</button>
                  </small>
                )}
              </span>
              <span className={s.trajoFila} data-cero={r.pedidos === 0 || undefined}>
                <b>{r.pedidos} {r.pedidos === 1 ? 'pedido' : 'pedidos'}</b>
                {r.ventas !== null && r.pedidos > 0 && <small>{fmtMoney(r.ventas)}</small>}
              </span>
            </li>
          );
        })}
      </ul>
      {error && <p className={s.aviso} role="alert">{error}</p>}
      {orden.length > PRIMEROS && (
        <button type="button" className={s.verMas} onClick={() => setTodos((v) => !v)}>{todos ? 'Ver menos' : `Ver los ${orden.length}`}</button>
      )}
    </section>
  );
}
