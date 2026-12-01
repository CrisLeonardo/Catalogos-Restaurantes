'use client';

/* Reseñas en Google dentro de Encuestas (migración 208). Maqueta aprobada
   el 2026-11-30: docs/diseno/MAQUETA_RESENAS_GOOGLE_2026-11-30.html §4.

   Sin enlace: el campo para pegarlo, con la ayuda de dónde sale. Con
   enlace: una línea con cuántos lo abrieron este mes, «Probar enlace» y
   «Cambiar». Vacío y guardar lo quita. */

import { useState, useTransition } from 'react';
import GoogleG from '@/components/auth/google-g';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { guardarEnlaceGoogle } from '@/lib/actions/encuestas';
import type { ResenasGoogle } from '@/lib/db/encuestas';
import s from './tarjeta-resenas-google.module.css';

const abiertos = (n: number) => (n === 0
  ? 'Este mes todavía nadie lo ha abierto.'
  : `${n.toLocaleString('es-GT')} ${n === 1 ? 'cliente abrió' : 'clientes abrieron'} tu enlace este mes.`);

export default function TarjetaResenasGoogle({ google }: { google: ResenasGoogle }) {
  const [url, setUrl] = useState(google.url);
  const [editando, setEditando] = useState(!google.url);
  const [texto, setTexto] = useState(google.url ?? '');
  const [error, setError] = useState<string | null>(null);
  const [guardando, guardar] = useTransition();

  const enviar = () => {
    setError(null);
    guardar(async () => {
      const r = await guardarEnlaceGoogle(texto);
      if (r.error) { setError(r.error); return; }
      setUrl(r.url ?? null);
      setTexto(r.url ?? '');
      setEditando(!r.url);
    });
  };

  return (
    <section className={s.tarjeta} aria-labelledby="resenas-google">
      <div className={s.cabeza}>
        <span className={s.logo}><GoogleG size={20} /></span>
        <div className={s.texto}>
          <b id="resenas-google">
            Reseñas en Google
            {url && !editando && <span className={s.activo}>Activo</span>}
          </b>
          <small>
            {url && !editando
              ? abiertos(google.abiertosEsteMes)
              : 'Al terminar la encuesta, tus clientes verán un botón para dejarte reseña.'}
          </small>
        </div>
      </div>

      {editando ? (
        <form className={s.form} onSubmit={(e) => { e.preventDefault(); enviar(); }}>
          <label htmlFor="enlace-google" className={s.etiqueta}>Tu enlace para pedir reseñas</label>
          <Input
            id="enlace-google"
            /* Texto, no `url`: el navegador rechazaba «g.page/r/…» sin https,
               que es como muchos lo copian; normalizarEnlaceGoogle se lo pone. */
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://g.page/r/…/review"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'enlace-google-error' : undefined}
          />
          {error && <p id="enlace-google-error" className={s.error} role="alert">{error}</p>}
          <details className={s.como}>
            <summary>¿Dónde lo encuentro?</summary>
            <p>
              En Google, busca tu restaurante y entra a tu Perfil de Empresa. Toca «Pedir reseñas», copia el enlace y
              pégalo aquí.{url ? ' Déjalo vacío y guarda para quitarlo.' : ''}
            </p>
          </details>
          <div className={s.acciones}>
            <Button type="submit" size="touch" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar enlace'}</Button>
            {url && (
              <Button type="button" size="touch" variant="ghost" disabled={guardando}
                onClick={() => { setEditando(false); setTexto(url); setError(null); }}>
                Cancelar
              </Button>
            )}
          </div>
        </form>
      ) : (
        <div className={s.acciones}>
          <Button size="touch" variant="outline" render={<a href={url ?? '#'} target="_blank" rel="noopener noreferrer" />}>
            Probar enlace
          </Button>
          <Button size="touch" variant="ghost" onClick={() => setEditando(true)}>Cambiar</Button>
        </div>
      )}
    </section>
  );
}
