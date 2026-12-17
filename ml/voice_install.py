"""Installation explicite et vérifiée du modèle français. Jamais importé par le serveur."""

import hashlib
import sys
import urllib.request
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from voice import FILES, MODEL, verified

ARCHIVE_SHA256 = "cabf6180e177eb9b3a9a9d43a437bd5e549f3a7d09525e5d69a3fed787be12ad"
URL = f"https://alphacephei.com/vosk/models/{MODEL.name}.zip"


def install(archive=None):
    if MODEL.exists():
        if not verified(MODEL):
            raise ValueError("Le dossier existe déjà et son empreinte est incorrecte.")
        return
    MODEL.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=MODEL.parent) as temp:
        if archive is None:
            archive = Path(temp, "fr.zip")
            with urllib.request.urlopen(URL, timeout=100) as response, archive.open("wb") as out:
                while chunk := response.read(1024 * 256):
                    out.write(chunk)
                    if out.tell() > 50_000_000:
                        raise ValueError("Taille inattendue.")
        with archive.open("rb") as source:
            if hashlib.file_digest(source, "sha256").hexdigest() != ARCHIVE_SHA256:
                raise ValueError("Empreinte SHA-256 incorrecte.")
            source.seek(0)
            folder = Path(temp, MODEL.name)
            with ZipFile(source) as bundle:
                for name in FILES:
                    dest = folder / name
                    dest.parent.mkdir(exist_ok=True, parents=True)
                    dest.write_bytes(bundle.read(f"{MODEL.name}/{name}"))
        if not verified(folder):
            raise ValueError("Contenu du modèle invalide.")
        folder.rename(MODEL)


if __name__ == "__main__":
    install(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
    print("Vosk français installé et vérifié.")
