'use client';

/* ============================================================
   ATRAE CLIENTES (antes Código QR; ficha 2.10 y plan 2026-12-07)
   ------------------------------------------------------------
   Tres pestañas:
     · Redes ....... la galería de piezas (una por platillo, premio o
                     aviso), cada una editable, en publicación o video 4:5
                     (plan 2026-12-08; vive en `qr/atrae-redes.tsx`).
     · Códigos QR .. todo lo que se imprime con su código: el de cada mesa,
                     el del mostrador, las tarjetitas de la bolsa o el
                     código solo (`qr/codigos-qr.tsx`).
     · Mensaje ..... la respuesta rápida para «¿me manda el menú?».
   La vista previa es el archivo: el mismo canvas que se descarga o se
   comparte. Reglas: `lib/atrae-clientes.ts` y `lib/impresos.ts`.
   En la computadora las tres siguen el mismo orden: a la izquierda se
   elige, al centro se ve y a la derecha se saca (maqueta
   docs/diseno/MAQUETA_ATRAE_CLIENTES_PC_2026-12-26.html).
   ============================================================ */

import { useMemo, useState } from 'react';
import Link from '@/components/admin/panel-link';
import { Button } from '@/components/ui/button';
import { marcarAtraeListo } from '@/lib/actions/atrae-clientes';
import { esDireccionDePrueba, type Seccion } from '@/lib/qr-material';
import {
  fraseDeOrigen,
  resumenDeOrigenes,
  mensajeWhatsApp,
  type DatosAtrae,
  type Origen,
} from '@/lib/atrae-clientes';
import { moverConFlechas } from './mover-con-flechas';
import { AtraeRedes, type IdeaAbierta } from './qr/atrae-redes';
import { CodigosQR } from './qr/codigos-qr';
import { useEsPc } from './qr/use-es-pc';
import type { ResultadoCartel } from '@/lib/cartel';
import type { SenalesAtrae } from '@/lib/ideas-atrae';
import s from './qr/qr.module.css';

interface Props {
  restaurantName: string;
  restaurantId: string;
  /** Color de acento del restaurante (paleta de las piezas y detalles del cartel). */
  accent: string;
  /** Tiene logo: el QR lo lleva al centro y las piezas en la cabecera. */
  hasLogo: boolean;
  slug: string;
  /** La dirección de la carta: dice si esto es una copia de prueba. */
  urlEstable: string;
  /** Lo que las piezas y el mensaje pueden decir de este restaurante. */
  atrae: DatosAtrae;
  /** Cuántas mesas tiene; 0 = no atiende en mesa. */
  mesas: number;
  /** El plan incluye el salón, pero «Comer en local» está apagado. */
  puedeTenerMesas: boolean;
  pideEnMesa: boolean;
  /** Llega directo a los códigos, con esas mesas escogidas. */
  seccionInicial?: Seccion;
  mesasIniciales?: number[] | null;
  /** Los pedidos que trajo cada pieza (fase 4); solo las que trajeron alguno. */
  trajo?: { origen: Origen; pedidos: number }[];
  /** De cuántos días es la cuenta de `trajo`. */
  diasTrajo?: number;
  /** La pieza que llega abierta desde Hoy, con lo que pedía su motivo. */
  piezaInicial?: string | null;
  ideaInicial?: IdeaAbierta | null;
  /** Sus ventas de cuatro semanas; null si no se pudieron leer. */
  senales?: SenalesAtrae | null;
  /** Los carteles compartidos y lo que trajo cada uno (migración 221). */
  resultados?: ResultadoCartel[];
}

/** Qué piezas cuenta cada pestaña. */
const ORIGENES_DE: Record<Seccion, Origen[]> = { redes: ['estado'], codigos: ['bolsa', 'ticket'], mensaje: ['mensaje'] };

const SECCIONES: { id: Seccion; label: string }[] = [
  { id: 'redes', label: 'Redes' },
  { id: 'codigos', label: 'Códigos QR' },
  { id: 'mensaje', label: 'Mensaje' },
];

const SIN_RESULTADOS: ResultadoCartel[] = [];

export default function QRDisplay({ restaurantName, restaurantId, accent, hasLogo, slug, urlEstable, atrae, mesas, puedeTenerMesas, pideEnMesa, seccionInicial = 'redes', mesasIniciales = null, trajo = [], diasTrajo = 30, piezaInicial, ideaInicial, senales = null, resultados = SIN_RESULTADOS }: Props) {
  const esPc = useEsPc();
  const [seccion, setSeccion] = useState<Seccion>(seccionInicial);
  const [copiado, setCopiado] = useState(false);
  const [errorCopia, setErrorCopia] = useState(false);
  const prueba = esDireccionDePrueba(urlEstable);
  const mensaje = useMemo(() => mensajeWhatsApp(atrae), [atrae]);

  function recordarDescarga() {
    /* ALTA-04: la guía de Hoy distingue «ya lo descargaste» de «ya lo vio
       la gente». La descarga se recuerda en este aparato. */
    try { localStorage.setItem(`leogin:qr-descargado:${restaurantId}`, new Date().toISOString()); } catch { /* sin almacenamiento */ }
    // Y por hoy ya no hace falta la tarjeta «Hoy toca» de Hoy (fase 5).
    void marcarAtraeListo(restaurantId).catch(() => undefined);
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensaje);
      setErrorCopia(false);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2200);
    } catch {
      setErrorCopia(true);
    }
  }

  // La prueba de que funcionó, al pie de cada pestaña; en cero no se dice.
  const deAqui = trajo
    .filter((t) => ORIGENES_DE[seccion].includes(t.origen))
    // En Redes la cuenta va cartel por cartel; el total suelto sobra.
    .filter((t) => t.origen !== 'estado' || !resultados.some((r) => r.pedidos > 0));
  const resumen = esPc ? resumenDeOrigenes(deAqui, diasTrajo) : null;
  const cifras = deAqui
    .map((t) => ({ origen: t.origen, texto: fraseDeOrigen(t.origen, t.pedidos, diasTrajo) }))
    .filter((t): t is { origen: Origen; texto: string } => !!t.texto);

  return (
    <div className={s.qr} data-seccion={seccion}>
      {prueba && (
        <p className={s.aviso} data-tono="prueba" role="note">
          <b>Estás en una copia de prueba.</b> Las piezas apuntan a esta computadora y no abrirán en el restaurante. No las publiques.
        </p>
      )}

      <div className={s.seg} role="radiogroup" aria-label="Qué quieres hacer" onKeyDown={moverConFlechas}>
        {SECCIONES.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={seccion === x.id} onClick={() => setSeccion(x.id)}>{x.label}</button>
        ))}
      </div>

      {resumen && <p className={s.resumen}>{resumen}</p>}

      {seccion === 'redes' && (
        <AtraeRedes
          restaurantId={restaurantId}
          restaurantName={restaurantName}
          accent={accent}
          hasLogo={hasLogo}
          atrae={atrae}
          piezaInicial={piezaInicial}
          ideaInicial={ideaInicial}
          senales={senales}
          resultados={resultados}
          onListo={recordarDescarga}
        />
      )}

      {seccion === 'codigos' && (
        <>
          <CodigosQR
            restaurantId={restaurantId} restaurantName={restaurantName} slug={slug} accent={accent} atrae={atrae}
            mesas={mesas} pideEnMesa={pideEnMesa} mesasIniciales={mesasIniciales} onListo={recordarDescarga}
          />
          {puedeTenerMesas && !mesas && (
            <Link href="/admin/ajustes/salon" className={s.mesas}>Un código por mesa <span>Enciende «Comer en local» ›</span></Link>
          )}
        </>
      )}

      {seccion === 'mensaje' && (
        <div className={s.responder}>
          <div className={s.ajustes}>
            <p className={s.ayuda} data-izq>Para cuando te escriben «¿me manda el menú?». Guárdalo una vez y respóndelo con dos toques.</p>
            <p className={s.mensaje}>{mensaje}</p>
            {errorCopia && <p className={s.aviso} data-tono="error" role="alert">No se pudo copiar. Mantén presionado el mensaje y elige «Copiar».</p>}
            <Button type="button" size={esPc ? 'action' : 'touch'} className="w-full" onClick={() => void copiar()}>
              {copiado ? 'Mensaje copiado' : 'Copiar mensaje'}
            </Button>
          </div>
          <div className={s.guia}>
            <b>Guárdalo como respuesta rápida</b>
            <ol>
              <li>WhatsApp Business › Herramientas para la empresa › Respuestas rápidas › +</li>
              <li>Pega el mensaje y ponle el atajo <b>/menu</b>. Al escribir «/» en un chat te sale.</li>
            </ol>
          </div>
        </div>
      )}

      {esPc === false && cifras.map((c) => (
        <p key={c.origen} className={s.trajo}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8M15 7h6v6" /></svg>
          {c.texto}
        </p>
      ))}
    </div>
  );
}
