"""Un processus par opération, entrées et sorties JSON sur tubes privés."""

import json
import sys
from importlib.util import find_spec


def run(op, data):
    if op in ("voice_status", "transcribe", "synthesize"):
        from voice import status, synthesize, transcribe

        if op == "voice_status":
            return status()
        if op == "transcribe":
            return transcribe(data)
        import asyncio

        return asyncio.run(synthesize(data))
    if op == "status":
        from pathlib import Path

        ready = all(
            find_spec(module)
            for module in (
                "numpy",
                "sklearn",
                "ortools",
                "tokenizers",
                "onnxruntime",
                "pydantic",
                "pypdf",
            )
        )
        return dict(
            online=ready,
            schema=2,
            encoders=[
                k
                for k in ("e5", "minilm")
                if (Path(__file__).parent / "weights" / k / "model.onnx").is_file()
            ],
        )
    if op in ("semantic", "pdf"):
        from language import pdf, semantic

        return (semantic if op == "semantic" else pdf)(data)
    if op in ("train", "predict"):
        from finance import finance

        return finance(data, op == "train")
    if op == "schedule":
        from schedule import solve

        return solve(data)
    if op in ("simulate", "pareto"):
        from simulation import pareto, simulate

        return (simulate if op == "simulate" else pareto)(data)
    if op == "behavior":
        from behavior import fit

        return fit(data)
    raise ValueError()


if __name__ == "__main__":
    try:
        envelope = json.load(sys.stdin)
        if envelope["mode"] not in ("demo", "perso") or envelope["schema"] != 2:
            raise ValueError()
        result = run(sys.argv[1], envelope["data"])
        print(json.dumps(result, allow_nan=False))
    except Exception as exc:
        # Pas de trace contenant les entrées, même en cas d'erreur de validation.
        print(
            json.dumps(
                {
                    "error": "Calcul interrompu. Vérifie les données ou l’installation locale.",
                    "code": type(exc).__name__,
                }
            )
        )
