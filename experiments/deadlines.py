import json
import statistics
from pathlib import Path

from compare import data, solve, validate

comparisons = []
for case in data()["cases"]:
    x = case["input"]
    x["strictDates"] = True
    r = solve(x, 0.65)
    a = validate(x, r["blocks"])
    assert a["delay"] == 0 and a["valid"]
    a.update(status=r["status"], ms=r["ms"])
    comparisons.append(a)
avg = {
    key: statistics.mean(r[key] for r in comparisons)
    for key in ["n", "delay", "valid", "blocks", "splits", "objective", "ms"]
}
print(avg)
Path("experiments/deadlines.json").write_text(
    json.dumps(dict(mean=avg, cases=comparisons), indent=2), encoding="utf-8"
)
