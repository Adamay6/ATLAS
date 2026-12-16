"""Déclarations opt-in. Une ligne correspond à une tentative sur une tâche."""

from datetime import date
from time import perf_counter

import numpy as np
from pydantic import BaseModel, Field
from sklearn.calibration import calibration_curve
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import brier_score_loss, confusion_matrix, mean_absolute_error


class Planned(BaseModel):
    date: date
    hour: int = Field(ge=0, lt=24)
    group: str = Field(max_length=80)
    estimate: int = Field(ge=1, le=1440)


class Record(Planned):
    actual: int = Field(ge=1, le=1440)
    postponed: int = Field(ge=0, le=100)
    interruptions: int = Field(ge=0, le=100)
    finished: bool


class Dataset(BaseModel):
    obs: list[Record] = Field(max_length=10000)
    asof: date = Field(default_factory=date.today)
    task: Planned


def fit(payload):
    data = Dataset.model_validate(payload)
    rows = sorted([r for r in data.obs if r.date <= data.asof], key=lambda r: r.date)
    group = [r for r in rows if r.group == data.task.group and r.finished]
    days = {}
    windows = []
    for r in rows:
        days[r.date] = days.get(r.date, 0) + r.actual
    for start in range(0, 24, 4):
        subset = [r for r in rows if start <= r.hour < start + 4]
        if len(subset) >= 5:
            windows.append(
                dict(
                    hour=start,
                    n=len(subset),
                    done=float(np.mean([r.finished for r in subset])),
                    interruptions=float(np.mean([r.interruptions for r in subset])),
                )
            )
    out = dict(
        n=len(rows),
        groupN=len(group),
        windows=windows,
        level=1 if len(rows) >= 5 else 0,
        bias=float(np.mean([r.actual / r.estimate - 1 for r in group]))
        if len(group) >= 8
        else None,
        load=float(np.median(list(days.values()))) if len(days) >= 10 else None,
        duration=None,
        risk=None,
        version="habitudes-2.0",
    )
    unique = sorted(days)
    if len(unique) < 30 or len(rows) < 60 or (unique[-1] - unique[0]).days < 42:
        return out
    cut = [unique[int(len(unique) * p)] for p in [0.6, 0.8]]
    train = [r for r in rows if r.date < cut[0]]
    groups = sorted(set(r.group for r in train))
    if len({r.estimate for r in train}) < 3 or len({r.hour for r in train}) < 3:
        return out
    out.update(
        level=2,
        fromDay=str(unique[0]),
        toDay=str(unique[-1]),
        splits=list(map(str, cut)),
        train=len(train),
        features=["log durée", "heure / 24", "jour / 7"] + groups,
    )

    def x(a):
        return np.array(
            [
                [
                    np.log(r.estimate),
                    r.hour / 24,
                    r.date.weekday() / 7,
                    *[r.group == g for g in groups],
                ]
                for r in a
            ]
        )

    for key in ["duration", "risk"]:
        is_risk = key == "risk"
        usable = [r for r in rows if r.finished or is_risk]
        sets = [
            [r for r in usable if a <= r.date < b]
            for a, b in zip([date.min, *cut], [*cut, date.max])
        ]
        if min(map(len, sets)) < 8:
            continue

        def target(a, is_risk=is_risk):
            return np.array([int(r.postponed > 0) if is_risk else r.actual / r.estimate for r in a])

        def learn(a, is_risk=is_risk):
            return (LogisticRegression(C=2, max_iter=500) if is_risk else Ridge(alpha=4)).fit(
                x(a), target(a)
            )

        if is_risk and min(np.bincount(target(sets[0]), minlength=2)) < 6:
            continue

        def predict(model, a, is_risk=is_risk):
            if is_risk:
                return model.predict_proba(x(a))[:, 1]
            return np.clip(model.predict(x(a)), 0.3, 4) * [r.estimate for r in a]

        start = perf_counter()
        model = learn(sets[0])
        train_ms = 1000 * (perf_counter() - start)
        result = {}
        for label, a in zip(["validation", "test"], sets[1:]):
            y = target(a) if is_risk else np.array([r.actual for r in a])
            est = predict(model, a)
            base = np.full(len(a), target(sets[0]).mean()) if is_risk else [r.estimate for r in a]
            metric = brier_score_loss if is_risk else mean_absolute_error
            result[label] = dict(n=len(a), loss=float(metric(y, est)), base=float(metric(y, base)))
            if label == "test" and is_risk:
                f, p = calibration_curve(y, est, n_bins=5)
                result.update(
                    matrix=confusion_matrix(y, est >= 0.5, labels=[0, 1]).tolist(),
                    calibration=list(zip(p.tolist(), f.tolist())),
                )
        valid = result["validation"]
        active = valid["base"] > 0 and valid["loss"] <= 0.98 * valid["base"]
        prediction = None
        if active:
            start = perf_counter()
            production = learn(usable)
            train_ms += 1000 * (perf_counter() - start)
            start = perf_counter()
            prediction = float(predict(production, [data.task])[0])
            result["inferMs"] = (perf_counter() - start) * 1000
            result["state"] = dict(
                coef=production.coef_.ravel().tolist(),
                intercept=float(np.asarray(production.intercept_).ravel()[0]),
            )
            out["level"] = 3
        out[key] = dict(
            **result,
            active=active,
            value=prediction,
            trainMs=train_ms,
            train=len(sets[0]),
            n=len(usable),
        )
    return out
