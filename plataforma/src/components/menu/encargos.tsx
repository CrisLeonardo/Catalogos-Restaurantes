'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react';
import { Icon } from '@/components/icons-carta';
import { PrimaryButton } from '@/components/menu/ui';
import { solicitarEncargo } from '@/lib/actions/encargos';
import { fechaDeEncargo, numeroEncargo, type ResumenEncargo, type TrabajoEncargo } from '@/lib/encargos';
import styles from './encargos.module.css';

type Guardado = { resumen: ResumenEncargo; whatsapp: string };
type Seleccion = { trabajo: TrabajoEncargo | null; id: string };

export default function EncargosCarta({ negocio, trabajos, hoy, cartaHref }: {
  negocio: string;
  trabajos: TrabajoEncargo[] | null;
  hoy: string;
  cartaHref: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const fechaInput = useRef<HTMLInputElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const disparador = useRef<HTMLButtonElement>(null);
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null);
  const [guardado, setGuardado] = useState<Guardado | null>(null);
  const [error, setError] = useState('');
  const [pendiente, iniciar] = useTransition();

  useEffect(() => {
    if (!seleccion) return;
    dialog.current?.showModal();
    fechaInput.current?.focus();
  }, [seleccion]);
  useEffect(() => { if (guardado) titulo.current?.focus(); }, [guardado]);

  function abrir(trabajo: TrabajoEncargo | null, origen: HTMLButtonElement) {
    disparador.current = origen;
    setGuardado(null);
    setError('');
    setSeleccion({ trabajo, id: crypto.randomUUID() });
  }

  function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!seleccion || pendiente) return;
    const valores = new FormData(event.currentTarget);
    setError('');
    iniciar(async () => {
      try {
        const resultado = await solicitarEncargo({
          id: seleccion.id, trabajoId: seleccion.trabajo?.id ?? null,
          fecha: String(valores.get('fecha')), cantidad: Number(valores.get('cantidad')),
          nombre: String(valores.get('nombre')), telefono: String(valores.get('telefono')),
          detalles: String(valores.get('detalles')),
        });
        if ('resumen' in resultado) {
          setGuardado(resultado);
        } else {
          setError(resultado.error);
        }
      } catch {
        setError('Revisa tu conexión e intenta guardar la solicitud otra vez.');
      }
    });
  }

  const trabajo = seleccion?.trabajo ?? null;
  const resumen = guardado?.resumen;
  return (
    <main className={`themed-type menu-canvas ${styles.canvas}`}>
      <header className={styles.head}>
        <span>{negocio}</span>
        <Link href={cartaHref} className={styles.control}>Ver carta</Link>
      </header>
      <section className={styles.section} aria-labelledby="encargos-trabajos">
        <div className={styles.sectionHead}>
          <h1 id="encargos-trabajos">Trabajos anteriores</h1>
          <button type="button" className={styles.control} onClick={(e) => abrir(null, e.currentTarget)}>Pedir a medida</button>
        </div>
        {trabajos === null && <p role="alert" className={styles.quiet}>No pudimos cargar los trabajos. Recarga la página para volver a verlos.</p>}
        {trabajos?.length === 0 && <p className={styles.quiet}>Cuéntanos qué tienes en mente para tu encargo.</p>}
        {!!trabajos?.length && (
          <ul className={styles.gallery}>
            {trabajos.map((item) => (
              <li key={item.id}>
                <button type="button" className={styles.work} aria-label={`Pedir algo parecido a ${item.nombre}`} onClick={(e) => abrir(item, e.currentTarget)}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- foto del catálogo en el storage público de la sucursal */}
                  <img src={item.imagen_url} alt="" width={88} height={84} loading="lazy" />
                  <span><strong>{item.nombre}</strong>{item.descripcion && <small>{item.descripcion}</small>}</span>
                  <span aria-hidden="true" className={styles.action}>Pedir</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <dialog ref={dialog} className={styles.dialog} aria-labelledby="encargo-dialog-title"
        onCancel={(e) => { if (pendiente) e.preventDefault(); }}
        onClose={() => { setSeleccion(null); disparador.current?.focus(); }}>
        {seleccion && (
          <>
            <div className={styles.dialogHead}>
              <h2 ref={titulo} tabIndex={-1} id="encargo-dialog-title">
                {resumen ? 'Solicitud guardada' : trabajo ? `Encargar · ${trabajo.nombre}` : 'Encargo personalizado'}
              </h2>
              <button type="button" className={styles.control} aria-label="Cerrar" disabled={pendiente} onClick={() => dialog.current?.close()}>
                <Icon name="x" size={18} />
              </button>
            </div>
            {guardado && resumen ? (
              <div className={styles.form}>
                <p className={styles.status}>Pendiente de confirmación</p>
                <dl className={styles.summary}>
                  <div><dt>Solicitud</dt><dd>{numeroEncargo(resumen.referencia)}</dd></div>
                  <div><dt>Encargo</dt><dd>{resumen.trabajo_nombre}</dd></div>
                  <div><dt>Fecha</dt><dd>{fechaDeEncargo(resumen.fecha)}</dd></div>
                  <div><dt>Cantidad</dt><dd>{resumen.cantidad}</dd></div>
                  {resumen.detalles && <div><dt>Detalles</dt><dd>{resumen.detalles}</dd></div>}
                </dl>
                <p className={styles.quiet}>Abre WhatsApp y envía el mensaje preparado para acordar los detalles con {negocio}.</p>
                <a className={styles.whatsapp} href={guardado.whatsapp} target="_blank" rel="noopener noreferrer">
                  <Icon name="whatsapp" size={18} /> Continuar por WhatsApp
                </a>
              </div>
            ) : (
              <form className={styles.form} onSubmit={enviar}>
                <div className={styles.fields}>
                  <label>Fecha deseada<input ref={fechaInput} type="date" name="fecha" min={hoy} required /></label>
                  <label>Cantidad o porciones<input type="number" inputMode="numeric" name="cantidad" min={1} max={9999} required /></label>
                </div>
                <label>Tu nombre<input name="nombre" autoComplete="name" maxLength={80} required /></label>
                <label>Tu WhatsApp<input type="tel" name="telefono" autoComplete="tel" maxLength={24} required /></label>
                <label>{trabajo ? 'Qué quieres cambiar (opcional)' : 'Cuéntanos qué necesitas'}
                  <textarea name="detalles" rows={3} maxLength={500} required={!trabajo} />
                </label>
                <p className={styles.quiet}>El negocio te confirmará la fecha y el precio. Puedes compartir fotos de referencia en el chat.</p>
                {error && <p className={styles.error} role="alert">{error}</p>}
                <PrimaryButton full size="lg" disabled={pendiente}>{pendiente ? 'Guardando…' : 'Guardar solicitud'}</PrimaryButton>
              </form>
            )}
          </>
        )}
      </dialog>
    </main>
  );
}
