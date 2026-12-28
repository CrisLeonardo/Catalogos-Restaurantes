'use client';

/* Las hojas de un prospecto: verlo, anotar la visita, ponerle carta y
   empezar su prueba. Una sola a la vez; las de adentro vuelven a la primera. */

import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/icons';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import {
  anotarVisita, borrarProspecto, empezarPrueba, excelConAccesos, guardarProspecto, importarProspectos, moverProspecto, ponerCarta,
} from '@/lib/actions/control-ventas';
import { sumarDias } from '@/lib/cobro-fechas';
import { diaMes } from '@/lib/dates';
import { PUBLIC_PLANS, planPresentation, type PlanCode, type PlanPricing } from '@/lib/plans';
import { cuandoToca, enPalabrasLaEtapa, queEs, RESULTADOS, type Prospecto, type ResultadoDeVisita } from '@/lib/super/prospectos';
import Formulario, { useAccion } from './formulario';
import ParaEnsenar from './para-ensenar';
import { dinero } from './piezas';
import s from './control.module.css';

export type ModoDeHoja = 'ver' | 'editar' | 'visita' | 'carta' | 'prueba';

type Comun = { p: Prospecto; alCerrar: () => void; alVolver: () => void };

export default function HojaProspecto({ p, modo, alCambiar, alCerrar, hoy, muestras, precios, diasPrueba }: {
  p: Prospecto; modo: ModoDeHoja; alCambiar: (m: ModoDeHoja) => void; alCerrar: () => void;
  hoy: string; muestras: { id: string; nombre: string }[]; precios: PlanPricing; diasPrueba: number;
}) {
  const comun: Comun = { p, alCerrar, alVolver: () => alCambiar('ver') };
  if (modo === 'visita') return <HojaVisita {...comun} hoy={hoy} />;
  if (modo === 'carta') return <HojaCarta {...comun} muestras={muestras} />;
  if (modo === 'prueba') return <HojaPrueba {...comun} precios={precios} diasPrueba={diasPrueba} />;
  if (modo === 'editar') return <HojaEditar {...comun} />;
  return <HojaVer {...comun} hoy={hoy} alCambiar={alCambiar} />;
}

function HojaVer({ p, alCerrar, hoy, alCambiar }: Comun & { hoy: string; alCambiar: (m: ModoDeHoja) => void }) {
  const { correr, pendiente, error } = useAccion();
  const [notas, setNotas] = useState(p.notas ?? '');
  const visitar = <button type="button" className={s.boton} onClick={() => alCambiar('visita')}>Anotar visita</button>;
  // Con la carta lista, lo principal es entrar a enseñarle el panel; al
  // visitado ya le toca empezar la prueba.
  const enseñar = !!p.muestra && !p.muestra.vacia && p.etapa !== 'cliente' && p.etapa !== 'visitado' && p.etapa !== 'no' && p.muestra.acceso !== undefined;
  const fuerte = enseñar ? s.boton : `${s.boton} ${s.principal}`;
  const mapa = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.nombre, p.direccion, p.lugar].filter(Boolean).join(', '))}`;
  const dato = (nombre: string, valor: ReactNode) => <div><dt>{nombre}</dt><dd>{valor}</dd></div>;

  return (
    <HojaOperativa
      className={s.hoja} label={p.nombre} onClose={alCerrar} resumen={[queEs(p), enPalabrasLaEtapa(p.etapa)].filter(Boolean).join('. ')}
      footer={(
        <>
          {p.etapa === 'contactar' && <>{visitar}{p.muestra
            ? <Link className={`${s.boton} ${s.principal}`} href={`/super/restaurantes/${p.muestra.id}`}>Terminar su carta</Link>
            : <button type="button" className={`${s.boton} ${s.principal}`} onClick={() => alCambiar('carta')}>Armar su carta</button>}</>}
          {p.etapa === 'carta' && <button type="button" className={fuerte} onClick={() => alCambiar('visita')}>Anotar visita</button>}
          {p.etapa === 'visitado' && <>{visitar}<button type="button" className={`${s.boton} ${s.principal}`} onClick={() => alCambiar('prueba')}>Empezar prueba</button></>}
          {p.etapa === 'no' && <button type="button" className={`${s.boton} ${s.principal}`} disabled={pendiente} onClick={() => correr(() => moverProspecto(p.id, 'retomar'), { alTerminar: alCerrar })}>Retomar</button>}
        </>
      )}
    >
      {p.muestra && <ParaEnsenar id={p.muestra.id} muestra={p.muestra} conAcceso={p.etapa !== 'cliente'} principal={enseñar} />}
      <dl className={s.datos}>
        {dato('Teléfono', p.telefono
          ? <>{p.contacto ? `${p.contacto}, ` : ''}{p.telefono}<a className={s.enlace} href={p.whatsapp ? `https://wa.me/${p.whatsapp}` : `tel:${p.telefono.replace(/[^\d+]/g, '')}`} target={p.whatsapp ? '_blank' : undefined} rel="noopener noreferrer">{p.whatsapp ? 'WhatsApp' : 'Llamar'}</a></>
          : p.contacto ?? 'Sin teléfono')}
        {(p.direccion || p.lugar) && dato('Dónde', <>{p.direccion ?? p.lugar}<a className={s.enlace} href={mapa} target="_blank" rel="noopener noreferrer">Cómo llegar</a></>)}
        {p.usa && dato('Hoy usa', p.usa)}
        {p.etapa !== 'no' && dato('Lo que sigue', p.volverEl || p.sigue ? <>{p.volverEl && <b>{cuandoToca(p.volverEl, hoy)}</b>}{p.sigue}</> : 'Sin fecha')}
      </dl>
      {p.visitas.length > 0 && (
        <div>
          <h3 className={s.sub}>{p.visitas.length === 1 ? 'Una visita' : `${p.visitas.length} visitas`}</h3>
          <ul className={s.visitas}>
            {p.visitas.map((v) => <li key={v.id}><b>{diaMes(v.fecha)}.</b> {RESULTADOS[v.resultado]}.{v.nota && <small>{v.nota}</small>}</li>)}
          </ul>
        </div>
      )}
      <Formulario accion={guardarProspecto} campos={{ id: p.id }} clase={s.pila}>
        {(guardando) => (
          <>
            <label className={s.campo}>Notas<textarea name="notas" rows={3} maxLength={4000} value={notas} placeholder="Lo que te dijo, con sus palabras" onChange={(e) => setNotas(e.target.value)} /></label>
            {notas.trim() !== (p.notas ?? '') && <button type="submit" className={s.boton} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar notas'}</button>}
          </>
        )}
      </Formulario>
      <div className={s.junta}>
        <button type="button" className={`${s.boton} ${s.suave}`} onClick={() => alCambiar('editar')}>Cambiar sus datos</button>
        {p.muestra && !p.muestra.vacia && <Link className={`${s.boton} ${s.suave}`} href={`/super/restaurantes/${p.muestra.id}`}>Cambiar su carta</Link>}
        {p.etapa !== 'no' && <button type="button" className={`${s.boton} ${s.suave}`} disabled={pendiente} onClick={() => correr(() => moverProspecto(p.id, 'no'), { alTerminar: alCerrar })}>No por ahora</button>}
      </div>
      {error && <p className={s.error} role="alert">{error}</p>}
    </HojaOperativa>
  );
}

function HojaVisita({ p, alVolver, alCerrar, hoy }: Comun & { hoy: string }) {
  const dias = [1, 3, 7].map((n) => sumarDias(hoy, n));
  const [como, setComo] = useState<ResultadoDeVisita>('interesa');
  const [cuando, setCuando] = useState(dias[1]);
  return (
    <HojaOperativa
      className={s.hoja} label="Anotar visita" onClose={alCerrar} resumen={p.nombre}
      footer={<><button type="button" className={s.boton} onClick={alVolver}>Volver</button><button type="submit" form="anotar-visita" className={`${s.boton} ${s.principal}`}>Guardar visita</button></>}
    >
      <Formulario id="anotar-visita" accion={anotarVisita} campos={{ id: p.id, resultado: como, ...(como === 'no' ? {} : { volver_el: cuando }) }} alTerminar={alCerrar} clase={s.pila}>
        {() => (
          <>
            <div role="group" aria-labelledby="como-te-fue">
              <h3 id="como-te-fue" className={s.sub}>¿Cómo te fue?</h3>
              <div className={s.opciones}>
                {Object.entries(RESULTADOS).map(([k, texto]) => <button key={k} type="button" aria-pressed={como === k} onClick={() => setComo(k as ResultadoDeVisita)}>{texto}</button>)}
              </div>
            </div>
            {como !== 'no' && (
              <div role="group" aria-labelledby="cuando-vuelves">
                <h3 id="cuando-vuelves" className={s.sub}>¿Cuándo vuelves?</h3>
                <div className={s.opciones} data-tres="">
                  {dias.map((d) => <button key={d} type="button" aria-pressed={cuando === d} onClick={() => setCuando(d)}>{cuandoToca(d, hoy)}</button>)}
                </div>
                <label className={`${s.campo} ${s.aparte}`}>Otro día<input type="date" min={hoy} value={cuando} onChange={(e) => { if (e.target.value) setCuando(e.target.value); }} /></label>
              </div>
            )}
            <label className={s.campo}>Lo que te dijo<textarea name="nota" rows={4} maxLength={2000} placeholder="Qué usa, qué le molesta, qué preguntó" /></label>
          </>
        )}
      </Formulario>
    </HojaOperativa>
  );
}

function HojaCarta({ p, alVolver, alCerrar, muestras }: Comun & { muestras: { id: string; nombre: string }[] }) {
  const router = useRouter();
  const [carta, setCarta] = useState('');
  return (
    <HojaOperativa
      className={s.hoja} label="Su carta de muestra" onClose={alCerrar} resumen={p.nombre}
      footer={<><button type="button" className={s.boton} onClick={alVolver}>Volver</button><button type="submit" form="poner-carta" className={`${s.boton} ${s.principal}`}>{carta ? 'Usar esta carta' : 'Crear su carta'}</button></>}
    >
      <Formulario
        id="poner-carta" delicado clase={s.pila} campos={{ id: p.id }}
        accion={async (previo, datos) => {
          const r = await ponerCarta(previo, datos);
          if ('id' in r && r.id) router.push(`/super/restaurantes/${r.id}`); else if (!('error' in r)) alVolver();
          return r;
        }}
      >
        {() => (
          <>
            {muestras.length > 0 && (
              <label className={s.campo}>¿Ya la hiciste?
                <select name="carta" value={carta} onChange={(e) => setCarta(e.target.value)}>
                  <option value="">No, crear una nueva</option>
                  {muestras.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                </select>
              </label>
            )}
            <p className={s.t2}>{carta ? 'Es la que le vas a enseñar en la visita.' : 'Se crea vacía, con su nombre, y se abre para que le pongas su menú. Cuando tenga platillos pasa sola a «Carta lista».'}</p>
          </>
        )}
      </Formulario>
    </HojaOperativa>
  );
}

function HojaPrueba({ p, alVolver, alCerrar, precios, diasPrueba }: Comun & { precios: PlanPricing; diasPrueba: number }) {
  const router = useRouter();
  const [plan, setPlan] = useState<PlanCode>('ESTANDAR');
  const conPrueba = plan !== 'BASICO' && diasPrueba > 0;
  return (
    <HojaOperativa
      className={s.hoja} label="Empezar prueba" onClose={alCerrar} resumen={p.nombre}
      footer={<><button type="button" className={s.boton} onClick={alVolver}>Volver</button><button type="submit" form="empezar-prueba" className={`${s.boton} ${s.principal}`}>{conPrueba ? 'Empezar prueba' : 'Hacerlo cliente'}</button></>}
    >
      <Formulario
        id="empezar-prueba" delicado clase={s.pila} campos={{ id: p.id, plan }}
        accion={async (previo, datos) => {
          const r = await empezarPrueba(previo, datos);
          if ('id' in r && r.id) router.push(`/super/restaurantes/${r.id}`);
          return r;
        }}
      >
        {() => (
          <>
            <label className={s.campo}>Correo del dueño<input name="email" type="email" required autoComplete="off" placeholder="dueno@correo.com" /><small>Con ese correo entra a su panel.</small></label>
            <div role="group" aria-labelledby="que-plan">
              <h3 id="que-plan" className={s.sub}>Plan</h3>
              <div className={s.opciones} data-planes="">
                {(PUBLIC_PLANS as PlanCode[]).map((codigo) => {
                  const o = planPresentation({ plan: codigo, pricing: precios });
                  return <button key={codigo} type="button" aria-pressed={plan === codigo} onClick={() => setPlan(codigo)}>{o.name}<span>{dinero(o.publicAmount)}</span></button>;
                })}
              </div>
            </div>
            <p className={s.t2}>
              {conPrueba ? `Tiene ${diasPrueba} días para probarlo sin pagar. ` : 'Este plan no lleva prueba. '}
              {p.muestra ? 'La carta que le enseñaste pasa a ser la suya, con el mismo QR.' : 'Su carta empieza vacía.'}
            </p>
          </>
        )}
      </Formulario>
    </HojaOperativa>
  );
}

function HojaEditar({ p, alVolver, alCerrar }: Comun) {
  const { correr, pendiente, error } = useAccion();
  const [seguro, setSeguro] = useState(false);
  const campo = (nombre: string, titulo: string, valor: string | null, mas: InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className={s.campo}>{titulo}<input name={nombre} defaultValue={valor ?? ''} autoComplete="off" maxLength={200} {...mas} /></label>
  );
  return (
    <HojaOperativa
      className={s.hoja} label="Cambiar sus datos" onClose={alCerrar} resumen={p.nombre}
      footer={<><button type="button" className={s.boton} onClick={alVolver}>Volver</button><button type="submit" form="editar-prospecto" className={`${s.boton} ${s.principal}`}>Guardar</button></>}
    >
      <Formulario id="editar-prospecto" accion={guardarProspecto} campos={{ id: p.id }} alTerminar={alVolver} clase={s.pila}>
        {() => (
          <>
            {campo('nombre', 'Nombre', p.nombre, { required: true, minLength: 2, maxLength: 120 })}
            {campo('tipo', 'Qué es', p.tipo, { placeholder: 'Pupusería', maxLength: 80 })}
            {campo('lugar', 'Pueblo o zona', p.lugar, { maxLength: 120 })}
            {campo('direccion', 'Dirección', p.direccion)}
            {campo('contacto', 'Con quién hablas', p.contacto, { maxLength: 80 })}
            {campo('telefono', 'Teléfono', p.telefono, { type: 'tel', inputMode: 'tel', maxLength: 40 })}
            {campo('usa', 'Qué usa hoy', p.usa, { placeholder: 'Cuaderno y WhatsApp' })}
            {p.etapa !== 'no' && campo('sigue', 'Lo que sigue', p.sigue, { placeholder: 'Volver con el QR' })}
            {p.etapa !== 'no' && campo('volver_el', 'Qué día', p.volverEl, { type: 'date' })}
          </>
        )}
      </Formulario>
      <div className={s.junta}>
        {seguro ? (
          <>
            <span className={s.t2}>Se borra con sus notas y visitas. No se puede deshacer.</span>
            <button type="button" className={`${s.boton} ${s.peligro}`} disabled={pendiente} onClick={() => correr(() => borrarProspecto(p.id), { alTerminar: alCerrar })}>Sí, borrarlo</button>
          </>
        ) : <button type="button" className={`${s.boton} ${s.suave}`} onClick={() => setSeguro(true)}>Borrar prospecto</button>}
      </div>
      {error && <p className={s.error} role="alert">{error}</p>}
    </HojaOperativa>
  );
}

export function HojaNuevo({ alCerrar, alTraerExcel }: { alCerrar: () => void; alTraerExcel: () => void }) {
  return (
    <HojaOperativa
      className={s.hoja} label="Nuevo prospecto" onClose={alCerrar} resumen="Con el nombre basta. Lo demás lo llenas después."
      footer={<button type="submit" form="nuevo-prospecto" className={`${s.boton} ${s.principal}`}>Guardar prospecto</button>}
    >
      <Formulario id="nuevo-prospecto" accion={guardarProspecto} alTerminar={alCerrar} clase={s.pila}>
        {() => (
          <>
            <label className={s.campo}>Nombre<input name="nombre" required minLength={2} maxLength={120} autoComplete="off" placeholder="Café La Esquina" /></label>
            <label className={s.campo}>Pueblo o zona<input name="lugar" maxLength={120} autoComplete="off" placeholder="Jutiapa" /></label>
            <label className={s.campo}>Teléfono<input name="telefono" type="tel" inputMode="tel" maxLength={40} autoComplete="off" placeholder="5555-0000" /></label>
          </>
        )}
      </Formulario>
      <button type="button" className={`${s.boton} ${s.suave}`} onClick={alTraerExcel}><Icon name="upload" size={18} strokeWidth={1.5} />Traer una lista de Excel</button>
    </HojaOperativa>
  );
}

function descargar(base64: string, nombre: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}

export function HojaExcelConAccesos({ alCerrar }: { alCerrar: () => void }) {
  const [hecho, setHecho] = useState<string | null>(null);
  return (
    <HojaOperativa
      className={s.hoja} label="Tu Excel con accesos" onClose={alCerrar} resumen="Sube tu lista y baja con Panel, Usuario y Contraseña llenos."
      footer={<button type="submit" form="excel-accesos" className={`${s.boton} ${s.principal}`}>Bajar con accesos</button>}
    >
      <Formulario
        id="excel-accesos" clase={s.pila}
        accion={async (previo, datos) => {
          setHecho(null);
          const r = await excelConAccesos(previo, datos);
          if ('xlsx' in r) { descargar(r.xlsx, r.archivo); setHecho(r.resumen); }
          return r;
        }}
      >
        {(llenando) => (
          <>
            <label className={s.campo}>Archivo de Excel<input name="archivo" type="file" required accept=".xlsx" /></label>
            <p className={s.t2}>{llenando ? 'Llenando tu lista…' : 'Tus mensajes y las demás columnas se quedan como están.'}</p>
          </>
        )}
      </Formulario>
      {hecho && <p role="status">{hecho}</p>}
    </HojaOperativa>
  );
}

export function HojaExcel({ alCerrar }: { alCerrar: () => void }) {
  return (
    <HojaOperativa
      className={s.hoja} label="Traer tu Excel" onClose={alCerrar} resumen="Los que ya están aquí se quedan como están."
      footer={<button type="submit" form="traer-excel" className={`${s.boton} ${s.principal}`}>Traer la lista</button>}
    >
      <Formulario id="traer-excel" accion={importarProspectos} alTerminar={alCerrar} clase={s.pila}>
        {(leyendo) => (
          <>
            <label className={s.campo}>Archivo de Excel<input name="archivo" type="file" required accept=".xlsx" /></label>
            <p className={s.t2}>{leyendo ? 'Leyendo la lista…' : 'Busca las columnas Negocio, Pueblo, Teléfono, Dirección, Estado y Notas. El enlace de la carta demo la une con su carta de muestra.'}</p>
          </>
        )}
      </Formulario>
    </HojaOperativa>
  );
}
