"""Exécution locale, aucune résolution réseau par un SDK de modèles."""

import base64
import io
from time import perf_counter

import numpy as np
from pydantic import BaseModel, Field
from weights import ROOT, SPECS, digest


class Semantic(BaseModel):
    lines: list[str] = Field(min_length=2, max_length=80)


def available():
    return [
        k for k in SPECS if all((ROOT / k / f).is_file() for f in ("model.onnx", "tokenizer.json"))
    ]


class Encoder:
    def __init__(self, key):
        import onnxruntime as rt
        from tokenizers import Tokenizer

        directory = ROOT / key
        for file, expected in zip(("model.onnx", "tokenizer.json"), SPECS[key][3:]):
            if digest(directory / file) != expected:
                raise ValueError("Empreinte invalide")
        self.key = key
        self.tok = Tokenizer.from_file(str(directory / "tokenizer.json"))
        self.tok.enable_truncation(max_length=128 if key == "minilm" else 512)
        self.tok.enable_padding(pad_id=self.tok.token_to_id("<pad>") or 0)
        opts = rt.SessionOptions()
        opts.intra_op_num_threads = 2
        opts.inter_op_num_threads = 1
        self.net = rt.InferenceSession(
            str(directory / "model.onnx"), sess_options=opts, providers=["CPUExecutionProvider"]
        )

    def encode(self, texts):
        out = []
        prefix = "query: " if self.key == "e5" else ""
        for pos in range(0, len(texts), 8):
            tokens = self.tok.encode_batch([prefix + s[:6000] for s in texts[pos : pos + 8]])
            features = {
                k: np.array([getattr(t, v) for t in tokens], dtype=np.int64)
                for k, v in [
                    ("input_ids", "ids"),
                    ("attention_mask", "attention_mask"),
                    ("token_type_ids", "type_ids"),
                ]
            }
            hidden = self.net.run(None, {p.name: features[p.name] for p in self.net.get_inputs()})[
                0
            ]
            mask = features["attention_mask"][:, :, None]
            vectors = (hidden * mask).sum(axis=1) / np.maximum(1, mask.sum(axis=1))
            out.extend(vectors / np.maximum(np.linalg.norm(vectors, axis=1, keepdims=True), 1e-10))
        return np.array(out)


def semantic(body):
    data = Semantic.model_validate(body)
    start = perf_counter()
    keys = available()
    if not keys:
        return {"error": "Active un modèle local avec le script d’installation."}
    model = Encoder("minilm" if "minilm" in keys else keys[0])
    ready = perf_counter()
    z = model.encode(data.lines)
    return dict(
        model=model.key,
        revision=SPECS[model.key][1],
        matrix=np.round(z @ z.T, 5).tolist(),
        loadMs=round((ready - start) * 1000, 1),
        inferMs=round((perf_counter() - ready) * 1000, 1),
    )


def pdf(body):
    from pypdf import PdfReader

    file = base64.b64decode(body["data"], validate=True)
    if len(file) > 5242880 or not file.startswith(b"%PDF"):
        raise ValueError("PDF invalide")
    doc = PdfReader(io.BytesIO(file), strict=False)
    if doc.is_encrypted or len(doc.pages) > 20:
        raise ValueError("Document protégé ou trop long")
    text = "\n".join((page.extract_text() or "")[:12000] for page in doc.pages)[:50000]
    if not text.strip():
        return {"error": "Aucun texte lisible. Pour un CV scanné, colle une transcription."}
    return {"text": text}
