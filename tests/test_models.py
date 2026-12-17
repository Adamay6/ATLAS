"""Tests indépendants de tout compte Windows. Lancer depuis la racine."""

import json
import sys
import unittest
from copy import deepcopy
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path("experiments").resolve()))
sys.path.insert(0, str(Path("ml").resolve()))
import numpy as np
from behavior import fit
from compare import validate
from decisions import data, payload
from finance import feature_rows, finance, interval, metric, origins, segment_errors, v1
from language import available, pdf, semantic
from pydantic import ValidationError
from schedule import solve
from simulation import pareto, simulate
from worker import run


class Pipelines(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = data()
        cls.l = cls.d["ledger"]
        cls.r = finance(cls.l)
        cls.p = payload(cls.d, 500)

    def test_features_use_only_past(self):
        a = np.array(self.l["daily"])
        f = feature_rows(date(2024, 1, 1), a, 9)
        a[300:] = 9999
        g = feature_rows(date(2024, 1, 1), a, 9)
        np.testing.assert_array_equal(f[:271], g[:271])
        self.assertNotEqual(f[271, 0, 9], g[271, 0, 9])

    def test_split_and_intervals(self):
        for h in (7, 30, 90):
            val, test = origins(548, h)
            self.assertLessEqual(max(val) + h, min(test))
            self.assertEqual(max(test) + h, 548)
        points = [dict(origin=i, estimate=10, actual=12) for i in range(9)]
        self.assertIsNone(interval(points, 10, 7))
        self.assertEqual(interval(points, 11, 7), 2)
        self.assertIsNone(metric([dict(actual=0, estimate=5, low=None, high=None)])["wape"])

    def test_holdout_mutation_cannot_change_selection(self):
        p = deepcopy(self.l)
        for day in p["daily"][-27:]:
            day[0] += 500
        first = self.r["models"][0]
        changed = finance(p)["models"][0]
        self.assertEqual(first["best"], changed["best"])
        self.assertEqual(first["diagnostics"], changed["diagnostics"])
        for name, s in first["scores"].items():
            self.assertEqual(s["validation"], changed["scores"][name]["validation"])
            self.assertEqual(
                s["segments"]["validation"], changed["scores"][name]["segments"]["validation"]
            )
            self.assertEqual(
                s["points"][-4]["estimate"], changed["scores"][name]["points"][-4]["estimate"]
            )

    def test_fixed_cutoff_curve_and_ablation(self):
        self.assertGreater(self.r["matrixBytes"], np.asarray(self.l["daily"]).nbytes)
        for model in self.r["models"]:
            h = model["h"]
            valid, test = origins(len(self.l["daily"]), h)
            diag = model["diagnostics"]
            self.assertEqual(diag["cutoff"], valid[0])
            self.assertEqual(diag["n"], len(valid))
            self.assertLessEqual(max(valid) + h, min(test))
            sizes = [item["origins"] for item in diag["curve"]]
            self.assertEqual(sizes, sorted(set(sizes)))
            self.assertEqual(len(sizes), 4)
            self.assertEqual(sizes[-1], len(range(30, valid[0] - h + 1, 2)))
            self.assertEqual(len(diag["ablation"]), 4)
            full = diag["curve"][-1]
            for entry in diag["ablation"]:
                self.assertAlmostEqual(entry["delta"], entry["mae"] - full["validation"])
            self.assertEqual(
                model["stateBytes"], len(json.dumps(model["state"], separators=(",", ":")).encode())
            )

    def test_segments_do_not_mix_validation_and_test(self):
        expected = [dict(n=2, mae=2, bias=-1), dict(n=2, mae=3, bias=3)]
        self.assertEqual(segment_errors([[1, 1], [-3, 5]]), expected)
        for model in self.r["models"]:
            for score in model["scores"].values():
                for split in ("validation", "test"):
                    values = score["segments"][split]
                    self.assertEqual(len(values), len(self.l["categories"]))
                    self.assertTrue(all(v["n"] == score[split]["n"] for v in values))
                    errors = [
                        p["estimate"] - p["actual"] for p in score["points"] if p["split"] == split
                    ]
                    self.assertAlmostEqual(sum(v["bias"] for v in values), np.mean(errors))

    def test_v2_models_without_diagnostics_remain_usable(self):
        old = deepcopy(self.r["models"])
        for model in old:
            del model["diagnostics"], model["stateBytes"]
            for score in model["scores"].values():
                del score["segments"]
        replay = finance(dict(self.l, models=old), False)
        for first, restored in zip(self.r["models"], replay["models"]):
            self.assertAlmostEqual(first["balance"], restored["balance"])
            self.assertNotIn("diagnostics", restored)

    def test_inference_roundtrip_and_committed_cash(self):
        p = deepcopy(self.l)
        p["models"] = json.loads(json.dumps(self.r["models"], allow_nan=False))
        p["future"][0][-1] += 200
        p["future"][0][1] += 40
        result = finance(p, False)
        for x, y in zip(result["models"], self.r["models"]):
            self.assertAlmostEqual(x["balance"], y["balance"] + 160)
            self.assertAlmostEqual(sum(x["categories"]), x["amount"])

    def test_cold_start(self):
        p = dict(self.l, daily=[[0.0] * 20])
        for r in finance(p)["models"]:
            self.assertFalse(r["eligible"])
            self.assertIsNone(r["diagnostics"])
            self.assertIsNone(r["scores"]["V1"]["segments"])
            self.assertIsNone(r["risk"])
            self.assertIsNone(r["low"])
        with self.assertRaises(ValidationError):
            finance(dict(p, daily=[[-1.0] * 20]))
        self.assertIn("error", simulate(dict(self.p, ledger=p)))

    def test_baseline(self):
        a = np.array(self.l["daily"])
        for h, expected in zip([7, 30, 90], self.d["v1"]):
            f = np.array(self.l["future"][:h]).sum(0)
            x = v1(a, 9, h, 9)
            x[0] = max(0, x[0] - f[0])
            self.assertLess(abs(self.l["cash"] + f[-1] - f[:-1].sum() - x.sum() - expected), 0.006)

    def test_solver(self):
        x = deepcopy(self.d["cases"][0]["input"])
        for t in x["tasks"]:
            t.update(hard=True, due=550)
        self.assertEqual(solve(x)["status"], "INFEASIBLE")
        x["tasks"] = x["tasks"][:2]
        for t in x["tasks"]:
            t.update(hard=True, due=1440, parents=[], duration=30)
        x["slots"] = [[600, 675]]
        x["tasks"][1]["parents"] = [x["tasks"][0]["id"]]
        r = solve(x)
        self.assertEqual(r["status"], "OPTIMAL")
        self.assertTrue(validate(x, r["blocks"])["valid"])
        x["slots"] = [[600, 665]]
        self.assertEqual(solve(x)["status"], "INFEASIBLE")

    def test_simulations(self):
        m = simulate(self.p)
        self.assertEqual(m["results"], simulate(self.p)["results"])
        self.assertNotEqual(m["results"], simulate(dict(self.p, seed=11))["results"])
        a, b = m["results"][:2]
        self.assertAlmostEqual(b["balance"][2] - a["balance"][2], 144, places=1)
        self.assertEqual(sum(a["hist"]), 500)
        self.assertEqual(sorted(a["balance"]), a["balance"])

    def test_pareto_dominance(self):
        zero = dict(self.p["scenarios"][0], rate=0)
        r = pareto(dict(self.p, scenarios=[zero]))
        self.assertTrue(len(r["front"]) < r["n"])
        for p in r["front"]:
            self.assertEqual(p["work"], 0)
            self.assertEqual(p["study"] + p["free"], len(r["cells"]))
        for z in r["cells"]:
            self.assertTrue(any(x <= z and z + 60 <= y for x, y in self.p["week"]["slots"]))

    def test_record_splits(self):
        obs = self.p["obs"]
        task = dict(estimate=90, hour=11, date="2026-12-20", group="Université")
        self.assertIsNone(fit(dict(asof="2026-12-16", obs=obs[:12], task=task))["duration"])
        x = fit(dict(asof="2026-12-16", obs=obs, task=task))
        self.assertIsNotNone(x["risk"])
        self.assertLess(x["splits"][0], x["splits"][1])

    def test_input_guards(self):
        with self.assertRaises(ValueError):
            run("unknown", {})
        with self.assertRaises(ValueError):
            pdf(dict(data="dGVzdA=="))

    @unittest.skipUnless(available(), "Encodeur optionnel")
    def test_actual_embedding(self):
        m = semantic(dict(lines=["Analyse de données", "Data analysis", "Care for children"]))
        self.assertGreater(m["matrix"][0][1], m["matrix"][0][2])
        self.assertAlmostEqual(m["matrix"][0][0], 1, places=3)


if __name__ == "__main__":
    unittest.main()
