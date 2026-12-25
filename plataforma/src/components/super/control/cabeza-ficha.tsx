'use client';

import { useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Icon } from '@/components/icons';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { pausarLocal, reactivarLocal } from '@/lib/actions/control';
import { entrarAlPanel } from '@/lib/actions/panel-de-cliente';
import { deleteRestaurant, duplicateRestaurant } from '@/lib/actions/super-admin';
import type { AvisoExportacion } from '@/lib/aviso-exportacion';
import { useAccion } from './formulario';
import { Iniciales, Volver } from './piezas';
import s from './control.module.css';

export default function CabezaDeFicha({ id, nombre, linea, whatsapp, cartaUrl, pausado, fueraDePlazo, exportacion }: {
  id: string; nombre: string; linea: string; whatsapp: string | null; cartaUrl: string; pausado: boolean;
  /** Ya se le pasó el plazo de pago: pausarlo es por impago y la carta sigue a la vista. */
  fueraDePlazo: boolean;
  exportacion: AvisoExportacion | null;
}) {
  const ruta = usePathname();
  const pide = useSearchParams().get('entrar') === '1';
  const { confirm, dialog } = useConfirm();
  const { correr, pendiente, error } = useAccion();

  const entrar = useCallback(async (alContestar?: () => void) => {
    const si = await confirm({
      title: `¿Entrar al panel de ${nombre}?`,
      description: `Entras a mirar. Para cambiar algo te pide permiso aparte. ${nombre} no recibe aviso y no apareces en sus accesos. Queda anotado solo en tu bitácora.`,
      confirmLabel: 'Entrar', destructive: false,
    });
    alContestar?.();
    if (!si) return;
    correr(async () => {
      const r = await entrarAlPanel(id);
      if ('error' in r) return r;
      window.location.assign(r.url);
    });
  }, [confirm, correr, id, nombre]);

  // Quien llega sin pase desde el panel de un cliente cae aquí con ?entrar=1.
  const preguntado = useRef(false);
  useEffect(() => {
    if (!pide || preguntado.current) return;
    preguntado.current = true;
    // Se limpia al contestar: si la página se recarga antes, vuelve a preguntar.
    void entrar(() => window.history.replaceState(null, '', ruta));
  }, [pide, entrar, ruta]);

  async function pausar() {
    const si = await confirm(fueraDePlazo ? {
      title: `¿Pausar los pedidos de ${nombre}?`,
      description: 'Deja de recibir pedidos. Su carta y sus QR siguen a la vista, y vuelve solo cuando pague.',
      confirmLabel: 'Pausar',
    } : {
      title: `¿Pausar ${nombre}?`,
      description: 'Su carta deja de verse y no recibe pedidos hasta que lo reactives.',
      confirmLabel: 'Pausar',
    });
    if (si) correr(() => pausarLocal(id), { delicada: true });
  }
  async function duplicar() {
    const si = await confirm({
      title: `¿Duplicar la carta de ${nombre}?`,
      description: 'Crea un local nuevo con su diseño, sus categorías y sus platillos. Queda pausado hasta que lo actives.',
      confirmLabel: 'Duplicar', destructive: false,
    });
    if (si) correr(() => { const f = new FormData(); f.set('id', id); return duplicateRestaurant(f); });
  }
  async function eliminar() {
    const si = await confirm({
      title: `¿Eliminar «${nombre}»?`,
      description: 'Se borran su carta, sus pedidos, sus clientes y sus facturas FEL. Lo que Leogin le cobró queda en la bitácora. No se puede deshacer.',
      warning: exportacion?.aviso, confirmLabel: exportacion?.confirmar ?? 'Eliminar',
    });
    if (si) correr(() => { const f = new FormData(); f.set('id', id); return deleteRestaurant(f); }, { delicada: true });
  }

  return (
    <header className={`${s.cabeza} ${s.deFicha}`}>
      <Volver href="/super/restaurantes" nombre="Volver a la lista" />
      <div className={s.quien}>
        <Iniciales nombre={nombre} />
        <div><h1>{nombre}</h1><p>{linea}</p></div>
      </div>
      <div className={s.mandos}>
        <button type="button" className={`${s.boton} ${s.principal}`} disabled={pendiente} onClick={() => void entrar()}>
          <Icon name="entrar" size={18} strokeWidth={1.5} />Entrar a su panel
        </button>
        {whatsapp
          ? <a className={s.boton} href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size={18} strokeWidth={1.5} />WhatsApp</a>
          : <Link className={s.boton} href={`/super/restaurantes/${id}/informacion`}><Icon name="whatsapp" size={18} strokeWidth={1.5} />Poner WhatsApp</Link>}
        <DropdownMenu>
          <DropdownMenuTrigger render={<button type="button" className={`${s.boton} ${s.icono}`} aria-label="Más acciones" />}><Icon name="more" size={20} strokeWidth={1.5} /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[236px]">
            <DropdownMenuItem className="min-h-11" render={<a href={cartaUrl} target="_blank" rel="noopener noreferrer" />}><Icon name="arrowUpRight" size={18} strokeWidth={1.5} />Ver su carta</DropdownMenuItem>
            <DropdownMenuItem className="min-h-11" onClick={() => void duplicar()}><Icon name="copy" size={18} strokeWidth={1.5} />Duplicar su carta</DropdownMenuItem>
            {pausado
              ? <DropdownMenuItem className="min-h-11" onClick={() => correr(() => reactivarLocal(id), { delicada: true })}><Icon name="play" size={18} strokeWidth={1.5} />Reactivar</DropdownMenuItem>
              : <DropdownMenuItem className="min-h-11" onClick={() => void pausar()}><Icon name="pause" size={18} strokeWidth={1.5} />{fueraDePlazo ? 'Pausar sus pedidos' : 'Pausar'}</DropdownMenuItem>}
            <DropdownMenuItem className="min-h-11 text-[var(--c-danger)]" onClick={() => void eliminar()}><Icon name="trash" size={18} strokeWidth={1.5} />Eliminar</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {error && <p className={`${s.error} ${s.entero}`} role="alert">{error}</p>}
      {dialog}
    </header>
  );
}
