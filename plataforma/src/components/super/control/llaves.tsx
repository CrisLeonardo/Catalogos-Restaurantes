'use client';

import { useState } from 'react';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { createApiKeyAction, revokeApiKeyAction } from '@/lib/actions/api-keys';
import type { ApiKeyRow } from '@/lib/api-keys';
import { fechaCorta, haceTiempo } from '@/lib/dates';
import Copiar from './copiar';
import Formulario, { useAccion, type Respuesta } from './formulario';
import { Vacio } from './piezas';
import Pregunta from './pregunta';
import s from './control.module.css';

export default function Llaves({ llaves, locales }: { llaves: ApiKeyRow[]; locales: { id: string; nombre: string }[] }) {
  const [abierta, setAbierta] = useState(false);
  const [nueva, setNueva] = useState<string | null>(null);
  const cerrar = () => { setAbierta(false); setNueva(null); };
  const nombreDe = (id: string | null) => locales.find((l) => l.id === id)?.nombre;

  async function crear(_previo: null, datos: FormData): Promise<Respuesta> {
    const r = await createApiKeyAction(null, datos);
    if ('error' in r) return r;
    setNueva(r.token);
  }

  return (
    <>
      {llaves.length === 0 ? <Vacio titulo="Sin llaves todavía">Crea una cuando un cliente quiera conectar otro sistema.</Vacio> : (
        <ul className={s.tarj}>{llaves.map((k) => <Llave key={k.id} llave={k} local={nombreDe(k.restaurant_id)} />)}</ul>
      )}
      <p className={s.pieLista}><button type="button" className={`${s.boton} ${s.principal}`} onClick={() => setAbierta(true)}>Crear llave</button></p>

      {abierta && (
        <HojaOperativa
          className={s.hoja} label={nueva ? 'Copia la llave ahora' : 'Crear llave'} onClose={cerrar}
          resumen={nueva ? 'No se vuelve a enseñar. Si se pierde, se crea otra.' : 'Con ella otro sistema manda pedidos a un local'}
          footer={nueva
            ? <button type="button" className={`${s.boton} ${s.principal}`} onClick={cerrar}>Ya la guardé</button>
            : <button type="submit" form="nueva-llave" className={`${s.boton} ${s.principal}`}>Crear llave</button>}
        >
          {nueva ? <Copiar texto={nueva} /> : (
            <Formulario id="nueva-llave" accion={crear} delicado clase={s.pila}>
              {() => (
                <>
                  <label className={s.campo}>Para qué local
                    <select name="restaurantId" required defaultValue="">
                      <option value="" disabled>Elige el local</option>
                      {locales.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                    </select>
                  </label>
                  <label className={s.campo}>Qué sistema la va a usar<input name="name" maxLength={60} required placeholder="PedidosYa" autoComplete="off" /></label>
                </>
              )}
            </Formulario>
          )}
        </HojaOperativa>
      )}
    </>
  );
}

function Llave({ llave: k, local }: { llave: ApiKeyRow; local?: string }) {
  const [pregunta, setPregunta] = useState(false);
  const { correr, pendiente, error } = useAccion();
  const uso = k.last_used_at ? `Se usó ${haceTiempo(k.last_used_at)}` : 'Nadie la ha usado';
  return (
    <li className={s.lin}>
      <div>
        <b>{k.name}{local && ` · ${local}`}</b>
        <small>{k.key_prefix}… {k.revoked_at ? `Dejó de servir el ${fechaCorta(k.revoked_at)}` : uso}</small>
      </div>
      {k.revoked_at ? <span className={s.t3}>Apagada</span> : <button type="button" className={s.boton} disabled={pendiente} onClick={() => setPregunta(true)}>Apagar</button>}
      {error && <p className={`${s.error} ${s.entero}`} role="alert">{error}</p>}
      {pregunta && (
        <Pregunta titulo={`¿Apagar la llave de ${k.name}?`} texto="Ese sistema deja de poder mandar pedidos en el momento. No se puede volver a encender." alCerrar={() => setPregunta(false)} si={
          <button type="button" className={`${s.boton} ${s.peligro}`} onClick={() => { setPregunta(false); correr(() => revokeApiKeyAction(k.id), { delicada: true, aviso: 'Llave apagada' }); }}>Apagar la llave</button>
        } />
      )}
    </li>
  );
}
