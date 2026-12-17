import { chromium } from "playwright-core"
import { strict as assert } from "node:assert"
import { mkdirSync } from "node:fs"
const url = new URL("/", process.env.ATLAS_URL || "http://127.0.0.1:4183/").href
assert.equal(new URL(url).hostname, "127.0.0.1")
assert.equal(new URL(url).protocol, "http:")
const path = process.env.SHOTS
if (path) mkdirSync(path, { recursive: true })
const browser = await chromium.launch({ channel: process.env.BROWSER || "chrome", headless: true })
const c = await browser.newContext({
  locale: "fr-FR",
  timezoneId: "Europe/Paris",
  viewport: { width: 1440, height: 960 },
  reducedMotion: "reduce",
})
const p = await c.newPage()
const errors = []
p.on("pageerror", (e) => errors.push(e.message))
p.on("request", (r) => {
  if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(url).origin)
    errors.push("Appel externe")
})
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text())
})
p.setDefaultTimeout(90000)
const main = p.locator("main")
const btn = (k) => main.getByRole("button", { name: k, exact: true }).first()
const click = (k) => btn(k).click()
const see = (k) => p.getByText(k, { exact: false }).first().waitFor({ state: "visible" })
const go = async (page, sub) => {
  await p.goto(url + "#" + encodeURIComponent(page) + (sub ? "/" + encodeURIComponent(sub) : ""))
  await p.waitForTimeout(300)
}
async function inspect(name) {
  for (const [width, height] of [
    [390, 844],
    [1440, 960],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(240)
    const w = await p.evaluate(() => document.documentElement.scrollWidth)
    if (w > width + 1) errors.push(name + " " + width + " débordement " + w)
    if (/Affichage interrompu|\bNaN\b|\bundefined\b/i.test(await main.innerText()))
      errors.push(name + " affichage")
    if (path) await p.screenshot({ path: path + "/" + name + (width === 390 ? "-mobile" : "") + ".png" })
  }
  console.log(name, "OK")
}
try {
  const body = JSON.stringify({ mode: "demo", schema: 2, data: {} })
  const headers = {
    "Content-Type": "application/json",
    "X-Atlas-Client": "2",
    Origin: new URL(url).origin,
  }
  for (const h of [
    { ...headers, Origin: "https://site-invalide.test" },
    { ...headers, "X-Atlas-Client": "" },
  ]) {
    const r = await fetch(url + "ml/status", { method: "POST", headers: h, body })
    assert.equal(r.status, 403)
  }
  assert.equal((await fetch(url + "ml/weights")).status, 403)
  assert.equal((await fetch(url + "profil.prive.json")).status, 404)
  const head = await fetch(url, { method: "HEAD" })
  assert.equal(head.headers.get("x-atlas-local"), "3")
  const status = await (await fetch(url + "ml/status", { method: "POST", headers, body })).json()
  assert.equal(status.online, true, "Le moteur Python local est nécessaire pour ce parcours.")
  assert.ok(status.encoders.length, "Le test sémantique nécessite au moins un encodeur local.")
  await go("ML Lab")
  await p.locator(".modeV").filter({ hasText: "Démo" }).waitFor()
  await click("Mode expert")
  await see("Jeu de données actuel")
  await click("Entraîner et comparer")
  await see("Comparaison chronologique")
  await see("Courbe d’apprentissage · Ridge")
  await see("Ablation · Ridge")
  await inspect("lab")
  await main
    .getByText("Comparaison chronologique")
    .evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 98))
  await inspect("backtest")
  await click("Réentraîner")
  await btn("Reprendre").waitFor()
  await click("Reprendre")
  await see("paramètres repris")
  const [dl] = await Promise.all([p.waitForEvent("download"), click("Exporter le rapport")])
  const runs = JSON.parse(
    (await (await import("node:fs/promises")).readFile(await dl.path())).toString(),
  )
  assert.equal(runs.length, 3)
  assert.equal(runs[0].data.models[1].amount, runs[2].data.models[1].amount)
  assert.equal(runs[0].data.days, 548)
  for (const model of runs[0].data.models) {
    assert.equal(model.diagnostics.curve.length, 4)
    assert.equal(model.diagnostics.ablation.length, 4)
    assert.equal(model.scores[model.best].segments.test.length, 9)
  }
  await p.reload()
  await see("paramètres repris")
  await go("Carrière", "CV et preuves")
  const pdfPage = await c.newPage()
  await pdfPage.setContent(
    "<html><body>Python and SQL projects. Forecast sales in Python.</body></html>",
  )
  const pdf = await pdfPage.pdf()
  await pdfPage.close()
  await main
    .locator("input[type=file]")
    .setInputFiles({ name: "cv-demo.pdf", mimeType: "application/pdf", buffer: pdf })
  await main.getByText("Python and SQL projects.", { exact: false }).first().waitFor()
  assert.match(await main.locator("textarea").first().inputValue(), /Forecast sales/)
  await main
    .locator("textarea")
    .first()
    .fill("Concevoir un système de prévision de ventes en Python et SQL. 3 ans en analyse de données.")
  await click("Extraire les rubriques")
  await click("Valider le profil et les poids")
  await see("Profil validé")
  await go("Carrière", "Analyser une offre")
  await main
    .locator("textarea")
    .first()
    .fill("C'est un poste Python. Docker non requis. Tableau de bord.")
  await see("100 %")
  await main
    .locator("textarea")
    .first()
    .fill(
      "Develop sales forecasting models with Python. SQL required. Docker non requis. English preferred. Alternance à Toulouse.",
    )
  await click("Comparer les missions par IA locale")
  await see("cosinus")
  await main
    .getByText("Adéquation au profil")
    .first()
    .evaluate((e) => e.scrollIntoView({ block: "center" }))
  await inspect("nlp")
  await go("Carrière", "Compétences")
  await see("Feuille de route")
  await inspect("skills")
  await go("Productivité", "Durées réelles")
  await click("Évaluer mes habitudes")
  await see("Évaluation des habitudes")
  await btn("Appliquer à la tâche").waitFor()
  await p.reload()
  await see("Évaluation des habitudes")
  await btn("Appliquer à la tâche").waitFor()
  await inspect("duration")
  await click("Refuser")
  await go("Productivité", "Optimisation")
  await click("Optimiser ma semaine")
  await btn("Accepter le planning").waitFor()
  await inspect("solver")
  await click("Accepter le planning")
  await see("Créneaux ajoutés au calendrier")
  await go("Intelligence", "Monte-Carlo")
  await click("Simuler les scénarios")
  await see("Comparaison à 30 jours")
  await main
    .getByText("Comparaison à 30 jours")
    .first()
    .evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 98))
  await inspect("simulation")
  await go("Intelligence", "Explorer mes compromis")
  await click("Calculer le front")
  await see("Front de Pareto")
  const dots = p.locator(".lab-front circle")
  const count = await dots.count()
  assert.ok(count > 1, "Deux alternatives au minimum sont nécessaires pour comparer des semaines.")
  const ref = dots.nth(Math.floor(count / 3))
  const selected = dots.nth(Math.floor((2 * count) / 3))
  await ref.click()
  await click("Prendre cette semaine comme référence")
  await selected.press("Enter")
  assert.equal(await selected.getAttribute("r"), "7")
  assert.equal(await ref.getAttribute("stroke"), "var(--txt)")
  await main
    .getByText("Front de Pareto")
    .first()
    .evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 98))
  await inspect("pareto")
  await go("Réglages")
  await click("Passer en personnel")
  await p.locator(".modeV").filter({ hasText: "Personnel" }).waitFor()
  await p.getByRole("button", { name: "Passer", exact: true }).click()
  await see("Bienvenue dans ATLAS")
  await go("ML Lab")
  await click("Entraîner et comparer")
  await see("Historique insuffisant")
  assert.equal(await main.getByText("Données synthétiques").count(), 0)
  await go("Productivité", "Durées réelles")
  await see("0 déclarations")
  assert.equal(await main.getByRole("checkbox").first().isChecked(), false)
  assert.deepEqual(errors, [])
  console.log(
    "Contrôle des origines, réentraînement, reprise persistée, mode personnel à froid et affichage mobile OK",
  )
} catch (e) {
  console.error(p.url(), errors, (await main.innerText()).slice(-900))
  if (path) await p.screenshot({ path: path + "/problem-v2.png" })
  throw e
} finally {
  await browser.close()
}
