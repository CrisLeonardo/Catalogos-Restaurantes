'use client';

/* LA CARTA — encontrar el platillo y agregarlo en un toque.
   ------------------------------------------------------------------
   Tres maneras, de la más rápida a la más completa:

     1. el BUSCADOR, donde «2 pepián» + Enter agrega dos sin levantar las
        manos del teclado. Lo que se entendió sale SIEMPRE en un botón
        antes de pulsar nada: si fue otra cosa, se ve antes y no después;
     2. FAVORITOS, puestos fijos en este aparato (teclas 1–9). Una
        reposición cambia la disponibilidad, pero conserva el número;
     3. las categorías y «Todo», para quien prefiere tocar.

   Un toque agrega uno —o abre la hoja si hay algo que elegir— y el número
   de la esquina dice cuántos van. «−» y «···» aparecen cuando el platillo
   ya está en el pedido, o al pasar el puntero.

   Lo AGOTADO sale, apagado y sin poder tocarse: esconderlo no contesta la
   pregunta que el mesero tiene delante del cliente (¿lo escribí mal, no
   existe o se acabó?). */

import { useMemo, useRef, type KeyboardEvent, type ReactNode } from 'react';
import AssetImage from '@/components/asset-image';
import { Icon } from '@/components/icons';
import { coincide, leerComanda } from '@/lib/servicio/comanda';
import { buscarPlato } from '@/lib/servicio/turno';
import { iniciales, quedanPocos } from '@/lib/servicio/carta';
import type { Category, Product } from '@/types';
import css from './tomar.module.css';

/** Dos columnas en el teléfono; unos 170 px en tableta y PC. */
const FOTO_SIZES = '(max-width: 640px) 48vw, 190px';
/** «Todo». Sin categoría (null) se ven los favoritos. */
export const TODO = '*';

export interface CartaProps {
  products: Product[];
  categories: Category[];
  favs: (Product | null)[];
  alias: Record<string, string>;
  onTurno: () => void;
  q: string;
  setQ: (v: string) => void;
  cat: string | null;
  setCat: (v: string | null) => void;
  /** Cuántas unidades de este plato hay ya apuntadas en la mesa abierta. */
  qtyOf: (productId: string) => number;
  /** Un toque en la tarjeta: agrega `qty` unidades. */
  onAdd: (p: Product, qty: number) => void;
  /** «Opciones»: abre la hoja de modificadores de ese plato. */
  onOpts: (p: Product, qty: number) => void;
  /** «−» en la tarjeta: quita una unidad de lo apuntado sin enviar. */
  onRemove: (p: Product) => void;
  /** «Ya hay» en un plato agotado. Solo llega con permiso de carta. */
  onReponer?: (p: Product) => void;
  /** Cobrar algo que no está en la carta (M-09), con el nombre ya escrito. */
  onOpenItem: (nombre: string) => void;
  onVoz: () => void;
  /** ¿Hay teclado de verdad? Decide si se enseñan las teclas 1–9. */
  conTeclado: boolean;
  aprendiz: boolean;
  /** El dictado por voz solo se ofrece donde el navegador lo tiene. */
  hayVoz: boolean;
  money: (n: number) => string;
  /** Lo que va antes del buscador: el botón de volver. */
  antes?: ReactNode;
}

export default function Carta({
  products, categories, favs, alias, onTurno, q, setQ, cat, setCat,
  qtyOf, onAdd, onOpts, onRemove, onReponer, onOpenItem, onVoz, conTeclado, aprendiz, hayVoz, money, antes,
}: CartaProps) {
  const input = useRef<HTMLInputElement | null>(null);

  const { qty, term } = useMemo(() => leerComanda(q), [q]);

  const activos = useMemo(() => products.filter((p) => p.is_active), [products]);
  const conFavs = favs.some(Boolean);
  /** Lo que se está viendo; al buscar, toda la carta. */
  const vista = term ? null : cat ?? (conFavs ? 'favoritos' : TODO);

  /** El platillo que Enter agregaría. */
  const interpretado = useMemo(() => buscarPlato(activos, term, alias), [activos, term, alias]);

  const catName = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of categories) m.set(c.id, c.name);
    return m;
  }, [categories]);

  /* La rejilla sigue a LO TECLEADO, no al platillo interpretado: con
     «2 pep» se ven todos los que se parecen, y el botón ya dice cuál
     agrega Enter. */
  const platos = useMemo<{ p: Product; puesto: number | null }[]>(() => {
    const sin = (l: Product[]) => l.map((p) => ({ p, puesto: null }));
    if (term) return sin(activos.filter((p) => coincide(`${p.name} ${alias[p.id] ?? ''} ${catName.get(p.category_id ?? '') ?? ''}`, term)));
    if (vista === 'favoritos') return favs.flatMap((p, i) => (p ? [{ p, puesto: i + 1 }] : []));
    return sin(vista === TODO ? activos : activos.filter((p) => p.category_id === vista));
  }, [activos, term, vista, favs, catName, alias]);

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      if (e.metaKey || e.ctrlKey) return;   // ⌘⏎ es «enviar a cocina»
      e.preventDefault();
      if (!interpretado) return;
      onAdd(interpretado, qty);
      setQ('');
      // El foco se queda: es lo que permite teclear «2car⏎1sop⏎3lim⏎»
      // de corrido sin volver a tocar nada.
      input.current?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setQ('');
    }
  }

  /* La foto ayuda a reconocer el platillo si la mayoría la tiene. Con unas
     pocas, la rejilla sería una pared de cuadros vacíos: van las tarjetas
     de texto, donde además caben el doble. */
  const conFotos = useMemo(() => activos.filter((p) => p.image_url).length * 2 > activos.length, [activos]);

  const ficha = (valor: string | null, texto: string, on: boolean) => (
    <button key={valor ?? 'favoritos'} type="button" className="pase-ficha" aria-pressed={on}
      onClick={() => { setCat(valor); if (q) setQ(''); }}>{texto}</button>
  );

  return (
    <>
      <div className="pase-mandos">
        {antes}
        <label className={css.busca}>
          <Icon name="search" size={18} />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            placeholder="Buscar platillo"
            aria-label="Buscar un platillo para agregar"
            autoComplete="off"
            enterKeyHint="done"
            data-buscar-platillo
          />
          {interpretado && (
            <button type="button" className={css.agrega} data-interpretado
              title={conTeclado ? 'Agregar (Enter)' : 'Agregar'}
              onClick={() => { onAdd(interpretado, qty); setQ(''); }}>
              {qty > 1 ? `${qty}× ` : ''}{interpretado.name}
            </button>
          )}
          {q && (
            <button type="button" className={css.borra} aria-label="Borrar la búsqueda"
              onClick={() => { setQ(''); input.current?.focus(); }}>
              <Icon name="x" size={17} />
            </button>
          )}
        </label>
        {hayVoz && (
          <button type="button" className="pase-boton" data-ico onClick={onVoz} aria-label="Dictar el pedido" title="Dictar el pedido">
            <Icon name="mic" size={18} />
          </button>
        )}
      </div>

      <div className={`pase-fichas ${css.cats}`} role="group" aria-label="Categorías de la carta">
        {conFavs && ficha(null, 'Favoritos', vista === 'favoritos')}
        {ficha(TODO, 'Todo', vista === TODO)}
        {categories.map((c) => ficha(c.id, c.name, vista === c.id))}
      </div>

      <div className={css.platos}>
        {aprendiz && !term && (
          <p className={css.ayuda} style={{ marginBottom: 12 }}>Toca un platillo para agregarlo. Tócalo otra vez para agregar otro.</p>
        )}
        {platos.length === 0 ? (
          <div className={css.nada}>
            {term
              ? <>Ningún platillo se llama «{term}».<br />Prueba otra palabra.</>
              : 'Esta categoría no tiene platillos.'}
            {/* Y aquí, justo aquí, la salida (M-09): la respuesta a lo que el
                mesero acaba de descubrir, con el nombre ya escrito. */}
            {term && (
              <div>
                <button type="button" className="pase-boton" onClick={() => onOpenItem(term)}>
                  <Icon name="plus" size={17} />
                  Cobrarlo como artículo libre
                </button>
              </div>
            )}
          </div>
        ) : (
          <ul className={css.rejilla} data-fotos={conFotos || undefined}>
            {platos.map(({ p, puesto }) => {
              const van = qtyOf(p.id);
              const agotado = !p.is_available;
              const quedan = quedanPocos(p);
              const nombre = [
                puesto ? `Puesto ${puesto}` : null, p.name, puesto ? null : money(p.price),
                agotado ? 'Agotado' : null, van > 0 ? `${van} en el pedido` : null,
              ].filter(Boolean).join(' · ');
              return (
                <li key={p.id} className={css.plato} data-va={van > 0 || undefined}>
                  <button type="button" className={css.toque} disabled={agotado} aria-label={nombre} onClick={() => onAdd(p, 1)}>
                    {conFotos && (
                      <span className={css.foto}>
                        {p.image_url
                          ? <AssetImage src={p.image_url} alt="" fill sizes={FOTO_SIZES} style={{ objectFit: 'cover' }} />
                          : <span className={css.iniciales}>{iniciales(p.name)}</span>}
                      </span>
                    )}
                    <b>{p.name}</b>
                    <span>
                      {agotado ? (p.sin_existencias ? 'Sin existencias' : 'Agotado') : money(p.price)}
                      {!agotado && quedan != null && <> · <span className={css.quedan}>Quedan {quedan}</span></>}
                    </span>
                  </button>
                  {van > 0 ? <i aria-hidden>{van}</i> : conTeclado && puesto && !agotado ? <kbd aria-hidden>{puesto}</kbd> : null}
                  {agotado ? (onReponer && !p.sin_existencias && (
                    <span className={css.mandos}>
                      <button type="button" className={css.yaHay} onClick={() => onReponer(p)} aria-label={`${p.name} ya hay otra vez`}>Ya hay</button>
                    </span>
                  )) : (
                    <span className={css.mandos}>
                      {van > 0 && (
                        <button type="button" onClick={() => onRemove(p)} aria-label={`Quitar un ${p.name}`} title="Quitar uno">
                          <Icon name="minus" size={17} />
                        </button>
                      )}
                      <button type="button" className={css.opciones} onClick={() => onOpts(p, 1)}
                        aria-label={`Opciones y nota de ${p.name}`} title="Opciones y nota">
                        <Icon name="more" size={17} />
                      </button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {vista === 'favoritos' && (
          <div className={css.bajo}><button type="button" className={css.enlace} onClick={onTurno}>Cambiar favoritos</button></div>
        )}
      </div>
    </>
  );
}
