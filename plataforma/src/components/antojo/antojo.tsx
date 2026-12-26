'use client';

/* ============================================================
   /antojo: CARTELES GRATIS, SIN CUENTA (plan 2026-12-23, etapa 1)
   ------------------------------------------------------------
   El gancho para quien todavía no usa Leogin: sube la foto de un platillo,
   escribe el precio y se lleva sus carteles, en imagen o en video. Todo
   pasa en su teléfono: ni la foto ni lo que escribe se mandan a Leogin.

   Mientras no hay foto se ve un ejemplo de la demo (Rincón 502), marcado
   como ejemplo, y no se puede descargar: nadie se lleva un cartel con un
   platillo que no es suyo.
   Los dibujos y las reglas son los mismos del panel.
   ============================================================ */

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Icono } from './icono';
import { MiniFormato } from '@/components/formatos/mini-formato';
import { conEvento, EVENTOS } from '@/lib/analytics';
import type { FotosFormato, Imagen } from '@/lib/documents/formatos-art';
import { armarDatosFormato, CUANTOS_CARTELES, formatoPorId, FORMATOS_ATRAE, LISTOS, numeroDelPrecio, type DatosFormato, type FormatoAtrae, type FormatoId, type RespuestasFormato } from '@/lib/formatos-atrae';
import { CartelAbierto, type Pendiente } from './cartel-abierto';
import s from './antojo.module.css';

const EJEMPLO = {
  nombre: 'Doble Bacon', precio: 'Q68', negocio: 'Rincón 502',
  foto: '/demo/rincon502/doble-bacon.webp',
  otros: [
    { nombre: 'Pizza Pepperoni', precio: 'Q85', foto: '/demo/rincon502/pizza-pepperoni.webp' },
    { nombre: 'Nachos Supremos', precio: 'Q48', foto: '/demo/rincon502/nachos-supremos.webp' },
  ],
} as const;

/** Lo que se contesta para los carteles que piden un dato más. */
export interface MasDatos extends RespuestasFormato {
  rival: string;
  rivalFoto: Imagen | null;
  menu: { nombre: string; precio: string }[];
  /** La frase que escogió o escribió para cada cartel. */
  frases: Partial<Record<FormatoId, string>>;
}

const SIN_DATOS: MasDatos = { rival: '', rivalFoto: null, menu: [{ nombre: '', precio: '' }, { nombre: '', precio: '' }], frases: {} };

/** «55», «q55» o «55.5» → «Q55», «Q55.50»; vacío si no hay un número. */
export function precioEscrito(t: string): string {
  const n = numeroDelPrecio(t);
  if (n === null || n <= 0) return '';
  return `Q${n.toLocaleString('en-US', Number.isInteger(n) ? undefined : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function Antojo({ sitio }: { sitio: string }) {
  const [foto, setFoto] = useState<Imagen | null>(null);
  const [ejemplos, setEjemplos] = useState<(Imagen | null)[]>([]);
  const [nombre, setNombre] = useState('');
  const [precio, setPrecio] = useState('');
  const [negocio, setNegocio] = useState('');
  const [contacto, setContacto] = useState('');
  const [mas, setMas] = useState<MasDatos>(SIN_DATOS);
  const [errorFoto, setErrorFoto] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<FormatoId | null>(null);
  // La hora de su aparato: a las siete de la mañana «Ya está» anuncia el desayuno.
  const [hoy, setHoy] = useState<Date | null>(null);
  useEffect(() => { setHoy(new Date()); }, []);
  const archivo = useRef<HTMLInputElement | null>(null);
  const muro = useRef<HTMLElement | null>(null);
  const forma = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    let vivo = true;
    void import('@/lib/documents/foto-lienzo').then(async ({ fotoALienzo }) => {
      const fotos = await Promise.all([EJEMPLO.foto, ...EJEMPLO.otros.map((o) => o.foto)].map((x) => fotoALienzo(x).catch(() => null)));
      if (vivo) setEjemplos(fotos);
    });
    return () => { vivo = false; };
  }, []);

  const propia = !!foto;
  const precioTexto = precioEscrito(precio);

  const fotosDe = useMemo(() => {
    // Un objeto por caso, para que las miniaturas no se repinten sin motivo.
    const plato = foto ?? ejemplos[0];
    if (!plato) return null;
    const otros: (Imagen | null)[] = propia ? [] : [ejemplos[1] ?? null, ejemplos[2] ?? null];
    const general: FotosFormato = { plato, otros };
    const duelo: FotosFormato = { plato, otros: propia || mas.rivalFoto ? [mas.rivalFoto] : otros };
    return (id: FormatoId) => (id === 'lucha' ? duelo : general);
  }, [ejemplos, foto, mas.rivalFoto, propia]);

  function datosDe(id: FormatoId): DatosFormato {
    const { pide } = formatoPorId(id);
    const otros = pide === 'menu'
      ? mas.menu.map((m, i) => ({ nombre: m.nombre.trim() || (propia ? 'Otro platillo' : EJEMPLO.otros[i].nombre), precio: precioEscrito(m.precio) || (propia ? '' : EJEMPLO.otros[i].precio) }))
      : pide === 'rival'
        ? [{ nombre: mas.rival.trim() || (propia ? 'Tu otro platillo' : EJEMPLO.otros[0].nombre), precio: '' }]
        : propia ? [] : EJEMPLO.otros.map((o) => ({ nombre: o.nombre, precio: o.precio }));
    return armarDatosFormato({
      id,
      fecha: hoy,
      frase: mas.frases[id],
      restaurante: negocio.trim() || (propia ? 'Tu negocio' : EJEMPLO.negocio),
      pie: contacto.trim(),
      gratisEn: sitio,
      plato: { nombre: nombre.trim() || (propia ? 'Tu platillo' : EJEMPLO.nombre), precio: precioTexto || (propia ? 'Q00' : EJEMPLO.precio) },
      otros,
      respuestas: mas,
      nota: 'Pase adelante',
    });
  }

  /** Lo primero que falta del formulario para que un cartel sea suyo. */
  const pendiente: Pendiente | null = !foto ? { campo: 'foto', texto: 'Este es de ejemplo. Sube tu foto y se vuelve tuyo.', boton: 'Subir mi foto' }
    : !nombre.trim() ? { campo: 'platillo', texto: 'Falta cómo se llama tu platillo.', boton: 'Escribir el nombre' }
      : !precioTexto ? { campo: 'precio', texto: 'Falta el precio.', boton: 'Escribir el precio' }
        : !negocio.trim() ? { campo: 'negocio', texto: 'Falta el nombre de tu negocio.', boton: 'Escribirlo' } : null;

  /** La foto se pide sin cerrar el cartel; lo demás, donde se escribe. */
  function resolver(campo: Pendiente['campo']) {
    if (campo === 'foto') { archivo.current?.click(); return; }
    setAbierto(null);
    // El diálogo devuelve el foco al cartel al cerrarse: se pide después.
    setTimeout(() => (forma.current?.elements.namedItem(campo) as HTMLInputElement | null)?.focus(), 60);
  }

  async function elegirFoto(ev: React.ChangeEvent<HTMLInputElement>) {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (!f) return;
    setErrorFoto(null);
    try {
      const [{ fotoALienzo }, { corregirLuz }] = await Promise.all([import('@/lib/documents/foto-lienzo'), import('@/lib/documents/foto-luz')]);
      setFoto(corregirLuz(await fotoALienzo(f)));
    } catch {
      setErrorFoto('No pudimos abrir esa foto. Prueba con otra, en JPG o PNG.');
    }
  }

  // Primero los que salen solo con la foto y el precio; al final, los que piden un dato más.
  const enOrden = [...FORMATOS_ATRAE.filter((f) => !f.pide), ...FORMATOS_ATRAE.filter((f) => f.pide)];
  const tarjeta = (f: FormatoAtrae) => (
    <li key={f.id}>
      <button type="button" className={s.cartel} onClick={() => setAbierto(f.id)}>
        <MiniFormato id={f.id} datos={datosDe(f.id)} fotos={fotosDe?.(f.id) ?? null} alto={1920} ancho={432} className={s.lienzo} />
        <span className={s.nombre}>{f.nombre}<small>{f.para}</small></span>
      </button>
    </li>
  );

  return (
    <>
      <section className={s.hero}>
        <div className={`pr-in ${s.heroIn}`}>
          <div className={s.copia}>
            <h1 className="pr-h1">
              <span className="pr-h1-l"><span>Tu platillo,</span></span>
              <span className="pr-h1-l pr-h1-acento"><span>en {CUANTOS_CARTELES} carteles.</span></span>
            </h1>
            <p className="pr-lead">Sube una foto, escribe el precio y descárgalos gratis, en imagen o en video. Sin cuenta y sin descargar ninguna app.</p>

            <form ref={forma} className={s.forma} onSubmit={(e) => { e.preventDefault(); muro.current?.scrollIntoView({ block: 'start' }); }}>
              <button type="button" className={s.subir} data-lista={propia || undefined} onClick={() => archivo.current?.click()}>
                <Icono name="camara" size={22} />
                <span>{propia ? 'Cambiar la foto' : 'Subir la foto de tu platillo'}<small>{propia ? 'Listo: mírala en los carteles.' : 'La foto se queda en tu aparato.'}</small></span>
              </button>
              <input ref={archivo} type="file" accept="image/*" hidden onChange={elegirFoto} aria-label="Foto del platillo" />
              {errorFoto && <p className={s.error} role="alert">{errorFoto}</p>}
              <div className={s.fila}>
                <label className={s.campo}>Platillo
                  <input name="platillo" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={48} placeholder={EJEMPLO.nombre} autoComplete="off" />
                </label>
                <label className={s.campo}>Precio
                  <input name="precio" value={precio} onChange={(e) => setPrecio(e.target.value)} maxLength={9} placeholder={EJEMPLO.precio} inputMode="decimal" autoComplete="off" />
                </label>
              </div>
              <div className={s.fila2}>
                <label className={s.campo}>Tu negocio
                  <input name="negocio" value={negocio} onChange={(e) => setNegocio(e.target.value)} maxLength={36} placeholder={EJEMPLO.negocio} autoComplete="organization" />
                </label>
                <label className={s.campo}><span>¿Cómo te piden? <em>opcional</em></span>
                  <input value={contacto} onChange={(e) => setContacto(e.target.value)} maxLength={42} placeholder="Pedidos al 5555 1234" autoComplete="off" />
                </label>
              </div>
              <button type="submit" className="pr-btn pr-btn-coral pr-btn-lg">Ver mis carteles</button>
            </form>
          </div>
          <Vitrina datosDe={datosDe} fotos={fotosDe?.('rotulo') ?? null} ejemplo={!propia} />
        </div>
      </section>

      <section className={s.muro} ref={muro} aria-labelledby="muro-titulo">
        <div className="pr-in">
          <div className={s.muroCab}>
            <h2 id="muro-titulo" className="pr-h2"><span><i>Escoge el tuyo</i></span></h2>
            <p>{propia ? 'Toca uno para verlo moverse y descargarlo.' : 'Estos son de ejemplo. Sube tu foto y se vuelven tuyos.'}</p>
          </div>
          <ul className={s.rejilla}>{enOrden.map(tarjeta)}</ul>
        </div>
      </section>

      <section className={s.cierre} aria-labelledby="cierre-titulo">
        <div className={`pr-in ${s.cierreIn}`}>
          <div>
            <h2 id="cierre-titulo" className="pr-h2 pr-h2-claro"><span><i>¿Y si salieran solos?</i></span></h2>
            <p className="pr-lead pr-lead-claro">
              En Leogin escoges un platillo de tu carta y el cartel ya trae su foto, su precio y el enlace que lo abre. Hoy te sugiere uno y mañana otro.
            </p>
          </div>
          <Link href="/registro" {...conEvento('pr-btn pr-btn-coral pr-btn-lg', EVENTOS.clicCrear, 'antojo')}>Crear mi carta gratis</Link>
        </div>
      </section>

      {abierto && fotosDe && (
        <CartelAbierto
          key={abierto}
          id={abierto}
          datos={datosDe(abierto)}
          fotos={fotosDe(abierto)}
          pendiente={pendiente}
          onResolver={resolver}
          errorFoto={errorFoto}
          contacto={contacto.trim()}
          precioTexto={precioTexto}
          mas={mas}
          setMas={setMas}
          onCerrar={() => setAbierto(null)}
        />
      )}
    </>
  );
}

/* En la computadora, un cartel grande que cambia de formato solo: enseña que
   se mueven. En el teléfono no está: el muro queda a un toque y así no gasta
   batería. Con «reducir movimiento», se queda quieto en el primero. */
function Vitrina({ datosDe, fotos, ejemplo }: { datosDe: (id: FormatoId) => DatosFormato; fotos: FotosFormato | null; ejemplo: boolean }) {
  const lienzo = useRef<HTMLCanvasElement | null>(null);
  const [cual, setCual] = useState(0);
  const [aLaVista, setALaVista] = useState(false);
  const id = LISTOS[cual % LISTOS.length];
  const firma = JSON.stringify(datosDe(id));

  // Fuera de la pantalla no se mueve.
  useEffect(() => {
    if (!lienzo.current) return;
    const io = new IntersectionObserver(([e]) => setALaVista(e.isIntersecting));
    io.observe(lienzo.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!aLaVista || !fotos || !window.matchMedia('(min-width: 960px)').matches) return;
    let vivo = true, parar = () => {};
    let espera: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      const [art, vid] = await Promise.all([import('@/lib/documents/formatos-art'), import('@/lib/documents/formatos-video')]);
      await art.prepararFormato(id);
      const cv = lienzo.current;
      if (!vivo || !cv) return;
      const d = JSON.parse(firma) as DatosFormato;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { art.pintarFormato(cv, id, d, fotos, art.ALTO_ESTADO); return; }
      parar = vid.animarFormato(cv, id, d, fotos, () => { espera = setTimeout(() => setCual((n) => n + 1), 900); });
    })().catch(() => undefined);
    return () => { vivo = false; parar(); clearTimeout(espera); };
  }, [aLaVista, firma, fotos, id]);

  return (
    <div className={s.vitrina} aria-hidden="true">
      <canvas ref={lienzo} width={720} height={1280} />
      {ejemplo && <span>Ejemplo</span>}
    </div>
  );
}
