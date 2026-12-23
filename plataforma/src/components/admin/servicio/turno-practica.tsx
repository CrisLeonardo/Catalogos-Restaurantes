'use client';

/* ============================================================
   TURNO DE PRÁCTICA (ficha 2.5 de la auditoría, A05)
   ------------------------------------------------------------
   Quien entra es un mesero o cajero nuevo, en su primer día, con el
   teléfono del local. Quiere atender una mesa completa sin miedo a
   equivocarse. Antes aprendía con pedidos de verdad que luego había que
   anular con PIN y que ensuciaban ventas, caja y existencias.

   Aquí atiende una «Mesa P» con la carta real y las MISMAS piezas de
   Tomar pedidos (la carta, la hoja de opciones, la comanda, la hoja del
   plato y el cobro), pero todo vive en la memoria del aparato: la mesa
   no existe en el salón, la comanda no sale a cocina ni a la impresora,
   el cobro no toca la caja y anular no pide PIN. Al salir, se olvida.
   Lo único que se guarda es que la terminó, para Personal.

   Se separó del panel en vivo a propósito: engancharla ahí obligaba a
   esquivar en cada envío, cobro, anulación e impresión del módulo de
   servicio (2.000 líneas) que nada se escribiera. Un descuido ahí cobra
   de verdad. Aquí no hay a dónde escribir.
   ============================================================ */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import PanelLink from '@/components/admin/panel-link';
import Carta from '@/components/admin/servicio/carta';
import Comanda from '@/components/admin/servicio/comanda';
import HojaOpciones from '@/components/admin/servicio/hoja-opciones';
import HojaCobro from '@/components/admin/servicio/hoja-cobro';
import HojaRevisar from '@/components/admin/servicio/hoja-revisar';
import { HojaLinea } from '@/components/admin/servicio/hojas';
import { Hoja, HojaHead, Toast, type Aviso } from '@/components/admin/servicio/pieces';
import { lineDetail, money as fmtMoney, newLineId, type CartLine } from '@/components/admin/waiter/cart';
import { esPersonalizable } from '@/lib/servicio/carta';
import { resumirComanda, unidadDeCarrito, type LineaServicio } from '@/lib/servicio/comanda';
import { minutosDePractica, pasoActual, platoSugerido, TOTAL_PASOS } from '@/lib/turno-practica';
import { registrarTurnoPractica } from '@/lib/actions/turno-practica';
import type { PanelCurrency } from '@/lib/money';
import type { Category, Product } from '@/types';
import css from './tomar.module.css';
import s from './turno-practica.module.css';

type Hojas =
  | { k: 'mods'; product: Product; qty: number; line?: CartLine }
  | { k: 'linea'; linea: LineaServicio }
  | { k: 'anular'; linea: LineaServicio }
  | { k: 'cobrar' }
  | { k: 'revisar' }
  | null;

export interface TurnoPracticaProps {
  restaurantId: string;
  products: Product[];
  categories: Category[];
  puestos: (string | null)[];
  alias: Record<string, string>;
  currency: PanelCurrency;
}

/** Misma regla que el panel: mismo plato, mismas opciones y nota → una línea. */
const firma = (l: CartLine) => JSON.stringify([
  l.productId, l.name, [...l.options.map((o) => o.choiceId)].sort(), l.note ?? '', l.price,
]);

export default function TurnoPractica({ restaurantId, products, categories, puestos, alias, currency }: TurnoPracticaProps) {
  const money = useCallback((n: number) => fmtMoney(n, currency), [currency]);
  const redondear = useCallback((n: number) => fmtMoney(n, currency, 0), [currency]);

  /* ── Lo que pasó en la Mesa P ─────────────────────────────── */
  const [abierta, setAbierta] = useState(false);
  const [carrito, setCarrito] = useState<CartLine[]>([]);
  const [enviadas, setEnviadas] = useState<LineaServicio[]>([]);
  const [listo, setListo] = useState(false);
  const [corregido, setCorregido] = useState(false);
  const [cobrado, setCobrado] = useState(false);
  const [desde, setDesde] = useState<number | null>(null);
  const [minutos, setMinutos] = useState(1);

  const [vista, setVista] = useState<'servicio' | 'cocina' | 'fin'>('servicio');
  const [pantalla, setPantalla] = useState<'sala' | 'carta' | 'ticket'>('sala');
  const [hoja, setHoja] = useState<Hojas>(null);
  const cerrarHoja = useCallback(() => setHoja(null), []);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);

  /* ── El módulo se mide a sí mismo, como Tomar pedidos ─────── */
  const raiz = useRef<HTMLDivElement | null>(null);
  const [ancho, setAncho] = useState(Infinity);
  const [conTeclado, setConTeclado] = useState(false);
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(e.contentRect.width));
    ro.observe(el);
    setConTeclado(window.matchMedia('(pointer: fine)').matches);
    return () => ro.disconnect();
  }, []);
  const movil = ancho <= 680;

  /* ── Carta ────────────────────────────────────────────────── */
  const vivos = useMemo(() => products.filter((p) => p.is_active), [products]);
  const sugerido = useMemo(() => platoSugerido(products, esPersonalizable), [products]);
  const hayExtras = sugerido != null;
  const favs = useMemo(() => {
    const porId = new Map(vivos.map((p) => [p.id, p]));
    return puestos.map((id) => (id ? porId.get(id) ?? null : null));
  }, [vivos, puestos]);

  /* ── Comanda ──────────────────────────────────────────────── */
  const lineas = useMemo<LineaServicio[]>(() => [
    ...carrito.map((l) => ({
      id: l.lineId, fase: 'nuevo' as const, productId: l.productId, nombre: l.name,
      unidad: unidadDeCarrito(l), cantidad: l.quantity, detalle: lineDetail({ ...l, note: undefined }),
      nota: l.note ?? '', carrito: l, pagada: false, libre: false,
    })),
    ...enviadas,
  ], [carrito, enviadas]);
  const resumen = useMemo(() => resumirComanda(lineas), [lineas]);

  const unidadesApuntadas = carrito.reduce((n, l) => n + l.quantity, 0);
  const paso = pasoActual({
    abierta,
    apuntado: unidadesApuntadas >= 2,
    conExtra: carrito.some((l) => l.options.length > 0),
    enviado: enviadas.length > 0,
    listo, corregido, cobrado,
  }, hayExtras);

  const textoPaso = [
    '',
    'Toca la Mesa P para abrirla',
    hayExtras
      ? `Agrega dos platillos, uno con un extra${sugerido ? ` (prueba con ${sugerido.name})` : ''}`
      : 'Agrega dos platillos de tu carta',
    'Revisa el pedido y envíalo a cocina',
    'Márcalo listo, como lo hará la cocina',
    'Corrige: toca un platillo de la comanda y anúlalo',
    `Cobra ${money(resumen.porCobrar)} en efectivo`,
  ][paso] ?? '';

  /* ── Acciones ─────────────────────────────────────────────── */
  function abrirMesa() {
    if (!abierta) { setAbierta(true); setDesde(Date.now()); }
    if (movil) setPantalla(lineas.length > 0 ? 'ticket' : 'carta');
  }

  const empujar = useCallback((linea: CartLine) => {
    setCarrito((prev) => {
      const ya = prev.find((l) => firma(l) === firma(linea));
      return ya
        ? prev.map((l) => (l === ya ? { ...l, quantity: l.quantity + linea.quantity } : l))
        : [...prev, linea];
    });
  }, []);

  const agregar = useCallback((p: Product, qty: number) => {
    if (!abierta) { setAviso({ text: 'Toca la Mesa P primero', bad: true }); return; }
    if (!p.is_available) { setAviso({ text: `${p.name} está agotado.`, bad: true }); return; }
    if (esPersonalizable(p)) { setHoja({ k: 'mods', product: p, qty }); return; }
    empujar({ lineId: newLineId(p.id), productId: p.id, name: p.name, price: p.price, quantity: qty, options: [] });
  }, [abierta, empujar]);

  const quitarUno = useCallback((p: Product) => {
    setCarrito((prev) => {
      const i = prev.map((l) => l.productId).lastIndexOf(p.id);
      if (i < 0) return prev;
      return prev.map((l, j) => (j === i ? { ...l, quantity: l.quantity - 1 } : l)).filter((l) => l.quantity > 0);
    });
  }, []);

  function pasoLinea(l: LineaServicio, delta: number) {
    setCarrito((prev) => prev
      .map((x) => (x.lineId === l.id ? { ...x, quantity: x.quantity + delta } : x))
      .filter((x) => x.quantity > 0));
  }

  function enviar() {
    if (carrito.length === 0) return;
    setEnviadas((prev) => [...prev, ...carrito.map((l) => ({
      id: `p-${l.lineId}`, fase: 'cocina' as const, productId: l.productId, nombre: l.name,
      unidad: unidadDeCarrito(l), cantidad: l.quantity, detalle: lineDetail({ ...l, note: undefined }),
      nota: l.note ?? '', orderId: 'practica', estadoPedido: 'PREP' as const, pagada: false, libre: false,
    }))]);
    setCarrito([]);
    setVista('cocina');
  }

  function marcarListo() {
    setEnviadas((prev) => prev.map((l) => ({ ...l, fase: 'servido' as const, estadoPedido: 'SERVED' as const })));
    setListo(true);
    setVista('servicio');
    if (movil) setPantalla('ticket');
  }

  function servir(l: LineaServicio, fase: 'cocina' | 'servido') {
    setEnviadas((prev) => prev.map((x) => (x.id === l.id ? { ...x, fase } : x)));
    setHoja(null);
  }

  function anular(l: LineaServicio) {
    const quedan = resumen.platos - 1;
    if (quedan < 1) {
      setAviso({ text: 'Deja al menos un platillo para practicar el cobro.', bad: true });
      setHoja(null);
      return;
    }
    setEnviadas((prev) => prev
      .map((x) => (x.id === l.id ? { ...x, cantidad: x.cantidad - 1 } : x))
      .filter((x) => x.cantidad > 0));
    setCorregido(true);
    setHoja(null);
    setAviso({ text: `Anulaste 1× ${l.nombre}. Ya no se cobra.` });
  }

  function cobrar() {
    const min = minutosDePractica(desde ?? Date.now(), Date.now());
    setMinutos(min);
    setCobrado(true);
    setHoja(null);
    setVista('fin');
    void registrarTurnoPractica(restaurantId, min);
  }

  function repetir() {
    setAbierta(false); setCarrito([]); setEnviadas([]); setListo(false);
    setCorregido(false); setCobrado(false); setDesde(null);
    setVista('servicio'); setPantalla('sala'); setQ(''); setCat(null);
  }

  /* ── Lo que se dibuja ─────────────────────────────────────── */
  if (vivos.length === 0) {
    return (
      <div className={`adm-alto adm-tomar ${css.raiz}`} ref={raiz}>
        <div className={s.vacio}>
          <h1>Primero, tu carta</h1>
          <p>La práctica usa tus platillos de verdad. Agrega al menos uno y vuelve.</p>
          <PanelLink href="/admin/menu" className="pase-boton" data-pri data-alto>Ir al menú</PanelLink>
        </div>
      </div>
    );
  }

  const cartaProps = {
    products, categories, favs, alias, q, setQ, cat, setCat,
    qtyOf: (id: string) => carrito.filter((l) => l.productId === id).reduce((n, l) => n + l.quantity, 0),
    onTurno: () => setAviso({ text: 'Los favoritos se preparan desde Tomar pedidos.' }),
    onAdd: agregar,
    onOpts: (p: Product, qty: number) => { if (abierta) setHoja({ k: 'mods', product: p, qty }); else agregar(p, qty); },
    onRemove: quitarUno,
    onOpenItem: () => setAviso({ text: 'En la práctica, usa platillos de tu carta.' }),
    onVoz: () => {},
    conTeclado, aprendiz: false, hayVoz: false, money,
  };

  const comanda = (
    <Comanda
      resumen={resumen} money={money} pendientes={null}
      onAceptarQr={() => {}} onRechazarQr={() => {}} atencion={null} onAtender={() => {}}
      onStep={pasoLinea}
      onEditar={(l) => {
        const p = products.find((x) => x.id === l.productId);
        if (p && l.carrito) setHoja({ k: 'mods', product: p, qty: l.cantidad, line: l.carrito });
      }}
      onServir={(l) => servir(l, 'servido')}
      onLinea={(l) => setHoja({ k: 'linea', linea: l })}
      aprendiz={false} ocupado={false} sinNada={movil ? 'Todavía no hay nada pedido.' : undefined}
    />
  );

  /* En el paso 2 todavía no se envía: con un solo platillo, el paso de
     corregir no tendría qué anular sin dejar la mesa vacía. */
  const puedeEnviar = resumen.nNuevas > 0 && paso !== 2;
  const cobra = () => setHoja({ k: 'cobrar' });
  const revisa = () => setHoja({ k: 'revisar' });

  /* La comanda con su cabecera y su pie, igual que en Tomar pedido. */
  const tarjeta = (
    <div className={css.tarjeta}>
      <header className={css.cabeza}>
        {movil && (
          <button type="button" className="pase-boton" data-ico data-solo style={{ marginLeft: -10 }} onClick={() => setPantalla('sala')} aria-label="Volver al salón">
            <Icon name="chevronLeft" size={20} />
          </button>
        )}
        <div>
          <h2>Mesa P</h2>
          <p>De práctica · nada cuenta</p>
        </div>
      </header>
      <section className={css.cuerpo} aria-label="Comanda de la Mesa P">{comanda}</section>
      <div className={css.pie}>
        <p className={css.total}><span>Total</span><strong>{money(resumen.total)}</strong></p>
        {puedeEnviar && (
          <button type="button" className="pase-boton" data-pri data-alto onClick={revisa}>{`Revisar pedido · ${resumen.nNuevas}`}</button>
        )}
        {paso === 6 && (
          <button type="button" className="pase-boton" data-pri data-alto onClick={cobra}>Cobrar mesa</button>
        )}
        {movil && (
          <button type="button" className="pase-boton" data-alto onClick={() => setPantalla('carta')}>
            {lineas.length > 0 ? 'Agregar platillos' : 'Tomar pedido'}
          </button>
        )}
      </div>
    </div>
  );

  const enSala = movil ? pantalla === 'sala' : !abierta;
  const enCarta = movil ? pantalla === 'carta' : abierta;

  return (
    <div className={`adm-alto adm-tomar ${css.raiz}`} ref={raiz} data-movil={movil || undefined}>
      {vista !== 'fin' && (
        <div className={s.barra}>
          <div className={s.barraFila}>
            <p className={s.texto} role="status" aria-live="polite">
              <span>Práctica · paso {paso} de {TOTAL_PASOS}</span>
              <b>{vista === 'cocina' ? 'Márcalo listo, como lo hará la cocina' : textoPaso}</b>
            </p>
            <PanelLink href="/admin/mesero" className="pase-boton">Salir</PanelLink>
          </div>
          <div className={s.progreso} aria-hidden>
            {Array.from({ length: TOTAL_PASOS }, (_, i) => (
              <span key={i} data-on={i + 1 < paso ? 'hecho' : i + 1 === paso ? 'ahora' : undefined} />
            ))}
          </div>
        </div>
      )}

      {vista === 'fin' ? (
        <Fin minutos={minutos} conExtra={hayExtras} onRepetir={repetir} />
      ) : vista === 'cocina' ? (
        <div className={s.cocina}>
          <article className={s.ticket} aria-label="Comanda de la Mesa P">
            <header>
              <h1>Mesa P</h1>
              <p>Así le llega el pedido a quien cocina.</p>
            </header>
            <ul>
              {enviadas.map((l) => (
                <li key={l.id}>
                  <span className={s.cant}>{l.cantidad}</span>
                  <span>
                    <b>{l.nombre}</b>
                    {l.detalle && <small>{l.detalle}</small>}
                    {l.nota && <small>{l.nota}</small>}
                  </span>
                </li>
              ))}
            </ul>
            <button type="button" className="pase-boton" data-ok data-alto onClick={marcarListo}>
              <Icon name="check" size={18} aria-hidden /> Listo
            </button>
          </article>
          <p className={s.aparte}>En tu turno lo marca la cocina, y al llevarlo a la mesa tocas «Servido». La comanda de práctica no se imprime.</p>
        </div>
      ) : (
        <div className={css.salon} data-dos={!movil || undefined}>
          {/* ══ SALÓN ══ */}
          {enSala && (
            <div className={s.sala}>
              <button type="button" className={s.mesa} data-abierta={abierta || undefined} onClick={abrirMesa}
                aria-label={`Mesa P, de práctica · ${abierta ? 'Abierta' : 'Libre'}`}>P</button>
              <p>Tus mesas reales no se tocan: la práctica pasa solo en este aparato.</p>
            </div>
          )}

          {/* ══ CARTA ══ */}
          {enCarta && (
            <div className={css.columna}>
              {movil && <div className={css.para}><div><h2>Mesa P</h2><p>De práctica · nada cuenta</p></div></div>}
              <Carta {...cartaProps} antes={movil && (
                <button type="button" className="pase-boton" data-ico aria-label={lineas.length ? 'Volver a la comanda' : 'Volver al salón'}
                  onClick={() => setPantalla(lineas.length ? 'ticket' : 'sala')}>
                  <Icon name="chevronLeft" size={20} />
                </button>
              )} />
              {movil && lineas.length > 0 && (
                <div className={css.pieMovil}>
                  {puedeEnviar ? (
                    <button type="button" className={`pase-boton ${css.ancho}`} data-pri onClick={revisa}>
                      <span>Revisar pedido · {resumen.nNuevas}</span><span>{money(resumen.totalNuevo)}</span>
                    </button>
                  ) : (
                    <button type="button" className={`pase-boton ${css.verComanda}`} onClick={() => setPantalla('ticket')}>
                      <span>Ver comanda<small>{`${resumen.platos} ${resumen.platos === 1 ? 'platillo' : 'platillos'}`}</small></span>
                      <span>{money(resumen.total)}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ══ COMANDA ══ */}
          {movil ? pantalla === 'ticket' && <div className={css.columna}>{tarjeta}</div> : (
            <div className={css.lado}>
              {abierta ? tarjeta : (
                <div className={css.tarjeta}>
                  <div className={css.quien}>
                    <h2>Aquí sale la comanda</h2>
                    <p style={{ marginBottom: 0 }}>Toca la Mesa P para empezar.</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ══ HOJAS ══ (fuera del armazón, como en Tomar pedidos) */}
      {hoja?.k === 'mods' && (
        <HojaOpciones
          product={hoja.product}
          currency={currency}
          initialLine={hoja.line}
          initialQty={hoja.qty}
          onAdd={(linea) => { empujar(linea); setHoja(null); }}
          onSave={(lineId, linea) => {
            setCarrito((prev) => prev.map((l) => (l.lineId === lineId ? { ...linea, lineId } : l)));
            setHoja(null);
          }}
          onClose={() => setHoja(null)}
        />
      )}

      {hoja?.k === 'revisar' && (
        <HojaRevisar
          destino="Mesa P"
          lineas={resumen.nuevas}
          unidades={resumen.nNuevas}
          total={resumen.totalNuevo}
          alergia={null}
          money={money}
          conTeclado={false}
          atajo=""
          onStep={pasoLinea}
          onEditar={(l) => {
            const p = products.find((x) => x.id === l.productId);
            if (p && l.carrito) setHoja({ k: 'mods', product: p, qty: l.cantidad, line: l.carrito });
          }}
          onEnviar={() => { setHoja(null); enviar(); }}
          onClose={cerrarHoja}
        />
      )}

      {hoja?.k === 'linea' && (
        <HojaLinea
          linea={hoja.linea}
          money={money}
          onClose={() => setHoja(null)}
          onServir={() => servir(hoja.linea, 'servido')}
          onDeshacerServir={() => servir(hoja.linea, 'cocina')}
          onAnular={() => setHoja({ k: 'anular', linea: hoja.linea })}
        />
      )}

      {hoja?.k === 'anular' && (
        <HojaAnular linea={hoja.linea} onClose={() => setHoja(null)} onAnular={() => anular(hoja.linea)} />
      )}

      {hoja?.k === 'cobrar' && (
        <HojaCobro
          titulo="Mesa P"
          resumen={resumen}
          desglose={null}
          porCobrar={resumen.porCobrar}
          yaCobrado={0}
          saldosPlatos={null}
          contexto={null}
          money={money}
          redondear={redondear}
          busy={false}
          onClose={() => setHoja(null)}
          onCobrarTodo={cobrar}
          onCobrarParte={() => {}}
          onAbonar={() => {}}
          onGuardarPartes={() => {}}
          mantieneMesa={false}
          nota="Cobro de práctica: no entra dinero a la caja."
        />
      )}

      {aviso && <Toast aviso={aviso} onClose={() => setAviso(null)} arriba={movil} />}
    </div>
  );
}

/* ── Anular, sin PIN ─────────────────────────────────────────
   La anulación de verdad pide motivo y, a veces, el PIN de un encargado.
   En la práctica se pide el motivo, igual que siempre, y se dice que el
   PIN llegará en el turno real. */
function HojaAnular({ linea, onClose, onAnular }: { linea: LineaServicio; onClose: () => void; onAnular: () => void }) {
  const [motivo, setMotivo] = useState('');
  const sugerencias = ['El cliente cambió de opinión', 'Me equivoqué de platillo'];
  return (
    <Hoja onClose={onClose} label={`Anular ${linea.nombre}`}>
      <div className="sv-sheet-pad">
        <HojaHead title={`Anular 1× ${linea.nombre}`} sub="Deja de cobrarse." onClose={onClose} />
        <label className={s.campo}>
          <span>Motivo</span>
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="¿Por qué se anula?" />
        </label>
        <div className={s.sugerencias}>
          {sugerencias.map((t) => (
            <button key={t} type="button" className="sv-choice" data-on={motivo === t ? '1' : '0'} onClick={() => setMotivo(t)}>{t}</button>
          ))}
        </div>
        <p className={s.aparte}>En la práctica no se pide el PIN del encargado ni queda escrito. En un turno real, sí.</p>
        <button type="button" className="sv-cta" data-tone="danger" disabled={!motivo.trim()} onClick={onAnular}>
          Anular el platillo
        </button>
      </div>
    </Hoja>
  );
}

function Fin({ minutos, conExtra, onRepetir }: { minutos: number; conExtra: boolean; onRepetir: () => void }) {
  const hechos = [
    'Abriste una mesa',
    conExtra ? 'Pediste con un extra' : 'Pediste dos platillos',
    'Mandaste a cocina y quedó listo',
    'Corregiste un platillo',
    'Cobraste y diste vuelto',
  ];
  return (
    <div className={s.fin}>
      <div className={s.finIco} aria-hidden><Icon name="check" size={28} /></div>
      <h1>¡Turno de práctica completo!</h1>
      <p className={s.finSub}>Lo hiciste en {minutos} {minutos === 1 ? 'minuto' : 'minutos'}.</p>
      <ul className={s.hechos}>
        {hechos.map((h) => (
          <li key={h}><Icon name="check" size={16} aria-hidden /> {h}</li>
        ))}
      </ul>
      <p className={s.aparte}>La Mesa P y sus pedidos ya se borraron. Nada contó en ventas, caja ni existencias.</p>
      <div className={s.finAcciones}>
        <PanelLink href="/admin/mesero" className="pase-boton" data-pri data-alto>Empezar el servicio</PanelLink>
        <button type="button" className="pase-boton" data-alto onClick={onRepetir}>Repetir la práctica</button>
      </div>
    </div>
  );
}
