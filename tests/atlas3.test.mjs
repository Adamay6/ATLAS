import test from "node:test"
import assert from "node:assert/strict"
import { seed } from "../src/seeds.ts"
import { all, add } from "../src/core.ts"
import { restore } from "../src/io.ts"
import { validate } from "../src/schema.ts"
import { space, evolve } from "../src/v3/state.ts"
import { twin, habits, attention } from "../src/v3/twin.ts"
import { answer } from "../src/v3/conversation.ts"
import { compare } from "../src/v3/future.ts"
const t = "2026-12-17",
  demo = seed("demo", null, t),
  cold = seed("perso", null, t)
const ask = (q, c = {}, d = demo) => answer(d, q, c, t)
test("Question de référence et arbitrage modifié par la priorité", () => {
  const first = ask("Est-ce que je devrais accepter ce travail ?")
  const draft = first.context.draft
  assert.equal(draft.choices[1].hours, 20)
  assert.equal(first.ask, false)
  const result = compare(demo, draft.choices, { priorities: draft.p, today: t, months: draft.months })
  assert.ok(first.answer.startsWith(result.summary))
  assert.equal(result.recommended, "part")
  const second = ask("Et si ma priorité était le revenu ?", first.context)
  assert.equal(second.context.draft.p.priority, "money")
  assert.notEqual(first.answer, second.answer)
  assert.match(second.answer, /Accepter 20 h/)
})
test("Demande uniquement le salaire manquant et reprend les heures en contexte", () => {
  const q = ask("Accepter ce travail de 16 heures ?", {}, cold)
  assert.match(q.answer, /taux horaire/)
  const a = ask("13,50 euros", q.context, cold)
  assert.equal(a.context.draft.choices[1].rate, 13.5)
  assert.equal(a.context.draft.choices[1].hours, 16)
  assert.ok(a.ask)
  assert.match(a.answer, /compte/)
  assert.equal(ask("20 h par semaine", a.context, cold).context.draft.choices[1].hours, 20)
})
test("Déménagement, baisse du loyer, achat, épargne sur six mois", () => {
  const a = ask("Que se passerait-il si je déménageais ?")
  assert.ok(a.ask)
  const b = ask("-120 €", a.context)
  assert.equal(b.context.draft.choices[1].monthlyCost, -120)
  assert.equal(ask("Acheter un ordinateur de 840 euros").context.draft.choices[1].purchase, 840)
  assert.equal(ask("Combien pourrais-je économiser dans six mois ?").context.draft.months, 6)
})
test("Les outils n’écrivent rien à la place de l’utilisateur", () => {
  const before = JSON.stringify(demo)
  for (const [q, target] of [
    ["Comment se présente ma semaine ?", "Productivité"],
    ["Pourquoi ai-je du mal à respecter mes objectifs ?", "Objectifs"],
    ["Trouve une organisation pour demain", "Productivité"],
    ["Compare ces deux opportunités professionnelles", "Carrière"],
  ])
    assert.equal(ask(q).page, target)
  assert.equal(ask("Ferme le compte et supprime tout").page, undefined)
  assert.equal(JSON.stringify(demo), before)
})
test("Modèle temporel, disponibilité du consentement, absence de fuite et relations", () => {
  const h = demo.lab.obs,
    obs = { ...h[0], date: add(t, 1), finished: true }
  assert.deepEqual(habits([...h, obs], t), habits(h, t))
  const d = { ...demo, lab: { ...demo.lab, consent: false } }
  assert.equal(twin(d, t).history.length, 0)
  const r = all(d, "tx")[0]
  assert.ok(twin(d, t).edges.get(r.account).has(r.id))
  const hints = attention(d, t)
  assert.ok(hints.every((v, i) => !i || v.priority <= hints[i - 1].priority))
})
test("Export V2, extension V3 contrôlée, séparation et effacement du journal", () => {
  const prev = restore(JSON.stringify(demo), "demo")
  const a = space(prev)
  assert.equal(a.schema, 3)
  const r = all(demo, "tx")[0]
  const data = { ...prev, atlas: evolve(prev, [r], new Set()) }
  assert.equal(restore(JSON.stringify(data), "demo").atlas.records[0].id, r.id)
  assert.equal(evolve(data, [], new Set([r.id])).records.length, 0)
  for (const delta of [
    { mode: "perso" },
    { spheres: ["Finances", "Finances"] },
    { color: "url(http://example.invalid)" },
    { history: [{ date: t, question: "x", answer: "y" }] },
  ]) {
    assert.throws(() => restore(JSON.stringify({ ...prev, atlas: { ...a, ...delta } }), "demo"))
  }
})
test("Réfute les noms de fichier incohérents dans les pièces jointes", () => {
  const r = all(demo, "job")[0]
  const doc = { name: "piece.pdf.exe", src: "data:application/pdf;base64,JVBERi0=" }
  assert.ok(validate(demo, { ...r, doc }))
  assert.ok(!validate(demo, { ...r, doc: { ...doc, name: "piece.pdf" } }))
})
