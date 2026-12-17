import type { Data } from "../core.ts"
import { add, all, amount, gap, last, next, num, series, today } from "../core.ts"
import { random } from "../ml/synthetic.ts"
import { decision } from "./decision.ts"
import { prepareWeek, schedule } from "./week.ts"
import { accountsAt, buildBook } from "./book.ts"
import type { Book } from "./book.ts"

/** Volumes en h/semaine. Montants en euros, taux horaire net, flux additionnels signés. */
export type Choice = {
  id: string
  name: string
  hours: number
  rate: number
  commute: number
  weeklyCost: number
  monthlyCost: number
  monthlyIncome: number
  purchase: number
  study: number
  pattern: "evenings" | "weekend" | "flex"
}
export type Priorities = {
  maxRisk: number
  minFree: number
  target: number
  priority: "balance" | "money" | "time"
}
export type Options = {
  months?: 1 | 3 | 6 | 12
  priorities?: Priorities
  today?: string
  seed?: number
  draws?: number
}
export type Point = { date: string; p10: number; p50: number; p90: number }
export type Slot = { date: string; start: string; end: string }
export type Outcome = {
  choice: Choice
  trajectory: Point[]
  balance: number
  gain: number
  risk: number | null
  goalChance: number | null
  income: number
  cost: number
  extraIncome: number
  extraCost: number
  study: number
  free: number
  deficit: number
  shortfall: number
  plannedEntries?: string[]
  feasible: boolean
  slots: Slot[]
  constraints: string[]
  pareto: boolean
  /** Variation en euros de la médiane finale après un choc isolé. */
  sensitivity: { name: string; delta: number }[]
  pros: string[]
  cons: string[]
}
export type FutureReport = {
  outcomes: Outcome[]
  recommended: string
  summary: string
  reasons: string[]
  caveats: string[]
  missing: string[]
  start: string
  end: string
  draws: number
  seed: number
  cash: number
}

export function initialChoices(d: Data): Choice[] {
  const demo = d.mode === "demo"
  const base: Choice = {
    id: "base",
    name: "Situation actuelle",
    hours: 0,
    rate: 0,
    commute: 0,
    weeklyCost: 0,
    monthlyCost: 0,
    monthlyIncome: 0,
    purchase: 0,
    study: demo ? 12 : 0,
    pattern: "flex",
  }
  const offer = {
    ...base,
    id: "offer",
    name: "Accepter 20 h",
    hours: 20,
    rate: demo ? 11.5 : 0,
    commute: demo ? 3 : 0,
    weeklyCost: demo ? 28 : 0,
  }
  return [
    base,
    offer,
    {
      ...offer,
      id: "part",
      name: "Négocier 12 h",
      hours: 12,
      commute: demo ? 2 : 0,
      weeklyCost: demo ? 18 : 0,
    },
  ]
}

export function priorities(d: Data, t = today()): Priorities {
  const goal = all(d, "goal")
    .filter((r) => r.group === "Finances" && (r.unit === "€" || !r.unit) && r.target > r.value)
    .sort((a, b) => String(a.date || "9999").localeCompare(b.date || "9999"))[0]
  return {
    maxRisk: 0.1,
    minFree: 10,
    target: amount(accountsAt(d, t) + (goal ? goal.target - goal.value : 0)),
    priority: "balance",
  }
}

// Chaque anniversaire repart du quantième d’origine, y compris après un mois plus court.
function anniversary(start: string, n: number) {
  const month = next(start, n)
  return month.slice(0, 8) + (last(month).slice(-2) < start.slice(-2) ? last(month) : start).slice(-2)
}

function effects(choice: Choice, due: number[], length: number) {
  const delta = new Float64Array(length + 1)
  const salary = (choice.hours * choice.rate * 52) / 12
  const weekly = (choice.weeklyCost * 52) / 12
  let prev = 0
  for (const [m, day] of due.entries()) {
    // Salaire et autres revenus à terme échu, frais fixes au début du cycle.
    // Frais hebdomadaires lissés sur le cycle. Tous les cumuls sont en centimes.
    for (let i = prev + 1; i <= day; i++) {
      const earned = (salary + choice.monthlyIncome) * (i === day ? m + 1 : m)
      const spent =
        choice.purchase + choice.monthlyCost * (m + 1) + weekly * (m + (i - prev) / (day - prev))
      delta[i] = Math.round(100 * earned) - Math.round(100 * spent)
    }
    prev = day
  }
  return {
    delta,
    extraIncome: amount((salary + choice.monthlyIncome) * due.length),
    extraCost: amount(choice.purchase + (weekly + choice.monthlyCost) * due.length),
  }
}

function quantile(sorted: Float64Array, p: number) {
  const pos = (sorted.length - 1) * p,
    i = Math.floor(pos)
  return Math.round(sorted[i] + (pos - i) * (sorted[Math.ceil(pos)] - sorted[i]))
}

// Tirages communs aux politiques. Les chocs sont des semaines entières, alignées
// sur le jour de semaine de demain. Aucune matrice journées × scénarios × tirages.
function simulate(book: Book, offsets: Float64Array[], target: number, seed: number, draws: number) {
  const n = Math.max(1, draws)
  const shocks = new Int32Array(n)
  const path = new Float64Array(n).fill(Math.round(book.cash * 100))
  const debits = new Float64Array(n),
    occasional = new Float64Array(n)
  const below = offsets.map(() => new Uint8Array(n))
  const points = [{ date: book.start, p10: path[0], p50: path[0], p90: path[0] }]
  const rng = random(seed)
  let totalCost = 0,
    totalIncome = 0
  for (const [i, day] of book.days.entries()) {
    const weekday = i % 7
    const samples = day.samples
    for (let j = 0; j < n; j++) {
      if (!weekday) shocks[j] = Math.floor(rng() * samples.length)
      const sample = samples[shocks[j]]
      totalCost += day.cost + sample.cost
      totalIncome += day.income + sample.income
      path[j] += day.income + sample.income - day.cost - sample.cost
      debits[j] += sample.cost
      occasional[j] += sample.income
    }
    for (let k = 0; k < offsets.length; k++) {
      const limit = -offsets[k][i + 1],
        flags = below[k]
      for (let j = 0; j < n; j++) if (path[j] < limit) flags[j] = 1
    }
    const sorted = path.slice().sort()
    points.push({
      date: day.date,
      p10: quantile(sorted, 0.1),
      p50: quantile(sorted, 0.5),
      p90: quantile(sorted, 0.9),
    })
  }
  const median = points[points.length - 1].p50
  const stress = (v: Float64Array, multiply: number) =>
    (quantile(path.map((x, j) => x - Math.round(v[j] * multiply)).sort(), 0.5) - median) / 100
  const sensitivity = draws
    ? [
        { name: "Dépenses variables simulées +10 %", delta: stress(debits, 0.1) },
        { name: "Aucun revenu irrégulier simulé", delta: stress(occasional, 1) },
      ]
    : []
  return offsets.map((delta, k) => {
    const trajectory = points.map(({ date, p10, p50, p90 }, i) => ({
      date,
      p10: (p10 + delta[i]) / 100,
      p50: (p50 + delta[i]) / 100,
      p90: (p90 + delta[i]) / 100,
    }))
    const threshold = Math.round(target * 100) - delta[delta.length - 1]
    return {
      trajectory,
      balance: trajectory[trajectory.length - 1].p50,
      risk: draws ? below[k].reduce((a, b) => a + b, 0) / n : null,
      goalChance: draws ? path.reduce((count, b) => count + Number(b >= threshold), 0) / n : null,
      income: totalIncome / n / 100,
      cost: totalCost / n / 100,
      sensitivity,
    }
  })
}

function validate(choices: Choice[], p: Priorities, months: number, draws: number, seed: number) {
  const finite = (n: number) => Number.isFinite(n) && Math.abs(n) <= 1e9
  if (
    !choices.length ||
    new Set(choices.map((c) => c.id)).size !== choices.length ||
    ![1, 3, 6, 12].includes(months) ||
    !Number.isInteger(draws) ||
    draws < 1 ||
    draws > 10000 ||
    !Number.isInteger(seed) ||
    !finite(p.target) ||
    !finite(p.maxRisk) ||
    p.maxRisk < 0 ||
    p.maxRisk > 1 ||
    !finite(p.minFree) ||
    p.minFree < 0 ||
    !["money", "time", "balance"].includes(p.priority)
  )
    throw new Error("Paramètres de comparaison invalides.")
  for (const c of choices) {
    if (
      !c.id ||
      !["evenings", "weekend", "flex"].includes(c.pattern) ||
      ![c.hours, c.rate, c.commute, c.study, c.purchase].every((v) => finite(v) && v >= 0) ||
      ![c.monthlyCost, c.monthlyIncome, c.weeklyCost].every(finite) ||
      [c.hours, c.study, c.commute].some((v) => v > 168)
    )
      throw new Error("Hypothèses invalides pour « " + c.name + " ».")
  }
}

export function compare(d: Data, choices: Choice[], options: Options = {}): FutureReport {
  const { today: start = today(), months = 3, seed = 2741, draws: requested = 400 } = options
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || add(start, 0) !== start)
    throw new Error("Date de départ invalide.")
  const p = options.priorities ?? priorities(d, start)
  validate(choices, p, months, requested, seed)
  const end = anniversary(start, months)
  const due = series(months).map((i) => gap(start, anniversary(start, i + 1)))
  const book = buildBook(d, start, end)
  const plannedEntries = all(d, "tx")
    .filter((r) => r.date > start && r.date <= end)
    .map((r) => r.id)
  const draws = book.weeks ? requested : 0
  const week = prepareWeek(d, start)
  const adjustments = choices.map((c) => effects(c, due, book.days.length))
  const projections = simulate(
    book,
    adjustments.map((a) => a.delta),
    p.target,
    seed,
    draws,
  )
  const outcomes = choices.map((choice, i): Outcome => {
    const { extraCost, extraIncome } = adjustments[i]
    const f = projections[i]
    const scheduleResult = schedule(week, choice)
    const sensitivity = [...f.sensitivity, { name: "Frais mensuels +25 €", delta: -25 * months }]
    if (choice.rate > 0 && choice.hours > 0)
      sensitivity.push({
        name: "Taux horaire net −10 %",
        delta: amount(
          (choice.monthlyIncome + (choice.rate * 0.9 * choice.hours * 52) / 12) * months - extraIncome,
        ),
      })
    return {
      ...f,
      ...scheduleResult,
      choice: { ...choice },
      plannedEntries,
      extraCost,
      extraIncome,
      income: amount(f.income + extraIncome),
      cost: amount(f.cost + extraCost),
      gain: amount(f.balance - projections[0].balance),
      pareto: false,
      feasible: false,
      pros: [],
      cons: [],
      sensitivity: sensitivity.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)),
    }
  })
  const missing = [...book.missing]
  if (!week.busy) missing.push("Vérifier les indisponibilités de la semaine à venir.")
  if (choices.some((c) => c.hours > 0 && c.rate === 0))
    missing.push("Confirmer le taux net horaire du travail proposé.")
  const caveats = [
    book.note,
    "Simulation conditionnelle. Les montants saisis et heures payées sont supposés constants, même pour les options sans créneau.",
    "Hypothèses de paiement vérifiables avec l’employeur. Salaire versé chaque mois à terme échu, sur 52/12 semaines. Achat et frais mensuels dès le début du cycle.",
    week.note,
    "Le calendrier couvre les sept prochains jours. Vérifier les horaires imposés, les trajets et la reconduction du planning.",
  ]
  if (d.mode === "demo")
    caveats.push(
      "Offre et données fictives. Les volumes, coûts et objectifs de démonstration sont modifiables.",
    )
  const assessment = decision(outcomes, p, missing)
  return {
    outcomes,
    ...assessment,
    caveats,
    missing,
    start,
    end,
    draws,
    seed,
    cash: book.cash,
    reasons: [
      ...assessment.reasons,
      num(week.busy, 0) + " engagements et " + num(week.tasks, 0) + " tâches dans la semaine à venir.",
    ],
  }
}

/** Dernière date documentée par une opération après le départ, dans la fenêtre simulée. */
export function observe(d: Data, outcome: Pick<Outcome, "trajectory" | "plannedEntries">, t = today()) {
  const points = outcome.trajectory
  if (!points?.length || !all(d, "account").length) return null
  const start = points[0].date,
    end = points[points.length - 1].date
  const known = new Set(outcome.plannedEntries)
  const date = all(d, "tx").reduce(
    (latest, r) =>
      r.date > latest && r.date <= t && r.date <= end && r.type !== "Virement" && !known.has(r.id)
        ? r.date
        : latest,
    start,
  )
  if (date === start) return null
  const expected = points.find((p) => p.date === date)?.p50
  if (expected == null) return null
  const actual = accountsAt(d, date)
  return { date, actual, expected, delta: amount(actual - expected) }
}
