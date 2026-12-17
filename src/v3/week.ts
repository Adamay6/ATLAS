import { add, all, amount, clamp, dow, hm, median, num, series, sum } from "../core.ts"
import type { Data } from "../core.ts"
import { availability, plan } from "../planning.ts"
import type { Choice, Slot } from "./future.ts"

export function prepareWeek(d: Data, start: string) {
  const tomorrow = add(start, 1),
    end = add(start, 7)
  const ratios = new Map<string, number[]>()
  const observations = d.lab?.consent && d.lab.mode === d.mode ? (d.lab.obs ?? []) : []
  for (const obs of observations) {
    if (obs.date > start || !obs.finished || obs.estimate <= 0 || obs.actual <= 0) continue
    const values = ratios.get(obs.group) ?? []
    values.push(obs.actual / obs.estimate)
    ratios.set(obs.group, values)
  }
  const multipliers = new Map<string, number>()
  for (const [group, values] of ratios)
    if (values.length >= 8) multipliers.set(group, clamp(median(values), 1, 2))
  let adjusted = 0,
    tasks = 0,
    backlog = 0
  const rows = d.rows.flatMap((r) => {
    if (r.kind !== "task" || r.done) return [r]
    if (r.date && r.date > end) return []
    tasks++
    const factor = multipliers.get(r.group) ?? 1
    if (factor > 1) adjusted++
    const past = r.date && r.date <= start
    if (past) backlog++
    // Un reliquat déjà échu demeure dans la charge, sans date future fictive.
    return [
      {
        ...r,
        date: past ? "" : r.date,
        priority: past ? 3 : r.priority,
        duration: Math.ceil(r.duration * factor),
      },
    ]
  })
  const active = { ...d, rows }
  const planned = plan(active, tomorrow, 0)
  const { free, dates, busy, p } = availability(active, tomorrow, 0, planned.blocks)
  const capacity = sum(free, (day) => sum(day, ([a, b]) => b - a))
  const locked = all(active, "block").filter((r) => dates.includes(r.date) && r.group === "Université")
  const study = planned.study + sum(locked, (r) => r.duration)
  const note =
    (adjusted
      ? num(adjusted, 0) +
        " durées de tâche majorées selon le rapport médian observé par domaine (plafond ×2)."
      : "Durées déclarées des tâches conservées.") +
    (backlog
      ? " Le calcul reporte " + backlog + " tâches encore ouvertes, dues au plus tard aujourd’hui."
      : "")
  const constraints = planned.unplaced.map(
    ({ task }) =>
      "Tâche sans place avant l’échéance ou avec prérequis à vérifier (« " + task.title + " »).",
  )
  return {
    free,
    dates,
    busy: busy.length - planned.blocks.length,
    tasks,
    capacity,
    study,
    note,
    constraints,
    pause: Math.max(0, p.pause),
    chunk: Math.max(15, p.chunk),
  }
}
type Week = ReturnType<typeof prepareWeek>

// Recherche bornée sur les 127 sous-ensembles de jours, un service continu par
// jour. Les tâches sont déjà réservées et leurs pauses sont déjà retranchées.
function shifts(week: Week, choice: Choice) {
  const minutes = Math.round(choice.hours * 60),
    commute = Math.round(choice.commute * 60)
  const windows = week.free.map((day, i) => {
    if (choice.pattern === "weekend" && dow(week.dates[i]) < 5) return [0, 0]
    const min = choice.pattern === "evenings" ? 17 * 60 : 0
    return day.reduce(
      ([a, b], [left, right]) => {
        const start = Math.max(left, min)
        return right - start > b - a ? [start, right] : [a, b]
      },
      [0, 0],
    )
  })
  const days = series(7)
  let best: { indices: number[]; capacities: number[]; travel: number[]; assigned: number } | undefined
  const minShift = Math.min(minutes, 120)
  for (let mask = 1; minutes && mask < 128; mask++) {
    const indices = days.filter((i) => mask & (1 << i))
    const count = indices.length
    if (minShift * count > minutes || (best?.assigned === minutes && count >= best.indices.length))
      continue
    const travel = indices.map((_, j) => Math.floor(commute / count) + Number(j < commute % count))
    const capacities = indices.map((i, j) => {
      const [a, b] = windows[i]
      return Math.min(480, b - a - travel[j])
    })
    if (capacities.some((v) => v < minShift)) continue
    const assigned = Math.min(
      minutes,
      sum(capacities, (x) => x),
    )
    if (!best || assigned > best.assigned || (assigned === best.assigned && count < best.indices.length))
      best = { indices, capacities, travel, assigned }
  }
  const slots: Slot[] = []
  const remaining = week.free.map((day) => day.map(([a, b]) => b - a))
  let worked = 0
  if (best) {
    const { indices, capacities, travel, assigned } = best
    for (let j = 0; j < indices.length; j++) {
      const i = indices[j],
        [start] = windows[i]
      const length = Math.min(capacities[j], assigned - worked - minShift * (indices.length - j - 1))
      const paid = start + Math.floor(travel[j] / 10) * 5
      worked += length
      slots.push({ date: week.dates[i], start: hm(paid), end: hm(paid + length) })
      remaining[i] = week.free[i].flatMap(([a, b]) => {
        if (start < a || start >= b) return [b - a]
        return [
          Math.max(0, start - a - week.pause),
          Math.max(0, b - start - travel[j] - length - week.pause),
        ]
      })
    }
  }
  return {
    slots,
    remaining: remaining.flat(),
    short: minutes - worked,
    travelNotPlaced: worked === 0 ? commute : 0,
  }
}

export function schedule(week: Week, choice: Choice) {
  const { slots, remaining, short, travelNotPlaced } = shifts(week, choice)
  const constraints = [...week.constraints]
  let study = week.study,
    free = sum(remaining, (x) => x) - travelNotPlaced - short
  const goal = Math.round(choice.study * 60)
  // Les révisions autonomes complètent les tâches universitaires réservées.
  for (let duration of remaining) {
    while (duration >= 15 && study < goal && free > 0) {
      const take = Math.min(duration, goal - study, week.chunk, free)
      const pause = Math.min(duration - take, week.pause)
      duration -= take + pause
      study += take
      free -= take + pause
    }
  }
  const deficit = Math.max(0, goal - study)
  if (short) constraints.push(num(short / 60, 2) + " h de travail sans créneau compatible.")
  if (deficit) constraints.push(num(deficit / 60, 2) + " h d’étude sans place dans la semaine.")
  if (free < 0 && !short) constraints.push("Trajets ou pauses incompatibles avec les disponibilités.")
  return {
    study: amount(study / 60),
    free: amount(Math.max(0, free) / 60),
    deficit: amount(deficit / 60),
    shortfall: amount(short / 60),
    slots,
    constraints,
  }
}
