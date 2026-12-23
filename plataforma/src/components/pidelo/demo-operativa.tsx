'use client';

/* ============================================================
   DEMO OPERATIVA · MOSTRADOR Y MESAS
   ------------------------------------------------------------
   Maqueta aprobada por el dueño el 2026-11-25:
   docs/diseno/MAQUETA_DEMO_POR_CASO_Y_CUPO_2026-11-25.html §1.

   `demo.<dominio>/?caso=mostrador` y `?caso=mesas` abrían la misma carta
   del comensal que la demo general. Ahora enseñan lo que se compra:
     · mostrador: tomar el pedido, cobrar con cambio, cocina y cerrar caja;
     · mesas: abrir la mesa, comanda con nota, cocina, servir, dividir la
       cuenta en tres y liberar la mesa.
   Todo vive en memoria: no hay base, pedido ni caja (lib/demo-operativa).

   Demo guiada (maqueta aprobada el 2026-11-30,
   docs/diseno/MAQUETA_DEMO_GUIADA_2026-11-30.html):
     · «Toca aquí»: lo siguiente que se toca lleva un contorno coral;
       la etiqueta solo sale antes del primer toque.
     · «Hazlo por mí» termina el paso actual.
     · «Verla sola» recorre la demo tocando lo mismo que se señala; tocar
       cualquier cosa la pausa y devuelve el control.
     · «Al mismo tiempo» dice qué vieron cocina, caja, salón y dueño.
       En el teléfono solo lo nuevo que no está ya en pantalla.

   Colores fijos del panel de Leogin, como `PanelEnVivo`: dentro de la
   carta del restaurante esto tiene que seguir viéndose como el panel.
   ============================================================ */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/icons-carta';
import { fmtMoney } from '@/lib/money';
import { contactoHref } from '@/lib/contacto';
import {
  ESTADO_INICIAL, FONDO_DEMO, MESA_DEMO, NOMBRE_ROL, NUMERO_DEMO, PASOS,
  alMismoTiempo, billetesSugeridos, cambio, hacerPaso, objetivoDe, partesIguales, rolesEnPantalla, tocar, totalDe, ultimoPaso, resumenDeMesa,
  type CasoDemo, type EstadoDemo, type LineaEquipo, type Objetivo, type PlatoDemo, type RolEquipo,
} from '@/lib/demo-operativa';
import s from './demo-operativa.module.css';

const dinero = (n: number) => fmtMoney(n);
const MESAS = [1, 2, 3, 4, 5, 6];

/** «Verla sola»: espera antes de cada toque, espera más larga al llegar a un
    paso nuevo (para leer el título y «Al mismo tiempo») y duración de la
    marca de toque. */
const PAUSA_MS = 1100;
const LECTURA_MS = 2800;
const TOQUE_MS = 450;

const ICONO_ROL: Record<RolEquipo, string> = { cocina: 'flame', caja: 'wallet', salon: 'utensils', duenio: 'phone' };

function coincide(a: Objetivo | null, b: Objetivo): boolean {
  if (!a || a.tipo !== b.tipo) return false;
  switch (b.tipo) {
    case 'platillo': return a.tipo === 'platillo' && a.id === b.id;
    case 'mesa': return a.tipo === 'mesa' && a.numero === b.numero;
    case 'billete': return a.tipo === 'billete' && a.valor === b.valor;
    case 'parte': return a.tipo === 'parte' && a.indice === b.indice;
    case 'boton': return true;
  }
}

function AlMismoTiempo({ lineas, className }: { lineas: LineaEquipo[]; className: string }) {
  if (lineas.length === 0) return null;
  return (
    <section className={className} aria-label="Al mismo tiempo, en las otras pantallas">
      <h2>Al mismo tiempo</h2>
      <ul>
        {lineas.map((l) => (
          <li key={l.rol} data-nueva={l.nueva ? '1' : undefined}>
            <span className={s.mismoIc} aria-hidden><Icon name={ICONO_ROL[l.rol]} size={16} /></span>
            <span><b>{NOMBRE_ROL[l.rol]}</b>{l.texto}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DemoOperativa({ caso, platos, cartaHref, registroHref, plan, precio, invitacion }: {
  caso: CasoDemo;
  platos: PlatoDemo[];
  /** La carta del comensal y el pedido de prueba de siempre. */
  cartaHref: string;
  /** El alta con el plan y el caso ya elegidos. */
  registroHref: string;
  plan: string;
  /** «Q150 / mes», de la configuración vigente. */
  precio: string;
  /** El botón final y su línea de precio (`invitacionDemo`). */
  invitacion: { boton: string; detalle: string };
}) {
  const pasos = PASOS[caso];
  const [estado, setEstado] = useState<EstadoDemo>(ESTADO_INICIAL);
  const { paso, cuenta, sinCebolla, recibido, pagadas } = estado;
  /** «Verla sola» encendida. */
  const [sola, setSola] = useState(false);
  /** La marca de toque, justo antes de que la demo sola avance. */
  const [tocando, setTocando] = useState(false);
  /** Último paso que la demo sola ya dejó leer: al llegar a uno nuevo espera más. */
  const pasoLeido = useRef(-1);

  const lineas = useMemo(
    () => platos.filter((p) => (cuenta[p.id] ?? 0) > 0).map((p) => ({ ...p, cantidad: cuenta[p.id] })),
    [platos, cuenta],
  );
  const total = useMemo(() => totalDe(platos, cuenta), [platos, cuenta]);
  const unidades = lineas.reduce((n, l) => n + l.cantidad, 0);
  const partes = useMemo(() => partesIguales(total, 3), [total]);
  const primera = lineas[0]?.id ?? null;
  const objetivo = useMemo(() => objetivoDe(caso, platos, estado), [caso, platos, estado]);
  const enMarcha = sola && objetivo != null;

  const cambiar = (f: (e: EstadoDemo) => EstadoDemo) => setEstado(f);
  const irA = (p: number) => cambiar((e) => ({ ...e, paso: p }));
  const agregar = (id: string) => cambiar((e) => ({ ...e, cuenta: { ...e.cuenta, [id]: (e.cuenta[id] ?? 0) + 1 } }));
  const quitar = (id: string) => cambiar((e) => ({ ...e, cuenta: { ...e.cuenta, [id]: Math.max(0, (e.cuenta[id] ?? 0) - 1) } }));
  const pausar = () => { setSola(false); setTocando(false); };
  const reiniciar = () => { pausar(); pasoLeido.current = -1; setEstado(ESTADO_INICIAL); };
  const hazloPorMi = () => cambiar((e) => hacerPaso(caso, platos, e));

  /* «Verla sola»: toca el objetivo del momento, espera y vuelve a tocar.
     Cada toque cambia el estado y con él el objetivo, que reinicia el reloj. */
  useEffect(() => {
    if (!enMarcha) return;
    const espera = pasoLeido.current === paso ? PAUSA_MS : LECTURA_MS;
    const marca = setTimeout(() => { pasoLeido.current = paso; setTocando(true); }, espera);
    const toque = setTimeout(() => {
      setTocando(false);
      setEstado((e) => tocar(caso, platos, e));
    }, espera + TOQUE_MS);
    return () => { clearTimeout(marca); clearTimeout(toque); };
  }, [enMarcha, objetivo, paso, caso, platos]);

  /** Atributos del elemento que es el objetivo: contorno y, en la demo sola, el toque. */
  const marcar = (o: Objetivo) => (coincide(objetivo, o)
    ? { 'data-objetivo': '1', 'data-tocando': enMarcha && tocando ? '1' : undefined }
    : {});
  /* «Toca aquí» solo antes del primer toque: después basta el contorno. */
  const antesDelPrimerToque = paso === 0 && Object.keys(cuenta).length === 0 && !enMarcha;
  const tocaAqui = (o: Objetivo) => (antesDelPrimerToque && coincide(objetivo, o) ? <span className={s.toca} aria-hidden>Toca aquí</span> : null);

  /* Mostrador termina en su paso 4 (la caja cuadrada ya lleva la invitación,
     como en la maqueta); mesas, después de liberar la mesa. */
  const conInvitacion = caso === 'mostrador' ? paso >= 3 : paso >= pasos.length;
  const fin = caso === 'mesas' && paso >= pasos.length;

  const equipo = alMismoTiempo(caso, platos, estado, dinero);
  const enPantalla = rolesEnPantalla(caso, paso);
  const equipoTelefono = equipo.filter((l) => l.nueva && !enPantalla.includes(l.rol));

  /* ── Lo que dice cada paso: título, ayuda y la acción principal ── */
  const guia = (() => {
    if (caso === 'mostrador') {
      return [
        { t: 'Llega un cliente al mostrador', a: 'Toca lo que pide. Es la misma pantalla que usará tu cajero.' },
        { t: `Paga con un billete${recibido ? ` de ${dinero(recibido)}` : ''}`, a: 'Elige con cuánto paga: Leogin te dice el cambio y el cobro entra solo a la caja del turno.' },
        { t: 'Así le llega a la cocina', a: 'Pagado y en cola. Tócalo cuando esté listo para entregar.' },
        { t: 'Fin del turno: cuenta el cajón', a: `Abriste con ${dinero(FONDO_DEMO)} y entraron ${dinero(total)} en efectivo.` },
      ][Math.min(paso, 3)];
    }
    return [
      { t: `Llegan clientes: abre la Mesa ${MESA_DEMO}`, a: 'El salón de un vistazo: qué mesa está libre y cuál espera.' },
      { t: 'Toma la comanda', a: 'Toca lo que piden. La nota del platillo viaja con él hasta la cocina.' },
      { t: 'Así le llega a la cocina', a: 'Con la mesa y la nota. Cocina lo marca listo desde su pantalla.' },
      { t: 'Listo para servir', a: 'El mesero sabe qué llevar a cuál mesa sin preguntar.' },
      { t: 'Piden la cuenta en tres', a: 'Leogin la divide exacta, al centavo. Cobra cada parte.' },
      { t: `Mesa ${MESA_DEMO} pagada`, a: 'Libérala para el siguiente cliente.' },
    ][Math.min(paso, 5)];
  })();

  return (
    <div className={s.demo}>
      <div className={s.cinta}>
        <span>Demo {caso === 'mostrador' ? 'de mostrador' : 'de mesas'} · nada se guarda</span>
        <a href={cartaHref}>Ver la carta del cliente</a>
      </div>

      {/* Tocar o teclear cualquier cosa pausa la demo sola y devuelve el control. */}
      <div className={s.cuerpo} onPointerDownCapture={enMarcha ? pausar : undefined} onKeyDownCapture={enMarcha ? pausar : undefined}>
        <aside className={s.lado} aria-label="Pasos de la demo">
          <div className={s.ladoTitulo}>{caso === 'mostrador' ? 'Así se atiende en mostrador' : 'Así se atiende una mesa'}</div>
          <ol className={s.lista}>
            {pasos.map((t, i) => (
              <li key={t} data-estado={i < paso || fin ? 'hecho' : i === paso ? 'actual' : undefined} aria-current={i === paso && !fin ? 'step' : undefined}>
                <i aria-hidden>{i < paso || fin ? '✓' : i + 1}</i>{t}
              </li>
            ))}
          </ol>
          <p className={s.nota}>Unos 2 minutos, con la carta de Rincón 502.</p>
          <p className={s.nota} style={{ marginTop: 'auto' }}>{plan}{precio ? ` · ${precio}` : ''}</p>
        </aside>

        <main className={s.principal}>
          <div className={s.progreso} aria-hidden>
            {pasos.map((t, i) => <i key={t} data-on={i <= paso || fin ? '1' : undefined} />)}
          </div>

          {enMarcha && (
            <div className={s.reproduciendo} role="status">
              <span>Reproduciendo</span>
              <span className={s.barra} aria-hidden><i style={{ width: `${Math.max(6, Math.round((paso / ultimoPaso(caso)) * 100))}%` }} /></span>
              <button type="button" onClick={pausar}>Pausar</button>
            </div>
          )}

          {!fin && (
            <div className={`${s.guia} ${s.guiaCab}`}>
              <div aria-live="polite">
                <small>Paso {paso + 1} de {pasos.length}</small>
                <h1>{guia.t}</h1>
                <p>{guia.a}</p>
              </div>
              {!enMarcha && objetivo && (
                <div className={s.mandos}>
                  {paso === 0 && (
                    <button type="button" className={s.fantasma} onClick={() => setSola(true)}>
                      <span aria-hidden>▶</span> Verla sola
                    </button>
                  )}
                  <button type="button" className={s.fantasma} onClick={hazloPorMi}>Hazlo por mí</button>
                </div>
              )}
            </div>
          )}

          {/* ── Elegir platillos (mostrador 1 · mesas 2) ── */}
          {((caso === 'mostrador' && paso === 0) || (caso === 'mesas' && paso === 1)) && (
            <div className={s.rejilla} data-con-toca={antesDelPrimerToque ? '1' : undefined}>
              {platos.map((p) => {
                const n = cuenta[p.id] ?? 0;
                return (
                  <button key={p.id} type="button" className={s.plato} data-sel={n > 0 ? '1' : undefined}
                    {...marcar({ tipo: 'platillo', id: p.id })}
                    onClick={() => agregar(p.id)} aria-label={`Agregar ${p.nombre}, ${dinero(p.precio)}${n ? `. Van ${n}` : ''}`}>
                    {tocaAqui({ tipo: 'platillo', id: p.id })}
                    <b>{p.nombre}</b>
                    <span>{dinero(p.precio)}</span>
                    {n > 0 && <em aria-hidden>{n}</em>}
                  </button>
                );
              })}
            </div>
          )}

          {/* ── Mesas 1: el salón ── */}
          {caso === 'mesas' && paso === 0 && (
            <div className={s.salon}>
              {MESAS.map((m) => (
                <button key={m} type="button" className={s.mesa} data-sel={m === MESA_DEMO ? '1' : undefined}
                  {...marcar({ tipo: 'mesa', numero: m })}
                  disabled={m !== MESA_DEMO} onClick={() => irA(1)}>
                  {tocaAqui({ tipo: 'mesa', numero: m })}
                  <b>Mesa {m}</b>
                  <span>{m === 2 || m === 5 ? 'Ocupada' : 'Libre'}</span>
                </button>
              ))}
            </div>
          )}

          {/* ── Mostrador 2: cobrar ── */}
          {caso === 'mostrador' && paso === 1 && (
            <div className={s.cuadro}>
              <div className={s.fila}><span>Total</span><b>{dinero(total)}</b></div>
              <div className={s.billetes} role="radiogroup" aria-label="Con cuánto paga">
                {billetesSugeridos(total).map((b) => (
                  <button key={b} type="button" role="radio" aria-checked={recibido === b} data-sel={recibido === b ? '1' : undefined}
                    {...marcar({ tipo: 'billete', valor: b })}
                    onClick={() => cambiar((e) => ({ ...e, recibido: b }))}>{dinero(b)}</button>
                ))}
              </div>
              {recibido != null && (
                <div className={s.fila}><span>Cambio</span><b data-tono="ok">{dinero(cambio(total, recibido) ?? 0)}</b></div>
              )}
              <p className={s.nota}>Tarjeta y transferencia también se eligen aquí mismo.</p>
            </div>
          )}

          {/* ── Comanda en cocina (mostrador 3 · mesas 3 y 4) ── */}
          {((caso === 'mostrador' && paso === 2) || (caso === 'mesas' && (paso === 2 || paso === 3))) && (
            <div className={s.comanda} data-listo={caso === 'mesas' && paso === 3 ? '1' : undefined}>
              <div className={s.comandaCab}>
                <span className={s.pill} data-tono={caso === 'mesas' && paso === 3 ? 'ok' : undefined}>
                  {caso === 'mesas' && paso === 3 ? 'LISTO' : 'EN COCINA'}
                </span>
                <span>#{NUMERO_DEMO} · hace 1 min</span>
              </div>
              <div className={s.comandaTitulo}>{caso === 'mostrador' ? 'Para llevar · pagado' : `Mesa ${MESA_DEMO}`}</div>
              <ul>
                {lineas.map((l) => (
                  <li key={l.id}>
                    <b>{l.cantidad}×</b> {l.nombre}
                    {caso === 'mesas' && l.id === primera && sinCebolla && <small>Sin cebolla</small>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* ── Mesas 5: dividir ── */}
          {caso === 'mesas' && paso === 4 && (
            <div className={s.cuadro}>
              <div className={s.fila}><span>Consumo de la Mesa {MESA_DEMO}</span><b>{dinero(total)}</b></div>
              {partes.map((p, i) => (
                <div key={i} className={s.fila}>
                  <span>Persona {i + 1}</span>
                  {pagadas[i]
                    ? <b data-tono="ok">✓ {dinero(p)}</b>
                    : (
                      <button type="button" className={s.boton2} {...marcar({ tipo: 'parte', indice: i })}
                        onClick={() => cambiar((e) => ({ ...e, pagadas: e.pagadas.map((v, j) => (j === i ? true : v)) }))}>
                        Cobrar {dinero(p)}
                      </button>
                    )}
                </div>
              ))}
              <div className={s.fila}><span>Saldo</span><b>{dinero(partes.reduce((t, p, i) => (pagadas[i] ? t : t + p), 0))}</b></div>
            </div>
          )}

          {/* ── Cierre: caja (mostrador 4) ── */}
          {caso === 'mostrador' && paso === 3 && (
            <>
              <div className={s.cuadro}>
                <div className={s.fila}><span>Fondo inicial</span><b>{dinero(FONDO_DEMO)}</b></div>
                <div className={s.fila}><span>Cobrado en efectivo</span><b>{dinero(total)}</b></div>
                <hr />
                <div className={s.fila}><span>Debe haber</span><b>{dinero(FONDO_DEMO + total)}</b></div>
                <div className={s.fila}><span>Contaste</span><b>{dinero(FONDO_DEMO + total)}</b></div>
              </div>
              <div className={s.aviso} role="status">✓ Caja cuadrada · el dueño lo ve desde su teléfono</div>
              {/* El arqueo ciego (migración 177) ya existe; la demo lo cuenta. */}
              <p className={s.ciegoNota}>
                ¿Prefieres que tu cajero cuente sin ver cuánto debería haber? Con el <b>arqueo ciego</b>, la diferencia aparece hasta que cierra.
              </p>
            </>
          )}

          {/* ── Mesas 6 ── */}
          {caso === 'mesas' && paso === 5 && (
            <div className={s.aviso} role="status">✓ Consumo {dinero(total)} · pagado {dinero(total)} · saldo {dinero(0)}</div>
          )}

          {fin && (
            <div className={s.guia} aria-live="polite">
              <small>Listo</small>
              <h1>Atendiste una mesa completa</h1>
              <p>Esto es lo que acabas de ver:</p>
            </div>
          )}
          {fin && (
            <ul className={s.resumen} aria-label="Resumen de la demo">
              {resumenDeMesa(lineas, sinCebolla, dinero).map((r) => (
                <li key={r.titulo}><i aria-hidden>✓</i><div><b>{r.titulo}</b><span>{r.detalle}</span></div></li>
              ))}
            </ul>
          )}

          {/* En el teléfono, solo lo nuevo que no se ve ya en pantalla. */}
          {!fin && <AlMismoTiempo lineas={equipoTelefono} className={`${s.mismo} ${s.mismoTel}`} />}
        </main>

        {/* ── El pedido y la acción principal (al lado en PC, abajo en el teléfono) ── */}
        <div className={s.pie}>
          {!fin && <AlMismoTiempo lineas={equipo} className={`${s.mismo} ${s.mismoPC}`} />}

          {lineas.length > 0 && !fin && (paso <= 1 || (caso === 'mesas' && paso <= 4)) && (
            <ul className={s.pedido} aria-label="Pedido">
              {lineas.map((l) => (
                <li key={l.id}>
                  <span>{l.cantidad}× {l.nombre}</span>
                  <span>{dinero(l.precio * l.cantidad)}</span>
                  {((caso === 'mostrador' && paso === 0) || (caso === 'mesas' && paso === 1)) && (
                    <button type="button" aria-label={`Quitar uno de ${l.nombre}`} onClick={() => quitar(l.id)}>−</button>
                  )}
                </li>
              ))}
              {caso === 'mesas' && paso === 1 && primera && (
                <li>
                  <button type="button" className={s.notaBtn} aria-pressed={sinCebolla} onClick={() => cambiar((e) => ({ ...e, sinCebolla: !e.sinCebolla }))}>
                    {sinCebolla ? '✓ ' : '+ '}Nota «sin cebolla» en {lineas[0].nombre}
                  </button>
                </li>
              )}
            </ul>
          )}

          {!fin && caso === 'mostrador' && paso === 0 && (
            <>
              {total > 0 && <div className={s.total}><span>{unidades} {unidades === 1 ? 'platillo' : 'platillos'} · para llevar</span><b>{dinero(total)}</b></div>}
              <button type="button" className={s.boton} disabled={total <= 0} {...marcar({ tipo: 'boton' })} onClick={() => irA(1)}>
                {total > 0 ? `Cobrar ${dinero(total)}` : 'Toca un platillo para empezar'}
              </button>
            </>
          )}
          {!fin && caso === 'mostrador' && paso === 1 && (
            <button type="button" className={s.boton} disabled={recibido == null} {...marcar({ tipo: 'boton' })} onClick={() => irA(2)}>
              {recibido == null ? 'Elige con cuánto paga' : 'Cobrar y enviar a cocina'}
            </button>
          )}
          {!fin && caso === 'mostrador' && paso === 2 && (
            <button type="button" className={s.boton} {...marcar({ tipo: 'boton' })} onClick={() => irA(3)}>Marcar listo</button>
          )}

          {/* El primer paso también tiene su acción aquí: en la PC esta
              columna quedaba como un bloque negro vacío (auditoría 28-nov,
              UI-18). Tocar la Mesa 4 en el salón sigue funcionando igual. */}
          {!fin && caso === 'mesas' && paso === 0 && (
            <button type="button" className={s.boton} onClick={() => irA(1)}>Abrir la Mesa {MESA_DEMO}</button>
          )}
          {!fin && caso === 'mesas' && paso === 1 && (
            <>
              {total > 0 && <div className={s.total}><span>Mesa {MESA_DEMO} · {unidades} {unidades === 1 ? 'platillo' : 'platillos'}</span><b>{dinero(total)}</b></div>}
              <button type="button" className={s.boton} disabled={total <= 0} {...marcar({ tipo: 'boton' })} onClick={() => irA(2)}>
                {total > 0 ? 'Enviar a cocina' : 'Toca un platillo para empezar'}
              </button>
            </>
          )}
          {!fin && caso === 'mesas' && paso === 2 && (
            <button type="button" className={s.boton} {...marcar({ tipo: 'boton' })} onClick={() => irA(3)}>Marcar listo (cocina)</button>
          )}
          {!fin && caso === 'mesas' && paso === 3 && (
            <button type="button" className={s.boton} {...marcar({ tipo: 'boton' })} onClick={() => irA(4)}>Marcar servido</button>
          )}
          {!fin && caso === 'mesas' && paso === 4 && (
            <button type="button" className={s.boton} disabled={!pagadas.every(Boolean)} {...marcar({ tipo: 'boton' })} onClick={() => irA(5)}>
              {pagadas.every(Boolean) ? 'Siguiente: liberar la mesa' : 'Cobra las tres partes'}
            </button>
          )}
          {!fin && caso === 'mesas' && paso === 5 && (
            <button type="button" className={s.boton} {...marcar({ tipo: 'boton' })} onClick={() => irA(6)}>Liberar la Mesa {MESA_DEMO}</button>
          )}

          {conInvitacion && (
            <>
              <a className={s.boton} href={registroHref}>{invitacion.boton}</a>
              {invitacion.detalle && <p className={s.nota} style={{ textAlign: 'center' }}>{invitacion.detalle}</p>}
              {fin && (
                <a className={s.ayuda} href={contactoHref('Hola, vi la demo de mesas de Leogin y quiero ayuda para empezar')} target="_blank" rel="noopener noreferrer">
                  Prefiero que me ayuden por WhatsApp
                </a>
              )}
              <button type="button" className={s.botonSec} onClick={reiniciar}>Volver a empezar la demo</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
