'use client';

import { useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { Leo } from '@/components/leo';
import { Button } from '@/components/ui/button';
import type { PreguntaPublica } from '@/lib/ayuda/consulta-publica';
import { resolverConversacionPublica } from '@/lib/ayuda/conversacion-publica';
import { FormularioLeo } from './formulario';
import s from './leo.module.css';

export function AsistenteLeoPublico({ temas, soporteHref }: { temas: PreguntaPublica[]; soporteHref: string }) {
  const [pregunta, setPregunta] = useState('');
  const [respuesta, setRespuesta] = useState<ReturnType<typeof resolverConversacionPublica>>();
  const zonaRespuesta = useRef<HTMLDivElement>(null);
  const sugerencias = respuesta?.sugerencias ?? temas.filter(tema => tema.sugerencia);

  function preguntar(texto: string) {
    setPregunta('');
    setRespuesta(anterior => resolverConversacionPublica(texto, temas, anterior?.contexto));
  }

  return (
    // El navegador deja abrir el desplegable antes de que React se conecte.
    <details className={s.publico} suppressHydrationWarning>
      <summary className={s.resumen}>
        <Leo id="leo-preguntas-publicas" size={36} />
        Pregúntale a Leo
        <Icon name="chevronDown" size={18} aria-hidden />
      </summary>
      <div className={s.cuerpo}>
        <FormularioLeo pregunta={pregunta} onCambiar={setPregunta} onPreguntar={preguntar}
          placeholder="Ej. ¿Cómo funciona?" aviso="Asistente automático. Evita compartir datos personales." />
        <div className={s.sugeridas}>
          {sugerencias.map((tema) => (
            <Button key={tema.id} type="button" variant="secondary" size="touch" onClick={() => {
              preguntar(tema.q);
              zonaRespuesta.current?.focus();
            }}>
              {tema.etiqueta ?? tema.sugerencia ?? tema.q}
            </Button>
          ))}
        </div>
        <div ref={zonaRespuesta} tabIndex={-1} aria-live="polite" aria-atomic="true">
          {respuesta !== undefined && (
            <div className={s.respuesta}>
              {respuesta.temas.map(tema => (
                <div key={tema.id}>
                  <p>{tema.a}</p>
                  {tema.enlace && <a className={s.enlace} href={tema.enlace.href}>{tema.enlace.texto}</a>}
                </div>
              ))}
              {respuesta.mensaje && <p>{respuesta.mensaje}</p>}
            </div>
          )}
        </div>
        <a className={s.enlace} href={soporteHref}>Hablar con Leogin</a>
      </div>
    </details>
  );
}
