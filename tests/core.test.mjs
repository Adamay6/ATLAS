import { test } from "node:test"
import assert from "node:assert/strict"
import {
  all,
  add,
  by,
  events,
  make,
  minutes,
  grade,
  semester,
  profile,
  progress,
  reminders,
  kcal,
  moving,
  risk,
  states,
  gap,
} from "../src/core.ts"
import { seed, program, simDefaults } from "../src/seeds.ts"
import { validate, prepare, fresh, linked } from "../src/schema.ts"
import { scenario, finances, flows, account, category, anomaly } from "../src/money.ts"
import { plan } from "../src/planning.ts"
import { checkShift } from "../src/shift.ts"
import { match, rank, jobStats } from "../src/jobs.ts"
import { parseCSV, bankDate, bankNumber, importBank, csv, restore } from "../src/io.ts"
import { insights } from "../src/insights.ts"
const t = "2027-02-01"
function base() {
  const d = seed("perso")
  const a = make("account", "A", { balance: 1000 }),
    b = make("account", "B", { balance: 0 })
  d.rows.push(a, b)
  return { d, a, b }
}
function put(d, k, p) {
  const r = prepare(fresh(d, k, { title: "Test", ...p }))
  d.rows.push(r)
  return r
}
test("Jours civils, année bissextile et changements d’heure", () => {
  assert.equal(add("2028-02-28", 1), "2028-02-29")
  assert.equal(gap("2027-03-26", "2027-03-30"), 4)
})
test("Les deux espaces restent isolés, même pendant une restauration", () => {
  const demo = seed("demo", null, t),
    p = seed("perso")
  assert.equal(p.rows.length, 1)
  assert.throws(() => restore(JSON.stringify(demo), "perso"))
  for (const d of [demo, p])
    assert.deepEqual(restore(JSON.stringify(d), d.mode), JSON.parse(JSON.stringify(d)))
})
test("Un document joint survit à la sauvegarde, mais pas dans le CSV", () => {
  const { d } = base()
  put(d, "paper", { doc: { name: "a.pdf", src: "data:application/pdf;base64,QQ==" } })
  assert.ok(restore(JSON.stringify(d), "perso").rows.at(-1).doc.src)
  assert.ok(!csv(d.rows).includes("base64"))
})
test("Les imports incohérents sont refusés", () => {
  const { d, a } = base()
  a.balance = "NaN"
  assert.throws(() => restore(JSON.stringify(d), "perso"))
  a.balance = 0
  d.rows.push(a)
  assert.throws(() => restore(JSON.stringify(d), "perso"))
})
test("Les virements internes ne changent pas le solde agrégé", () => {
  const { d, a, b } = base()
  const r = put(d, "tx", { type: "Virement", amount: 120, account: a.id, to: b.id, date: t })
  const f = finances(d, t)
  assert.equal(f.bal, 1000)
  assert.equal(f.spent, 0)
  assert.equal(account(b, f.tx), 120)
  assert.ok(linked(d, a))
  assert.ok(validate(d, { ...r, to: a.id }))
})
test("Budgets et fin de mois avec prélèvement et réserve", () => {
  const { d, a } = base()
  put(d, "tx", { account: a.id, title: "Lidl", amount: 14, date: "2027-02-26" })
  put(d, "tx", { account: a.id, title: "Loyer", amount: 400, date: "2027-02-28" })
  put(d, "goal", {
    group: "Finances",
    target: 100,
    value: 20,
    monthly: 200,
    date: "2027-03-03",
    start: t,
  })
  const f = finances(d, "2027-02-27")
  assert.equal(f.bal, 986)
  assert.equal(f.available, 506)
  assert.equal(f.perDay, 253)
  assert.equal(f.eaten, 14)
  assert.equal(finances(d, "2027-02-28").days, 1)
})
test("Une récurrence du 31 passe au dernier jour puis retrouve le 31", () => {
  const { d } = base()
  put(d, "repeat", { amount: 125, type: "Revenu", date: "2027-01-31", end: "2027-04-02" })
  assert.deepEqual(
    flows(d, "2027-06-15").map((r) => r.date),
    ["2027-01-31", "2027-02-28", "2027-03-31"],
  )
})
test("Prévision sans extrapolation sur un historique trop court", () => {
  const { d } = base()
  put(d, "tx", { amount: 20, date: t })
  put(d, "repeat", { date: add(t, 5), amount: 12, freq: "Chaque semaine" })
  const f = finances(d, t)
  assert.equal(f.daily, 0)
  assert.equal(f.predict(7), 980 - 63 - 12)
})
test("Prévision sur 30 jours avec historique et alimentation déjà prévue", () => {
  const { d } = base()
  for (let i = 0; i < 6; i++) put(d, "tx", { amount: 10, date: add(t, -3 * i) })
  put(d, "tx", { date: add(t, 4), amount: 18, cat: "Alimentation" })
  const f = finances(d, t)
  assert.equal(f.daily, 60 / 16)
  assert.equal(f.predict(30), 940 - 270 - (30 * 60) / 16)
})
test("Écart alimentaire et salaire hypothétique", () => {
  const r = make("sim", "Projet", { ...simDefaults, meals: 12, hours: 0, ratio: 80 })
  assert.equal(scenario(r, 9).curve[90], -270)
  r.hours = 4
  const x = scenario(r, 9)
  assert.equal(x.gross, 50.04)
  assert.equal(x.net, 40.032)
  r.rate = 0
  assert.equal(scenario(r, 9).need, null)
  assert.equal(scenario(r, 9).load, 5)
})
test("Détection robuste au-delà de six observations", () => {
  const { d } = base()
  const target = put(d, "tx", { date: t, amount: 60 })
  for (let i = 1; i <= 5; i++) put(d, "tx", { date: add(t, -i), amount: 10 })
  assert.equal(anomaly(target, all(d, "tx")), null)
  put(d, "tx", { date: add(t, -6), amount: 10 })
  assert.equal(anomaly(target, all(d, "tx")).limit, 17.5)
})
test("Import bancaire avec guillemets, virgule française et doublons", () => {
  const { d, a } = base(),
    data = parseCSV(
      'Jour;Texte;Somme\n01/02/2027;"Lidl; marché";-12,45\n01/02/2027;"Lidl; marché";-12,45\n31/02/2027;x;5',
    )
  const q = importBank(d, data.slice(1), [0, 1, 2, -1, -1, -1, -1], a.id)
  assert.equal(q.good.length, 1)
  assert.equal(q.duplicates.length, 1)
  assert.deepEqual(q.bad, [4])
  assert.equal(q.good[0].cat, "Alimentation")
  assert.equal(bankNumber("1 234,56 €"), 1234.56)
  assert.equal(bankDate("31/02/2027"), "")
  d.rows.push(...q.good)
  assert.equal(importBank(d, data.slice(1), [0, 1, 2, -1, -1, -1, -1], a.id).good.length, 0)
})
test("Deux colonnes débit et crédit, export CSV sans formule active", () => {
  const { d, a } = base()
  const res = importBank(
    d,
    [
      [t, "=1+1", "23", ""],
      [t, "Salaire", "", "45"],
    ],
    [0, 1, -1, 2, 3, -1, -1],
    a.id,
  )
  assert.equal(res.good[1].type, "Revenu")
  assert.ok(csv(res.good).includes("'=1+1"))
})
test("Note inconnue, zéro réel et moyenne pondérée", () => {
  const { d } = base(),
    s = put(d, "sem", {}),
    u = put(d, "unit", { sem: s.id, target: 10 })
  put(d, "grade", { unit: u.id, coef: 2, mark: 0 })
  const e = put(d, "grade", { unit: u.id, coef: 3 })
  const g = all(d, "grade")
  assert.equal(grade(u, g).avg, 0)
  assert.equal(grade(u, g).need, 50 / 3)
  assert.equal(grade(u, g, { [e.id]: 20 }).avg, 12)
  assert.equal(e.mark, undefined)
  assert.equal(grade(u, []).avg, null)
})
test("Compensation, coefficients, plancher et crédits", () => {
  const { d } = base(),
    s = put(d, "sem", { compensate: true, floor: 7 })
  const u = put(d, "unit", { sem: s.id, coef: 1 }),
    v = put(d, "unit", { sem: s.id, coef: 3 })
  put(d, "grade", { unit: u.id, mark: 8 })
  put(d, "grade", { unit: v.id, mark: 12 })
  const result = () => semester([u, v], all(d, "grade"), s)
  assert.equal(result().avg, 11)
  assert.ok(result().passed)
  assert.equal(result().credits, 12)
  s.floor = 9
  assert.equal(result().passed, false)
  s.compensate = false
  assert.equal(result().credits, 6)
})
test("Compétences lexicales, frontières des mots et absence de score", () => {
  const p = profile(seed("perso"))
  p.skills = "C, Python, SQL, scikit-learn, Java"
  const r = match("JavaScript et python ; sklearn, SQL, C++", p)
  assert.deepEqual(r.have.sort(), ["Python", "SQL", "scikit-learn"].sort())
  assert.equal(r.score, 60)
  assert.equal(match("Bonjour", p).score, null)
})
test("Taux de réponse, délai et historique des entretiens", () => {
  const { d } = base()
  const r = put(d, "job", {
    company: "Studio",
    date: t,
    response: add(t, 5),
    status: states[2],
    follow: t,
  })
  const old = prepare({ ...r, status: states[4] }, r)
  Object.assign(r, old)
  assert.equal(jobStats(d).delay, 5)
  assert.equal(jobStats(d).interview, "100 %")
  assert.equal(rank(r, profile(d), t).urgent, 30)
})
test("Planification avec trajet, pause, échéance et dépendances", () => {
  const { d } = base()
  Object.assign(profile(d), {
    days: ["0"],
    open: "08:00",
    close: "13:00",
    rest: 60,
    breakAt: "12:00",
    pause: 10,
    chunk: 45,
  })
  put(d, "event", { date: t, time: "09:00", duration: 60, travel: 20 })
  const a = put(d, "task", { duration: 30, date: t, priority: 3 }),
    b = put(d, "task", { duration: 45, date: t, priority: 1, deps: [a.id] })
  const c = put(d, "task", { duration: 90, date: t, priority: 3, deps: [b.id] })
  const q = plan(d, t, 0)
  assert.equal(q.blocks[0].task, a.id)
  assert.equal(q.blocks[0].time, "08:00")
  assert.equal(q.blocks[1].time, "10:30")
  assert.ok(q.unplaced.some((x) => x.task.id === c.id))
  assert.ok(validate(d, { ...a, deps: [c.id] }))
  assert.ok(q.blocks.every((r) => minutes(r.time) + r.duration <= 720))
})
test("Un travail peut déplacer une révision et signaler un conflit de trajet", () => {
  const { d } = base()
  Object.assign(profile(d), { open: "09:00", close: "12:00", pause: 0, rest: 0, days: ["0"] })
  put(d, "task", { date: t, group: "Université", duration: 120 })
  put(d, "event", { date: t, time: "11:15", duration: 30 })
  const r = make("sim", "Option", { ...simDefaults, weekday: "0", time: "09:00", hours: 2 })
  const check = checkShift(d, r, t, 0)
  assert.equal(check.conflicts.length, 1)
  assert.equal(check.before.study, 120)
  assert.ok(check.studyChange < 0)
  assert.equal(all(d, "event").length, 1)
})
test("Le planning ne recrée pas un créneau déjà validé", () => {
  const { d } = base()
  put(d, "task", { duration: 60, date: t })
  d.rows.push(...plan(d, t, 0).blocks)
  assert.equal(plan(d, t, 0).blocks.length, 0)
})
test("Passeport au mois seul et seuil à J−60", () => {
  const { d } = base(),
    r = put(d, "paper", { expiry: "2027-02" })
  assert.equal(reminders(r, t).length, 0)
  assert.ok(insights(d, t).some((x) => x.heading.includes("Précise")))
  r.date = add(t, 60)
  assert.equal(reminders(r, t)[0], 60)
  r.done = true
  assert.equal(reminders(r, t).length, 0)
})
test("12 semaines, coût énergétique et moyenne glissante", () => {
  const a = program(t)
  assert.equal(a.length, 48)
  assert.equal(a.at(-1).date, add(t, 83))
  assert.equal(kcal(make("meal", "Repas", { protein: 20, carbs: 30, fat: 10 })), 290)
  assert.deepEqual(moving([1, 2, 4], 2), [1, 1.5, 3])
})
test("Une cible en retard est signalée et une cible atteinte plafonne à 100 %", () => {
  const r = make("goal", "Cible", { start: add(t, -90), date: add(t, 20), target: 100, value: 30 })
  assert.ok(risk(r, t))
  r.value = 150
  assert.equal(progress(r), 100)
  assert.ok(!risk(r, t))
})
