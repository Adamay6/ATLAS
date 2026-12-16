"""Scénarios conditionnels sur 30 jours et allocations hebdomadaires discrètes."""

from time import perf_counter

import numpy as np
from behavior import Record
from finance import Ledger
from pydantic import BaseModel, ConfigDict, Field
from schedule import Week


class Decision(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)
    hours: float = Field(ge=0, le=84)
    rate: float = Field(ge=0, le=999)
    purchase: float = Field(ge=0, le=1e6)
    food: float = Field(ge=0, le=999)
    delay: float = Field(ge=0, le=100)
    lost: float = Field(ge=0, le=100)
    study: float = Field(ge=0, le=168)
    exam: float = Field(ge=0, le=100)
    travel: float = Field(ge=0, le=50)
    variable: bool = False


class Simulation(BaseModel):
    ledger: Ledger
    week: Week
    obs: list[Record] = Field(max_length=10000)
    n: int = Field(ge=100, le=50000)
    seed: int = Field(ge=0, le=2147483647)
    scenarios: list[Decision] = Field(min_length=1, max_length=5)


def sample(data, variable):
    rng = np.random.default_rng(data.seed)
    d = data.ledger
    k = len(d.categories)
    hist = np.array(d.daily)[:, :k]
    if len(hist) < 28 or (hist.sum(1) > 0).sum() < 10:
        return None
    # Début des blocs aligné sur le jour de semaine de demain.
    m = data.n
    starts = rng.choice(np.arange(len(hist) - 7, -1, -7), (m, 5))
    idx = (starts[:, :, None] + np.arange(7)).reshape(m, 35)[:, :30]
    if len(variable) != len(hist) or np.any(np.array(variable) < 0):
        raise ValueError()
    entered = np.array(d.future[:30])
    base = d.cash + np.cumsum(
        entered[:, -1] - entered[:, :-1].sum(1) - hist[:, 1:].sum(1)[idx], axis=1
    )
    ratios = [r.actual / r.estimate for r in data.obs if r.finished]
    return dict(
        base=base,
        food=hist[:, 0][idx],
        revenue=np.array(variable)[idx],
        shock=rng.random((m, 5)),
        late=rng.random(m),
        ratio=rng.choice(ratios, m) if len(ratios) >= 10 else np.ones(m),
        empirical=len(ratios) >= 10,
    )


def quant(a):
    return np.percentile(a, [10, 25, 50, 75, 90], axis=0).round(2).tolist()


def paths(data, draw, s):
    future = np.array(data.ledger.future[:30])
    food = draw["food"]
    # Recentrage sur la cible choisie à partir de la moyenne historique.
    avg = np.mean(np.array(data.ledger.daily)[:, 0])
    meals = food * (s.food / avg) if avg else np.full_like(food, s.food)
    costs = np.maximum(0, meals - future[:, 0])
    availability = (draw["shock"] >= s.lost / 100).astype(float)
    hours = s.hours * availability
    hours[:, 2:4] *= 1 - s.exam / 100
    paid = hours[:, :4].sum(1) * s.rate * (draw["late"] >= s.delay / 100)
    flows = (draw["revenue"] if s.variable else 0) - costs
    cash = draw["base"] + np.cumsum(flows, axis=1) - s.purchase
    cash[:, 27:] += paid[:, None]
    free = sum(b - a for a, b in data.week.slots) / 60
    # Un même choc retire un créneau et le revenu associé.
    space = np.maximum(
        0, free - hours[:, 0] - s.travel * availability[:, 0] - s.hours * (1 - availability[:, 0])
    )
    return cash, space, paid


def simulate(payload):
    start = perf_counter()
    d = Simulation.model_validate(payload)
    draw = sample(d, payload["ledger"]["variable"])
    if draw is None:
        return {"error": "Il faut 28 jours dont 10 avec des dépenses variables."}
    results = []
    for s in d.scenarios:
        cash, space, paid = paths(d, draw, s)
        final = cash[:, -1]
        studies = np.minimum(s.study, space)
        needs = sum(t.duration for t in d.week.tasks if t.due < 10080) / 60 * draw["ratio"]
        hist, edges = np.histogram(final, bins=24)
        results.append(
            dict(
                balance=quant(final),
                saving=quant(final - d.ledger.cash),
                study=quant(studies),
                free=quant(space - studies),
                delay=float(np.mean(needs > studies)) if np.any(needs) else None,
                negative=float(np.mean(cash.min(1) < 0)),
                hist=hist.tolist(),
                edges=edges.tolist(),
                fan=quant(cash),
                sensitivity={
                    "Achat annulé": s.purchase,
                    "Versement repoussé": float(-paid.mean()),
                    "1 € de dépenses en plus par jour": -30.0,
                    "Taux horaire +10 %": float(paid.mean() * 0.1),
                },
            )
        )
    return dict(ms=1000 * (perf_counter() - start), results=results, empirical=draw["empirical"])


def pareto(payload):
    start = perf_counter()
    d = Simulation.model_validate(payload)
    draw = sample(d, payload["ledger"]["variable"])
    if draw is None:
        return {"error": "Il faut 28 jours dont 10 actifs pour comparer les risques."}
    # Chaque cellule d'une heure respecte les pauses, les séances sportives sont déjà bloquées.
    cells = []
    for a, b in d.week.slots:
        cells.extend(range(a, b - 59, 60 + d.week.pause))
    s = d.scenarios[0]
    points = []
    alternatives = 0
    for work in range(0, min(24, len(cells)) + 1, 2):
        cash, _, _ = paths(
            d, draw, s.model_copy(update={"hours": work, "travel": 0, "lost": 0, "exam": 0})
        )
        risk = float(np.mean(cash.min(1) < 0))
        budget = float(np.median(cash[:, -1]))
        for study in range(0, min(36, len(cells) - work) + 1, 2):
            sessions = cells[:study]
            # Charge cumulée aux échéances, même si plusieurs tâches ont la même date.
            due = sorted(t.due for t in d.week.tasks if t.due < 10080)
            deficit = max(
                [0]
                + [
                    sum(t.duration for t in d.week.tasks if t.due <= day)
                    - sum(z + 60 <= day for z in sessions) * 60
                    for day in due
                ]
            )
            if any(
                sum(u.duration for u in d.week.tasks if u.hard and u.due <= t.due)
                > sum(z + 60 <= t.due for z in sessions) * 60
                for t in d.week.tasks
                if t.hard
            ):
                continue
            # Comparer aussi l'ordre travail puis étude. Même revenu et même risque,
            # dates d'étude plus tardives. Éliminer les doublons d'objectifs.
            later = cells[work : work + study]
            if work and study:
                alternatives += 1
                wait = max(
                    [0]
                    + [
                        sum(t.duration for t in d.week.tasks if t.due <= day)
                        - sum(z + 60 <= day for z in later) * 60
                        for day in due
                    ]
                )
                if wait > deficit:
                    points.append(
                        dict(
                            work=work,
                            study=study,
                            free=len(cells) - work - study,
                            revenue=round(work * s.rate, 2),
                            risk=risk,
                            delay=wait,
                            budget=round(budget, 2),
                        )
                    )
            points.append(
                dict(
                    work=work,
                    study=study,
                    free=len(cells) - work - study,
                    revenue=round(work * s.rate, 2),
                    risk=risk,
                    delay=deficit,
                    budget=round(budget, 2),
                )
            )

    def score(p):
        return [p["revenue"], p["study"], p["free"], -p["risk"], -p["delay"]]

    if not points:
        return {"error": "Aucune allocation compatible avec les créneaux réservés."}
    values = np.asarray(list(map(score, points)))
    front = [
        p
        for p, v in zip(points, values)
        if not np.any(np.all(values >= v, 1) & np.any(values > v, 1))
    ]
    return dict(
        front=front,
        cells=cells,
        n=len(points),
        orders=alternatives,
        ms=(perf_counter() - start) * 1000,
    )
