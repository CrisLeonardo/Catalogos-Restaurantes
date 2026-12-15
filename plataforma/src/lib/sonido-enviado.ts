/* «Pedido enviado» (estrategia §5.4): un «pop» suave que sube, y una
   vibración corta en Android. Es el pico del comensal, no una alarma:
   dura menos de un cuarto de segundo y va bajito.

   Suena una grabación (public/sonidos/pedido-enviado.mp3, hecha con
   ElevenLabs). `precargarEnviado()` la trae mientras el comensal llena el
   pedido, así ya está en memoria al enviar. Si aún no cargó o no se pudo
   cargar, suena el «pop» sintetizado de antes: dos tonos con osciladores.

   El AudioContext se crea aquí y se cierra al terminar; la página ya tuvo el
   toque de «Enviar pedido», así que el navegador deja sonar. En el iPhone con
   el interruptor en silencio, el audio web no suena: así se respeta el
   silencio del aparato. Solo cliente. */

import { cargarMuestra, muestraLista } from './muestras-sonido';

const MUESTRA = '/sonidos/pedido-enviado.mp3';
/* Va bajito a propósito: es un detalle, no un aviso. */
const NIVEL = 0.8;

/** Trae la grabación con tiempo (no hace nada si ya está). */
export function precargarEnviado(): void {
  void cargarMuestra(MUESTRA);
}

export function celebrarEnvio(): void {
  try { navigator.vibrate?.(28); } catch { /* sin vibración */ }
  try {
    const AC = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const t = ctx.currentTime + 0.02;

    const grabacion = muestraLista(MUESTRA);
    if (grabacion) {
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      src.buffer = grabacion;
      g.gain.value = NIVEL;
      src.connect(g).connect(ctx.destination);
      src.start(t);
      setTimeout(() => { ctx.close().catch(() => {}); }, Math.ceil(grabacion.duration * 1000) + 400);
      return;
    }
    precargarEnviado(); // para la próxima vez

    const nota = (f0: number, f1: number, desde: number, dur: number, vol: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, desde);
      osc.frequency.exponentialRampToValueAtTime(f1, desde + dur * 0.6);
      g.gain.setValueAtTime(0.0001, desde);
      g.gain.exponentialRampToValueAtTime(vol, desde + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, desde + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(desde);
      osc.stop(desde + dur + 0.02);
    };
    nota(520, 880, t, 0.16, 0.16);
    nota(1040, 1320, t + 0.09, 0.14, 0.07);
    setTimeout(() => { ctx.close().catch(() => {}); }, 600);
  } catch { /* sin audio */ }
}
