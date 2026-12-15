"""Compone la familia sonora de Leogin a partir de grabaciones sueltas de ElevenLabs.

Cada instrumento se recorta al golpe, se afina a la nota exacta (cambio de
velocidad, como un sampler: el timbre sube con la nota, como en un instrumento
real) y se coloca en el tiempo. Todo en do mayor, la = 440 Hz.

Las grabaciones de `fuentes/` salieron de ElevenLabs (Sound Effects v3) con
estas indicaciones; de cada una se generaron cuatro tomas y se eligió la más
limpia midiendo tono, ruido de fondo y cola:

  marimba_4  Single note struck on a rosewood marimba bar with a soft yarn mallet, warm round woody tone, clean decay, close-mic, dry studio
  celesta_2  Single celesta note, pure glassy bell tone with soft shimmer, clean attack and gentle decay, close-mic
  campana_3  Single strike of a small brass hotel counter service bell, close-mic, bright clean ring with natural decay, dry room
  taza_2     Single light tap of a metal teaspoon on a porcelain coffee cup rim, bright clear ceramic ring, close-mic, quiet room
  bloque_4   Single hollow knock on a small wooden temple block, crisp warm transient, short, close-mic, dry

Uso (desde plataforma/; necesita ffmpeg, numpy, scipy y soundfile):
  python scripts/sonidos/componer.py scripts/sonidos/fuentes <carpeta_temporal>
y copiar los .mp3 resultantes a public/sonidos/.
"""
import os, subprocess, sys
import numpy as np
from scipy.signal import resample, butter, sosfilt

SR = 48000
RAW, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)


def load(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(RAW, name), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def hz(nota):
    names = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
    n, o = nota[:-1], int(nota[-1])
    return 440 * 2 ** ((names[n] + 12 * (o + 1) - 69) / 12)


def filtro(x, tipo, f, orden=2):
    return sosfilt(butter(orden, f, btype=tipo, fs=SR, output='sos'), x)


def golpe(x, hp=None, lp=None, largo=None):
    """Recorta al ataque (2 ms antes), quita graves/agudos sobrantes, pico = 1."""
    if hp: x = filtro(x, 'highpass', hp)
    if lp: x = filtro(x, 'lowpass', lp)
    a = np.abs(x)
    i = int(np.argmax(a > a.max() * 0.06))
    x = x[max(0, i - int(0.002 * SR)):]
    if largo: x = x[:int(largo * SR)]
    return x / np.abs(x).max()


def afinar(x, f_origen, f_destino):
    r = f_destino / f_origen
    return resample(x, max(16, int(round(len(x) / r))))


def cola(x, ms):
    n = min(len(x), int(ms / 1000 * SR))
    x = x.copy(); x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    return x


class Mezcla:
    def __init__(self, dur):
        self.y = np.zeros(int(dur * SR))

    def poner(self, x, t, db=0.0):
        i = int(t * SR); n = min(len(x), len(self.y) - i)
        self.y[i:i + n] += x[:n] * 10 ** (db / 20)


def sala(y, dur=0.32, mojado_db=-24):
    """Reverberación corta de sala pequeña: une las capas sin sonar a eco."""
    rng = np.random.default_rng(7)
    n = int(dur * SR)
    ir = rng.standard_normal(n) * np.exp(-np.linspace(0, 7, n))
    ir = filtro(ir, 'lowpass', 6000); ir = filtro(ir, 'highpass', 300)
    ir /= np.sqrt(np.sum(ir ** 2))
    w = np.convolve(y, ir)[:len(y)]
    return y + w * 10 ** (mojado_db / 20)


def lufs(path):
    r = subprocess.run(['ffmpeg', '-v', 'info', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       capture_output=True, text=True).stderr
    i = float(r.split('Integrated loudness:')[1].split('I:')[1].split('LUFS')[0])
    p = float(r.split('True peak:')[1].split('Peak:')[1].split('dBFS')[0])
    return i, p


def exportar(nombre, y, objetivo_lufs, techo_dbtp=-1.0):
    # Fin limpio: corta donde la cola cae 60 dB bajo el pico y la desvanece.
    env = np.abs(y); umbral = env.max() * 10 ** (-60 / 20)
    fin = len(y) - int(np.argmax(env[::-1] > umbral))
    y = cola(y[:min(len(y), fin + int(0.02 * SR))], 120)
    y = y / np.abs(y).max() * 0.5
    tmp = os.path.join(OUT, f'_{nombre}.wav')
    import soundfile as sf
    sf.write(tmp, y.astype(np.float32), SR, subtype='FLOAT')
    i, _ = lufs(tmp)
    g = objetivo_lufs - i
    y2 = y * 10 ** (g / 20)
    # Si el pico verdadero pasa del techo, baja todo (sin limitador: no se aplasta el golpe).
    sf.write(tmp, y2.astype(np.float32), SR, subtype='FLOAT')
    _, p = lufs(tmp)
    if p > techo_dbtp:
        y2 *= 10 ** ((techo_dbtp - p) / 20)
        sf.write(tmp, y2.astype(np.float32), SR, subtype='FLOAT')
    i, p = lufs(tmp)
    mp3 = os.path.join(OUT, f'{nombre}.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '96k', mp3], check=True)
    os.replace(tmp, os.path.join(OUT, f'{nombre}.wav'))
    print(f'{nombre:18s} {len(y2) / SR:4.2f}s  {i:6.1f} LUFS  pico {p:5.1f} dBTP  {os.path.getsize(mp3) // 1024} KB')


# ── Instrumentos (grabaciones de ElevenLabs, medidas con analiza.py/espectro.py) ──
MARIMBA = golpe(load('marimba_4.mp3'), hp=90), 263.7          # do4 +13 c, marimba real con su 4.º armónico
CELESTA = golpe(load('celesta_2.mp3'), hp=700), 993.9          # si5 +11 c; se quita un retumbe grave que traía
CAMPANA = golpe(load('campana_3.mp3'), hp=400), 1179.6         # campanilla de bronce de mostrador, re6 +7 c
TAZA = golpe(load('taza_2.mp3'), hp=900, largo=0.9), 2501.2     # cucharita contra taza de porcelana
BLOQUE = golpe(load('bloque_4.mp3'), hp=250, largo=0.25), 924.7  # bloque de madera


def nota(inst, n, largo=None, desvanecer=60):
    x, f0 = inst
    y = afinar(x, f0, hz(n))
    if largo: y = cola(y[:int(largo * SR)], desvanecer)
    return y


# 1 · Pedido nuevo — la firma de Leogin: do · sol · la (1-5-6).
#     Sube una quinta (abre, «llegó algo») y da un paso más (no se queda en el
#     arpegio de siempre). Marimba doblada por celesta una octava arriba.
m = Mezcla(1.6)
for t, n, db in [(0.0, 'C5', -1.5), (0.105, 'G5', -1.0), (0.21, 'A5', 0.0)]:
    m.poner(nota(MARIMBA, n), t, db)
    m.poner(nota(CELESTA, n[:-1] + str(int(n[-1]) + 1)), t + 0.004, db - 9)
exportar('pedido-nuevo', sala(m.y), -15)

# 2 · Llamar al mesero — la campanilla de mostrador de verdad: ding-ding.
#     Es el objeto que el comensal tocaría si pudiera; se reconoce sin pensar.
m = Mezcla(1.6)
m.poner(nota(CAMPANA, 'C6'), 0.0, 0)
m.poner(nota(CAMPANA, 'C6'), 0.165, -2.5)
exportar('llamar-mesero', sala(m.y, mojado_db=-26), -15)

# 3 · Comanda en cocina — el inicio de la firma (do → sol) más grave y más
#     lento, en octavas: más cuerpo para atravesar el extractor y la plancha.
m = Mezcla(1.9)
for t, n, db in [(0.0, 'C5', -1.0), (0.2, 'G5', 0.0)]:
    m.poner(nota(MARIMBA, n), t, db)
    m.poner(nota(MARIMBA, n[:-1] + str(int(n[-1]) - 1)), t + 0.002, db - 11)
    m.poner(nota(CELESTA, n[:-1] + str(int(n[-1]) + 1)), t + 0.004, db - 3)
    # Brillo de campanilla muy por debajo: da el filo que atraviesa el ruido de cocina.
    m.poner(nota(CAMPANA, n[:-1] + str(int(n[-1]) + 1), largo=0.6, desvanecer=400), t + 0.006, db - 14)
exportar('comanda-cocina', sala(m.y), -13)

# 4 · Atención en cocina (comanda cancelada u olvidada) — «toc-toc» de madera
#     y la firma al revés, bajando (la → mi): algo cambió, mira la pantalla.
m = Mezcla(1.4)
m.poner(nota(BLOQUE, 'A#5'), 0.0, -2)
m.poner(nota(BLOQUE, 'A#5'), 0.11, -4)
m.poner(nota(MARIMBA, 'A5', largo=0.9, desvanecer=300), 0.26, 0)
m.poner(nota(MARIMBA, 'E5', largo=1.0, desvanecer=400), 0.40, 0)
m.poner(nota(MARIMBA, 'E4', largo=1.0, desvanecer=400), 0.402, -6)
exportar('atencion-cocina', sala(m.y), -14)

# 5 · Pedido enviado (comensal) — cucharita en la taza y la última nota de la
#     firma (sol → la) muy suave arriba. Corto y discreto: es un «listo», no un aviso.
m = Mezcla(0.9)
m.poner(nota(TAZA, 'D#7', largo=0.5, desvanecer=250), 0.0, 0)
m.poner(nota(CELESTA, 'G6', largo=0.5, desvanecer=200), 0.045, -10)
m.poner(nota(CELESTA, 'A6', largo=0.7, desvanecer=350), 0.115, -8)
exportar('pedido-enviado', sala(m.y, mojado_db=-28), -22)
