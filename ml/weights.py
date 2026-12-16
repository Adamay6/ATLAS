"""Téléchargement explicite et vérifié. Ce module n'est jamais appelé par le serveur."""

import hashlib
import shutil
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "weights"
SPECS = {
    "e5": (
        "intfloat/multilingual-e5-small",
        "614241f622f53c4eeff9890bdc4f31cfecc418b3",
        "model_qint8_avx512_vnni.onnx",
        "dd476dd0c2514e9b9be83aeb3853fac0763e0bdf4a71645407587d77c48a2d88",
        "0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39",
    ),
    "minilm": (
        "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
        "e8f8c211226b894fcb81acc59f3b34ba3efd5f42",
        "model_quint8_avx2.onnx",
        "98a01d88b7de996cdea58c32ca71208c09968d143798814b2ea09d3439dc334f",
        "2c3387be76557bd40970cec13153b3bbf80407865484b209e655e5e4729076b8",
    ),
}


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def install(name):
    repo, rev, file, model_hash, vocab_hash = SPECS[name]
    folder = ROOT / name
    folder.mkdir(exist_ok=True, parents=True)
    for dest, key, expected in [
        ("tokenizer.json", "tokenizer.json", vocab_hash),
        ("model.onnx", "onnx/" + file, model_hash),
    ]:
        path = folder / dest
        if path.exists() and digest(path) == expected:
            continue
        temp = path.with_suffix(".part")
        print(name, key, flush=True)
        request = urllib.request.Request(
            f"https://huggingface.co/{repo}/resolve/{rev}/{key}?download=true"
        )
        with urllib.request.urlopen(request, timeout=100) as response, temp.open("wb") as stream:
            shutil.copyfileobj(response, stream)
        if digest(temp) != expected:
            raise ValueError("Empreinte SHA-256 incorrecte")
        temp.replace(path)
        print("SHA-256 OK", expected, flush=True)


if __name__ == "__main__":
    for key in sys.argv[1:]:
        install(key)
