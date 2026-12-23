'use client';

import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { PLANS } from '@/lib/plans';
import { etiquetaPlan, nombrePlanMinimo, planMinimo, type FuncionPlan } from '@/lib/planes-comparativa';
import { CLIENTA_EJEMPLO as ANA } from '@/lib/ejemplos-rincon502';

/* ============================================================
   QUÉ INCLUYE · 4 áreas interactivas con dibujos artesanales
   ------------------------------------------------------------
   Muestra las 16 funciones reales de Leogin organizadas en cuatro
   pestañas (4 tarjetas por vista) para no saturar la portada ni
   esconder módulos clave como Puntos, Cupones, Encuestas, Reservas,
   Importar con foto/PDF, Encargos o Respaldo sin internet.
   ============================================================ */

type AreaId = 'carta' | 'fidelidad' | 'salon' | 'control';
type PlanTone = 'gratis' | 'estandar' | 'premium';

interface Tarjeta {
  titulo: string;
  texto: string;
  /** De qué función sale la etiqueta de plan (la misma fila de /planes). */
  funcion: FuncionPlan;
  dibujo: ReactNode;
}

interface Area {
  id: AreaId;
  etiqueta: string;
  tarjetas: Tarjeta[];
}

const tonoDe = (funcion: FuncionPlan): PlanTone => {
  const plan = planMinimo(funcion);
  return plan === 'BASICO' ? 'gratis' : plan === 'PREMIUM' ? 'premium' : 'estandar';
};

const K = (i: number) => ({ '--k': i }) as CSSProperties;

const AREAS: Area[] = [
  {
    id: 'carta',
    etiqueta: 'Carta y pedidos',
    tarjetas: [
      {
        titulo: 'Carta QR, 8 diseños y Vitrina',
        funcion: 'catalogue',
        texto: 'Tus platillos con foto, precios y tu marca. Cambias un precio y se ve al instante; incluye modo Vitrina por ediciones.',
        dibujo: (
          <div className="pr-d pr-d-qr">
            <svg viewBox="0 0 40 40" aria-hidden>
              <g fill="currentColor">
                <rect x="3" y="3" width="11" height="11" rx="2" />
                <rect x="26" y="3" width="11" height="11" rx="2" />
                <rect x="3" y="26" width="11" height="11" rx="2" />
                <rect x="19" y="19" width="6" height="6" />
                <rect x="29" y="29" width="8" height="8" rx="2" />
                <rect x="19" y="4" width="4" height="4" />
                <rect x="5" y="19" width="4" height="4" />
              </g>
            </svg>
            <span><i /><i /><i /></span>
          </div>
        ),
      },
      {
        titulo: 'Importa tu carta con foto o PDF',
        funcion: 'importar',
        texto: 'Sube una foto de tu menú, un PDF o un Excel y tu carta queda lista en minutos sin teclear platillo por platillo.',
        dibujo: (
          <div className="pr-d pr-d-import" aria-hidden>
            <div className="pr-d-hoja">
              <span>PDF</span>
              <i /><i />
            </div>
            <em className="pr-d-flecha">→</em>
            <div className="pr-d-lista-mini">
              <span><b>Clásica</b><em>Q52</em></span>
              <span><b>Papas</b><em>Q35</em></span>
            </div>
          </div>
        ),
      },
      {
        titulo: 'Mostrador, llevar y domicilio',
        funcion: 'orders',
        texto: 'Tu enlace de menú para redes y WhatsApp, con zonas de reparto, tarifa propia y seguimiento en vivo sin comisión.',
        dibujo: (
          <div className="pr-d pr-d-ruta">
            <span className="pr-d-punto" />
            <span className="pr-d-linea" />
            <span className="pr-d-pin">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M12 2a7 7 0 00-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 1112 6a2.5 2.5 0 010 5.5z" />
              </svg>
            </span>
            <em>En camino</em>
          </div>
        ),
      },
      {
        titulo: 'Encargos con galería y cupo',
        funcion: 'encargos',
        texto: 'Ideal para pasteles o pedidos personalizados: muestras tu galería, cotizas, controlas el cupo y el cliente confirma.',
        dibujo: (
          <div className="pr-d pr-d-encargo" aria-hidden>
            <div className="pr-d-enc-top">
              <em>CUPO 4/12</em>
              <b>Q260</b>
            </div>
            <span className="pr-d-enc-tit">Tres leches · Sábado</span>
            <span className="pr-d-enc-chip">Confirmado</span>
          </div>
        ),
      },
    ],
  },
  {
    id: 'fidelidad',
    etiqueta: 'Fidelidad y ventas',
    tarjetas: [
      {
        titulo: 'Lealtad: puntos y premios',
        funcion: 'loyalty',
        texto: 'Tus clientes acumulan puntos con cada pedido desde su navegador y los canjean por premios de tu propio catálogo.',
        dibujo: (
          <div className="pr-d pr-d-puntos" aria-hidden>
            <div className="pr-d-pts-cab">
              <b>{ANA.meta} pts</b>
              <em>Canje listo</em>
            </div>
            <div className="pr-d-pts-sellos">
              {Array.from({ length: ANA.sellos }, (_, i) => <i key={i} className="ok" />)}
            </div>
          </div>
        ),
      },
      {
        titulo: '«Te extrañamos» (+30 días)',
        funcion: 'te-extranamos',
        texto: 'Te muestra clientes con puntos que llevan más de un mes sin pedir, con el mensaje listo y su saldo real para traerlos de vuelta.',
        dibujo: (
          <div className="pr-d pr-d-vuelve" aria-hidden>
            <div className="pr-d-v-fila">
              <span><b>Ana L.</b><small>34 días sin pedir</small></span>
              <em>{ANA.puntos} pts</em>
            </div>
            <span className="pr-d-v-btn">Recordar saldo</span>
          </div>
        ),
      },
      {
        titulo: 'Cupones y promociones',
        funcion: 'cupones',
        texto: `Códigos de descuento desde ${nombrePlanMinimo('cupones')}. En ${nombrePlanMinimo('advanced-coupons')} sumas compra mínima, fecha de inicio y límite de usos.`,
        dibujo: (
          <div className="pr-d pr-d-cupon" aria-hidden>
            <div className="pr-d-cup">
              <span>BIENVENIDO</span>
              <b>-15%</b>
            </div>
          </div>
        ),
      },
      {
        titulo: 'Encuestas 1–5★ y Atrae clientes',
        funcion: 'encuestas',
        texto: `Reseñas y alerta inmediata si dejan 1–2★ en ${nombrePlanMinimo('encuestas')}. En todos los planes: imágenes listas para estados y QR imprimible.`,
        dibujo: (
          <div className="pr-d pr-d-estrellas" aria-hidden>
            <div className="pr-d-stars">★★★★★</div>
            <span>4.9 · Aviso al instante en 1–2★</span>
          </div>
        ),
      },
    ],
  },
  {
    id: 'salon',
    etiqueta: 'Salón y cocina',
    tarjetas: [
      {
        titulo: 'Pantalla de cocina en vivo',
        funcion: 'kitchen',
        texto: 'Cada pedido llega ordenado a la cocina con su tiempo. Cuando está listo, pasa de columna con un toque.',
        dibujo: (
          <div className="pr-d pr-d-cocina">
            <span><em>NUEVO</em><i /><i /></span>
            <span><em>COCINA</em><i /></span>
            <span><em>LISTO</em><i className="ok" /></span>
          </div>
        ),
      },
      {
        titulo: 'Comandas impresas solas',
        funcion: 'printing',
        texto: `1 impresora automática desde ${nombrePlanMinimo('printing')}; una impresora por estación (cocina, barra, caja) en ${nombrePlanMinimo('print-stations')}.`,
        dibujo: (
          <div className="pr-d pr-d-impr">
            <span><i /><i /><i /></span>
          </div>
        ),
      },
      {
        titulo: 'Mesas, meseros y llamar mesero',
        funcion: 'waiter',
        texto: `Un plano vivo de tu salón. El mesero toma pedidos desde el celular y tus clientes lo llaman desde el QR. ${PLANS.EN_LINEA.name} ya trae ${PLANS.EN_LINEA.mesas} mesas.`,
        dibujo: (
          <div className="pr-d pr-d-mesas">
            <i /><i className="c" /><i /><i className="c" /><i className="v" /><i />
          </div>
        ),
      },
      {
        titulo: 'Reservaciones y lista de espera',
        funcion: 'reservaciones',
        texto: 'Recibe reservas desde tu menú, anota grupos sin reserva y avísales cuando se libera su mesa sin papeles.',
        dibujo: (
          <div className="pr-d pr-d-reservas" aria-hidden>
            <div className="pr-d-res-fila">
              <em>20:00</em>
              <span><b>Familia Ruiz</b><small>4 personas</small></span>
              <i className="ok">OK</i>
            </div>
          </div>
        ),
      },
    ],
  },
  {
    id: 'control',
    etiqueta: 'Control y equipo',
    tarjetas: [
      {
        titulo: 'Caja y cortes de turno',
        funcion: 'finance',
        texto: 'Efectivo, tarjeta o transferencia. Al cerrar el turno, la caja te dice si cuadra y ves cuánto vendiste hoy.',
        dibujo: (
          <div className="pr-d pr-d-caja">
            <b>Q1,240</b>
            <span><i>Efectivo</i><i>Tarjeta</i><i>Transf.</i></span>
          </div>
        ),
      },
      {
        titulo: 'Inventario y recetas con costos',
        funcion: 'inventory',
        texto: `Existencias por platillo desde ${nombrePlanMinimo('inventory')}. En ${nombrePlanMinimo('recetas')} sumas ingredientes y costo real de cada receta.`,
        dibujo: (
          <div className="pr-d pr-d-inv">
            <span><i style={{ width: '82%' }} /></span>
            <span><i style={{ width: '56%' }} /></span>
            <span className="bajo"><i style={{ width: '16%' }} /><em>Quedan 3</em></span>
          </div>
        ),
      },
      {
        titulo: 'Analítica y usuarios ilimitados',
        funcion: 'analytics',
        texto: `Descubre tus horas pico y platillos más vendidos. El acceso propio con permisos por trabajo viene desde ${nombrePlanMinimo('staff')} (${PLANS[planMinimo('staff')].users} usuarios).`,
        dibujo: (
          <div className="pr-d pr-d-barras">
            {[30, 44, 38, 58, 50, 72, 92].map((h, i) => (
              <i key={i} style={{ height: `${h}%` }} className={i === 6 ? 'hoy' : ''} />
            ))}
          </div>
        ),
      },
      {
        titulo: 'Leogin Escritorio sin internet',
        funcion: 'escritorio',
        texto: 'App para Windows con modo cocina a pantalla completa y respaldo en tu red local si se corta el internet.',
        dibujo: (
          <div className="pr-d pr-d-pc" aria-hidden>
            <div className="pr-d-monitor">
              <span>Red local activa</span>
              <i />
            </div>
          </div>
        ),
      },
    ],
  },
];

export function IncluyeTabs() {
  const [activa, setActiva] = useState<AreaId>('carta');
  const area = AREAS.find((a) => a.id === activa) ?? AREAS[0];

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx = e.key === 'ArrowRight'
      ? (idx + 1) % AREAS.length
      : (idx - 1 + AREAS.length) % AREAS.length;
    const next = AREAS[nextIdx];
    setActiva(next.id);
    document.getElementById(`tab-incluye-${next.id}`)?.focus();
  }

  return (
    <div className="pr-incluye-tabs">
      <div className="pr-tabs" role="tablist" aria-label="Áreas de funciones de Leogin">
        {AREAS.map((a, idx) => {
          const selected = a.id === activa;
          return (
            <button
              key={a.id}
              id={`tab-incluye-${a.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`panel-incluye-${a.id}`}
              tabIndex={selected ? 0 : -1}
              className="pr-tab"
              onClick={() => setActiva(a.id)}
              onKeyDown={(e) => onKeyDown(e, idx)}
            >
              {a.etiqueta}
            </button>
          );
        })}
      </div>

      <div
        id={`panel-incluye-${area.id}`}
        role="tabpanel"
        aria-labelledby={`tab-incluye-${area.id}`}
      >
        <ul className="pr-bento pr-bento-4" key={area.id}>
          {area.tarjetas.map((t, i) => (
            <li key={t.titulo} className="pr-b" style={K(i)} data-funcion={t.funcion}>
              <div className="pr-b-dibujo">{t.dibujo}</div>
              <h3>{t.titulo}</h3>
              <p>{t.texto}</p>
              <span className={`pr-b-plan pr-b-plan-${tonoDe(t.funcion)}`}>{etiquetaPlan(t.funcion)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
