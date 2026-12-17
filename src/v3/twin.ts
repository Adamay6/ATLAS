import type { Data, Row } from "../core.ts"
import { add, all, eur, events, fmt, num, profile, progress, risk, sum, today } from "../core.ts"
import { ledger, signature } from "../ml/data.ts"
import type { Observation } from "../ml/data.ts"
import { plan } from "../planning.ts"
import { space } from "./state.ts"

/** Beta-binomial smoothing with a weak symmetric prior. No post-outcome features. */
export function habits(obs: Observation[], t = today()) {
  const usable = obs.filter((r) => r.date <= t)
  return ["Matin", "Après-midi", "Soir"].map((label, i) => {
    const items = usable.filter((r) => (r.hour < 12 ? 0 : r.hour < 18 ? 1 : 2) === i)
    const n = items.length,
      k = items.filter((r) => r.finished).length,
      a = k + 1,
      b = n - k + 1
    const mean = a / (a + b),
      sd = Math.sqrt((a * b) / ((a + b) ** 2 * (a + b + 1)))
    return {
      label,
      n,
      k,
      mean,
      sd,
      reports: sum(items, (r) => r.postponed),
      over: sum(items, (r) => r.actual - r.estimate) / Math.max(1, n),
    }
  })
}
export function twin(d: Data, t = today()) {
  const prefs = space(d),
    meta = new Map(prefs.records.map((v) => [v.id, v]))
  const edges = new Map<string, Set<string>>(),
    ids = new Set(d.rows.map((v) => v.id))
  function link(a: string, b: string) {
    if (!edges.has(a)) edges.set(a, new Set())
    edges.get(a)!.add(b)
  }
  const facts = d.rows.map((row) => {
    for (const field of ["task", "account", "to", "parent", "project", "sem", "unit", "deps"]) {
      const refs = [row[field]].flat()
      for (const ref of refs)
        if (ids.has(ref) && row.id !== ref) {
          link(row.id, ref)
          link(ref, row.id)
        }
    }
    const tag = meta.get(row.id)
    const origin = tag?.origin ?? (d.mode === "demo" ? "Démonstration" : "Profil ou migration")
    const kind =
      origin !== "Saisie" &&
      origin !== "Profil ou migration" &&
      ["tx", "focus", "log", "grade"].includes(row.kind) &&
      row.date <= t
        ? "Observation"
        : "Déclaration"
    return {
      row,
      origin,
      kind,
      checked: tag?.checked ?? false,
      asOf: tag?.date ?? "",
      when: row.date || tag?.date || "",
    }
  })
  const history = (d.lab?.consent && d.lab.mode === d.mode ? (d.lab.obs ?? []) : []).filter(
    (v) => v.date <= t,
  )
  const model = d.lab?.runs?.[0]
  const forecast = model && model.signature === signature(ledger(d, t)) ? model.data : undefined
  return {
    facts,
    edges,
    history,
    forecast,
    skills: (profile(d).skills || "")
      .split(",")
      .map((x: string) => x.trim())
      .filter(Boolean),
    patterns: habits(history, t),
  }
}
export type Hint = {
  label: string
  message: string
  priority: number
  page: string
  tab?: string
  record?: Row
}
export function attention(d: Data, t = today()): Hint[] {
  const a = space(d),
    items: Hint[] = [],
    p = plan(d, t)
  if (p.unplaced.length)
    items.push({
      label: "Charge à revoir",
      message: num(sum(p.unplaced, (v) => v.left) / 60) + " h de tâches restent à placer cette semaine.",
      priority: 90,
      page: "Productivité",
      tab: "Optimisation",
    })
  const next = events(d).find((r) => r.date >= t && r.date <= add(t, 2) && !r.done)
  if (next)
    items.push({
      label: next.date === t ? "Aujourd’hui" : fmt(next.date),
      message: next.title + (next.time ? " à " + next.time : ""),
      priority: next.date === t ? 96 : 77,
      page: "Calendrier",
      record: next,
    })
  const tx = all(d, "tx").filter(
    (r) => r.type === "Dépense" && r.date <= t && r.date >= add(t, -55) && !r.fixed,
  )
  const changes = [...new Set(tx.map((r) => r.cat))]
    .map((cat) => {
      const group = tx.filter((r) => r.cat === cat),
        cost = (recent: boolean) =>
          sum(
            group.filter((r) => r.date >= add(t, -27) === recent),
            (r) => r.amount,
          )
      return { cat, now: cost(true), old: cost(false), n: group.length }
    })
    .filter((v) => v.old >= 20 && v.n >= 5 && v.now - v.old > 30 && v.now > 1.3 * v.old)
    .sort((a, b) => b.now - b.old - (a.now - a.old))
  const change = changes[0]
  if (change)
    items.push({
      label: change.cat,
      message:
        eur(change.now - change.old) + " de plus ces 28 derniers jours que sur les 28 précédents.",
      priority: 74,
      page: "Finances",
      tab: "Transactions",
    })
  const goal = all(d, "goal")
    .filter((r) => progress(r) < 100)
    .sort((a, b) => Number(!!risk(b, t)) - Number(!!risk(a, t)))[0]
  if (goal)
    items.push({
      label: "Objectif",
      message:
        goal.title +
        " · " +
        num(progress(goal), 0) +
        " % réalisés" +
        (goal.date ? " pour le " + fmt(goal.date) : ""),
      priority: risk(goal, t) ? 85 : 52,
      page: "Objectifs",
      record: goal,
    })
  const best = habits(d.lab?.consent && d.lab.mode === d.mode ? (d.lab.obs ?? []) : [], t)
    .filter((h) => h.n >= 10)
    .sort((a, b) => b.mean - a.mean)
  if (best.length >= 2 && best[0].mean - best.at(-1)!.mean > 0.07)
    items.push({
      label: "Créneau à essayer",
      message: best[0].label + " · " + best[0].k + " tâches terminées sur " + best[0].n + " observées.",
      priority: 60,
      page: "Productivité",
      tab: "Durées réelles",
    })
  if (d.mode === "demo" && !a.decisions.length)
    items.push({
      label: "Décision ouverte",
      message: "Un nouveau travail de 20 h par semaine",
      priority: 81,
      page: "Futurs",
    })
  return items.sort((a, b) => b.priority - a.priority)
}
