import { amount, eur, num } from "../core.ts"
import type { Outcome, Priorities } from "./future.ts"

const pct = (n: number) => num(100 * n, 1) + " %"
const hours = (n: number) => num(Math.abs(n), 2) + " h"

function dominates(a: Outcome, b: Outcome) {
  const delta = [
    amount(a.balance - b.balance),
    a.free - b.free,
    a.study - b.study,
    (b.risk ?? 0) - (a.risk ?? 0),
    (a.goalChance ?? 0) - (b.goalChance ?? 0),
  ]
  return delta.every((x) => x >= 0) && delta.some((x) => x > 0)
}

/** Décore uniquement les projections de cet appel. Aucun enregistrement ni action sur le calendrier. */
export function decision(outcomes: Outcome[], p: Priorities, missing: string[]) {
  const base = outcomes[0]
  for (const o of outcomes) {
    if (o.free < p.minFree)
      o.constraints.push("Temps libre sous le minimum de " + hours(p.minFree) + ".")
    if (o.risk !== null && o.risk > p.maxRisk)
      o.constraints.push(
        "Risque de découvert de " + pct(o.risk) + " au-dessus du seuil de " + pct(p.maxRisk) + ".",
      )
    if (o.cost < 0 || o.income < 0)
      o.constraints.push("La réduction dépasse le total des flux moyens correspondants.")
    o.feasible = o.constraints.length === 0
    const time = amount(o.free - base.free)
    if (o.gain > 0) o.pros.push(eur(o.gain) + " de plus à l’horizon choisi.")
    if (o.gain < 0) o.cons.push(eur(-o.gain) + " de moins à l’horizon choisi.")
    if (time > 0) o.pros.push(hours(time) + " de temps libre en plus cette semaine.")
    if (time < 0) o.cons.push(hours(time) + " de temps libre en moins cette semaine.")
    if (o.balance >= p.target) o.pros.push("Solde médian au niveau de la cible ou au-dessus.")
    else o.cons.push("Écart médian à la cible de " + eur(amount(p.target - o.balance)) + ".")
    if (o.study > 0 && !o.deficit) o.pros.push(hours(o.study) + " d’étude réservées.")
    if (o.risk) o.cons.push("Solde négatif au moins un jour dans " + pct(o.risk) + " des tirages.")
    if (!o.choice.hours && !o.choice.commute && !o.choice.purchase)
      o.pros.push("Aucun nouvel horaire de travail ni achat initial.")
    o.cons.push(...o.constraints)
  }
  const eligible = outcomes.filter((o) => o.feasible)
  for (const o of eligible) o.pareto = !eligible.some((a) => dominates(a, o))
  const candidates = eligible.filter((o) => o.pareto)
  const reasons: string[] = []
  if (missing.length)
    return {
      recommended: "",
      summary: "Il manque des informations pour départager les options.",
      reasons: [...missing],
    }
  if (!candidates.length)
    return {
      recommended: "",
      summary: "Aucune option ne respecte toutes les contraintes.",
      reasons: outcomes.map((o) => o.choice.name + " · " + o.constraints[0]),
    }
  const maxFree = Math.max(1, ...candidates.map((o) => o.free))
  const score = (o: Outcome) =>
    p.priority === "time"
      ? o.free
      : p.priority === "money"
        ? o.balance
        : 0.5 * (o.goalChance ?? 0) + (0.3 * o.free) / maxFree + 0.2 * (1 - (o.risk ?? 0))
  candidates.sort(
    (a, b) =>
      score(b) - score(a) ||
      (a.risk ?? 0) - (b.risk ?? 0) ||
      b.free - a.free ||
      b.balance - a.balance ||
      (a.choice.id < b.choice.id ? -1 : a.choice.id > b.choice.id ? 1 : 0),
  )
  const best = candidates[0],
    alternative = candidates[1]
  const rule =
    p.priority === "time"
      ? "Le temps libre prime parmi les choix admissibles."
      : p.priority === "money"
        ? "Le solde médian final prime parmi les choix admissibles."
        : "L’équilibre pondère l’atteinte de la cible (50 %), le temps libre relatif (30 %) et l’absence de découvert (20 %)."
  const final = best.trajectory[best.trajectory.length - 1]
  const summary =
    "Avec ces hypothèses, je privilégierais « " +
    best.choice.name +
    " ». " +
    (best === base
      ? "Cette option conserve " + hours(best.free) + " de temps libre."
      : "Le solde médian varie de " +
        (best.gain > 0 ? "+" : "") +
        eur(best.gain) +
        " et il reste " +
        hours(best.free) +
        " de temps libre par semaine.")
  reasons.push(rule)
  reasons.push(
    "Solde final de " +
      eur(best.balance) +
      " en médiane. De " +
      eur(final.p10) +
      " à " +
      eur(final.p90) +
      " entre P10 et P90. La cible de " +
      eur(p.target) +
      " est atteinte dans " +
      pct(best.goalChance!) +
      " des tirages. Découvert dans " +
      pct(best.risk!) +
      " des tirages.",
  )
  if (best.choice.hours > 0)
    reasons.push(
      hours(best.choice.hours) +
        " par semaine à " +
        eur(best.choice.rate) +
        " net/h, avec " +
        hours(best.choice.commute) +
        " de trajet par semaine. Sur l’horizon choisi, variation des recettes de " +
        eur(best.extraIncome) +
        " et des dépenses de " +
        eur(best.extraCost) +
        ".",
    )
  if (alternative)
    reasons.push(
      "Autre compromis possible avec « " +
        alternative.choice.name +
        " », " +
        eur(alternative.balance) +
        " en médiane et " +
        hours(alternative.free) +
        " de temps libre.",
    )
  for (const o of outcomes.filter((o) => !o.feasible))
    reasons.push(o.choice.name + " · " + o.constraints[0])
  return { recommended: best.choice.id, summary, reasons }
}
