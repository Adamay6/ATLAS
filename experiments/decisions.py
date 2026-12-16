import json
import time
from pathlib import Path

from behavior import fit
from compare import data
from simulation import pareto, simulate


def payload(d, n=10000):
    s = dict(
        rate=12,
        hours=4,
        travel=0,
        food=9,
        purchase=0,
        delay=0,
        lost=0,
        study=12,
        exam=0,
        variable=False,
    )
    return dict(
        n=n,
        seed=2741,
        ledger=d["ledger"],
        week=d["week"],
        obs=d["observations"],
        scenarios=[
            s,
            dict(s, hours=6, rate=14),
            dict(s, hours=20, delay=20, purchase=2600, lost=10, exam=50),
        ],
    )


if __name__ == "__main__":
    d = data()
    start = time.perf_counter()
    b = fit(
        dict(
            asof="2026-12-16",
            obs=d["observations"],
            task=dict(date="2026-12-17", group="Université", hour=10, estimate=90),
        )
    )
    seconds = time.perf_counter() - start
    p = payload(d)
    m = simulate(p)
    repeat = simulate(p)
    assert m["results"] == repeat["results"]
    for r in m["results"]:
        for k in ("edges", "hist", "fan"):
            del r[k]
    front = pareto(p)
    points = front.pop("front")
    front["count"] = len(points)
    front["sample"] = points[len(points) // 2]
    base = json.loads(Path("experiments/results.json").read_text(encoding="utf-8"))["finance"]
    flagged = {r["day"] for r in base["unusual"]}
    from datetime import date

    labels = {
        (date.fromisoformat(r["date"]) - date.fromisoformat(d["ledger"]["start"])).days
        for r in d["annotations"]
    }
    labels = {i for i in labels if i >= len(d["ledger"]["daily"]) - 30}
    stats = dict(flagged=len(flagged), injected=len(labels), hits=len(flagged & labels))
    summary = dict(behavior=b, seconds=seconds, monte=m, pareto=front, anomalies=stats)
    print(summary)
    Path("experiments/decisions.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8"
    )
