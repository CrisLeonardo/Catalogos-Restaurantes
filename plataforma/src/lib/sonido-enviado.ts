/* «Pedido enviado» (estrategia §5.4): la cucharita contra la taza y la
   última nota de la firma de Leogin (sol → la) muy suave, más una vibración
   corta en Android. Es el pico del comensal, no una alarma: dura menos de
   un segundo y va bajito.

   La grabación (public/sonidos/pedido-enviado.mp3, 10 KB) se toca con Web
   Audio y no con <audio>: en el iPhone con el interruptor en silencio el
   audio web no suena, así se respeta el silencio del aparato. Si el archivo
   no llega en medio segundo (sin red, primera visita lenta), suenan los dos
   tonos sintetizados de antes: el «listo» acompaña a la pantalla o no suena,
   nunca llega tarde. La página ya tuvo el toque de «Enviar pedido», así que
   el navegador deja sonar. Solo cliente. */

const URL_SONIDO = '/sonidos/pedido-enviado.mp3';
const ESPERA_MS = 500;

function sintetizado(ctx: AudioContext): void {
  const t = ctx.currentTime + 0.02;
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
}

export function celebrarEnvio(): void {
  try { navigator.vibrate?.(28); } catch { /* sin vibración */ }
  try {
    const AC = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    let sonado = false;
    const cerrar = (ms: number) => setTimeout(() => { ctx.close().catch(() => {}); }, ms);

    const respaldo = setTimeout(() => {
      if (sonado) return;
      sonado = true;
      sintetizado(ctx);
      cerrar(600);
    }, ESPERA_MS);

    fetch(URL_SONIDO)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((datos) => ctx.decodeAudioData(datos))
      .then((buf) => {
        if (sonado) return;
        sonado = true;
        clearTimeout(respaldo);
        const src = ctx.createBufferSource();
        const g = ctx.createGain();
        src.buffer = buf;
        g.gain.value = 0.9;
        src.connect(g).connect(ctx.destination);
        src.start();
        cerrar(Math.ceil(buf.duration * 1000) + 200);
      })
      .catch(() => { /* el respaldo sintetizado ya está programado */ });
  } catch { /* sin audio */ }
}
