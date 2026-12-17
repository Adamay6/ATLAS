import { writeFileSync } from "node:fs"
import assert from "node:assert/strict"
import { add, amount, median, next, series, sum } from "../src/core.ts"
import { seed } from "../src/seeds.ts"
import { accountsAt } from "../src/v3/book.ts"
import { compare, initialChoices, priorities } from "../src/v3/future.ts"

const today = "2026-12-17"
const data = seed("demo", null, today)
const choices = initialChoices(data)
const settings = { today, draws: 400, seed: 2741 }
const result = compare(data, choices, settings)
assert.deepEqual(result, compare(data, choices, settings))
const timings = [1, 3, 6, 12].map((months) => {
  const run = () => compare(data, choices, { ...settings, months })
  run()
  const runs = series(30)
    .map(() => {
      const t = performance.now()
      run()
      return performance.now() - t
    })
    .sort((a, b) => a - b)
  return {
    months,
    n: runs.length,
    medianMs: amount(median(runs)),
    p95Ms: amount(runs[Math.ceil(0.95 * runs.length) - 1]),
  }
})
const baseline = priorities(data, today)
const recommendations = ["balance", "money", "time"].map((priority) => {
  const r = compare(data, choices, { ...settings, priorities: { ...baseline, priority } })
  return { priority, id: r.recommended }
})
// Douze origines consécutives, même quantième. Aucun mouvement futur ponctuel
// n'est disponible lors de la simulation. Les récurrences historiques sont connues.
const records = series(12).map((i) => {
  const start = add(next(today, i - 12), 16)
  const available = {
    ...data,
    rows: data.rows.filter((r) => !r.date || r.date <= start),
    lab: undefined,
  }
  const r = compare(available, [choices[0]], { ...settings, today: start, months: 1 })
  const { p10, p50, p90 } = r.outcomes[0].trajectory.at(-1)
  const actual = accountsAt(data, r.end)
  return {
    start,
    end: r.end,
    p10,
    p50,
    p90,
    actual,
    error: amount(p50 - actual),
    covered: actual >= p10 && actual <= p90,
  }
})
const backtest = {
  n: records.length,
  mae: amount(sum(records, (r) => Math.abs(r.error)) / records.length),
  covered: records.filter((r) => r.covered).length,
  records,
}
const report = {
  node: process.version,
  platform: process.platform,
  arch: process.arch,
  source: "synthetic",
  settings,
  timings,
  recommendations,
  cash: result.cash,
  target: baseline.target,
  outcomes: result.outcomes.map(
    ({ choice, balance, gain, risk, goalChance, free, study, feasible, pareto }) => ({
      id: choice.id,
      balance,
      gain,
      risk,
      goalChance,
      free,
      study,
      feasible,
      pareto,
    }),
  ),
  backtest,
}
writeFileSync(new URL("./future.json", import.meta.url), JSON.stringify(report, null, 2) + "\n")
console.log({
  timings,
  recommendations,
  outcomes: report.outcomes,
  mae: backtest.mae,
  covered: backtest.covered,
  n: backtest.n,
})
