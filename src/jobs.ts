import type { Data, Row } from "./core.ts"
import { all, gap, states, today } from "./core.ts"
import {match} from "./ml/language.ts"
export {match}
export function rank(r: Row, p: Row, t = today()) {
  const score = match(r.offer || r.title, p).score
  const urgent = r.follow ? Math.max(0, 30 - 5 * Math.max(0, gap(t, r.follow))) : 0
  return { score, urgent, points: (score || 0) * 0.7 + urgent }
}
export function jobStats(d: Data, space = "") {
  const a = all(d, "job").filter((r) => (!space || r.space === space) && r.status !== states[0])
  const n = a.length,
    rate = (k: number) => (n ? Math.round((k * 100) / n) + " %" : "—")
  const delays = a
    .filter((r) => r.response && r.date && r.response >= r.date)
    .map((r) => gap(r.date, r.response))
  return {
    n,
    answer: rate(a.filter((r) => r.response || states.indexOf(r.status) >= 2).length),
    interview: rate(
      a.filter((r) => r.status === states[2] || r.history?.some((h: {status:string}) => h.status === states[2]))
        .length,
    ),
    refusal: rate(a.filter((r) => r.status === states[4]).length),
    win: rate(a.filter((r) => r.status === states[3]).length),
    delay: delays.length ? delays.reduce((a, b) => a + b) / delays.length : null,
  }
}
