"""Prévision directe par horizon. Les indices d'origine désignent le premier jour inconnu."""

import calendar
import json
from datetime import date, timedelta
from time import perf_counter

import numpy as np
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sklearn.ensemble import GradientBoostingRegressor, IsolationForest
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler

SEED = 2741
FEATURES = [
    "Jour de semaine",
    "Jour du mois",
    "Début du mois",
    "Fin du mois",
    "Mois · sinus",
    "Mois · cosinus",
    "Moyenne 7 j",
    "Moyenne 14 j",
    "Moyenne 30 j",
    "Variance 30 j",
    "Volatilité 14 j",
    "Tendance",
    "Même jour",
    "Fréquence",
    "Débits fixes passés",
    "Entrées passées",
]


class Ledger(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)
    start: date
    categories: list[str] = Field(min_length=1, max_length=20)
    # Jours denses, colonne par catégorie suivie des nombres de transactions,
    # des débits fixes historiques et des revenus passés.
    daily: list[list[float]] = Field(min_length=1, max_length=2200)
    future: list[list[float]] = Field(min_length=90, max_length=90)
    cash: float
    food: float = Field(ge=0, le=999)
    risk: float = 0

    @model_validator(mode="after")
    def check(self):
        k = len(self.categories)
        if self.categories[0] != "Alimentation" or len(set(self.categories)) != k:
            raise ValueError()
        if any(len(x) != 2 * k + 2 or min(x) < 0 for x in self.daily):
            raise ValueError()
        if any(len(x) != k + 1 or min(x) < 0 for x in self.future):
            raise ValueError()
        return self


def feature_rows(start, history, k):
    """X[t] dépend seulement des jours strictement antérieurs à t."""
    records = []
    for i in range(30, len(history) + 1):
        a = history[i - 30 : i]
        y = a[:, :k]
        d = start + timedelta(days=i)
        angle = 2 * np.pi * d.month / 12
        context = [
            d.weekday(),
            d.day,
            d.day <= 3,
            d.day >= calendar.monthrange(d.year, d.month)[1] - 2,
            np.sin(angle),
            np.cos(angle),
        ]
        stats = [
            y[-7:].mean(0),
            y[-14:].mean(0),
            y.mean(0),
            y.var(0),
            y[-14:].std(0),
            y[-7:].mean(0) - y[-14:-7].mean(0),
            y[-28::7].mean(0),
            a[:, k : 2 * k].sum(0),
        ]
        records.append(
            np.column_stack(
                [np.tile(context, (k, 1)), *stats, np.tile(a[:, -2:].sum(0), (k, 1)), np.eye(k)]
            )
        )
    return np.array(records)


def origins(n, h):
    # Le dernier label de validation est connu au début du test.
    step = min(h, 14)
    test_start = n - h - 3 * step
    val_end = test_start - h
    valid = [i for i in range(val_end - 7 * step, val_end + 1, step) if i >= max(56, 30 + h + 20)]
    return valid, [test_start + j * step for j in range(4)]


def v1(history, k, h, food):
    past = history[-90:]
    totals = past[:, 1:k].sum(0)
    idx = np.flatnonzero(past[:, k + 1 : 2 * k].sum(1))
    span = len(past) - idx[0] if len(idx) else 0
    base = totals * h / span if span >= 14 and past[:, k + 1 : 2 * k].sum() >= 6 else totals * 0
    return np.r_[food * h, base]


def metric(points):
    if not points:
        return None
    y = np.array([p["actual"] for p in points])
    err = np.array([p["estimate"] for p in points]) - y
    hits = [p["low"] <= p["actual"] <= p["high"] for p in points if p["low"] is not None]
    return dict(
        n=len(y),
        mae=float(abs(err).mean()),
        rmse=float(np.sqrt((err**2).mean())),
        wape=float(abs(err).sum() / y.sum()) if y.sum() else None,
        coverage=float(np.mean(hits)) if hits else None,
        intervalN=len(hits),
    )


def interval(points, t, h):
    errors = [abs(p["actual"] - p["estimate"]) for p in points if p["origin"] + h <= t]
    return float(np.quantile(errors, 0.8, method="higher")) if len(errors) >= 5 else None


def segment_errors(errors):
    """Un écart par origine et catégorie. Aucun mélange validation/test."""
    matrix = np.asarray(errors)
    return [
        dict(n=len(col), mae=float(np.abs(col).mean()), bias=float(col.mean()))
        for col in matrix.T
    ]


def learn(name, x, y):
    if name == "Ridge":
        scale = StandardScaler().fit(x)
        model = Ridge(alpha=15).fit(scale.transform(x), y)
        return dict(
            mu=scale.mean_.tolist(),
            sigma=scale.scale_.tolist(),
            coef=model.coef_.tolist(),
            intercept=float(model.intercept_),
            importance=abs(model.coef_).tolist(),
        )
    tree = GradientBoostingRegressor(
        n_estimators=28, learning_rate=0.09, max_depth=2, min_samples_leaf=10, random_state=SEED
    ).fit(x, y)
    forest = []
    for est in tree.estimators_[:, 0]:
        a = est.tree_
        forest.append(
            [
                [
                    int(a.feature[i]),
                    float(a.threshold[i]),
                    int(a.children_left[i]),
                    int(a.children_right[i]),
                    float(a.value[i, 0, 0]),
                ]
                for i in range(a.node_count)
            ]
        )
    return dict(
        trees=forest,
        intercept=float(tree.init_.constant_[0, 0]),
        importance=tree.feature_importances_.tolist(),
    )


def inference(name, state, history, x, h, k, food):
    if name == "V1":
        return v1(history, k, h, food)
    if name == "Saisonnier":
        return np.tile(history[-7:, :k], (int(np.ceil(h / 7)), 1))[:h].sum(0)
    if name == "Ridge":
        return np.maximum(
            0, (x - state["mu"]) / state["sigma"] @ np.asarray(state["coef"]) + state["intercept"]
        )
    if name != "Boosting" or len(state["trees"]) != 28:
        raise ValueError()
    out = []
    for row in x.astype(np.float32):
        value = state["intercept"]
        for tree in state["trees"]:
            i = 0
            for _ in range(4):
                col, cut, left, right, leaf = tree[i]
                if col < 0:
                    value += 0.09 * leaf
                    break
                i = left if row[col] <= cut else right
        out.append(max(0, value))
    return np.array(out)


def ridge_diagnostics(features, acc, h, valid):
    """Étude séparée, à origine de coupure fixe. Aucune utilisation du test."""
    # Toutes les cibles d'ajustement sont entièrement observées à la première
    # date de validation. Les données récentes sont communes aux quatre tailles.
    train = np.arange(30, valid[0] - h + 1, 2)
    check = np.asarray(valid)
    cols = np.arange(features.shape[-1])

    def measure(indices, keep):
        x = features[indices - 30][:, :, keep]
        y = acc[indices + h] - acc[indices]
        state = learn("Ridge", x.reshape(-1, len(keep)), y.ravel())

        def loss(inputs, target):
            predicted = inference("Ridge", state, None, inputs, h, y.shape[1], 0)
            return float(np.abs((predicted - target).sum(axis=1)).mean())

        return loss(x, y), loss(features[check - 30][:, :, keep], acc[check + h] - acc[check])

    curve = []
    for step in (1, 2, 3, 4):
        recent = train[-((step * len(train) + 3) // 4) :]
        fit, validation = measure(recent, cols)
        curve.append(dict(origins=len(recent), train=fit, validation=validation))
    ablation = []
    for name, keep in [
        ("Calendrier", cols[6:]),
        ("Historique variable", np.r_[cols[:6], cols[14:]]),
        ("Flux fixes et revenus", np.r_[cols[:14], cols[16:]]),
        ("Identité de catégorie", cols[:16]),
    ]:
        _, mae = measure(train, keep)
        ablation.append(dict(name=name, mae=mae, delta=mae - curve[-1]["validation"]))
    return dict(cutoff=valid[0], n=len(valid), curve=curve, ablation=ablation)


def train_one(data, a, features, h):
    n, k = len(a), len(data.categories)
    valid, test = origins(n, h)
    eligible = len(valid) >= 5 and np.count_nonzero(a[: valid[0], :k].sum(1)) >= 28
    methods = ["V1"]
    if eligible:
        methods.extend(["Saisonnier", "Ridge"])
        if valid[0] - h >= 120 and np.count_nonzero(a[: valid[0], :k]) >= 80:
            methods.append("Boosting")
    acc = np.vstack([np.zeros(k), a[:, :k].cumsum(0)])

    def fit_at(name, i):
        if name in ("V1", "Saisonnier"):
            return {}
        # Une étiquette à l'origine j n'est disponible qu'à j + h.
        j = np.arange(30, i - h + 1, 2)
        return learn(
            name, features[j - 30].reshape(-1, features.shape[-1]), (acc[j + h] - acc[j]).ravel()
        )

    scores = {}
    for name in methods:
        points = []
        errors = []
        elapsed = 0
        infer = 0
        for t in valid + test if eligible else []:
            begin = perf_counter()
            state = fit_at(name, t)
            ready = perf_counter()
            predicted = inference(name, state, a[:t], features[t - 30], h, k, data.food)
            infer += perf_counter() - ready
            elapsed += ready - begin
            total = float(predicted.sum())
            radius = interval(points, t, h)
            actual_by_cat = acc[t + h] - acc[t]
            errors.append(predicted - actual_by_cat)
            actual = float(actual_by_cat.sum())
            points.append(
                dict(
                    origin=t,
                    date=str(data.start + timedelta(days=t)),
                    actual=actual,
                    estimate=total,
                    split="test" if t in test else "validation",
                    low=max(0, total - radius) if radius is not None else None,
                    high=total + radius if radius is not None else None,
                )
            )
        scores[name] = dict(
            validation=metric(points[: len(valid)]),
            test=metric(points[len(valid) :]),
            points=points,
            trainMs=elapsed * 1000,
            inferMs=infer * 1000,
            segments=dict(
                validation=segment_errors(errors[: len(valid)]),
                test=segment_errors(errors[len(valid) :]),
            ) if eligible else None,
        )
    best = "V1"
    if eligible:

        def mae(key):
            return scores[key]["validation"]["mae"]

        if mae("Saisonnier") < mae(best):
            best = "Saisonnier"
        for key in methods[2:]:
            a1 = scores[best]["points"][: len(valid)]
            a2 = scores[key]["points"][: len(valid)]
            wins = sum(
                abs(x["actual"] - x["estimate"]) > abs(y["actual"] - y["estimate"])
                for x, y in zip(a1, a2)
            )
            if mae(key) < mae(best) * 0.98 and wins >= len(valid) / 2:
                best = key
    begin = perf_counter()
    state = fit_at(best, n)
    ms = (perf_counter() - begin) * 1000
    return dict(
        h=h,
        best=best,
        scores=scores,
        state=state,
        stateBytes=len(json.dumps(state, separators=(",", ":"), allow_nan=False).encode("utf-8")),
        diagnostics=ridge_diagnostics(features, acc, h, valid) if eligible else None,
        trainMs=ms,
        rows=len(range(30, n - h + 1, 2)) * k
        if best in ("Boosting", "Ridge")
        else min(n, 7 if best == "Saisonnier" else 90),
        radius=interval(scores[best]["points"], n, h),
        eligible=eligible,
        level=3 if best == "Boosting" else 2 if best == "Ridge" else 1 if n >= 14 else 0,
    )


def forecast(model, data, a, features):
    k = len(data.categories)
    h = model["h"]
    if h not in [7, 30, 90]:
        raise ValueError()
    future = np.array(data.future[:h]).sum(0)
    begin = perf_counter()
    unknown = inference(
        model["best"], model["state"], a, features[-1] if len(features) else None, h, k, data.food
    )
    # Les dépenses futures saisies sont des montants certains. La cible V1 des repas
    # inclut déjà les repas planifiés. Les autres catégories modélisent le résiduel.
    unknown[0] = max(0, unknown[0] - future[0])
    central = float(unknown.sum() + future[:-1].sum())
    cash = data.cash + future[-1] - central
    radius = model["radius"]
    resid = [p["actual"] - p["estimate"] for p in model["scores"][model["best"]]["points"]]
    return model | dict(
        amount=central,
        balance=cash,
        foodOver=float(unknown[0] + future[0] - data.food * h),
        saving=float(future[-1] - central),
        certain=float(future[:-1].sum()),
        income=float(future[-1]),
        categories=(unknown + future[:-1]).tolist(),
        low=cash - radius if radius is not None else None,
        high=cash + radius if radius is not None else None,
        risk=float(np.mean(np.array(resid) > cash - data.risk)) if len(resid) >= 8 else None,
        inferMs=(perf_counter() - begin) * 1000,
    )


def changes(a, k):
    notices = []
    if len(a) >= 60:
        old = a[-60:-30, :k].sum(0)
        new = a[-30:, :k].sum(0)
        for j in range(k):
            if old[j] >= 15 and new[j] > old[j] * 1.3 and new[j] - old[j] >= 20:
                notices.append(dict(cat=j, old=float(old[j]), new=float(new[j])))
    outliers = []
    if len(a) >= 120 and np.count_nonzero(a[:-30, :k]) >= 60:
        x = a[:, :k]
        m = IsolationForest(n_estimators=60, random_state=SEED, contamination="auto", n_jobs=1).fit(
            x[:-30]
        )
        outliers = [
            dict(day=len(a) - 30 + j, score=float(x))
            for j, x in enumerate(m.decision_function(a[-30:, :k]))
            if x < 0
        ]
    return notices, outliers


def finance(payload, training=True):
    data = Ledger.model_validate(payload)
    a = np.asarray(data.daily)
    features = feature_rows(data.start, a, len(data.categories))
    if training:
        models = [train_one(data, a, features, h) for h in (7, 30, 90)]
    else:
        models = payload["models"]
        if len(models) != 3:
            raise ValueError()
    drift, unusual = changes(a, len(data.categories))
    return dict(
        days=len(a),
        matrixBytes=a.nbytes + features.nbytes,
        start=str(data.start),
        active=int(np.count_nonzero(a[:, : len(data.categories)].sum(1))),
        models=[forecast(m, data, a, features) for m in models],
        drift=drift,
        unusual=unusual,
        features=FEATURES + data.categories,
        version="finance-direct-2.0",
        seed=SEED,
    )
