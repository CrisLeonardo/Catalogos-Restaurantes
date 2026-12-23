/* ============================================================
   ESQUELETOS DE AHORA, MESAS, TOMAR PEDIDO Y COCINA
   ------------------------------------------------------------
   El esqueleto genérico del panel (tres tarjetas) no se parecía a
   ninguna de estas pantallas, y Cocina y Tomar pedido no tenían
   ninguno (auditoría de Pedidos del 12-dic, P1-9). Estos repiten la
   forma real —la fila de filtros, el tablero, las mesas, las
   comandas— para que al llegar la pantalla nada cambie de sitio.

   Sin 'use client': es marcado puro, sale ya pintado del servidor.
   ============================================================ */

import styles from './esqueleto-pedidos.module.css';

type Forma = 'ahora' | 'mesas' | 'tomar' | 'cocina';

const NOMBRE: Record<Forma, string> = {
  ahora: 'los pedidos', mesas: 'las mesas', tomar: 'Tomar pedido', cocina: 'Cocina',
};

function Barra({ w, h = 44, r = 11 }: { w: number | string; h?: number; r?: number }) {
  return <span className={`adm-skeleton ${styles.barra}`} style={{ width: w, height: h, borderRadius: r }} />;
}

function Repetir({ n, children }: { n: number; children: (i: number) => React.ReactNode }) {
  return <>{Array.from({ length: n }, (_, i) => children(i))}</>;
}

export default function EsqueletoPedidos({ forma }: { forma: Forma }) {
  return (
    <div className={`${styles.raiz}${forma === 'mesas' ? ' adm-alto' : ''}`} data-forma={forma}>
      <p role="status" aria-live="polite" className="sr-only">Cargando {NOMBRE[forma]}, espera un momento.</p>

      {forma === 'ahora' && (
        <>
          <div className={styles.dato}><Barra w={120} h={13} r={6} /><span className={styles.empuje} /><Barra w={110} h={13} r={6} /></div>
          <div className={styles.fila}>
            <Repetir n={4}>{(i) => <Barra key={i} w={i === 0 ? 86 : 128} />}</Repetir>
            <span className={styles.empuje} /><Barra w={150} />
          </div>
          <div className={styles.tablero}>
            <Repetir n={3}>{(c) => (
              <div key={c} className={styles.columna}>
                <Barra w="40%" h={16} r={6} />
                <Repetir n={c === 1 ? 2 : 1}>{(i) => <div key={i} className={`adm-skeleton ${styles.comanda}`} />}</Repetir>
              </div>
            )}</Repetir>
          </div>
        </>
      )}

      {forma === 'mesas' && (
        <>
          <div className={styles.fila}><Barra w={170} h={20} r={6} /><span className={styles.empuje} /><Barra w={150} /><Barra w={104} /></div>
          <div className={styles.salon}>
            <div className={`adm-skeleton ${styles.plano}`} />
            <div className={`adm-skeleton ${styles.necesitan}`} />
          </div>
        </>
      )}

      {forma === 'tomar' && (
        <div className={styles.servicio}>
          <div className={styles.sala}>
            <div className={styles.fila}><Barra w={150} /><span className={styles.empuje} /><Barra w={44} /><Barra w={120} /></div>
            <div className={styles.fila}><Repetir n={5}>{(i) => <Barra key={i} w={96} h={40} r={20} />}</Repetir></div>
            <div className={styles.mesas}><Repetir n={10}>{(i) => <div key={i} className={`adm-skeleton ${styles.mesa}`} />}</Repetir></div>
          </div>
          <div className={`adm-skeleton ${styles.carril}`} />
        </div>
      )}

      {forma === 'cocina' && (
        <>
          <div className={styles.fila}><Barra w={110} h={48} /><Barra w={90} h={48} /><Barra w={140} h={48} /><span className={styles.empuje} /><Barra w={48} h={48} /></div>
          <div className={styles.fila}><Barra w={92} h={40} r={20} /><Barra w={112} h={40} r={20} /></div>
          <div className={styles.comandas}><Repetir n={4}>{(i) => <div key={i} className={`adm-skeleton ${styles.comandaCocina}`} />}</Repetir></div>
        </>
      )}
    </div>
  );
}
