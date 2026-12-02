import asyncio
import json
import math
import os
import random
import struct
import subprocess
import wave
import edge_tts

PROJ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
REMOTION_BIN = os.path.join(PROJ, "node_modules", ".bin", "remotion.cmd" if os.name == "nt" else "remotion")
AUDIO_DIR = os.path.join(PROJ, "public", "presentacion", "audio")
CLIPS_DIR = os.path.join(PROJ, "out", "tmp_clips_presentacion")
TIMELINE_PATH = os.path.join(PROJ, "src", "presentacion", "timeline.json")
VOICE_CFG_PATH = os.path.join(PROJ, "src", "presentacion", "voz-marca.json")

os.makedirs(AUDIO_DIR, exist_ok=True)
os.makedirs(CLIPS_DIR, exist_ok=True)
os.makedirs(os.path.dirname(TIMELINE_PATH), exist_ok=True)

with open(VOICE_CFG_PATH, "r", encoding="utf-8") as f:
    VOICE_CFG = json.load(f)

FPS = 30
SR = 44100
VOICE = VOICE_CFG["voice"]   # es-MX-DaliaNeural
RATE = VOICE_CFG["rate"]     # +10%
PITCH = VOICE_CFG["pitch"]   # +7Hz

# Guion v3: inicio rápido y visceral (~9.5s total en caos) + 1 solo pedido conectado (Mesa 4 · 2x Rincón Clásica · Q104)
# atravesando todo Leogin + PIN 4 dígitos + sin internet + datos propios + todos los tamaños de negocio.
BEATS = [
    {
        "id": "hook_pdf",
        "text": "¿Hora pico y tu restaurante vive regado en cuatro lados?",
        "pad_after": 0.14,
        "sfx": "chaos_pings",
    },
    {
        "id": "pain_chaos",
        "text": "Chats de WhatsApp, audios eternos y comandas en papel que se pierden.",
        "pad_after": 0.14,
        "sfx": "chaos_avalanche",
    },
    {
        "id": "pain_cash",
        "text": "¡Y al cerrar, la caja en cuaderno nunca cuadra!",
        "pad_after": 0.24,
        "sfx": "whoosh_turn",
    },
    {
        "id": "turn_leogin",
        "text": "¡Respira! Con Leogin, todo tu restaurante se conecta en minutos.",
        "pad_after": 0.20,
        "sfx": "reveal_chime",
    },
    {
        "id": "channels_menu",
        "text": "Tu carta QR con tus colores: piden en mesa, mostrador, o por WhatsApp e Instagram a domicilio.",
        "pad_after": 0.20,
        "sfx": "fan_pop",
    },
    {
        "id": "waiter_kitchen",
        "text": "Tu mesero entra con un PIN de cuatro números, toca, ¡y cocina lo ve e imprime al instante!",
        "pad_after": 0.22,
        "sfx": "printer_zip",
    },
    {
        "id": "control_offline",
        "text": "Ese cobro cuadra tu caja, descuenta inventario y ves tu ganancia en vivo... ¡incluso sin internet!",
        "pad_after": 0.22,
        "sfx": "pop_stack",
    },
    {
        "id": "loyalty_growth",
        "text": "Suma puntos de lealtad, cupones y reservas para que vuelvan más seguido, en uno o varios locales.",
        "pad_after": 0.22,
        "sfx": "fan_pop",
    },
    {
        "id": "zero_commission",
        "text": "Vendas por redes, mostrador o salón: mensualidad fija y cero por ciento de comisión.",
        "pad_after": 0.28,
        "sfx": "stamp_punch",
    },
    {
        "id": "closing_cta",
        "text": "Tu restaurante, bajo control. ¡Pruébalo catorce días gratis en distleogin punto com! Sin tarjeta.",
        "pad_after": 1.30,
        "sfx": "cta_check",
    },
]


def run_ffmpeg(args):
    cmd = [REMOTION_BIN, "ffmpeg", "-y", "-hide_banner", "-loglevel", "error"] + args
    subprocess.run(cmd, check=True)


def read_wav_mono(path):
    with wave.open(path, "rb") as w:
        n = w.getnframes()
        raw = w.readframes(n)
        samples = struct.unpack(f"<{n}h", raw)
        return [s / 32768.0 for s in samples]


def write_wav_stereo(path, left, right):
    n = min(len(left), len(right))
    buf = bytearray(n * 4)
    for i in range(n):
        l = max(-0.98, min(0.98, left[i]))
        r = max(-0.98, min(0.98, right[i]))
        struct.pack_into("<hh", buf, i * 4, int(l * 32767), int(r * 32767))
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(buf)


def trim_silence(samples, thresh=0.008, pad_s=0.035):
    start = 0
    end = len(samples)
    for i, s in enumerate(samples):
        if abs(s) > thresh:
            start = max(0, i - int(pad_s * SR))
            break
    for i in range(len(samples) - 1, -1, -1):
        if abs(samples[i]) > thresh:
            end = min(len(samples), i + int(pad_s * SR))
            break
    return samples[start:end], start / SR


async def generate_clips():
    results = []
    for idx, beat in enumerate(BEATS):
        mp3_path = os.path.join(CLIPS_DIR, f"{idx:02d}_{beat['id']}.mp3")
        wav_path = os.path.join(CLIPS_DIR, f"{idx:02d}_{beat['id']}.wav")
        comm = edge_tts.Communicate(
            beat["text"],
            VOICE,
            rate=RATE,
            pitch=PITCH,
            boundary="WordBoundary",
        )
        words = []
        with open(mp3_path, "wb") as f:
            async for chunk in comm.stream():
                if chunk["type"] == "audio":
                    f.write(chunk["data"])
                elif chunk["type"] == "WordBoundary":
                    words.append({
                        "text": chunk["text"],
                        "offset": chunk["offset"] / 10_000_000.0,
                        "duration": chunk["duration"] / 10_000_000.0,
                    })
        run_ffmpeg([
            "-i", mp3_path,
            "-ar", str(SR),
            "-ac", "1",
            wav_path,
        ])
        raw_samples = read_wav_mono(wav_path)
        # Ganancia limpia lineal sin distorsión tanh sobre las consonantes
        peak = max((abs(s) for s in raw_samples), default=1.0)
        if peak > 0.01:
            gain = min(1.65, 0.88 / peak)
            raw_samples = [s * gain for s in raw_samples]
        trimmed, trim_offset = trim_silence(raw_samples)
        adj_words = []
        for w in words:
            adj_words.append({
                "text": w["text"],
                "start": max(0.0, round(w["offset"] - trim_offset, 3)),
                "duration": round(w["duration"], 3),
            })
        results.append({
            "beat": beat,
            "samples": trimmed,
            "duration": len(trimmed) / SR,
            "words": adj_words,
        })
        print(f"Beat {idx:02d} [{beat['id']}]: {len(trimmed)/SR:.2f}s ({len(adj_words)} words)")
    return results


def add_note_rhodes(buf_l, buf_r, start_s, dur_s, freq, amp=0.06, pan=0.0):
    i0 = int(start_s * SR)
    n = int(dur_s * SR)
    gl = amp * (1.0 - max(0.0, pan))
    gr = amp * (1.0 + min(0.0, pan))
    for k in range(n):
        idx = i0 + k
        if idx >= len(buf_l):
            break
        t = k / SR
        env = (1.0 - math.exp(-t * 95.0)) * math.exp(-t * 2.4)
        if t > dur_s - 0.08:
            env *= max(0.0, (dur_s - t) / 0.08)
        sig = (
            math.sin(2 * math.pi * freq * t)
            + 0.22 * math.sin(2 * math.pi * freq * 2.0 * t) * math.exp(-t * 6.0)
            + 0.07 * math.sin(2 * math.pi * freq * 3.0 * t) * math.exp(-t * 14.0)
        ) * env
        buf_l[idx] += sig * gl
        buf_r[idx] += sig * gr


def add_bass(buf_l, buf_r, start_s, dur_s, freq, amp=0.085):
    i0 = int(start_s * SR)
    n = int(dur_s * SR)
    for k in range(n):
        idx = i0 + k
        if idx >= len(buf_l):
            break
        t = k / SR
        env = (1.0 - math.exp(-t * 120.0)) * math.exp(-t * 4.5)
        if t > dur_s - 0.04:
            env *= max(0.0, (dur_s - t) / 0.04)
        sig = (math.sin(2 * math.pi * freq * t) + 0.25 * math.sin(2 * math.pi * freq * 2 * t)) * env * amp
        buf_l[idx] += sig
        buf_r[idx] += sig


def add_kick(buf_l, buf_r, start_s, amp=0.14):
    i0 = int(start_s * SR)
    n = int(0.16 * SR)
    phase = 0.0
    for k in range(n):
        idx = i0 + k
        if idx >= len(buf_l):
            break
        t = k / SR
        f = 48.0 + 95.0 * math.exp(-t * 36.0)
        phase += 2 * math.pi * f / SR
        env = math.exp(-t * 20.0)
        sig = math.sin(phase) * env * amp
        buf_l[idx] += sig
        buf_r[idx] += sig


def add_snap(buf_l, buf_r, start_s, amp=0.055, rng=None):
    i0 = int(start_s * SR)
    n = int(0.065 * SR)
    for k in range(n):
        idx = i0 + k
        if idx >= len(buf_l):
            break
        t = k / SR
        env = math.exp(-t * 62.0)
        noise = (rng.random() * 2 - 1) if rng else 0.0
        tone = math.sin(2 * math.pi * 1650.0 * t) * 0.45 + math.sin(2 * math.pi * 2400.0 * t) * 0.25
        sig = (noise * 0.55 + tone) * env * amp
        buf_l[idx] += sig * 0.92
        buf_r[idx] += sig * 1.08


def add_hat(buf_l, buf_r, start_s, amp=0.022, rng=None):
    i0 = int(start_s * SR)
    n = int(0.032 * SR)
    prev = 0.0
    for k in range(n):
        idx = i0 + k
        if idx >= len(buf_l):
            break
        t = k / SR
        val = (rng.random() * 2 - 1) if rng else 0.0
        hp = val - prev
        prev = val
        sig = hp * math.exp(-t * 115.0) * amp
        buf_l[idx] += sig * 1.05
        buf_r[idx] += sig * 0.95


def add_sfx(buf_l, buf_r, start_s, kind, rng):
    if kind in ("chaos_pings", "chaos_avalanche"):
        pings = [
            (0.18, 980.0, -0.35),
            (0.55, 1180.0, 0.35),
            (0.95, 1320.0, -0.25),
            (1.40, 880.0, 0.30),
        ] if kind == "chaos_pings" else [
            (0.06, 1046.0, -0.4),
            (0.32, 1244.0, 0.4),
            (0.58, 987.0, -0.3),
            (0.88, 220.0, 0.0),
        ]
        for off, freq, pan in pings:
            j0 = int((start_s + off) * SR)
            n = int(0.11 * SR)
            gl = 0.08 * (1.0 - max(0.0, pan))
            gr = 0.08 * (1.0 + min(0.0, pan))
            for k in range(n):
                idx = j0 + k
                if idx >= len(buf_l):
                    break
                t = k / SR
                sig = (math.sin(2 * math.pi * freq * t) + 0.35 * math.sin(2 * math.pi * freq * 1.5 * t)) * math.exp(-t * 28.0)
                buf_l[idx] += sig * gl
                buf_r[idx] += sig * gr
    elif kind in ("whoosh_in", "whoosh_turn"):
        i0 = int(start_s * SR)
        dur = 0.26 if kind == "whoosh_in" else 0.34
        n = int(dur * SR)
        lp = 0.0
        for k in range(n):
            idx = i0 + k
            if idx >= len(buf_l):
                break
            u = k / n
            env = math.sin(math.pi * u) ** 1.6
            alpha = 0.03 + 0.16 * env
            lp += alpha * ((rng.random() * 2 - 1) - lp)
            sig = lp * env * (0.15 if kind == "whoosh_turn" else 0.10)
            buf_l[idx] += sig
            buf_r[idx] += sig
    elif kind in ("fan_pop", "pop_stack"):
        offsets = [0.0, 0.09, 0.18] if kind == "fan_pop" else [0.0, 0.12, 0.24]
        freqs = [520, 660, 820]
        for j, off in enumerate(offsets):
            j0 = int((start_s + off) * SR)
            n = int(0.09 * SR)
            f0 = freqs[min(j, len(freqs) - 1)]
            phase = 0.0
            for k in range(n):
                idx = j0 + k
                if idx >= len(buf_l):
                    break
                t = k / SR
                f = f0 * (1.0 + 0.35 * math.exp(-t * 45.0))
                phase += 2 * math.pi * f / SR
                sig = math.sin(phase) * math.exp(-t * 40.0) * 0.10
                buf_l[idx] += sig
                buf_r[idx] += sig
    elif kind == "reveal_chime":
        for j, f in enumerate([523.25, 659.25, 783.99, 1046.5]):
            add_note_rhodes(buf_l, buf_r, start_s + j * 0.05, 0.55, f, amp=0.065, pan=(j - 1.5) * 0.2)
    elif kind == "printer_zip":
        for c in range(10):
            j0 = int((start_s + 0.35 + c * 0.036) * SR)
            n = int(0.018 * SR)
            for k in range(n):
                idx = j0 + k
                if idx >= len(buf_l):
                    break
                t = k / SR
                sig = (rng.random() * 2 - 1) * math.exp(-t * 190.0) * 0.06
                buf_l[idx] += sig
                buf_r[idx] += sig
    elif kind == "stamp_punch":
        add_kick(buf_l, buf_r, start_s + 0.05, amp=0.16)
        add_note_rhodes(buf_l, buf_r, start_s + 0.06, 0.4, 440.0, amp=0.065)
    elif kind == "cta_check":
        add_note_rhodes(buf_l, buf_r, start_s + 0.02, 0.65, 587.33, amp=0.072)
        add_note_rhodes(buf_l, buf_r, start_s + 0.12, 0.85, 880.0, amp=0.082)


def synth_music(total_s, turn_s, cta_s):
    n = int(total_s * SR)
    ml = [0.0] * n
    mr = [0.0] * n
    rng = random.Random(502)

    bpm = 114.0
    beat_s = 60.0 / bpm
    bar_s = beat_s * 4

    chords = [
        ([174.61, 220.00, 261.63, 329.63], 87.31),
        ([196.00, 246.94, 293.66, 329.63], 98.00),
        ([164.81, 196.00, 246.94, 293.66], 82.41),
        ([220.00, 261.63, 329.63, 392.00], 110.00),
    ]

    bar = 0
    while bar * bar_s < total_s - 0.3:
        t0 = bar * bar_s
        notes, bass_f = chords[bar % len(chords)]
        is_hook = t0 < turn_s - 0.15
        is_cta = t0 >= cta_s - 0.15

        chord_amp = 0.032 if is_hook else (0.048 if not is_cta else 0.052)
        for j, freq in enumerate(notes):
            add_note_rhodes(ml, mr, t0 + j * 0.018, bar_s * 0.92, freq, amp=chord_amp, pan=(j - 1.5) * 0.22)
        if not is_hook:
            for j, freq in enumerate(notes[1:]):
                add_note_rhodes(ml, mr, t0 + beat_s * 2.5, beat_s * 1.1, freq * 2.0, amp=0.021, pan=(j - 1) * 0.25)

        add_bass(ml, mr, t0, beat_s * 1.4, bass_f, amp=0.072 if not is_hook else 0.052)
        if not is_cta:
            add_bass(ml, mr, t0 + beat_s * 2.0, beat_s * 0.9, bass_f * 1.5 if not is_hook else bass_f, amp=0.062 if not is_hook else 0.044)
            add_bass(ml, mr, t0 + beat_s * 3.5, beat_s * 0.45, bass_f * 1.122, amp=0.048)

        if not is_cta:
            add_kick(ml, mr, t0, amp=0.105 if not is_hook else 0.085)
            add_kick(ml, mr, t0 + beat_s * 2.0, amp=0.092 if not is_hook else 0.075)
            if not is_hook:
                add_kick(ml, mr, t0 + beat_s * 2.5, amp=0.072)
                add_snap(ml, mr, t0 + beat_s * 1.0, amp=0.052, rng=rng)
                add_snap(ml, mr, t0 + beat_s * 3.0, amp=0.052, rng=rng)
            for s in range(8):
                add_hat(ml, mr, t0 + s * (beat_s / 2.0), amp=0.019 if s % 2 == 0 else 0.012, rng=rng)
        else:
            add_kick(ml, mr, t0, amp=0.068)
            add_snap(ml, mr, t0 + beat_s * 2.0, amp=0.034, rng=rng)

        bar += 1

    fade_n = int(1.2 * SR)
    for k in range(fade_n):
        idx = n - fade_n + k
        if 0 <= idx < n:
            g = (1.0 - k / fade_n) ** 1.5
            ml[idx] *= g
            mr[idx] *= g
    return ml, mr


async def main():
    clips = await generate_clips()

    # Arranca en 0.12s (impacto inmediato desde el segundo cero)
    cursor_s = 0.12
    timeline_beats = []
    for c in clips:
        start_s = cursor_s
        speech_end_s = start_s + c["duration"]
        end_s = speech_end_s + c["beat"]["pad_after"]
        timeline_beats.append({
            "id": c["beat"]["id"],
            "text": c["beat"]["text"],
            "startSec": round(start_s, 3),
            "speechEndSec": round(speech_end_s, 3),
            "endSec": round(end_s, 3),
            "startFrame": int(round(start_s * FPS)),
            "speechEndFrame": int(round(speech_end_s * FPS)),
            "endFrame": int(round(end_s * FPS)),
            "sfx": c["beat"]["sfx"],
            "words": c["words"],
        })
        cursor_s = end_s

    total_s = cursor_s
    total_frames = int(math.ceil(total_s * FPS))
    turn_s = next(b["startSec"] for b in timeline_beats if b["id"] == "turn_leogin")
    cta_s = next(b["startSec"] for b in timeline_beats if b["id"] == "closing_cta")

    print(f"\nChaos block ends at: {turn_s:.2f}s | Total duration: {total_s:.2f}s ({total_frames} frames @ {FPS}fps)")

    ml, mr = synth_music(total_s, turn_s, cta_s)
    sfx_l = [0.0] * len(ml)
    sfx_r = [0.0] * len(mr)
    rng = random.Random(101)

    for b in timeline_beats:
        sfx_t = max(0.0, b["startSec"] - 0.04)
        add_sfx(sfx_l, sfx_r, sfx_t, b["sfx"], rng)
        if b["id"] == "closing_cta":
            add_sfx(sfx_l, sfx_r, min(total_s - 0.6, b["startSec"] + 2.5), "cta_check", rng)

    n = len(ml)
    voice_buf = [0.0] * n
    duck_env = [1.0] * n
    for c, b in zip(clips, timeline_beats):
        i0 = int(b["startSec"] * SR)
        for k, s in enumerate(c["samples"]):
            idx = i0 + k
            if idx < n:
                voice_buf[idx] += s * 0.94
        d_start = max(0, i0 - int(0.08 * SR))
        d_end = min(n, i0 + len(c["samples"]) + int(0.12 * SR))
        for idx in range(d_start, d_end):
            duck_env[idx] = 0.33

    smooth = 1.0
    alpha = 1.0 / (0.04 * SR)
    for i in range(n):
        smooth += (duck_env[i] - smooth) * alpha
        duck_env[i] = smooth

    vo_l = [0.0] * n
    vo_r = [0.0] * n
    nv_l = [0.0] * n
    nv_r = [0.0] * n
    # Mezcla limpia con limitador suave solo si supera 0.94 (preserva la voz pura sin distorsión)
    for i in range(n):
        vl = voice_buf[i] + ml[i] * duck_env[i] * 0.92 + sfx_l[i] * 0.68
        vr = voice_buf[i] + mr[i] * duck_env[i] * 0.92 + sfx_r[i] * 0.68
        nl = ml[i] * 1.15 + sfx_l[i] * 1.02
        nr = mr[i] * 1.15 + sfx_r[i] * 1.02
        vo_l[i] = max(-0.96, min(0.96, vl))
        vo_r[i] = max(-0.96, min(0.96, vr))
        nv_l[i] = max(-0.96, min(0.96, nl))
        nv_r[i] = max(-0.96, min(0.96, nr))

    vo_wav = os.path.join(AUDIO_DIR, "master_con_voz.wav")
    nv_wav = os.path.join(AUDIO_DIR, "master_sin_voz.wav")
    write_wav_stereo(vo_wav, vo_l, vo_r)
    write_wav_stereo(nv_wav, nv_l, nv_r)

    run_ffmpeg(["-i", vo_wav, "-b:a", "192k", os.path.join(AUDIO_DIR, "master_con_voz.mp3")])
    run_ffmpeg(["-i", nv_wav, "-b:a", "192k", os.path.join(AUDIO_DIR, "master_sin_voz.mp3")])

    out_json = {
        "fps": FPS,
        "voice": VOICE,
        "rate": RATE,
        "pitch": PITCH,
        "totalSec": round(total_s, 3),
        "totalFrames": total_frames,
        "beats": timeline_beats,
    }
    with open(TIMELINE_PATH, "w", encoding="utf-8") as f:
        json.dump(out_json, f, ensure_ascii=False, indent=2)
    print("Wrote v3 timeline & both audio masters successfully!")


if __name__ == "__main__":
    asyncio.run(main())
