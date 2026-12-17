import type { Data, Row } from "./core.ts"
import {
  add,
  all,
  amount,
  first,
  gap,
  last,
  median,
  month,
  profile,
  series,
  sum,
  today,
} from "./core.ts"
export const categories = [
  "Automatique",
  "Alimentation",
  "Logement",
  "Transport",
  "Abonnement",
  "Loisirs",
  "Santé",
  "Études",
  "Salaire",
  "Autre",
]
export function category(s: string) {
  const rules = [
    /carrefour|lidl|courses|restau|food|marché|crous|auchan|boulangerie|intermarch|épicerie|monoprix/i,
    /loyer|edf|eau |habitation/i,
    /transport|tisséo|tisseo|sncf|train|uber|bus |métro/i,
    /spotify|netflix|abonnement|mobile|orange|free /i,
    /cinéma|concert|loisir|sport/i,
    /pharma|médecin|santé/i,
    /livre|université|scolarité/i,
    /salaire|paie|tutorat|rémun/i,
  ]
  const i = rules.findIndex((q) => q.test(s))
  return i === -1 ? "Autre" : categories[i + 1]
}
export const sign = (r: Row) => (r.type === "Revenu" ? r.amount : r.type === "Virement" ? 0 : -r.amount)
export function flows(d: Data, until: string) {
  let list = all(d, "tx").filter((r) => r.date <= until)
  for (const r of all(d, "repeat")) {
    const end = r.end && r.end < until ? r.end : until
    for (let a = r.date; a <= end;) {
      list.push({ ...r, date: a })
      if (r.freq === "Chaque semaine") a = add(a, 7)
      else {
        const b = add(last(a), 1)
        a = month(b) + "-" + (last(b).slice(-2) < r.date.slice(-2) ? last(b) : r.date).slice(-2)
      }
    }
  }
  return list
}
export function account(a: Row, tx: Row[]) {
  return amount(
    a.balance +
      sum(tx, (r) =>
        r.account === a.id
          ? r.type === "Virement"
            ? -r.amount
            : sign(r)
          : r.to === a.id && r.type === "Virement"
            ? r.amount
            : 0,
      ),
  )
}
export function anomaly(r: Row, tx: Row[]) {
  if (r.type !== "Dépense" || r.kind !== "tx") return null
  const a = tx
    .filter((x) => x.kind === "tx" && x.date < r.date && x.type === r.type && x.cat === r.cat)
    .map((x) => x.amount)
  if (a.length < 6) return null
  const med = median(a),
    mad = median(a.map((x) => Math.abs(x - med))),
    limit = med + Math.max(3 * 1.4826 * mad, med * 0.75, 5)
  return r.amount > limit ? { med, mad, limit, n: a.length } : null
}
export function finances(d: Data, t = today()) {
  const accounts = all(d, "account"),
    food = profile(d).food
  const full = flows(d, add(t, 90)),
    tx = full.filter((r) => r.date <= t),
    m = tx.filter((r) => r.date >= first(t)),
    out = m.filter((r) => r.type === "Dépense")
  const bal = amount(sum(accounts, (a) => account(a, tx))),
    spent = amount(sum(out, (r) => r.amount)),
    eaten = amount(
      sum(
        out.filter((r) => r.cat === "Alimentation"),
        (r) => r.amount,
      ),
    )
  const future = full.filter((r) => r.date > t),
    fixed = sum(
      future.filter((r) => r.date <= last(t)),
      sign,
    )
  const days = gap(t, last(t)) + 1,
    reserve = sum(
      all(d, "goal").filter((r) => r.group === "Finances" && r.value < r.target),
      (r) => Math.min(r.monthly || 0, r.target - r.value),
    )
  const available = amount(bal + fixed - reserve)
  const hist = tx.filter(
    (r) =>
      r.date >= add(t, -89) &&
      r.type === "Dépense" &&
      r.cat !== "Alimentation" &&
      !r.fixed &&
      r.kind === "tx",
  )
  const span = Math.max(0, ...hist.map((r) => gap(r.date, t) + 1))
  const daily = hist.length >= 6 && span >= 14 ? sum(hist, (r) => r.amount) / span : 0
  const predict = (n: number) =>
    amount(
      bal +
        sum(
          future.filter((r) => r.date <= add(t, n)),
          sign,
        ) -
        daily * n -
        Math.max(
          0,
          food * n -
            sum(
              future.filter(
                (r) => r.date <= add(t, n) && r.type === "Dépense" && r.cat === "Alimentation",
              ),
              (r) => r.amount,
            ),
        ),
    )
  return {
    accounts,
    tx,
    m,
    out,
    bal,
    spent,
    eaten,
    days,
    reserve,
    available,
    perDay: available / days,
    daily,
    span,
    n: hist.length,
    predict,
    fixed,
    future,
  }
}
export function scenario(r: Row, food: number) {
  const gross = r.rate * r.hours + r.tutor * r.tRate,
    net = (gross * r.ratio) / 100
  const cost = (r.meals - food) * 7 + r.travelCost,
    delta = net - cost
  const load = r.hours + r.tutor + (r.hours + r.tutor > 0 ? r.commute : 0)
  const need =
    r.rate * r.ratio
      ? Math.max(
          0,
          ((r.save * 7) / 30 + cost - (r.tutor * r.tRate * r.ratio) / 100) / ((r.rate * r.ratio) / 100),
        )
      : null
  return { gross, net, cost, delta, load, need, curve: series(91).map((i) => amount((i * delta) / 7)) }
}
