import { seed } from "../src/seeds.ts"
import { add, gap, make, minutes, profile } from "../src/core.ts"
import { random } from "../src/ml/synthetic.ts"
import { finances } from "../src/money.ts"
import { ledger } from "../src/ml/data.ts"
import { week } from "../src/ml/week.ts"
import { plan } from "../src/planning.ts"
const t = "2026-12-16",
  d = seed("demo", null, t)
const rand = random(847),
  pick = (n) => Math.floor(rand() * n)
const cases = []
for (let i = 0; i < 40; i++) {
  const c = seed("perso", null, t)
  Object.assign(profile(c), {
    open: "09:00",
    close: "13:00",
    breakAt: "11:00",
    rest: 30,
    days: ["2", "3", "4"],
    chunk: 75,
    pause: 10,
  })
  for (let j = 0; j < 3; j++)
    if (pick(3) !== 0)
      c.rows.push(
        make("event", "Cours", {
          date: add(t, j),
          time: pick(2) ? "09:00" : "11:45",
          duration: 30 + pick(4) * 10,
          travel: 10,
        }),
      )
  const n = 4 + pick(5)
  for (let j = 0; j < n; j++)
    c.rows.push(
      make("task", "T" + j, {
        id: "T" + j,
        priority: 1 + pick(3),
        duration: 15 * (1 + pick(6)),
        date: add(t, pick(3)),
        time: pick(2) ? "12:30" : "13:00",
        deps: j && pick(5) === 0 ? ["T" + (j - 1)] : [],
        group: "Personnel",
      }),
    )
  const input = week(c, t, 480)
  const start = performance.now()
  const baseline = plan(c, t, 480)
  const ms = performance.now() - start
  cases.push({
    input,
    ms,
    blocks: baseline.blocks.map((r) => ({
      id: r.task,
      start: gap(t, r.date) * 1440 + minutes(r.time),
      duration: r.duration,
    })),
  })
}
console.log(
  JSON.stringify({
    cases,
    v1: [7, 30, 90].map(finances(d, t).predict),
    ledger: ledger(d, t),
    observations: d.lab.obs,
    week: week(d, t, 480),
    annotations: d.lab.annotations,
  }),
)
