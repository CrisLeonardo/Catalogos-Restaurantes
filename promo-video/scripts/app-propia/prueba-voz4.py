# Compara la voz 4 (Emma) tal cual contra la misma voz «pulida»: un poco más lenta, con calidez,
# compresión suave y un toque de sala.   python scripts/app-propia/prueba-voz4.py
import asyncio, os, subprocess, tempfile
import edge_tts

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SALIDA = os.path.join(RAIZ, "out", "app-propia")
VOZ = "en-US-EmmaMultilingualNeural"
FRASES = ["Esta app no está en ninguna tienda.", "¿A domicilio? También, con mapa y seguimiento.", "Tu restaurante merece su propia app. Crea tu menú gratis en distleogin punto com."]
PULIDO = ("highpass=f=70,equalizer=f=180:t=q:w=1:g=2.5,equalizer=f=3200:t=q:w=1.2:g=1.8,"
          "acompressor=threshold=-20dB:ratio=3:attack=8:release=120:makeup=3,aecho=0.9:0.88:28|55:0.14|0.08,"
          "loudnorm=I=-18:TP=-2:LRA=7")
BASE = "silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse"

def run(*a): subprocess.run(list(a), check=True, capture_output=True)

async def main():
    tmp = tempfile.mkdtemp()
    s = os.path.join(tmp, "s.wav"); l = os.path.join(tmp, "l.wav")
    run("ffmpeg","-v","error","-y","-f","lavfi","-i","anullsrc=r=24000:cl=mono","-t","0.6",s)
    run("ffmpeg","-v","error","-y","-f","lavfi","-i","anullsrc=r=24000:cl=mono","-t","1.4",l)
    partes = []
    for etiqueta, rate, filtro in [("Voz cuatro, tal cual.", "+0%", BASE + ",loudnorm=I=-18:TP=-2:LRA=7"),
                                   ("Voz cuatro, pulida.", "-6%", BASE + "," + PULIDO)]:
        for k, texto in enumerate([etiqueta] + FRASES):
            mp3 = os.path.join(tmp, f"{len(partes)}.mp3"); wav = mp3 + ".wav"
            await edge_tts.Communicate(texto, VOZ, rate=rate if k else "+0%").save(mp3)
            run("ffmpeg","-v","error","-y","-i",mp3,"-ar","24000","-ac","1","-af",filtro,wav)
            partes += [wav, s]
        partes[-1] = l
    lista = os.path.join(tmp, "l.txt")
    open(lista, "w").write("\n".join(f"file '{p.replace(chr(92), '/')}'" for p in partes))
    run("ffmpeg","-v","error","-y","-f","concat","-safe","0","-i",lista,"-b:a","128k",os.path.join(SALIDA,"prueba-voz4-pulida.mp3"))
asyncio.run(main())
