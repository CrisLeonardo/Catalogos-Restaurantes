'use client';

/* Las piezas del pedido entre amigos (maqueta aprobada el 23-dic-2026). */

import { useEffect, useState } from 'react';
import AssetImage from '@/components/asset-image';
import { Icon } from '@/components/icons-carta';
import { useGrupo } from '@/lib/grupo-context';
import { useCart } from '@/lib/cart-context';
import { useThemeConfig } from '@/lib/theme/context';
import { formatPriceCarta } from '@/lib/theme/resolve';
import { getLocalProfile } from '@/lib/customer-local';
import { horaCorta, horasParaCerrar, PERSONA_MAX, primerNombre, sumaDe } from '@/lib/pedido-grupo';
import { Price, PrimaryButton } from '@/components/menu/ui';
import type { CartItem, OrderStatus } from '@/types';
import css from './grupo.module.css';

const CLAVE_NOMBRE = 'mesa-persona';

/** El nombre que ya se sabe en este teléfono: el de su perfil o el último que usó. */
export function nombreConocido(restaurantId: string): { nombre: string; delPerfil: boolean } {
  const perfil = primerNombre(getLocalProfile(restaurantId)?.name ?? '');
  if (perfil) return { nombre: perfil, delPerfil: true };
  try {
    return { nombre: localStorage.getItem(CLAVE_NOMBRE) ?? '', delPerfil: false };
  } catch {
    return { nombre: '', delPerfil: false };
  }
}
export function recordarNombre(nombre: string) {
  try { localStorage.setItem(CLAVE_NOMBRE, nombre); } catch {}
}

const opcionesDe = (i: CartItem) => [
  ...(i.options ?? []).map((o) => (o.variantName ? `${o.choiceName} (${o.variantName})` : o.choiceName)),
  ...(i.note ? [i.note] : []),
].join(' · ');

/* ── Abrirlo ─────────────────────────────────────────────── */

/** El renglón del carrito. Quien pide solo pasa de largo. */
export function FilaAbrirGrupo({ onClick, es = true }: { onClick: () => void; es?: boolean }) {
  return (
    <button type="button" className={`press ${css.fila}`} onClick={onClick}>
      <span>
        <b>{es ? 'Pedir con más gente' : 'Order with others'}</b>
        <small>{es ? 'Cada quien pone lo suyo' : 'Everyone adds their own'}</small>
      </span>
      <Icon name="chevronRight" size={18} />
    </button>
  );
}

/** «¿Hasta qué hora pueden agregar?» y a mandar el enlace. */
export function AbrirGrupo({ restaurantId, onAbierto }: { restaurantId: string; onAbierto: (envio: Envio) => void }) {
  const grupo = useGrupo();
  // Las horas se fijan al abrir la hoja: no cambian bajo el dedo.
  const [horas] = useState(() => horasParaCerrar(Date.now()));
  const [hora, setHora] = useState(horas[1]);
  const [conocido] = useState(() => nombreConocido(restaurantId));
  const [nombre, setNombre] = useState(conocido.nombre);
  const [falta, setFalta] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [abriendo, setAbriendo] = useState(false);

  async function mandar() {
    if (abriendo) return;
    if (!primerNombre(nombre)) { setFalta(true); document.getElementById('grupo-nombre')?.focus(); return; }
    setAbriendo(true);
    setError(null);
    const e = await grupo.abrir(nombre, hora);
    if (e) { setError(e); setAbriendo(false); return; }
    recordarNombre(primerNombre(nombre));
    onAbierto(await grupo.mandarAlGrupo());
  }

  return (
    <div className={css.columna}>
      <div className={css.chips} role="group" aria-label="Hasta qué hora pueden agregar">
        {horas.map((h) => (
          <button key={h} type="button" className="press" aria-pressed={h === hora} onClick={() => setHora(h)}>{horaCorta(h, grupo.zona)}</button>
        ))}
      </div>
      {!conocido.delPerfil && (
        <CampoNombre id="grupo-nombre" etiqueta="Tu nombre" valor={nombre} onCambio={(v) => { setNombre(v); setFalta(false); }} falta={falta} />
      )}
      {error && <p role="alert" className={css.mal}>{error}</p>}
      <PrimaryButton size="lg" full onClick={mandar} disabled={abriendo}>{abriendo ? 'Abriendo…' : 'Mandar al grupo'}</PrimaryButton>
    </div>
  );
}

export function CampoNombre({ id, etiqueta, valor, onCambio, falta = false }: {
  id: string; etiqueta: string; valor: string; onCambio: (v: string) => void; falta?: boolean;
}) {
  return (
    <label className={css.campo}>
      {etiqueta}
      <input id={id} value={valor} maxLength={PERSONA_MAX} autoComplete="given-name" enterKeyHint="done"
        aria-invalid={falta || undefined} aria-describedby={falta ? `${id}-falta` : undefined}
        onChange={(e) => onCambio(e.target.value)} />
      {falta && <span id={`${id}-falta`} role="alert" className={css.mal}>Escribe el nombre.</span>}
    </label>
  );
}

/* ── La tira de la carta y los avisos ────────────────────── */

export function TiraGrupo({ onAbrir }: { onAbrir: () => void }) {
  const { vista, hasta, esAnfitrion } = useGrupo();
  if (!vista) return null;
  const cuando = vista.estado === 'enviado' ? 'ya se envió' : vista.vencido ? 'ya cerró' : `hasta ${hasta}`;
  return (
    <button type="button" className={`press ${css.tira}`} onClick={onAbrir}>
      <b>{esAnfitrion ? 'Tu pedido en grupo' : `Pedido de ${vista.anfitrion}`}</b>
      <span>{cuando}</span>
    </button>
  );
}

export function AvisoGrupo({ flota = false }: { flota?: boolean }) {
  const { aviso, cerrarAviso } = useGrupo();
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(cerrarAviso, 9000);
    return () => clearTimeout(t);
  }, [aviso, cerrarAviso]);
  if (!aviso) return null;
  return (
    <div role="status" className={`${css.aviso} ${flota ? css.flota : ''}`}>
      <span>{aviso}</span>
      <button type="button" className={`press ${css.quitar}`} onClick={cerrarAviso} aria-label="Cerrar aviso"><Icon name="x" size={16} /></button>
    </div>
  );
}

/* ── Quien paga ──────────────────────────────────────────── */

export type Envio = 'mandado' | 'copiado' | 'cancelado' | 'no' | null;

/** Lo de todos, separado por nombre. */
export function ListaGrupo() {
  const { partes, quitar, vista } = useGrupo();
  const [quitando, setQuitando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const solo = !partes.some((p) => !p.esAnfitrion);

  return (
    <>
      <div className={`m-surface ${css.tarjeta}`}>
        {partes.map((p) => [
          <div key={p.id} className={css.persona}>
            <span>{p.persona}</span>
            <Price amount={sumaDe(p.items)} size={16} />
          </div>,
          ...p.items.map((i) => (
            <div key={`${p.id}/${i.lineId}`} className={css.linea}>
              <span>
                {i.quantity} {i.name}{i.rewardId ? ' (gratis con puntos)' : ''}
                {opcionesDe(i) && <small>{opcionesDe(i)}</small>}
              </span>
              <button type="button" className={`press ${css.quitar}`} disabled={quitando !== null}
                aria-label={`Quitar ${i.name} de ${p.persona}`}
                onClick={async () => {
                  setQuitando(i.lineId);
                  setError(await quitar(p.id, i.lineId));
                  setQuitando(null);
                }}>
                <Icon name="x" size={16} />
              </button>
            </div>
          )),
        ])}
        {solo && !vista?.vencido && (
          <p className={css.texto} style={{ padding: '12px 0' }}>Lo que agreguen los demás aparece aquí.</p>
        )}
      </div>
      {error && <p role="alert" className={css.mal}>{error}</p>}
    </>
  );
}

/** Hasta qué hora, y qué pasó con el enlace. */
export function CabeceraAnfitrion({ envio }: { envio: Envio }) {
  const { vista, hasta, masTiempo, mirando } = useGrupo();
  const [dando, setDando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { mirando(true); return () => mirando(false); }, [mirando]);
  if (!vista) return null;
  return (
    <>
      <AvisoGrupo />
      {vista.vencido ? (
        <div className={css.linea}>
          <span className={css.texto}>Ya cerró la hora para agregar.</span>
          <button type="button" className={`press ${css.mini}`} disabled={dando}
            onClick={async () => { setDando(true); setError(await masTiempo()); setDando(false); }}>
            Dar 15 minutos más
          </button>
        </div>
      ) : (
        <p className={css.texto}>Pueden agregar hasta {hasta}.</p>
      )}
      {error && <p role="alert" className={css.mal}>{error}</p>}
      {envio === 'copiado' && !vista.vencido && <p role="status" className={css.bien}>Enlace copiado. Pégalo en el chat del grupo.</p>}
      {envio === 'no' && (
        <p role="status" className={css.texto}>
          Copia este enlace y mándalo al grupo:
          <span className={css.copia}>{`${window.location.origin}${window.location.pathname}?g=${vista.codigo}`}</span>
        </p>
      )}
    </>
  );
}

export function PieAnfitrion({ envio, onEnvio, onCancelado }: { envio: Envio; onEnvio: (e: Envio) => void; onCancelado: () => void }) {
  const { mandarAlGrupo, cancelar } = useGrupo();
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className={css.columna} style={{ marginTop: 10, gap: 6 }}>
      <button type="button" className={`press ${css.secundario}`} onClick={async () => onEnvio(await mandarAlGrupo())}>
        {envio === 'cancelado' ? 'Mandar al grupo' : 'Mandar al grupo otra vez'}
      </button>
      {error && <p role="alert" className={css.mal}>{error}</p>}
      <button type="button" className={css.enlace}
        onClick={async () => {
          if (!confirmar) { setConfirmar(true); return; }
          const e = await cancelar();
          if (e) setError(e); else onCancelado();
        }}>
        {confirmar ? 'Sí, quitar lo de los demás y pedir solo lo mío' : 'Dejar de pedir en grupo'}
      </button>
    </div>
  );
}

/* ── Quien fue invitado ──────────────────────────────────── */

/** Cómo va el pedido, dicho para quien no lo mandó. */
export function comoVa(estado: OrderStatus, restaurante: string): string {
  switch (estado) {
    case 'NEW': return `${restaurante} lo recibió.`;
    case 'PREP': return 'Está en cocina.';
    case 'READY': return 'Ya está listo.';
    case 'TRANSIT': return 'Va en camino.';
    case 'CANCEL': return 'El pedido se canceló.';
    default: return 'Ya se entregó.';
  }
}

export function tituloInvitado(g: Pick<ReturnType<typeof useGrupo>, 'vista' | 'guardado' | 'persona'>, tieneAlgo: boolean): string {
  if (!g.vista) return '';
  if (g.vista.estado === 'enviado') return `${g.vista.anfitrion} ya lo mandó`;
  if (!tieneAlgo) return `Pedido de ${g.vista.anfitrion}`;
  return g.guardado === 'listo' && g.persona ? 'Ya está lo tuyo' : 'Lo tuyo';
}

/** Lo que puso esta persona y cuánto le paga a quien invita. */
export function LoTuyo({ restaurantId, restaurante, onSalir }: { restaurantId: string; restaurante: string; onSalir: () => void }) {
  const { vista, guardado, persona, impedimento, hasta, ponerPersona, salir, mirando } = useGrupo();
  const { items, removeItem } = useCart();
  const config = useThemeConfig();
  const [nombre, setNombre] = useState(() => nombreConocido(restaurantId).nombre);
  const [falta, setFalta] = useState(false);
  useEffect(() => { mirando(true); return () => mirando(false); }, [mirando]);
  if (!vista) return null;
  const enviado = vista.estado === 'enviado';
  const suyos = items.filter((i) => !i.rewardId);

  return (
    <div className={css.columna}>
      {enviado && vista.pedido && (
        <p role="status" className={vista.pedido.estado === 'CANCEL' ? css.mal : css.bien}>{comoVa(vista.pedido.estado, restaurante)}</p>
      )}
      {!enviado && impedimento && <p role="status" className={css.texto}>{impedimento}. Falta que {vista.anfitrion} lo envíe.</p>}

      {suyos.length > 0 && !persona && !impedimento && (
        <>
          <CampoNombre id="grupo-quien" etiqueta="¿Quién lo pide?" valor={nombre} falta={falta} onCambio={(v) => { setNombre(v); setFalta(false); }} />
          <PrimaryButton size="lg" full onClick={() => {
            if (!nombre.trim()) { setFalta(true); return; }
            recordarNombre(nombre.trim());
            ponerPersona(nombre);
          }}>Agregar al pedido de {vista.anfitrion}</PrimaryButton>
        </>
      )}

      {suyos.length > 0 ? (
        <>
          <div className={`m-surface ${css.tarjeta}`}>
            {suyos.map((i) => (
              <div key={i.lineId} className={css.platillo}>
                <span className={css.foto}>
                  {i.image_url
                    ? <AssetImage src={i.image_url} alt="" fill sizes="56px" style={{ objectFit: 'cover' }} />
                    : <Icon name="utensils" size={18} />}
                </span>
                <span>
                  {i.quantity > 1 ? `${i.quantity} ` : ''}{i.name}
                  {opcionesDe(i) && <small>{opcionesDe(i)}</small>}
                </span>
                {impedimento
                  ? <Price amount={i.price * i.quantity} size={16} />
                  : <button type="button" className={`press ${css.mini}`} aria-label={`Quitar ${i.name}`} onClick={() => removeItem(i.lineId)}>Quitar</button>}
              </div>
            ))}
          </div>
          {guardado === 'sin-red' && <p role="status" className={css.mal}>Sin conexión: todavía no le llega a {vista.anfitrion}. Se manda solo al volver la señal.</p>}
          {(persona || impedimento) && vista.pedido?.estado !== 'CANCEL' && (
            <p className={css.texto}>
              Le pagas a {vista.anfitrion} <b>{formatPriceCarta(sumaDe(suyos), config)}</b>{vista.pedido?.conEnvio ? ', más tu parte del envío.' : '.'}
            </p>
          )}
        </>
      ) : (
        <p className={css.texto}>
          {impedimento ? 'No agregaste nada a este pedido.' : `Toca lo que quieras de la carta: se agrega al pedido de ${vista.anfitrion}. Tienes hasta ${hasta}.`}
        </p>
      )}

      {!enviado && (
        <button type="button" className={css.enlace} onClick={() => { salir(); onSalir(); }}>Salir del pedido de {vista.anfitrion}</button>
      )}
    </div>
  );
}
