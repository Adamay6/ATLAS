import { add, all, amount, gap, num, profile, series, sum } from "../core.ts"
import type { Data, Row } from "../core.ts"
import { account, flows } from "../money.ts"

type Pair = { cost: number; income: number }
type Basket = Map<string, Pair>
type Day = Pair & { date: string; samples: Pair[] }
export type Book = {
  start: string
  cash: number
  days: Day[]
  weeks: number
  note: string
  missing: string[]
}

function balance(d: Data, entries: Row[]) {
  return amount(sum(all(d, "account"), (a) => account(a, entries)))
}
export function accountsAt(d: Data, date: string) {
  return balance(d, flows(d, date))
}

function addTo(basket: Basket, r: Row) {
  const c = basket.get(r.cat) ?? { cost: 0, income: 0 }
  c[r.type === "Revenu" ? "income" : "cost"] += Math.round(r.amount * 100)
  basket.set(r.cat, c)
}

// Les montants déjà saisis pour un jour sont des planchers par catégorie et sens.
// Seul l'excédent du panier historique est aléatoire.
function residual(observed: Basket, announced: Basket) {
  let cost = 0,
    income = 0
  for (const [category, pair] of observed) {
    const known = announced.get(category)
    cost += Math.max(0, pair.cost - (known?.cost ?? 0))
    income += Math.max(0, pair.income - (known?.income ?? 0))
  }
  return { cost, income }
}

export function buildBook(d: Data, start: string, end: string): Book {
  const entries = flows(d, end)
  const cash = balance(
    d,
    entries.filter((r) => r.date <= start),
  )
  const missing: string[] = []
  if (!all(d, "account").length) missing.push("Renseigner au moins un compte et son solde initial.")
  const dates = series(gap(start, end)).map((i) => add(start, i + 1))
  const horizon = new Map(
    dates.map((date) => [
      date,
      {
        date,
        income: 0,
        cost: 0,
        announced: new Map() as Basket,
      },
    ]),
  )
  const history = new Map<string, Basket>()
  const first = add(start, 1 - 26 * 7)
  const active = new Set<string>()
  for (const r of entries) {
    if (r.type === "Virement" || r.date < first) continue
    const variable = !r.fixed && r.kind === "tx"
    if (r.date <= start) {
      if (!variable) continue
      const observed = history.get(r.date) ?? new Map()
      addTo(observed, r)
      history.set(r.date, observed)
      if (r.type === "Dépense") active.add(r.date)
    } else {
      const day = horizon.get(r.date)
      if (!day) continue
      day[r.type === "Revenu" ? "income" : "cost"] += Math.round(r.amount * 100)
      if (variable) addTo(day.announced, r)
    }
  }
  // Les jours sans mouvement sont des zéros. Refus de probabilités avec
  // moins de quatre semaines couvertes ou des saisies trop isolées.
  const covered = [...active].sort()
  const span = covered.length ? gap(covered[0], start) + 1 : 0
  const weeks =
    active.size >= 8 && span >= 28 && gap(covered[covered.length - 1], start) < 28
      ? Math.floor(span / 7)
      : 0
  const food = Math.round((profile(d).food || 0) * 100)
  if (!weeks)
    missing.push(
      "Renseigner des dépenses variables récentes sur au moins 28 jours et 8 dates distinctes.",
    )
  const empty: Basket = new Map()
  const floor: Basket = new Map([["Alimentation", { cost: food, income: 0 }]])
  const bank = series(7).map((i) =>
    weeks ? series(weeks).map((w) => history.get(add(start, 1 + i - (w + 1) * 7)) ?? empty) : [floor],
  )
  const days = dates.map((date, i): Day => {
    const { income, cost, announced } = horizon.get(date)!
    return { date, income, cost, samples: bank[i % 7].map((b) => residual(b, announced)) }
  })
  const note = weeks
    ? "Tirages de semaines complètes parmi les " +
      num(weeks, 0) +
      " dernières. Les jours sans saisie comptent pour zéro. Les intervalles P10–P90 restent indicatifs."
    : "Historique insuffisant. Flux inscrits et budget alimentaire de " +
      num(food / 100, 2) +
      " €/jour seulement. Aucune probabilité estimée."
  return { start, cash, days, weeks, note, missing }
}
