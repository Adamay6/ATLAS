export type Row = { id: string; kind: string; title: string; [key: string]: any }
import type { Lab } from "./ml/data.ts"
export type Data = {
  atlas?: import("./v3/state.ts").Space
  lab?: Lab
  version: 1
  mode: "demo" | "perso"
  rows: Row[]
  stamp: number
}
export const make = (kind: string, title: string, props: Record<string, any> = {}): Row => ({
  kind,
  title,
  id: crypto.randomUUID(),
  ...props,
})
export const all = (d: Data, k: string) => d.rows.filter((r) => r.kind === k)
export const by = (d: Data, id: string) => d.rows.find((r) => r.id === id)
export const profile = (d: Data) => all(d, "profile")[0]
export const pad = (n: number) => String(n).padStart(2, "0")
export const iso = (v = new Date()) =>
  [v.getFullYear(), pad(v.getMonth() + 1), pad(v.getDate())].join("-")
export const today = () => iso()
export const date = (s: string) => new Date(s + "T12:00:00")
export function add(s: string, n: number) {
  let t = date(s)
  t.setDate(t.getDate() + n)
  return iso(t)
}
export const gap = (s: string, to: string) => Math.round((+date(to) - +date(s)) / 86400000)
export const dow = (s: string) => (date(s).getDay() + 6) % 7
export const monday = (s: string) => add(s, -dow(s))
export const month = (s: string) => s.slice(0, 7)
export const first = (s: string) => month(s) + "-01"
export const next = (s: string, offset = 1) => {
  let t = date(first(s))
  t.setMonth(t.getMonth() + offset)
  return iso(t)
}
export const last = (s: string) => add(next(s), -1)
export const fmt = (s: string, opt: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) =>
  s ? date(s).toLocaleDateString("fr-FR", opt).replace(/\.$/, "") : "Sans date"
export const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "")
export const num = (v: number, places = 1) =>
  Number.isFinite(v) ? v.toLocaleString("fr-FR", { maximumFractionDigits: places }) : "—"
export const eur = (v: number) => num(v, 2) + " €"
export const amount = (v: number) => Math.round(v * 100) / 100
export const sum = <T>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0)
export const series = (n: number) => Array.from({ length: Math.max(n, 0) }, (_, i) => i)
export const clamp = (n: number, a = 0, b = 100) => Math.min(Math.max(a, n), b)
export const median = (a: number[]) => {
  const b = [...a].sort((a, b) => a - b)
  return b.length ? (b[Math.floor(b.length / 2)] + b[Math.floor((b.length - 1) / 2)]) / 2 : 0
}
export const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5))
export const hm = (n: number) => pad(Math.floor(n / 60)) + ":" + pad(n % 60)
export const duration = (n: number) =>
  n < 60 ? num(n, 0) + " min" : Math.floor(n / 60) + " h" + (n % 60 ? " " + pad(Math.round(n % 60)) : "")
export const asc = (a: Row, b: Row) =>
  String(a.date || "9999").localeCompare(b.date || "9999") ||
  String(a.time || "").localeCompare(b.time || "")
export const desc = (a: Row, b: Row) => asc(b, a)
export const remaining = (s: string, t = today()) =>
  !s
    ? "À préciser"
    : s === t
      ? "Aujourd’hui"
      : gap(t, s) === 1
        ? "Demain"
        : s < t
          ? "Retard de " + gap(s, t) + " j"
          : "J−" + gap(t, s)
export const lines = (s?: string) =>
  (s || "")
    .split("\n")
    .map((t) => t.trim())
    .filter(Boolean)
export const checked = (s?: string) => lines(s).filter((a) => a.startsWith("[x] ")).length
export const toggleLine = (s: string, i: number) =>
  lines(s)
    .map((a, j) => (j !== i ? a : a.startsWith("[x] ") ? a.slice(4) : "[x] " + a))
    .join("\n")
export const safeURL = (s: string) => {
  try {
    return ["http:", "https:"].includes(new URL(s).protocol)
  } catch {
    return false
  }
}
export const groups = ["Personnel", "Université", "Carrière", "Sport", "Finances", "Administratif"]
export const spaces = ["Jobs étudiants", "Alternances", "Masters", "Emplois", "Missions", "Formations"]
export const states = ["À préparer", "Envoyée", "Entretien", "Acceptée", "Refusée"]
export function priority(r: Row, t = today()) {
  const days = r.date ? gap(t, r.date) : 99
  return (4 - r.priority) * 20 + Math.max(0, 24 - days * 4) + Math.min(r.duration / 60, 6)
}
export const priorities = (d: Data, t = today()) =>
  all(d, "task")
    .filter((r) => !r.done)
    .sort((a, b) => priority(b, t) - priority(a, t))
export const pending = (d: Data) => all(d, "job").filter((r) => states.slice(1, 3).includes(r.status))
export function reminders(r: Row, t = today()) {
  if (!r.date || r.done) return []
  const days = gap(t, r.date)
  return (r.alerts || [])
    .map(Number)
    .filter((n: number) => days <= n)
    .sort((a: number, b: number) => a - b)
}
export function events(d: Data) {
  return d.rows
    .flatMap((r) => {
      if (r.kind === "job")
        return [
          r.date && { ...r, title: "Dépôt · " + r.title },
          r.follow &&
            !states.slice(3).includes(r.status) && {
              ...r,
              date: r.follow,
              title: "Relance · " + r.company,
            },
        ].filter(Boolean) as Row[]
      if (
        !r.date ||
        !["task", "event", "session", "paper", "goal", "exam", "block", "project"].includes(r.kind)
      )
        return []
      return [r]
    })
    .sort(asc)
}
export const progress = (r: Row) => clamp((100 * r.value) / r.target)
export const risk = (r: Row, t = today()) =>
  r.date &&
  progress(r) < 100 &&
  (gap(t, r.date) < 15 ||
    (r.start &&
      t > r.start &&
      progress(r) + 10 < (100 * gap(r.start, t)) / Math.max(gap(r.start, r.date), 1)))
export const moving = (a: number[], n = 7) =>
  a.map((_, i) => {
    const s = a.slice(Math.max(0, i - n + 1), i + 1)
    return sum(s, (x) => x) / s.length
  })
export const kcal = (r: Row) => 4 * (r.protein + r.carbs) + 9 * r.fat
export function grade(u: Row, grades: Row[], sim: Record<string, number> = {}) {
  const g = grades.filter((r) => r.unit === u.id)
  const marked = g.filter((r) => typeof r.mark === "number" || sim[r.id] != null)
  const w = sum(marked, (r) => r.coef),
    weight = sum(g, (r) => r.coef)
  const points = sum(marked, (r) => r.coef * (sim[r.id] ?? r.mark))
  return {
    avg: w ? points / w : null,
    need: weight > w ? (u.target * weight - points) / (weight - w) : null,
    missing: g.length - marked.length,
    weight,
  }
}
export function semester(units: Row[], grades: Row[], s: Row, sim: Record<string, number> = {}) {
  const items = units.filter((u) => u.sem === s.id).map((u) => ({ u, ...grade(u, grades, sim) }))
  const known = items.filter((i) => i.avg != null),
    w = sum(known, (i) => i.u.coef)
  const avg = w ? sum(known, (i) => i.avg! * i.u.coef) / w : null
  const complete = !!items.length && items.every((i) => i.avg !== null && !i.missing)
  const passed =
    complete &&
    avg !== null &&
    avg >= s.threshold &&
    items.every((i) => i.avg! >= (s.compensate ? s.floor : s.threshold))
  return {
    items,
    avg,
    passed,
    complete,
    credits: sum(items, (i) =>
      passed || (!i.missing && i.avg !== null && i.avg >= s.threshold) ? i.u.ects : 0,
    ),
  }
}
