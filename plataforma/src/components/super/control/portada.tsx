'use client';

/* Lo que enseña la portada de la web: el menú de un local de verdad y lo que
   dicen los clientes. Cambiar de local vuelve a pedir el permiso: lo marcado
   era para el otro. */

import { useState } from 'react';
import { saveLandingContent } from '@/lib/actions/landing';
import type { ShowcaseOption } from '@/lib/db/landing';
import { MAX_TESTIMONIALS, SHOWCASE_ITEMS, TESTIMONIAL_NAME_MAX, TESTIMONIAL_QUOTE_MAX, type LandingSettings } from '@/lib/landing-content';
import { useValueDirty } from '@/lib/use-form-dirty';
import { BarraDeGuardar, useAccion } from './formulario';
import { Eti } from './piezas';
import s from './control.module.css';

type Testimonio = { key: number; restaurantId: string; person: string; role: string; quote: string; permiso: boolean };
type Borrador = { showcaseId: string; showcasePermiso: boolean; testimonios: Testimonio[] };

export default function FormularioDePortada({ guardado, locales }: { guardado: LandingSettings; locales: ShowcaseOption[] }) {
  const [inicio, setInicio] = useState<Borrador>(() => ({
    showcaseId: guardado.showcaseId ?? '', showcasePermiso: !!guardado.showcaseId,
    testimonios: guardado.testimonials.map((t, i) => ({ key: i, ...t, permiso: true })),
  }));
  const [b, setB] = useState(inicio);
  const { dirty, markSaved } = useValueDirty(b);
  const { correr, pendiente, error, setError } = useAccion();
  const elegido = locales.find((l) => l.id === b.showcaseId);
  const cambiar = (key: number, p: Partial<Testimonio>) => setB((x) => ({ ...x, testimonios: x.testimonios.map((t) => (t.key === key ? { ...t, ...p } : t)) }));
  const opciones = locales.map((l) => <option key={l.id} value={l.id}>{l.name}</option>);

  function guardar() {
    const datos = new FormData();
    datos.set('payload', JSON.stringify({ showcaseId: b.showcaseId || null, showcasePermiso: b.showcasePermiso, testimonials: b.testimonios.map(({ key: _, ...t }) => t) }));
    correr(() => saveLandingContent(null, datos), { alTerminar: () => { setInicio(b); markSaved(); } });
  }

  return (
    <>
      <section className={`${s.tarj} ${s.caja} ${s.testigo}`}>
        <label className={s.campo}>Local que sale en el teléfono
          <select value={b.showcaseId} onChange={(e) => setB({ ...b, showcaseId: e.target.value, showcasePermiso: false })}>
            <option value="">Ninguno, sale un ejemplo</option>
            {opciones}
          </select>
          {elegido && <small>{elegido.withPhoto >= SHOWCASE_ITEMS ? `${elegido.withPhoto} platillos con foto` : `Solo ${elegido.withPhoto} con foto: los demás salen con un ícono`}</small>}
        </label>
        {b.showcaseId && <Permiso puesto={b.showcasePermiso} alCambiar={(v) => setB({ ...b, showcasePermiso: v })}>Tengo permiso de {elegido?.name ?? 'este local'} para enseñar su menú</Permiso>}
      </section>

      <Eti n={b.testimonios.length || undefined}>Lo que dicen tus clientes</Eti>
      <section className={s.tarj}>
        {b.testimonios.map((t, i) => (
          <fieldset key={t.key} className={`${s.caja} ${s.testigo}`} aria-label={`Testimonio ${i + 1}`}>
            <div className={s.form}>
              <label className={`${s.campo} ${s.entero}`}>Lo que dijo
                <textarea rows={2} maxLength={TESTIMONIAL_QUOTE_MAX} value={t.quote} onChange={(e) => cambiar(t.key, { quote: e.target.value })} />
              </label>
              <label className={`${s.campo} ${s.entero}`}>Local
                <select value={t.restaurantId} onChange={(e) => cambiar(t.key, { restaurantId: e.target.value, permiso: false })}>
                  <option value="" disabled>Elige el local</option>
                  {opciones}
                </select>
              </label>
              <label className={s.campo}>Quién lo dijo<input maxLength={TESTIMONIAL_NAME_MAX} value={t.person} onChange={(e) => cambiar(t.key, { person: e.target.value })} /></label>
              <label className={s.campo}>Qué hace ahí<input maxLength={TESTIMONIAL_NAME_MAX} placeholder="Opcional" value={t.role} onChange={(e) => cambiar(t.key, { role: e.target.value })} /></label>
            </div>
            <Permiso puesto={t.permiso} alCambiar={(v) => cambiar(t.key, { permiso: v })}>Tengo su permiso para publicarlo con su nombre</Permiso>
            <div><button type="button" className={`${s.boton} ${s.peligro}`} onClick={() => setB({ ...b, testimonios: b.testimonios.filter((x) => x.key !== t.key) })}>Quitar</button></div>
          </fieldset>
        ))}
        {b.testimonios.length < MAX_TESTIMONIALS && (
          <div className={s.lin}>
            <div>{b.testimonios.length === 0 ? <><b>Todavía no hay ninguno</b><small>Mientras, esa parte no sale en la web.</small></> : <small>Caben hasta {MAX_TESTIMONIALS}.</small>}</div>
            <button
              type="button" className={s.boton}
              onClick={() => setB({ ...b, testimonios: [...b.testimonios, { key: Math.max(-1, ...b.testimonios.map((t) => t.key)) + 1, restaurantId: '', person: '', role: '', quote: '', permiso: false }] })}
            >Agregar</button>
          </div>
        )}
      </section>

      {error && <p className={`${s.error} ${s.aparte}`} role="alert">{error}</p>}
      {dirty && <BarraDeGuardar pendiente={pendiente} alGuardar={guardar} descartar={() => { setB(inicio); setError(null); }}>Guardar portada</BarraDeGuardar>}
    </>
  );
}

function Permiso({ puesto, alCambiar, children }: { puesto: boolean; alCambiar: (v: boolean) => void; children: React.ReactNode }) {
  return <label className={s.confirmado}><input type="checkbox" checked={puesto} onChange={(e) => alCambiar(e.target.checked)} /><span>{children}</span></label>;
}
