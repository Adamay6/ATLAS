"""Chronométrage et mémoire du pipeline financier. Jeu synthétique V2 uniquement."""

import gc
import json
import os
import platform
import statistics
import subprocess
import sys
import tracemalloc
from pathlib import Path
from time import perf_counter

for key in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[key] = "1"
sys.path.insert(0, str(Path("ml").resolve()))

import numpy as np
import sklearn
from finance import finance


def timings(payload, training, n):
    elapsed = []
    for _ in range(n):
        begin = perf_counter()
        report = finance(payload, training)
        elapsed.append((perf_counter() - begin) * 1000)
    stats = dict(
        runs=n,
        medianMs=round(statistics.median(elapsed), 2),
        p95Ms=round(float(np.quantile(elapsed, 0.95, method="higher")), 2),
    )
    return stats, report


def run():
    cases = json.loads(
        subprocess.check_output(["node", "--experimental-strip-types", "experiments/cases.mjs"])
    )
    ledger = cases["ledger"]
    # Un appel d'échauffement dans le même processus, hors lancement de Python.
    initial = finance(ledger)
    train, report = timings(ledger, True, 5)
    replay = dict(ledger, models=report["models"])
    finance(replay, False)
    predict, _ = timings(replay, False, 20)
    gc.collect()
    tracemalloc.start()
    finance(ledger)
    _, peak = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    metrics = []
    for m, old in zip(report["models"], initial["models"]):
        score = m["scores"][m["best"]]
        assert m["diagnostics"] == old["diagnostics"]
        assert m["best"] == old["best"]
        metrics.append(
            dict(
                horizon=m["h"],
                best=m["best"],
                stateBytes=m["stateBytes"],
                validation=score["validation"],
                test=score["test"],
                diagnostics=m["diagnostics"],
                segments=score["segments"],
            )
        )
    result = dict(
        python=platform.python_version(),
        system=platform.system(),
        machine=platform.machine(),
        numpy=np.__version__,
        sklearn=sklearn.__version__,
        seed=report["seed"],
        days=report["days"],
        synthetic=True,
        version=report["version"],
        train=train,
        predict=predict,
        tracedPeakBytes=peak,
        matrixBytes=report["matrixBytes"],
        models=metrics,
    )
    Path("experiments/lab_profile.json").write_text(
        json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8"
    )
    print(train, predict, peak, report["matrixBytes"])
    for m in metrics:
        print(m["horizon"], m["best"], m["test"]["mae"], m["stateBytes"])


if __name__ == "__main__":
    run()
