"""Boucle Windows synthétique reproductible. Aucune entrée ou sortie audio matérielle."""

import asyncio
import base64
import io
import json
import re
import sys
import wave
from statistics import median
from time import perf_counter

from voice import RATE, status, synthesize, transcribe

TEST = (
    "Comment se présente ma semaine ?",
    "Est-ce que je peux accepter ce nouveau travail ?",
    "Que se passerait-il si je déménageais ?",
    "Pourquoi je n'arrive pas à respecter mes objectifs ?",
    "Trouve-moi une meilleure organisation pour demain.",
    "Que puis-je améliorer dans ma situation actuelle ?",
    "Combien pourrais-je économiser dans six mois ?",
    "Compare ces deux opportunités professionnelles.",
)


def peak_mb():
    if sys.platform != "win32":
        return None
    import ctypes as c

    class Counters(c.Structure):
        _fields_ = [
            ("size", c.c_uint32),
            ("faults", c.c_uint32),
            ("peak", c.c_size_t),
            ("other", c.c_size_t * 7),
        ]

    data = Counters()
    data.size = c.sizeof(data)
    if c.windll.psapi.GetProcessMemoryInfo(c.c_void_p(-1), c.byref(data), data.size):
        return round(data.peak / 2**20, 1)


def words(text):
    return re.findall(r"\w+", text.lower())


def edits(ref, hyp):
    costs = list(range(len(hyp) + 1))
    for i, a in enumerate(ref, start=1):
        row = [i]
        for j, b in enumerate(hyp, start=1):
            row.append(min(row[-1] + 1, costs[j] + 1, costs[j - 1] + (a != b)))
        costs = row
    return costs[-1]


def sample(text, voice):
    audio = asyncio.run(synthesize({"text": text, "voice": voice}))
    with wave.open(io.BytesIO(base64.b64decode(audio["wav"]))) as f:
        if (f.getframerate(), f.getnchannels(), f.getsampwidth()) != (RATE, 1, 2):
            raise ValueError("Le banc attend une voix Windows PCM mono 16 kHz, 16 bits.")
        pcm = f.readframes(f.getnframes())
        return {"rate": RATE, "pcm": base64.b64encode(pcm).decode("ascii")}, len(pcm) / (RATE * 2)


def main():
    voices = status()["voices"]
    if not voices or not status()["available"]:
        raise SystemExit("Installer une voix française Windows, les dépendances vocales et Vosk FR.")
    voice = sys.argv[1] if len(sys.argv) > 1 else voices[0]
    tts, asr, seconds, errors = [], [], 0.0, 0
    for ref in TEST:
        start = perf_counter()
        data, duration = sample(ref, voice)
        middle = perf_counter()
        result = transcribe(data)["text"]
        finish = perf_counter()
        seconds += duration
        tts.append(round((middle - start) * 1000))
        asr.append(round((finish - middle) * 1000))
        distance = edits(words(ref), words(result))
        errors += distance
        print(json.dumps(dict(ref=ref, hyp=result, errors=distance), ensure_ascii=False))
    count = sum(len(words(s)) for s in TEST)
    print(
        json.dumps(
            dict(
                voice=voice,
                seconds=round(seconds, 2),
                words=count,
                errors=errors,
                wer=round(errors / count, 4),
                tts_ms=tts,
                asr_ms=asr,
                median_tts_ms=median(tts),
                median_asr_ms=median(asr),
                asr_real_time_factor=round(sum(asr) / (seconds * 1000), 3),
                peak_working_set_mib=peak_mb(),
            )
        )
    )


if __name__ == "__main__":
    main()
