# Voz oficial de marca (es-MX-DaliaNeural, ver src/presentacion/voz-marca.json) para «Tu propia app».
#
#   python scripts/app-propia/voz.py
#
# Genera un clip por frase en public/app-propia/voz/ y src/app-propia/voz-A.json con el tramo y el
# retraso (en cuadros) donde entra cada clip, más su duración medida. Necesita internet (edge-tts).
import asyncio, json, os, subprocess
import edge_tts

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CFG = json.load(open(os.path.join(RAIZ, "src", "presentacion", "voz-marca.json"), encoding="utf-8"))
SALIDA = os.path.join(RAIZ, "public", "app-propia", "voz")
os.makedirs(SALIDA, exist_ok=True)

# (tramo, retraso en cuadros dentro del tramo, texto)
GUION = [
    ("hook", 3, "Esta app no está en ninguna tienda."),
    ("pivote", 3, "Es el menú digital de un restaurante."),
    ("nodl", 3, "Y nadie descarga una app para pedir una pizza."),
    ("sinapp", 3, "Aquí no hace falta."),
    ("qr", 3, "Entran con un código QR."),
    ("goog", 3, "Te encuentran en Google."),
    ("link", 3, "O con un link en tus redes."),
    ("guarda", 3, "Y si les gusta, la guardan en su celular."),
    ("icono", 3, "Con tu logo. Tu nombre. Tu propia app."),
    ("pedido", 3, "Piden sin descargar nada."),
    ("pedido", 58, "Y el pedido cae directo en tu cocina."),
    ("domicilio", 3, "¿A domicilio? También, con mapa y seguimiento."),
    ("comision", 3, "Sin comisión por pedido."),
    ("cta", 12, "Tu restaurante merece su propia app."),
    ("cta", 92, "Crea tu menú gratis en distleogin punto com."),
]

def duracion(ruta):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", ruta], capture_output=True, text=True)
    return float(r.stdout.strip())

async def main():
    salida, n = [], {}
    for tramo, retraso, texto in GUION:
        n[tramo] = n.get(tramo, 0) + 1
        nombre = f"A-{tramo}-{n[tramo]}.mp3"
        ruta = os.path.join(SALIDA, nombre)
        await edge_tts.Communicate(texto, CFG["voice"], rate=CFG["rate"], pitch=CFG["pitch"]).save(ruta)
        # recorta el silencio del principio y del final (sin tocar las pausas del medio)
        tmp = ruta + ".tmp.mp3"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", ruta, "-af",
                        "silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse",
                        tmp], check=True)
        os.replace(tmp, ruta)
        d = duracion(ruta)
        salida.append({"tramo": tramo, "retraso": retraso, "archivo": nombre, "texto": texto, "dur": round(d, 2)})
        print(f"{tramo:10s} +{retraso:3d} cuadros  {d:4.2f} s  {texto}")
    json.dump(salida, open(os.path.join(RAIZ, "src", "app-propia", "voz-A.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

asyncio.run(main())
