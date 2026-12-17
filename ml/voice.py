"""Dictée Vosk locale et lecture WinRT. Aucun chargement de poids par nom ou par langue."""

import base64
import hashlib
import json
import sys
from importlib.util import find_spec
from pathlib import Path

MODEL = Path(__file__).resolve().parent / "weights" / "vosk-model-small-fr-0.22"
FILES = (
    "README",
    "am/final.mdl",
    "conf/mfcc.conf",
    "conf/model.conf",
    "graph/Gr.fst",
    "graph/HCLr.fst",
    "graph/disambig_tid.int",
    "graph/phones/word_boundary.int",
    "ivector/final.dubm",
    "ivector/final.ie",
    "ivector/final.mat",
    "ivector/global_cmvn.stats",
    "ivector/online_cmvn.conf",
    "ivector/splice.conf",
)
SHA256 = "7d33b8264cfbbebb0002cf23c57826b3aaff141d60387de3d42ddd07e094d23c"
RATE = 16000
MAX_BYTES = 20 * RATE * 2


def verified(folder):
    digest = hashlib.sha256()
    for name in FILES:
        with (folder / name).open("rb") as f:
            while chunk := f.read(1024 * 256):
                digest.update(chunk)
    return digest.hexdigest() == SHA256


def windows_voices():
    if sys.platform != "win32":
        return {}
    try:
        from winrt.windows.media.speechsynthesis import SpeechSynthesizer

        return {
            v.display_name: v
            for v in SpeechSynthesizer.all_voices
            if v.language.lower().split("-")[0] == "fr"
        }
    except (ImportError, OSError, RuntimeError):
        return {}


def status():
    return {
        "available": find_spec("vosk") is not None
        and all((MODEL / name).is_file() for name in FILES),
        "voices": list(windows_voices()),
    }


def pcm_bytes(data):
    audio = data.get("pcm")
    if (
        data.get("rate") != RATE
        or not isinstance(audio, str)
        or len(audio) > 4 * ((MAX_BYTES + 2) // 3)
    ):
        raise ValueError()
    pcm = base64.b64decode(audio, validate=True)
    if len(pcm) % 2 or not (RATE // 2 <= len(pcm) <= MAX_BYTES):
        raise ValueError()
    return pcm


def transcribe(data):
    pcm = pcm_bytes(data)
    if not verified(MODEL):
        raise ValueError()
    from vosk import KaldiRecognizer, Model, SetLogLevel

    SetLogLevel(-1)
    recognizer = KaldiRecognizer(Model(model_path=str(MODEL)), RATE)
    segments = []
    for pos in range(0, len(pcm), 8000):
        if recognizer.AcceptWaveform(pcm[pos : pos + 8000]):
            segments.append(json.loads(recognizer.Result())["text"])
    segments.append(json.loads(recognizer.FinalResult())["text"])
    return {"text": " ".join(filter(None, segments)).strip()}


async def synthesize(data):
    text = data.get("text")
    voice = windows_voices().get(data.get("voice"))
    if not voice or not isinstance(text, str) or not text.strip() or len(text) > 320:
        raise ValueError()
    from winrt.windows.media.speechsynthesis import SpeechSynthesizer
    from winrt.windows.storage.streams import DataReader

    # L'entrée est du texte brut, jamais du SSML ni une URL.
    with SpeechSynthesizer() as engine:
        engine.voice = voice
        with await engine.synthesize_text_to_stream_async(text) as stream:
            if not (44 < stream.size < 5_000_000):
                raise ValueError()
            with DataReader(stream) as reader:
                count = await reader.load_async(stream.size)
                audio = bytearray(count)
                reader.read_bytes(audio)
    return {"wav": base64.b64encode(audio).decode("ascii")}
