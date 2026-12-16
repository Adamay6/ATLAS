"""Exécuter depuis la racine du projet. Aucun accès à IndexedDB."""

import json
import platform
import statistics
import subprocess
import sys
from pathlib import Path
from time import perf_counter

sys.path.insert(0, str(Path("ml").resolve()))
from finance import finance
from schedule import solve


def validate(x, blocks):
    tasks = {t["id"]: t for t in x["tasks"]}
    seq = sorted(blocks, key=lambda b: b["start"])
    waits = 0
    preference = 0
    late = 0
    day = [0] * 7
    done = {}
    violations = []
    for i, b in enumerate(seq):
        s = b["start"]
        e = s + b["duration"]
        matches = [a for a, z in x["slots"] if a <= s and e <= z]
        if not matches or not 1 <= b["duration"] <= x["chunk"]:
            violations.append("window")
        if i and seq[i - 1]["start"] + seq[i - 1]["duration"] + x["pause"] > s:
            violations.append("pause")
        day[s // 1440] += b["duration"]
        waits += s - max(matches, default=s)
        preference += abs(s % 1440 - x["preferred"])
        for dep in tasks[b["id"]]["parents"]:
            if dep not in done or done[dep] + x["pause"] > s:
                violations.append("order")
        total = sum(v["duration"] for v in seq[: i + 1] if v["id"] == b["id"])
        if total > tasks[b["id"]]["duration"]:
            violations.append("excess")
        if total == tasks[b["id"]]["duration"]:
            done[b["id"]] = e
            delay = max(0, e - tasks[b["id"]]["due"])
            late += delay
            if delay and tasks[b["id"]]["hard"]:
                violations.append("hard")
    for t in tasks.values():
        if t["hard"] and t["id"] not in done:
            violations.append("missing")
    value = (
        120000 * sum(tasks[k]["priority"] for k in done)
        - 4 * late
        - 900 * len(blocks)
        - waits
        - preference
        - 3 * max(day)
    )
    return dict(
        n=len(done),
        delay=late,
        valid=int(not violations),
        blocks=len(blocks),
        objective=value,
        splits=len(blocks) - len(set(b["id"] for b in seq)),
        violations=violations,
    )


def data():
    return json.loads(
        subprocess.check_output(["node", "--experimental-strip-types", "experiments/cases.mjs"])
    )


def run():
    case = data()
    start = perf_counter()
    report = finance(case["ledger"])
    elapsed = perf_counter() - start
    for m in report["models"]:
        del m["state"]
    out = dict(
        python=platform.python_version(),
        cpu=platform.processor(),
        financeSec=elapsed,
        finance=report,
        plans=[],
    )
    for item in case["cases"]:
        x = item["input"]
        res = solve(x, 0.65)
        a = validate(x, item["blocks"])
        b = validate(x, res["blocks"])
        if res["objective"] is not None:
            # CP-SAT peut garder du jeu sur les auxiliaires d'un incumbent non optimal.
            b["solverValue"] = res["objective"]
            b["slack"] = b["objective"] - res["objective"]
            assert b["slack"] >= -0.1 and (res["status"] != "OPTIMAL" or b["slack"] < 0.1), (b, res)
            assert b["valid"]
        a.update(ms=item["ms"])
        b.update(ms=res["ms"], status=res["status"])
        out["plans"].append(dict(tasks=len(x["tasks"]), v1=a, v2=b))
    for k in ("v1", "v2"):
        avg = {
            col: statistics.mean(row[k][col] for row in out["plans"])
            for col in ["n", "delay", "valid", "blocks", "splits", "objective", "ms"]
        }
        out[k] = avg
        print(k, avg)
    Path("experiments/results.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8"
    )


if __name__ == "__main__":
    run()
