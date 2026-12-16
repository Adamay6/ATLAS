import test from "node:test"
import assert from "node:assert/strict"
import { seed } from "../src/seeds.ts"
import { restore } from "../src/io.ts"
import { profile, all, make } from "../src/core.ts"
import { week } from "../src/ml/week.ts"
import { ledger } from "../src/ml/data.ts"
import { fit, match, extract, blankCV, gaps } from "../src/ml/language.ts"
import { match as legacy } from "./baseline-jobs.ts"

const p = { skills: "Python" },
  today = "2026-12-16",
  demo = seed("demo", null, today)
test("Régression de la V1 et citations exactes", () => {
  const s = "C'est un poste Python. Docker non requis. Tableau de bord."
  assert.equal(legacy(s, p).score, 25)
  const m = match(s, p)
  assert.equal(m.score, 100)
  assert.deepEqual(m.found, ["Python"])
  assert.equal(m.evidence[1].level, "Non requis")
  for (const e of m.evidence) assert.equal(s.slice(e.start, e.end), e.token)
})
test("Critères manquants exclus et exigences pondérées", () => {
  const f = fit("Python obligatoire. Docker facultatif.", p, blankCV)
  assert.equal(f.result, 83)
  assert.equal(f.den, 40)
  assert.equal(match("Aucun prérequis.", p).score, null)
  assert.equal(extract("K8s required")[0].skill, "Kubernetes")
  assert.equal(
    gaps([{ offer: "Python SQL" }, { offer: "SQL Docker" }], p).tech.find((x) => x.skill === "SQL").gain,
    1,
  )
})
test("18 mois de démonstration reproductibles et aucun apprentissage personnel initial", () => {
  const l = ledger(demo, today)
  assert.equal(l.daily.length, 548)
  const second = seed("demo", null, today)
  assert.deepEqual(l, ledger(second, today))
  assert.deepEqual(demo.lab.obs, second.lab.obs)
  const personal = seed("perso", null, today)
  assert.equal(personal.lab, undefined)
  assert.deepEqual(ledger(personal, today).daily, [new Array(20).fill(0)])
})
test("Restauration V1, V2, cloisonnement des espaces et rejet des artefacts", () => {
  const old = { version: 1, mode: "perso", stamp: 0, rows: [profile(seed("perso"))] }
  assert.deepEqual(restore(JSON.stringify(old), "perso"), old)
  assert.throws(() => restore(JSON.stringify(demo), "perso"))
  assert.throws(() => restore(JSON.stringify({ ...old, lab: demo.lab }), "perso"))
  const d = restore(
    JSON.stringify({ ...demo, lab: { ...demo.lab, runs: [{ malicious: true }] } }),
    "demo",
  )
  assert.deepEqual(d.lab.obs, demo.lab.obs)
  assert.equal(d.lab.runs, undefined)
})
test("L’entrée financière exclut virements, noms et dates futures de X", () => {
  const d = seed("perso", null, today)
  const tx = (date, type, amount, cat) => d.rows.push(make("tx", "SECRET", { date, type, amount, cat }))
  tx(today, "Virement", 800, "Autre")
  tx(today, "Dépense", 20, "Alimentation")
  tx("2026-12-17", "Revenu", 1800, "Autre")
  const a = ledger(d, today)
  assert.equal(a.daily[0][0], 20)
  assert.equal(a.daily[0][19], 0)
  assert.equal(a.future[0].at(-1), 1800)
  assert.ok(!JSON.stringify(a).includes("SECRET"))
})
test("Les créneaux réservés, trajets et pauses sont indisponibles pour CP-SAT", () => {
  const a = week(demo, today, 480)
  for (const r of demo.rows.filter(
    (x) => ["event", "exam", "session", "block"].includes(x.kind) && x.date === today,
  )) {
    const t = Number(r.time.slice(0, 2)) * 60 + Number(r.time.slice(3))
    assert.ok(a.slots.every(([l, h]) => h <= t - r.travel - 10 || l >= t + r.duration + r.travel + 10))
  }
  const t = all(demo, "task")[0]
  const b = make("block", t.title, { task: t.id, date: today, time: "17:30", duration: 20 })
  const v = week({ ...demo, rows: [...demo.rows, b] }, today, 480, [t.id]).tasks.find(
    (x) => x.id === t.id,
  )
  assert.equal(v.duration, t.duration - 20)
  assert.equal(v.hard, true)
})
