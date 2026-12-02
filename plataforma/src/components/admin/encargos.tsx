'use client';

import Link from 'next/link';
import { useState, useTransition, type FormEvent } from 'react';
import ImageUpload from '@/components/admin/image-upload';
import { Icon } from '@/components/icons';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { configurarEncargos, confirmarEncargo, guardarTrabajoEncargo, publicarTrabajoEncargo } from '@/lib/actions/encargos';
import { enlaceRespuestaEncargo, fechaDeEncargo, numeroEncargo, type SolicitudEncargo, type TrabajoEncargo } from '@/lib/encargos';

const LISTA = 'overflow-hidden rounded-adm-xl border border-adm-border bg-adm-card divide-y divide-adm-border';
const FILA = 'flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left text-adm-text hover:bg-adm-card-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-adm-accent-ink';
const DIALOGO = 'max-h-[calc(100dvh-24px)] overflow-y-auto';
const ERROR_RED = 'Revisa tu conexión e inténtalo otra vez.';

function Estado({ confirmado }: { confirmado: boolean }) {
  return (
    <span className={`shrink-0 rounded-full px-2 py-1 text-[12px] font-semibold ${confirmado ? 'bg-[var(--c-ok-bg)] text-[var(--c-ok)]' : 'bg-[var(--c-warn-bg)] text-[var(--c-warn)]'}`}>
      {confirmado ? 'Confirmado' : 'Pendiente'}
    </span>
  );
}

function SolicitudDetalle({ restaurantId, solicitud }: { restaurantId: string; solicitud: SolicitudEncargo }) {
  const [error, setError] = useState('');
  const [pendiente, iniciar] = useTransition();
  const items = [
    ['Encargo', solicitud.trabajo_nombre], ['Fecha', fechaDeEncargo(solicitud.fecha)],
    ['Cantidad', solicitud.cantidad], ['Cliente', solicitud.nombre],
    ['WhatsApp', `+${solicitud.telefono}`], ['Detalles', solicitud.detalles],
  ];
  return (
    <Dialog>
      <DialogTrigger render={<button type="button" className={FILA} />}>
        <span className="grid min-w-0 gap-1 break-words">
          <strong className="text-[15px]">{solicitud.trabajo_nombre}</strong>
          <span className="text-[13px] text-adm-text-2">{numeroEncargo(solicitud.referencia)} · {fechaDeEncargo(solicitud.fecha)} · {solicitud.nombre}</span>
        </span>
        <Estado confirmado={!!solicitud.confirmado_at} />
      </DialogTrigger>
      <DialogContent className={DIALOGO}>
        <DialogHeader>
          <DialogTitle>Solicitud {numeroEncargo(solicitud.referencia)}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div><Estado confirmado={!!solicitud.confirmado_at} /></div>
          <dl className="grid gap-2 rounded-adm-lg border border-adm-border p-3 text-[14px]">
            {items.map(([label, value]) => value && (
              <div className="grid grid-cols-[74px_minmax(0,1fr)] gap-2" key={label}>
                <dt className="text-adm-text-2">{label}</dt><dd className="m-0 whitespace-pre-wrap break-words">{value}</dd>
              </div>
            ))}
          </dl>
          <a href={enlaceRespuestaEncargo(solicitud)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: 'secondary', size: 'touch' })}>
            <Icon name="whatsapp" size={17} /> Escribir al cliente
          </a>
          {!solicitud.confirmado_at && (
            <Button size="touch" disabled={pendiente} onClick={() => iniciar(async () => {
              setError('');
              try {
                const res = await confirmarEncargo(restaurantId, solicitud.id);
                if (res.error) setError(res.error);
              } catch { setError(ERROR_RED); }
            })}>{pendiente ? 'Confirmando…' : 'Marcar como confirmado'}</Button>
          )}
          {error && <p className="note note-warn" role="alert">{error}</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function SolicitudesEncargos({ restaurantId, solicitudes }: { restaurantId: string; solicitudes: SolicitudEncargo[] }) {
  if (!solicitudes.length) {
    return <p className="rounded-adm-xl border border-adm-border bg-adm-card p-4 text-[14px] text-adm-text-2">Aquí aparecerán los encargos que te piden desde la carta.</p>;
  }
  return (
    <ul className={LISTA} aria-label="Solicitudes de encargo">
      {solicitudes.map((s) => <li key={s.id}><SolicitudDetalle restaurantId={restaurantId} solicitud={s} /></li>)}
    </ul>
  );
}

function EditorTrabajo({ restaurantId, trabajo }: { restaurantId: string; trabajo?: TrabajoEncargo }) {
  const [abierto, setAbierto] = useState(false);
  const [id, setId] = useState(trabajo?.id ?? '');
  const [imagen, setImagen] = useState(trabajo?.imagen_url ?? '');
  const [error, setError] = useState('');
  const [pendiente, iniciar] = useTransition();

  function abrir(cambio: boolean) {
    if (pendiente) return;
    if (cambio) {
      setId(trabajo?.id ?? crypto.randomUUID());
      setImagen(trabajo?.imagen_url ?? '');
      setError('');
    }
    setAbierto(cambio);
  }

  function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    setError('');
    iniciar(async () => {
      try {
        const res = await guardarTrabajoEncargo(restaurantId, {
          id, nombre: String(datos.get('nombre')), descripcion: String(datos.get('descripcion')), imagenUrl: imagen,
        });
        if (res.error) setError(res.error);
        else setAbierto(false);
      } catch { setError(ERROR_RED); }
    });
  }

  return (
    <Dialog open={abierto} onOpenChange={abrir}>
      {trabajo ? (
        <DialogTrigger render={<button type="button" className={FILA} />}>
          <span className="min-w-0 break-words">
            <strong className="block text-[15px]">{trabajo.nombre}</strong>
            <span className="text-[13px] text-adm-text-2">{trabajo.publicado ? 'Visible en la carta' : 'Oculto en la carta'}</span>
          </span>
          <span className="shrink-0 text-[14px]">Editar</span>
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button size="touch" />}>Agregar trabajo</DialogTrigger>
      )}
      <DialogContent className={DIALOGO}>
        <DialogHeader><DialogTitle>{trabajo ? 'Editar trabajo' : 'Agregar trabajo'}</DialogTitle></DialogHeader>
        <form className="grid gap-3" onSubmit={guardar}>
          <label className="grid gap-1 text-[14px]">Nombre<Input name="nombre" defaultValue={trabajo?.nombre} maxLength={100} required /></label>
          <label className="grid gap-1 text-[14px]">Descripción (opcional)<Textarea name="descripcion" defaultValue={trabajo?.descripcion} maxLength={240} rows={2} /></label>
          <ImageUpload restaurantId={restaurantId} currentUrl={imagen} folder="encargos" onUpload={setImagen} />
          {error && <p className="note note-warn" role="alert">{error}</p>}
          <Button type="submit" size="touch" disabled={pendiente}>{pendiente ? 'Guardando…' : 'Guardar trabajo'}</Button>
          {trabajo && (
            <Button type="button" size="touch" variant="secondary" disabled={pendiente} onClick={() => iniciar(async () => {
              setError('');
              try {
                const res = await publicarTrabajoEncargo(restaurantId, trabajo.id, !trabajo.publicado);
                if (res.error) setError(res.error);
                else setAbierto(false);
              } catch { setError(ERROR_RED); }
            })}>{trabajo.publicado ? 'Ocultar de la carta' : 'Mostrar en la carta'}</Button>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TrabajosEncargos({ restaurantId, trabajos, editaCatalogo, configura, activo, tieneWhatsapp, ajustesHref }: {
  restaurantId: string;
  trabajos: TrabajoEncargo[] | null;
  editaCatalogo: boolean;
  configura: boolean;
  activo: boolean;
  tieneWhatsapp: boolean;
  ajustesHref: string;
}) {
  const [error, setError] = useState('');
  const [configAbierta, setConfigAbierta] = useState(false);
  const [pendiente, iniciar] = useTransition();
  return (
    <div className="grid gap-4">
      {configura && (
        <section className="grid gap-2 rounded-adm-xl border border-adm-border bg-adm-card p-4" aria-label="Disponibilidad en la carta">
          <p className="text-[14px] text-adm-text-2">{activo && tieneWhatsapp ? 'Encargos visibles en la carta.' : 'Encargos ocultos en la carta.'}</p>
          {!tieneWhatsapp && <p className="text-[14px] text-adm-text-2">Configura primero tu WhatsApp en <Link href={ajustesHref} className="underline">Ajustes de pedidos</Link>.</p>}
          {(tieneWhatsapp || activo) && (
            <Dialog open={configAbierta} onOpenChange={(open) => {
              if (pendiente) return;
              setError('');
              setConfigAbierta(open);
            }}>
              <DialogTrigger render={<Button variant="secondary" size="touch" className="justify-self-start" />}>{activo ? 'Desactivar encargos' : 'Activar encargos'}</DialogTrigger>
              <DialogContent className={DIALOGO}>
                <DialogHeader>
                  <DialogTitle>{activo ? 'Desactivar encargos' : 'Activar encargos'}</DialogTitle>
                  <DialogDescription>{activo ? 'Se pausarán las nuevas solicitudes. Podrás ver las que ya recibiste.' : 'Tus clientes podrán guardar una solicitud desde la carta y enviarla también por WhatsApp.'}</DialogDescription>
                </DialogHeader>
                {error && <p className="note note-warn mb-3" role="alert">{error}</p>}
                <Button size="touch" disabled={pendiente} onClick={() => iniciar(async () => {
                  setError('');
                  try {
                    const res = await configurarEncargos(restaurantId, !activo);
                    if (res.error) setError(res.error);
                    else setConfigAbierta(false);
                  } catch { setError(ERROR_RED); }
                })}>{pendiente ? 'Guardando…' : activo ? 'Desactivar encargos' : 'Activar encargos'}</Button>
              </DialogContent>
            </Dialog>
          )}
        </section>
      )}
      {editaCatalogo && (
        <>
          <div className="justify-self-start"><EditorTrabajo restaurantId={restaurantId} /></div>
          {trabajos === null && <p className="note note-warn" role="alert">No pudimos cargar el catálogo. Recarga la página para intentarlo otra vez.</p>}
          {trabajos?.length === 0 && <p className="text-[14px] text-adm-text-2">Agrega una foto de un trabajo que ya hiciste para que tus clientes puedan pedir algo parecido.</p>}
          {!!trabajos?.length && (
            <ul className={LISTA} aria-label="Trabajos del catálogo">
              {trabajos.map((t) => <li key={t.id}><EditorTrabajo restaurantId={restaurantId} trabajo={t} /></li>)}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
