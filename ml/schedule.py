"""Planification d'une semaine en minutes. Les créneaux libres excluent les verrous V1."""

from time import perf_counter

from ortools.sat.python import cp_model as cp
from pydantic import BaseModel, Field, model_validator

END = 10080


class Task(BaseModel):
    id: str
    duration: int = Field(ge=0, le=1440)
    priority: int = Field(ge=1, le=30)
    parents: list[str] = []
    hard: bool = False
    due: int = Field(ge=-END, le=END)
    locked: int = Field(ge=0, le=END)
    first: int = Field(ge=0, le=END)


class Week(BaseModel):
    tasks: list[Task] = Field(max_length=100)
    slots: list[tuple[int, int]] = Field(max_length=300)
    chunk: int = Field(ge=15, le=240)
    pause: int = Field(ge=0, le=180)
    strictDates: bool = False
    preferred: int = Field(ge=0, le=1440)

    @model_validator(mode="after")
    def check(self):
        keys = {t.id for t in self.tasks}
        if len(keys) != len(self.tasks) or any(set(t.parents) - keys for t in self.tasks):
            raise ValueError()
        prev = 0
        for a, b in self.slots:
            if not prev <= a < b <= END or a // 1440 != (b - 1) // 1440:
                raise ValueError()
            prev = b
        return self


def solve(payload, limit=3.0):
    t0 = perf_counter()
    data = Week.model_validate(payload)
    model = cp.CpModel()

    def integer(hi):
        return model.new_int_var(0, hi, "")

    def flag():
        return model.new_bool_var("")

    include = {t.id: flag() for t in data.tasks}
    end = {t.id: integer(END) for t in data.tasks}
    blocks = []
    intervals = []
    loads = [[] for _ in range(7)]
    costs = []
    problems = []
    # Intervalles interdits. Une pause est permise au-delà du bord droit d'une fenêtre.
    for t in data.tasks:
        z = include[t.id]
        if t.hard or t.locked:
            model.add(z == 1)
        if data.strictDates:
            model.add(end[t.id] <= t.due).only_enforce_if(z)
        if t.hard:
            model.add(end[t.id] <= t.due)
            capacity = sum(max(0, min(t.due, b) - a) for a, b in data.slots)
            if t.duration > capacity or t.locked > t.due:
                problems.append(t.id)
        late = integer(2 * END)
        model.add_max_equality(late, [end[t.id] - t.due * z, 0])
        costs.extend([late * 4, -120000 * t.priority * z])
        for dep in t.parents:
            model.add(z <= include[dep])
            if t.locked:
                model.add(end[dep] + data.pause <= t.first)
        lengths = []
        ends = [t.locked]
        prev = None
        # Découpage libre avec un bloc de plus que le minimum nécessaire.
        parts = (t.duration + data.chunk - 1) // data.chunk
        for i in range(parts + int(t.duration >= 30)):
            on = flag()
            if i == 0:
                model.add(on == z)
            else:
                model.add(on <= prev)
            start, finish, dur = integer(END), integer(END), integer(data.chunk)
            model.add(finish == start + dur)
            model.add(finish == 0).only_enforce_if(on.Not())
            model.add(dur >= min(15, t.duration)).only_enforce_if(on)
            model.add(start >= t.locked + (data.pause if t.locked else 0)).only_enforce_if(on)
            if i:
                model.add(start >= ends[-1] + data.pause).only_enforce_if(on)
            else:
                for dep in t.parents:
                    model.add(start >= end[dep] + data.pause).only_enforce_if(on)
            choices = []
            targets = []
            idle = integer(1440)
            distance = integer(1440)
            for a, b in data.slots:
                if b - a < min(15, t.duration) or (t.hard and a >= t.due):
                    continue
                chosen = flag()
                choices.append(chosen)
                model.add(start >= a).only_enforce_if(chosen)
                model.add(finish <= b).only_enforce_if(chosen)
                model.add(idle == start - a).only_enforce_if(chosen)
                target = (a // 1440) * 1440 + data.preferred
                targets.append(chosen * target)
                part = integer(data.chunk)
                model.add(part == dur).only_enforce_if(chosen)
                model.add(part == 0).only_enforce_if(chosen.Not())
                loads[a // 1440].append(part)
            model.add(sum(choices) == on)
            model.add(idle == 0).only_enforce_if(on.Not())
            model.add_abs_equality(distance, start - sum(targets))
            costs.extend([900 * on, idle, distance])
            intervals.append(
                model.new_optional_interval_var(
                    start, dur + data.pause, finish + data.pause, on, ""
                )
            )
            blocks.append((t.id, on, start, dur))
            lengths.append(dur)
            ends.append(finish)
            prev = on
        model.add(sum(lengths) == t.duration * z)
        model.add_max_equality(end[t.id], ends)
    model.add_no_overlap(intervals)
    peak = integer(1440)
    model.add_max_equality(peak, [sum(s) for s in loads])
    model.minimize(sum(costs) + 3 * peak)
    solver = cp.CpSolver()
    solver.parameters.max_time_in_seconds = limit * 2
    solver.parameters.max_deterministic_time = limit * 0.25
    solver.parameters.num_search_workers = 1
    solver.parameters.random_seed = 2741
    status = solver.solve(model)
    ok = status in (cp.OPTIMAL, cp.FEASIBLE)
    result = []
    if ok:
        result = sorted(
            [
                dict(id=key, start=solver.value(s), duration=solver.value(d))
                for key, z, s, d in blocks
                if solver.value(z)
            ],
            key=lambda b: b["start"],
        )
    return dict(
        status=solver.status_name(status),
        blocks=result,
        conflict=problems,
        omitted=[k for k, v in include.items() if not ok or not solver.value(v)],
        objective=-solver.objective_value if ok else None,
        bound=-solver.best_objective_bound if ok else None,
        ms=(perf_counter() - t0) * 1000,
    )
