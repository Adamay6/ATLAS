import test from "node:test"
import assert from "node:assert/strict"
import { make, iso, pad } from "../src/core.ts"
import { seed } from "../src/seeds.ts"
import { evolve, space } from "../src/v3/state.ts"
import { restore } from "../src/io.ts"
import {
  bankTable,
  readCalendar,
  readOffer,
  readBank,
  review,
  importPlan,
  undoPlan,
} from "../src/v3/connectors.ts"

const d = seed("perso")
const account = make("account", "Exemple", { balance: 0 })
d.rows.push(account)
const ics = (...items) =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    ...items.map((s) => "BEGIN:VEVENT\n" + s + "\nEND:VEVENT"),
    "END:VCALENDAR",
  ]
    .join("\n")
    .replace(/\n/g, "\r\n")
const apply = (data, preview) => {
  const { rows, delta } = importPlan(data, preview)
  return { ...data, rows: [...data.rows, ...rows], atlas: evolve(data, rows, new Set(), delta) }
}
const undo = (data, plan) => {
  const removed = new Set(plan.remove)
  return {
    ...data,
    rows: data.rows.filter((r) => !removed.has(r.id)),
    atlas: evolve(data, [], removed, plan.delta),
  }
}

test("ICS · replier les lignes, distinguer les alarmes et découper à minuit", () => {
  const p = readCalendar(
    d,
    ics(
      "SUMMARY:Séance de co\n de\\, test\nDTSTART:20260628T234000\nDTEND:20260629T001000\nLOCATION:Forum\nDESCRIPTION:A\\nB\nBEGIN:VALARM\nDESCRIPTION:Alarme\nEND:VALARM",
      "DTSTART;VALUE=DATE:20260630\nSUMMARY:Journée libre",
    ),
  )
  assert.equal(p.drafts.length, 3)
  assert.equal(p.drafts[0].row.title, "Séance de code, test")
  assert.equal(p.drafts[0].row.notes, "Forum\nA\nB")
  assert.deepEqual(
    p.drafts.map((v) => [v.row.date, v.row.time, v.row.duration]),
    [
      ["2026-06-28", "23:40", 20],
      ["2026-06-29", "00:00", 10],
      ["2026-06-30", "00:00", 1440],
    ],
  )
  assert.equal(importPlan(d, p).rows.length, 3)
})

test("ICS · convertir les fuseaux en heure de la machine, été et hiver", () => {
  const p = readCalendar(
    d,
    ics(
      "DTSTART;TZID=Europe/Paris:20260701T110000\nDURATION:PT35M\nSUMMARY:Projet",
      "DTSTART;TZID=Europe/Paris:20260101T100000\nDURATION:PT35M\nSUMMARY:Formation",
      "DTSTART:20260101T090000Z\nDURATION:PT35M\nSUMMARY:Copie",
    ),
  )
  const local = (s) => {
    const instant = new Date(s + "T09:00:00Z")
    return [iso(instant), pad(instant.getHours()) + ":" + pad(instant.getMinutes())]
  }
  assert.deepEqual(
    p.drafts.map((v) => [v.row.date, v.row.time]),
    [local("2026-07-01"), local("2026-01-01"), local("2026-01-01")],
  )
})

test("ICS · série hebdomadaire bornée et exclusion explicite", () => {
  const p = readCalendar(
    d,
    ics(
      "SUMMARY:Exercice\nDTSTART:20260105T090000\nDTEND:20260105T094500\nRRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=5\nEXDATE:20260107T090000",
    ),
  )
  assert.deepEqual(
    p.drafts.map((v) => v.row.date),
    ["2026-01-05", "2026-01-12", "2026-01-14", "2026-01-19"],
  )
  assert.ok(p.drafts.every((x) => x.row.duration === 45))
})

test("ICS · une série sans borne exige une date de fin explicite", () => {
  const text = ics("SUMMARY:Lecture\nDTSTART:20260406T143000\nDURATION:PT35M\nRRULE:FREQ=DAILY")
  assert.equal(readCalendar(d, text).drafts.length, 0)
  assert.equal(readCalendar(d, text, "2026-04-10").drafts.length, 5)
  assert.throws(() => readCalendar(d, text, "2026-02-31"), /fin/)
})

test("ICS · signaler les erreurs et séries non représentables au lieu d’inventer des dates", () => {
  assert.throws(() => readCalendar(d, "erreur"), /calendrier ICS/)
  const p = readCalendar(
    d,
    ics(
      "DTSTART:20260230T160000",
      "DTSTART;TZID=Inconnue:20260101T110000\nDURATION:PT1H",
      "DTSTART:20260101T110000\nDURATION:PT1H\nRRULE:FREQ=DAILY",
      "DTSTART:20260406T143000\nSTATUS:CANCELLED",
    ),
  )
  assert.equal(p.drafts.length, 0)
  assert.equal(p.warnings.length, 4)
})

test("CSV · normaliser les montants signés et dédupliquer après correction", () => {
  const table = bankTable(
    "Date;Libellé;Montant\n03/05/2026;Courses;-12,34\n03/05/2026;Autre;-12,34\n04/05/2026;Salaire;1 250,00",
  )
  const p = readBank(d, table, account.id)
  assert.equal(p.drafts[0].row.amount, 12.34)
  assert.equal(p.drafts[0].row.type, "Dépense")
  assert.equal(p.drafts[2].row.type, "Revenu")
  assert.equal(p.drafts[2].row.amount, 1250)
  assert.equal(importPlan(d, p).rows.length, 3)
  p.drafts[1].row.title = "  COURSES   "
  assert.equal(importPlan(d, p).rows.length, 2)
  const next = apply(d, p)
  const again = readBank(next, table, account.id)
  assert.deepEqual(
    review(next, again.drafts).map((i) => i.duplicate),
    [true, false, true],
  )
  p.drafts[0].include = false
  assert.equal(importPlan(d, p).rows[0].id, p.drafts[1].row.id)
})

test("CSV · préserver les anomalies de débit/crédit pour correction", () => {
  const table = bankTable(
    "Date;Libellé;Débit;Crédit\n07/05/2026;Cinéma;10;\n08/05/2026;Remboursement;;6\n09/05/2026;Doute;32;16",
  )
  const p = readBank(d, table, account.id)
  assert.deepEqual(
    p.drafts.map((v) => v.row.amount),
    [10, 6, undefined],
  )
  assert.throws(() => importPlan(d, p), /Corrige/)
  p.drafts[2].row.amount = 12.345
  assert.throws(() => importPlan(d, p), /Corrige/)
  p.drafts[2].row.amount = 16
  assert.equal(importPlan(d, p).rows.length, 3)
  assert.throws(() => readBank(d, table, "absent"), /compte/)
  table.map[1] = 0
  assert.throws(() => readBank(d, table, account.id), /colonne/)
})

test("CSV · les montants ambigus restent à corriger et les virements ne passent pas silencieusement", () => {
  const table = bankTable(
    "\uFEFFDate;Libellé;Montant;Type\n2026-03-07;Livres;12.29,11;Dépense\n2026-03-07;Entre comptes;20;Virement\n2026-03-07;Salaire;1.253,95;Revenu",
  )
  const p = readBank(d, table, account.id)
  assert.equal(p.drafts[0].row.amount, undefined)
  assert.deepEqual(
    review(d, p.drafts).map((i) => !!i.issue),
    [true, true, false],
  )
  p.drafts[0].include = p.drafts[1].include = false
  assert.equal(importPlan(d, p).rows[0].amount, 1253.95)
})

test("Offre · vérifier la société, les indices textuels et le statut avant enregistrement", () => {
  const text = "Poste : Développeur\nLieu : Paris\nSalaire : 28 000 €\nAlternance Python et SQL"
  const p = readOffer(d, text, true)
  assert.throws(() => importPlan(d, p), /Corrige/)
  p.drafts[0].row.company = "Exemple"
  const [job] = importPlan(d, p).rows
  assert.equal(job.title, "Développeur")
  assert.equal(job.space, "Alternances")
  assert.equal(job.place, "Paris")
  assert.equal(job.pay, "28 000 €")
  assert.equal(job.status, "À préparer")
  assert.equal(job.history.length, 1)
  const next = apply(d, p)
  assert.throws(
    () => importPlan(next, readOffer(next, text + "\nEntreprise : Exemple")),
    /Aucune nouvelle/,
  )
})

test("Journal · sauvegarde, traçabilité, annulation partielle et protection des références", () => {
  const first = apply(d, readOffer(d, "Poste : Études\nEntreprise : Fictive"))
  const batch = readCalendar(
    first,
    ics(
      "SUMMARY:A\nDTSTART:20260701T120000",
      "SUMMARY:B\nDTSTART:20260702T120000",
      "SUMMARY:C\nDTSTART:20260703T120000",
    ),
  )
  const saved = restore(JSON.stringify(apply(first, batch)), d.mode)
  assert.equal(saved.atlas.records.length, 4)
  assert.ok(saved.atlas.records.every((v) => v.checked))
  assert.equal(saved.atlas.records[0].origin, "Offre texte")
  assert.equal(saved.atlas.records[1].origin, "Calendrier ICS")
  const [a, b, c] = batch.drafts.map((i) => i.row.id)
  saved.rows.find((v) => v.id === a).title = "Événement modifié"
  saved.lab = { schema: 2, mode: d.mode, normal: [b] }
  const plan = undoPlan(saved, saved.atlas.imports[0].id)
  assert.deepEqual(plan.remove, [c])
  assert.equal(plan.protected, 2)
  const next = undo(saved, plan)
  assert.equal(next.atlas.records.length, 3)
  assert.match(next.atlas.imports[0].source, /^Annulation/)
  assert.equal(next.atlas.imports[1].items.length, 2)
  const again = undo(next, undoPlan(next, next.atlas.imports[2].id))
  assert.equal(space(again).records.length, 2)
  assert.equal(space(again).imports.filter((l) => l.source.startsWith("Annulation")).length, 2)
  assert.doesNotThrow(() => restore(JSON.stringify(again), d.mode))
})
