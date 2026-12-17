"""Contrats locaux. Les tests de bout en bout utilisent uniquement une voix de synthèse."""

import base64
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path("ml").resolve()))

import voice
from voice_bench import TEST, edits, sample, words
from voice_install import install
from worker import run


class VoiceTests(unittest.TestCase):
    def test_bad_pcm_rejected_before_decoder(self):
        for pcm in ("", "!!", "AAAA", "AAAA" * 1401, "AAAA" * 250000):
            with self.subTest(length=len(pcm)), self.assertRaises(ValueError):
                run("transcribe", {"rate": 16000, "pcm": pcm})
        with self.assertRaises(ValueError):
            voice.pcm_bytes({"rate": 8000, "pcm": "AAAA" * 4000})
        full = bytes(voice.MAX_BYTES)
        self.assertEqual(voice.pcm_bytes({"rate": 16000, "pcm": base64.b64encode(full).decode()}), full)

    def test_synthesis_rejects_unknown_voice_or_oversized_input(self):
        with patch("voice.windows_voices", return_value={"fr": object()}):
            for name, text in (("x", "Bonjour"), ("fr", " "), ("fr", "x" * 321)):
                with self.assertRaises(ValueError):
                    run("synthesize", {"voice": name, "text": text})

    def test_missing_model_never_downloads(self):
        with TemporaryDirectory() as temp, patch("voice.MODEL", Path(temp)):
            with patch("urllib.request.urlopen", side_effect=AssertionError):
                self.assertFalse(run("voice_status", {})["available"])
                with self.assertRaises(FileNotFoundError):
                    run("transcribe", {"rate": 16000, "pcm": "AAAA" * 4000})

    def test_install_rejects_untrusted_bytes(self):
        with TemporaryDirectory() as temp:
            path = Path(temp, "invalid.zip")
            path.write_bytes(b"invalid")
            folder = Path(temp, "model")
            with patch("voice_install.MODEL", folder), self.assertRaises(ValueError):
                install(path)
            self.assertFalse(folder.exists())

    def test_edit_distance(self):
        self.assertEqual(edits(words("Puis-je ?"), words("puis je")), 0)
        self.assertEqual(edits(words("a b c"), words("a x d c")), 2)

    @unittest.skipUnless(voice.status()["available"], "Vosk FR facultatif absent")
    def test_silence(self):
        data = {"rate": 16000, "pcm": base64.b64encode(bytes(32000)).decode()}
        self.assertEqual(run("transcribe", data), {"text": ""})

    @unittest.skipUnless(
        voice.status()["available"] and "Microsoft Julie" in voice.windows_voices(),
        "Test local avec Vosk et la voix française Microsoft Julie",
    )
    def test_roundtrip(self):
        data, duration = sample(TEST[0], "Microsoft Julie")
        self.assertGreater(duration, 0)
        decoded = run("transcribe", data)["text"]
        self.assertIn("semaine", decoded)
        self.assertLessEqual(edits(words(TEST[0]), words(decoded)), 2)


if __name__ == "__main__":
    unittest.main()
