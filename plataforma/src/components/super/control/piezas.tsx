import type { ReactNode } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { fmtMoney } from '@/lib/money';
import { iniciales, type MesDeCobros, type Tono } from '@/lib/super/clientes';
import BotonBuscar from './boton-buscar';
import s from './control.module.css';

/* Las piezas del control. Sin estado: sirven igual en el servidor y en el
   navegador. Los colores y las medidas están en control.module.css. */

/** Una pantalla: la cabecera fija y debajo lo que se desplaza. */
export function Vista({ children }: { children: ReactNode }) {
  return <div className={s.vista}>{children}</div>;
}

export function Cabeza({ titulo, junto, volver, children }: {
  titulo: string; junto?: ReactNode; volver?: { href: string; nombre: string }; children?: ReactNode;
}) {
  return (
    <header className={s.cabeza}>
      {volver && <Volver {...volver} />}
      <h1>{titulo}</h1>
      {junto && <span className={s.junto}>{junto}</span>}
      <div className={s.mandos}>{children}<BotonBuscar /></div>
    </header>
  );
}

export function Volver({ href, nombre }: { href: string; nombre: string }) {
  return (
    <Link href={href} className={`${s.boton} ${s.suave} ${s.icono} ${s.volver}`} aria-label={nombre}>
      <Icon name="chevronLeft" size={20} strokeWidth={1.5} />
    </Link>
  );
}

export function Zona({ children, tope }: { children: ReactNode; tope?: boolean }) {
  return <div className={s.zona}>{tope ? <div className={s.tope}>{children}</div> : children}</div>;
}

/** Cómo empieza cada ajuste: su nombre y una frase. */
export function Titulo({ children, detalle }: { children: ReactNode; detalle: ReactNode }) {
  return <><h2 className={s.tit}>{children}</h2><p className={s.baj}>{detalle}</p></>;
}

export function Eti({ children, n, accion }: { children: ReactNode; n?: number; accion?: ReactNode }) {
  return <h2 className={s.eti}>{children}{n !== undefined && <span>{n}</span>}{accion}</h2>;
}

export function Iniciales({ nombre }: { nombre: string }) {
  return <span className={s.ini} aria-hidden>{iniciales(nombre)}</span>;
}

export function Estado({ texto, tono }: { texto: string; tono: Tono }) {
  return <span className={s.estado} data-tono={tono || undefined}>{texto}</span>;
}

export function Vacio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return <div className={`${s.tarj} ${s.vacio}`}><b>{titulo}</b>{children}</div>;
}

/** Lo que no se pudo leer se dice. Nunca se enseña como «nada pendiente». */
export function AvisoDeLectura({ fallos }: { fallos: string[] }) {
  if (!fallos.length) return null;
  const lista = new Intl.ListFormat('es', { type: 'conjunction' }).format(fallos);
  return (
    <div className={s.alerta} role="alert">
      <Icon name="alertCircle" size={20} strokeWidth={1.5} />
      <p><b>No se pudo leer {lista}.</b> Lo que ves puede estar incompleto. Recarga en un momento.</p>
    </div>
  );
}

/** Pedidos por día en miniatura, para las filas de una tabla. */
export function Pulso({ serie }: { serie: number[] }) {
  const mayor = Math.max(...serie, 1);
  return (
    <span className={s.pul} role="img" aria-label={`Pedidos por día. Hoy: ${serie.at(-1) ?? 0}`}>
      {serie.map((n, i) => <i key={i} data-cero={n ? undefined : ''} style={{ height: n ? `${(n / mayor) * 100}%` : undefined }} />)}
    </span>
  );
}

/** «Q1,250», y con centavos solo si los hay. */
export const dinero = (n: number, moneda = 'GTQ') => fmtMoney(n, moneda, n % 1 ? 2 : 0);

/** El mes como una comanda: el borde dentado del logo, solo para el dinero. */
export function ComandaDelMes({ mes, titulo, accion }: { mes: MesDeCobros; titulo: string; accion?: ReactNode }) {
  const partes = [
    { k: 'cobrado', nombre: 'Cobrado', n: mes.cobrado },
    { k: 'revisar', nombre: 'Por revisar', n: mes.porRevisar },
    { k: 'vencido', nombre: 'Vencido', n: mes.vencido },
  ];
  const hay = partes.filter((p) => p.n > 0);
  return (
    <div className={s.sombra}>
      <section className={s.comanda}>
        <h2>{titulo}{accion}</h2>
        <p><span className={s.gran}>{dinero(mes.cobrado, mes.moneda)}</span> <span className={s.t3}>de {dinero(mes.esperado, mes.moneda)}</span></p>
        {hay.length > 0 && (
          <div className={s.mesbar} aria-hidden>
            {hay.map((p) => <i key={p.k} data-k={p.k} style={{ flexGrow: p.n }} />)}
          </div>
        )}
        <ul className={s.ley}>
          {partes.map((p) => <li key={p.k}><i data-k={p.k} />{p.nombre}<b>{dinero(p.n, mes.moneda)}</b></li>)}
        </ul>
      </section>
    </div>
  );
}
