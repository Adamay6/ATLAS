import type { Data } from "../core.ts"
import { add, gap, profile, series, today } from "../core.ts"
import type { CV, Weights } from "./language.ts"
import { finances, categories } from "../money.ts"

export type Observation = {
  date: string
  hour: number
  group: string
  estimate: number
  actual: number
  postponed: number
  interruptions: number
  finished: boolean
}
export type Metric = {
  n: number
  mae: number
  rmse: number
  wape: number | null
  coverage: number | null
  intervalN: number
}
export type Point = {
  origin: number
  date: string
  estimate: number
  actual: number
  split: string
  low: number | null
  high: number | null
}
export type Segment = { n: number; mae: number; bias: number }
export type Diagnostics = {
  cutoff: number
  n: number
  curve: { origins: number; train: number; validation: number }[]
  ablation: { name: string; mae: number; delta: number }[]
}
export type Score = {
  segments?: { validation: Segment[]; test: Segment[] } | null
  validation: Metric | null
  test: Metric | null
  points: Point[]
  trainMs: number
  inferMs: number
}
export type Model = {
  diagnostics?: Diagnostics | null
  stateBytes?: number
  h: number
  best: string
  scores: Record<string, Score>
  state: { importance?: number[] }
  trainMs: number
  rows: number
  radius: number | null
  eligible: boolean
  level: number
  amount: number
  balance: number
  foodOver: number
  saving: number
  certain: number
  income: number
  categories: number[]
  low: number | null
  high: number | null
  risk: number | null
  inferMs: number
}
export type Report = {
  matrixBytes?: number
  days: number
  start: string
  active: number
  models: Model[]
  drift: { cat: number; old: number; new: number }[]
  unusual: { day: number; score: number }[]
  features: string[]
  version: string
  seed: number
}
export type Run = { id: string; at: string; data: Report; signature: string; source?: string }
export type Lab = {
  schema: 2
  mode: Data["mode"]
  cv?: CV
  weights?: Weights
  obs?: Observation[]
  consent?: boolean
  normal?: string[]
  runs?: Run[]
  behaviors?: import("./Planner").BehaviorRun[]
  expert?: boolean
  annotations?: { date: string; reason: string }[]
}
export type Engine = { online: boolean; encoders: string[] }
export const cats = categories.slice(1)
export function ledger(d: Data, t = today()) {
  const f = finances(d, t),
    k = cats.length
  const start = add(
    t,
    -Math.min(
      2199,
      Math.max(
        0,
        ...f.tx
          .filter((r) => r.kind === "tx" && r.type === "Dépense" && !r.fixed)
          .map((r) => gap(r.date, t)),
      ),
    ),
  )
  const daily = series(gap(start, t) + 1).map(() => Array<number>(k * 2 + 2).fill(0))
  const future = series(90).map(() => Array<number>(k + 1).fill(0))
  const variable = series(daily.length).map(() => 0)
  for (const r of [...f.tx, ...f.future]) {
    if (r.date < start || r.type === "Virement") continue
    const i = gap(start, r.date),
      j = cats.indexOf(r.cat),
      c = j < 0 ? k - 1 : j
    if (r.date > t) {
      future[i - daily.length][r.type === "Revenu" ? k : c] += r.amount
      continue
    }
    if (r.type === "Revenu") {
      daily[i][2 * k + 1] += r.amount
      if (!r.fixed && r.kind === "tx") variable[i] += r.amount
    } else if (r.fixed || r.kind === "repeat") daily[i][2 * k] += r.amount
    else {
      daily[i][c] += r.amount
      daily[i][k + c]++
    }
  }
  return {
    start,
    categories: cats,
    daily,
    future,
    cash: f.bal,
    food: profile(d).food as number,
    risk: 0,
    variable,
  }
}
export function signature(payload: unknown) {
  let h = 2166136261
  for (const x of JSON.stringify(payload)) h = Math.imul(h ^ x.charCodeAt(0), 16777619)
  return (h >>> 0).toString(16)
}
export async function request<T>(mode: Data["mode"], op: string, data: unknown): Promise<T> {
  if (location.protocol !== "http:" || location.hostname !== "127.0.0.1")
    throw Error("Lance le serveur local ATLAS.")
  const res = await fetch("/ml/" + op, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Atlas-Client": "2" },
    body: JSON.stringify({ schema: 2, mode, data }),
    redirect: "error",
    signal: AbortSignal.timeout(95000),
  })
  const v = await res.json()
  if (v.error || !res.ok) throw Error(v.error || "Calcul impossible")
  return v
}
