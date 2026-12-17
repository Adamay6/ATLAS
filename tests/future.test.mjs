import test from "node:test"
import assert from "node:assert/strict"
import { add, all, amount, dow, gap, make, minutes, series, sum } from "../src/core.ts"
import { finances } from "../src/money.ts"
import { availability } from "../src/planning.ts"
import { seed } from "../src/seeds.ts"
import { compare, initialChoices, observe, priorities } from "../src/v3/future.ts"
import { buildBook } from "../src/v3/book.ts"

const today = "2026-12-17"
const demo = seed("demo", null, today)
const choices = initialChoices(demo)
const defaults = priorities(demo, today)
const options = { today, priorities: defaults }
const result = compare(demo, choices, options)

test("V3 · cas de référence piloté par les objectifs et le calendrier", () => {
  assert.equal(result.cash, finances(demo, today).bal)
  assert.equal(defaults.target, result.cash + 400)
  assert.equal(result.recommended, choices[2].id)
  assert.deepEqual(result.missing, [])
  const { free, dates } = availability(demo, add(today, 1), 0)
  for (const o of result.outcomes) {
    assert.ok(o.feasible && o.pareto)
    assert.equal(o.study, 12)
    assert.equal(
      sum(o.slots, (s) => minutes(s.end) - minutes(s.start)),
      o.choice.hours * 60,
    )
    for (const s of o.slots) {
      const i = dates.indexOf(s.date)
      assert.ok(i >= 0 && free[i].some(([a, b]) => a <= minutes(s.start) && b >= minutes(s.end)))
    }
    assert.equal(o.gain, amount(o.extraIncome - o.extraCost))
  }
  for (const [priority, index] of [
    ["money", 1],
    ["time", 0],
  ]) {
    const r = compare(demo, choices, { today, priorities: { ...defaults, priority } })
    assert.equal(r.recommended, choices[index].id)
  }
})

test("V3 · sources immuables, mêmes tirages par option et par horizon", () => {
  const before = JSON.stringify(demo)
  const reordered = compare(demo, [choices[0], choices[2], choices[1]], options)
  assert.deepEqual(reordered.outcomes[2], result.outcomes[1])
  const shorter = compare(demo, choices, { ...options, months: 1 })
  const again = compare(demo, choices, { ...options, seed: 123 })
  assert.notDeepEqual(again.outcomes[0].trajectory, result.outcomes[0].trajectory)
  for (const [i, o] of shorter.outcomes.entries()) {
    assert.deepEqual(o.trajectory, result.outcomes[i].trajectory.slice(0, o.trajectory.length))
    for (const v of o.trajectory) assert.ok(v.p10 <= v.p50 && v.p50 <= v.p90)
  }
  assert.equal(before, JSON.stringify(demo))
})

test("V3 · achat à J+1, versement à terme échu, combinaison et chocs en euros", () => {
  const combo = { ...choices[1], monthlyCost: -50, purchase: 360, monthlyIncome: 120 }
  const [a, b] = compare(demo, [choices[0], combo], options).outcomes
  assert.equal(b.extraIncome, 3350)
  assert.equal(b.extraCost, 574)
  assert.equal(b.gain, 2776)
  assert.equal(b.trajectory[0].p50, a.trajectory[0].p50)
  assert.ok(b.trajectory[1].p50 < a.trajectory[1].p50 - 310)
  const f = b.sensitivity.find((x) => x.name.includes("horaire"))
  assert.equal(f.delta, -299)
  assert.equal(b.sensitivity.find((x) => x.name.includes("mensuels")).delta, -75)
})

test("V3 · risque de passage sous zéro même lorsque la médiane finale est positive", () => {
  const hit = { ...choices[0], id: "shock", purchase: result.cash + 1000, monthlyIncome: 1600 }
  const dominated = { ...choices[0], id: "loss", purchase: 20 }
  const r = compare(demo, [choices[0], hit, dominated], options)
  assert.ok(r.outcomes[1].balance > 0)
  assert.equal(r.outcomes[1].risk, 1)
  assert.equal(r.outcomes[1].feasible, false)
  assert.equal(r.outcomes[2].pareto, false)
  assert.equal(r.recommended, choices[0].id)
})

test("V3 · impossibilités d’agenda, temps de trajet et week-end", () => {
  const offer = { ...choices[1], pattern: "weekend" }
  const r = compare(demo, [offer, { ...choices[2], study: 90 }], options)
  assert.equal(r.recommended, "")
  assert.ok(r.outcomes[0].shortfall > 0)
  assert.ok(r.outcomes[0].slots.every((s) => dow(s.date) >= 5))
  assert.ok(r.outcomes[1].deficit > 0)
  const evening = compare(demo, [{ ...choices[2], hours: 2, pattern: "evenings", commute: 0 }], options)
    .outcomes[0]
  assert.ok(evening.slots.length && evening.slots.every((s) => s.start >= "17:00"))
  const late = structuredClone(demo)
  late.rows.push(make("task", "Projet", { date: add(today, 1), duration: 800, priority: 1 }))
  assert.equal(compare(late, choices, options).recommended, "")
})

test("V3 · consentement, absence de fuite des observations futures", () => {
  const d = structuredClone(demo)
  d.lab.obs.push(...d.lab.obs.map((r) => ({ ...r, actual: 999, date: add(today, 1) })))
  assert.deepEqual(compare(d, choices, options).outcomes, result.outcomes)
  d.lab.consent = false
  const refused = compare(d, choices, options)
  delete d.lab
  assert.deepEqual(refused, compare(d, choices, options))
  assert.notEqual(refused.outcomes[0].free, result.outcomes[0].free)
})

test("V3 · démarrage à froid et anniversaires de calendrier, année bissextile", () => {
  const d = seed("perso")
  for (const [months, end] of [
    [1, "2024-02-29"],
    [3, "2024-04-30"],
    [6, "2024-07-31"],
    [12, "2025-01-31"],
  ]) {
    const r = compare(d, initialChoices(d), { today: "2024-01-31", months })
    assert.equal(r.end, end)
    assert.equal(r.recommended, "")
    assert.equal(r.draws, 0)
    assert.equal(r.outcomes[0].risk, null)
    assert.equal(r.outcomes[0].goalChance, null)
    assert.equal(r.outcomes[0].cost, 9 * gap(r.start, end))
  }
})

test("V3 · panier journalier couplé et montants déjà saisis sans double compte", () => {
  const d = seed("perso")
  const account = make("account", "Caisse", { balance: 100 })
  const tx = (v, i, type = "Dépense") =>
    make("tx", "Test", { date: add(today, i), account: account.id, amount: v, cat: "Autre", type })
  d.rows.push(account, ...series(28).flatMap((i) => [tx(3, -i), tx(2, -i, "Revenu")]))
  d.rows.push(tx(5, 1), tx(1, 1, "Revenu"), { ...tx(9, 1), fixed: true })
  const book = buildBook(d, today, add(today, 2))
  assert.equal(book.days[0].cost, 1400)
  assert.equal(book.days[0].income, 100)
  assert.deepEqual(book.days[0].samples[0], { cost: 0, income: 100 })
  assert.deepEqual(book.days[1].samples[0], { cost: 300, income: 200 })
  assert.equal(book.weeks, 4)
  assert.equal(book.cash, 72)
})

test("V3 · suivi uniquement après saisie nouvelle et dans l’horizon sauvegardé", () => {
  const d = structuredClone(demo)
  const tx = (day) =>
    make("tx", "Exemple", {
      date: add(today, day),
      account: all(d, "account")[0].id,
      amount: 19.2,
      cat: "Transport",
      type: "Dépense",
    })
  d.rows.push(tx(1))
  const o = compare(d, choices, options).outcomes[1]
  assert.equal(observe(d, o, add(today, 2)), null)
  d.rows.push(tx(2), tx(3), tx(150))
  assert.equal(observe(d, o, today), null)
  const f = observe(d, o, add(today, 2))
  assert.equal(f.date, add(today, 2))
  assert.equal(f.actual, finances(d, f.date).bal)
  assert.equal(f.expected, o.trajectory[2].p50)
  assert.equal(f.delta, amount(f.actual - f.expected))
  assert.equal(observe(d, o, add(today, 160)).date, add(today, 3))
})

test("V3 · rejette les paramètres ambigus ou non finis", () => {
  for (const c of [
    [],
    [choices[0], choices[0]],
    [{ ...choices[1], rate: NaN }],
    [{ ...choices[1], hours: -1 }],
  ])
    assert.throws(() => compare(demo, c, options))
  for (const change of [{ draws: 0 }, { months: 2 }, { today: "2025-02-29" }])
    assert.throws(() => compare(demo, choices, { ...options, ...change }))
})
