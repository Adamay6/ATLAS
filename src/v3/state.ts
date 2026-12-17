import type { Data, Row } from "../core.ts"
import { date, iso, today } from "../core.ts"
import type { Choice, Priorities, Outcome } from "./future.ts"

export const domains = [
  "Finances",
  "Calendrier",
  "Carrière",
  "Objectifs",
  "Productivité",
  "Université",
  "Sport & nutrition",
  "Administratif",
  "Futurs",
  "Mémoire",
  "Intelligence",
] as const
export type Domain = (typeof domains)[number]
export type Horizon = 1 | 3 | 6 | 12
export type Snapshot = {
  id: string
  date: string
  name: string
  horizon: Horizon
  priorities: Priorities
  choices: Choice[]
  selection: string
  recommendation: string
  reason: string
  seed: number
  draws: number
  plannedEntries?: string[]
  trajectory: Outcome["trajectory"]
  actual?: { date: string; balance: number; hours: number; note: string }
}
export type Provenance = { id: string; date: string; origin: string; checked: boolean }
export type ImportLog = {
  id: string
  date: string
  source: string
  items: { id: string; hash: string }[]
}
export type Exchange = { question: string; answer: string; date: string }
export type Space = {
  schema: 3
  mode: Data["mode"]
  ready: boolean
  language: "fr" | "en"
  spheres: Domain[]
  name: string
  companion: boolean
  color: string
  eyes: "round" | "oval"
  quality: "auto" | "light" | "high"
  reduce: boolean
  proactive: "quiet" | "normal" | "detailed"
  snoozed: string
  keep: boolean
  history: Exchange[]
  records: Provenance[]
  imports: ImportLog[]
  decisions: Snapshot[]
}
export function space(d: Data): Space {
  return (
    d.atlas ?? {
      schema: 3,
      mode: d.mode,
      ready: d.mode === "demo",
      language: "fr",
      spheres: [
        "Finances",
        "Calendrier",
        "Carrière",
        "Objectifs",
        "Productivité",
        d.mode === "demo" ? "Université" : "Sport & nutrition",
      ],
      name: "Nova",
      companion: true,
      color: "#aca0ec",
      eyes: "oval",
      quality: "auto",
      reduce: false,
      proactive: "normal",
      snoozed: "",
      keep: false,
      history: [],
      records: [],
      imports: [],
      decisions: [],
    }
  )
}
export function evolve(d: Data, rows: Row[], removed: Set<string>, delta?: Partial<Space>): Space {
  const prev = space(d),
    updated = new Set(rows.map((r) => r.id))
  const before = new Map(prev.records.map((r) => [r.id, r]))
  const records = prev.records.filter((r) => !removed.has(r.id) && !updated.has(r.id))
  for (const r of rows)
    records.push({
      id: r.id,
      date: today(),
      origin: before.get(r.id)?.origin ?? "Saisie",
      checked: true,
    })
  const imports = prev.imports
    .map((v) => ({ ...v, items: v.items.filter((it) => !removed.has(it.id)) }))
    .filter((v) => v.items.length || v.source.startsWith("Annulation · "))
  return { ...prev, records, imports, ...delta }
}
const text = (v: unknown, n = 200) => typeof v === "string" && v.length <= n
const day = (v: string) => text(v, 10) && /^\d{4}-\d{2}-\d{2}$/.test(v) && iso(date(v)) === v
const finite = (v: number, lo = -1e10, hi = 1e10) => Number.isFinite(v) && v >= lo && v <= hi
function validChoice(c: Choice) {
  return (
    c &&
    text(c.id) &&
    !!c.id &&
    text(c.name) &&
    ["evenings", "weekend", "flex"].includes(c.pattern) &&
    [c.hours, c.commute, c.study].every((v) => finite(v, 0, 168)) &&
    [c.rate, c.purchase].every((v) => finite(v, 0, 1e8)) &&
    [c.weeklyCost, c.monthlyCost, c.monthlyIncome].every((v) => finite(v, -1e8, 1e8))
  )
}
export function assertSpace(a: Space, mode: Data["mode"]) {
  const valid =
    a &&
    a.schema === 3 &&
    a.mode === mode &&
    [a.companion, a.reduce, a.ready, a.keep].every((v) => typeof v === "boolean") &&
    ["en", "fr"].includes(a.language) &&
    text(a.name, 30) &&
    text(a.color, 7) &&
    /^#[\da-f]{6}$/i.test(a.color) &&
    ["oval", "round"].includes(a.eyes) &&
    ["light", "high", "auto"].includes(a.quality) &&
    ["quiet", "normal", "detailed"].includes(a.proactive) &&
    text(a.snoozed) &&
    Array.isArray(a.spheres) &&
    a.spheres.length <= 6 &&
    new Set(a.spheres).size === a.spheres.length &&
    a.spheres.every((v) => domains.includes(v)) &&
    Array.isArray(a.history) &&
    a.history.length <= 30 &&
    (a.keep || !a.history.length) &&
    a.history.every((v) => day(v.date) && text(v.question, 800) && text(v.answer, 4000)) &&
    Array.isArray(a.records) &&
    a.records.every(
      (v) => text(v.id) && day(v.date) && text(v.origin) && typeof v.checked === "boolean",
    ) &&
    Array.isArray(a.imports) &&
    a.imports.every(
      (v) =>
        text(v.id) &&
        text(v.source) &&
        day(v.date) &&
        Array.isArray(v.items) &&
        v.items.every((x) => text(x.id) && text(x.hash)),
    ) &&
    Array.isArray(a.decisions) &&
    a.decisions.every((v) => {
      const p = v.priorities
      return (
        (v.plannedEntries === undefined ||
          (Array.isArray(v.plannedEntries) && v.plannedEntries.every((x) => text(x)))) &&
        day(v.date) &&
        text(v.name) &&
        text(v.id) &&
        text(v.reason, 5000) &&
        text(v.recommendation) &&
        [1, 3, 6, 12].includes(v.horizon) &&
        Number.isInteger(v.seed) &&
        Number.isInteger(v.draws) &&
        finite(v.draws, 0, 10000) &&
        Array.isArray(v.choices) &&
        v.choices.length >= 2 &&
        v.choices.length <= 5 &&
        v.choices.every(validChoice) &&
        new Set(v.choices.map((c) => c.id)).size === v.choices.length &&
        v.choices.some((c) => c.id === v.selection) &&
        p &&
        finite(p.target, -1e9, 1e9) &&
        finite(p.minFree, 0, 168) &&
        finite(p.maxRisk, 0, 1) &&
        ["balance", "money", "time"].includes(p.priority) &&
        Array.isArray(v.trajectory) &&
        v.trajectory.length > 1 &&
        v.trajectory[0].date === v.date &&
        v.trajectory.length <= 370 &&
        v.trajectory.every((x) => day(x.date) && [x.p10, x.p50, x.p90].every((n) => finite(n))) &&
        (!v.actual ||
          (day(v.actual.date) &&
            finite(v.actual.balance) &&
            finite(v.actual.hours, 0, 168) &&
            text(v.actual.note, 1000)))
      )
    })
  if (!valid) throw Error("Mémoire V3 invalide ou incompatible avec cet espace.")
}
