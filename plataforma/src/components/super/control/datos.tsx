'use client';

import { useState } from 'react';
import { marcarMuestra } from '@/lib/actions/control';
import { updateOrderTypes, updateRestaurantBasic } from '@/lib/actions/super-admin';
import type { OrderType } from '@/lib/theme/defaults';
import type { Restaurant } from '@/types';
import Formulario, { Interruptor, useAccion } from './formulario';
import s from './control.module.css';

export function DatosDelLocal({ local: r, dominio }: { local: Pick<Restaurant, 'id' | 'name' | 'slug' | 'tagline' | 'address' | 'whatsapp_number' | 'contact_email'>; dominio: string }) {
  const [slug, setSlug] = useState(r.slug);
  return (
    <section className={`${s.tarj} ${s.caja}`}>
      <Formulario accion={updateRestaurantBasic} campos={{ id: r.id }} clase={s.form}>
        {(guardando) => (
          <>
            <label className={s.campo}>Nombre<input name="name" required defaultValue={r.name} autoComplete="off" /></label>
            <label className={s.campo}>Dirección web
              <span className={s.con}><input name="slug" required value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} autoComplete="off" spellCheck={false} /><i>.{dominio}</i></span>
              {slug !== r.slug && <small>Cambian su dirección y su QR general. Los QR de mesa ya impresos siguen sirviendo.</small>}
            </label>
            <label className={s.campo}>WhatsApp<input name="whatsapp_number" type="tel" defaultValue={r.whatsapp_number ?? ''} placeholder="5555 0000" autoComplete="off" /></label>
            <label className={s.campo}>Correo<input name="contact_email" type="email" defaultValue={r.contact_email ?? ''} autoComplete="off" /></label>
            <label className={`${s.campo} ${s.entero}`}>Lugar<input name="address" defaultValue={r.address ?? ''} autoComplete="off" /></label>
            <label className={`${s.campo} ${s.entero}`}>Frase de la carta<input name="tagline" defaultValue={r.tagline ?? ''} autoComplete="off" /></label>
            <div className={s.entero}><button type="submit" className={`${s.boton} ${s.principal}`} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar datos'}</button></div>
          </>
        )}
      </Formulario>
    </section>
  );
}

const FORMAS: { id: OrderType; nombre: string }[] = [
  { id: 'dine_in', nombre: 'Comer aquí' }, { id: 'pickup', nombre: 'Para llevar' }, { id: 'delivery', nombre: 'A domicilio' },
];

export function FormasDePedir({ id, inicial, recibe }: { id: string; inicial: OrderType[]; recibe: boolean }) {
  const [puestas, setPuestas] = useState(inicial);
  const { correr, pendiente, error, setError } = useAccion();
  if (!recibe) return <div className={s.lin}><div><b>Formas de pedir</b><small>Su plan no recibe pedidos.</small></div></div>;

  function cambiar(forma: OrderType, v: boolean) {
    const nuevas = v ? [...puestas, forma] : puestas.filter((f) => f !== forma);
    if (!nuevas.length) { setError('Deja al menos una forma de pedir.'); return; }
    const antes = puestas;
    setPuestas(nuevas);
    correr(async () => {
      const r = await updateOrderTypes(id, nuevas);
      if (r.error) { setPuestas(antes); return { error: r.error }; }
      return { ok: 'Formas de pedir guardadas' };
    });
  }
  return (
    <>
      {FORMAS.map((f) => <Interruptor key={f.id} nombre={f.nombre} encendido={puestas.includes(f.id)} bloqueado={pendiente} alCambiar={(v) => cambiar(f.id, v)} />)}
      {error && <p className={`${s.error} ${s.caja}`} role="alert">{error}</p>}
    </>
  );
}

export function EsMuestra({ id, inicial }: { id: string; inicial: boolean }) {
  const [muestra, setMuestra] = useState(inicial);
  const { correr, pendiente, error } = useAccion();
  return (
    <>
      <Interruptor
        nombre="Es una carta de muestra" detalle="No cuenta como cliente, no se le cobra y no sale en buscadores." encendido={muestra} bloqueado={pendiente}
        alCambiar={(v) => { setMuestra(v); correr(async () => { const r = await marcarMuestra(id, v); if ('error' in r) setMuestra(!v); return r; }); }}
      />
      {error && <p className={`${s.error} ${s.caja}`} role="alert">{error}</p>}
    </>
  );
}
