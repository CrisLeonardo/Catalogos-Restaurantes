# Audio de prueba para elegir la voz: cada candidata dice las mismas frases, sin acelerar ni subir el tono.
#   python scripts/app-propia/prueba-voces.py   → out/app-propia/prueba-de-voces.mp3
import asyncio, os, subprocess, tempfile
import edge_tts

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SALIDA = os.path.join(RAIZ, "out", "app-propia")
os.makedirs(SALIDA, exist_ok=True)
VOCES = [
    ("en-US-AndrewMultilingualNeural", "hombre, cálido"),
    ("en-US-BrianMultilingualNeural", "hombre, casual"),
    ("en-US-AvaMultilingualNeural", "mujer, expresiva"),
    ("en-US-EmmaMultilingualNeural", "mujer, conversacional"),
    ("es-GT-AndresNeural", "hombre, de Guatemala"),
    ("es-GT-MartaNeural", "mujer, de Guatemala"),
    ("es-MX-JorgeNeural", "hombre, de México"),
    ("es-CO-GonzaloNeural", "hombre, de Colombia"),
    ("es-MX-DaliaNeural", "la actual, sin acelerar"),
]
FRASES = ["Esta app no está en ninguna tienda.", "¿A domicilio? También, con mapa y seguimiento.", "Tu restaurante merece su propia app."]

def run(*a):
    subprocess.run(list(a), check=True, capture_output=True)

async def main():
    tmp = tempfile.mkdtemp()
    partes = []
    silencio = os.path.join(tmp, "s.wav")
    run("ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", "0.7", silencio)
    largo = os.path.join(tmp, "l.wav")
    run("ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", "1.4", largo)
    for n, (voz, desc) in enumerate(VOCES, 1):
        for k, texto in enumerate([f"Voz {n}."] + FRASES):
            mp3 = os.path.join(tmp, f"{n}-{k}.mp3")
            wav = os.path.join(tmp, f"{n}-{k}.wav")
            await edge_tts.Communicate(texto, voz).save(mp3)
            run("ffmpeg", "-v", "error", "-y", "-i", mp3, "-ar", "24000", "-ac", "1", "-af",
                "silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse,loudnorm=I=-18:TP=-2:LRA=7", wav)
            partes += [wav, silencio if k else silencio]
        partes[-1] = largo
        print(n, voz, "-", desc)
    lista = os.path.join(tmp, "lista.txt")
    open(lista, "w").write("\n".join(f"file '{p.replace(chr(92), '/')}'" for p in partes))
    run("ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lista, "-b:a", "128k", os.path.join(SALIDA, "prueba-de-voces.mp3"))

asyncio.run(main())
