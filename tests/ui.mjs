import { chromium } from "playwright-core"
import { existsSync, readFileSync, mkdirSync } from "node:fs"
import { strict as assert } from "node:assert"
import { pathToFileURL } from "node:url"
const privateBuild = existsSync("ATLAS.html")
const browser = await chromium.launch({ channel: process.env.BROWSER || "chrome", headless: true })
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 940 },
  locale: "fr-FR",
  timezoneId: "Europe/Paris",
  reducedMotion: "reduce",
})
const base = process.env.ATLAS_URL || "http://127.0.0.1:" + (privateBuild ? "4178" : "4179") + "/"
const faults = [],
  external = []
const page = await ctx.newPage()
const folder = process.env.SHOTS
if (folder) mkdirSync(folder, { recursive: true })
const capture = async (name) => {
  if (folder) await page.screenshot({ path: folder + "/" + name + ".png" })
}
page.on("pageerror", (e) => faults.push(e.message))
page.on("console", (m) => {
  if (m.type() === "error") faults.push(m.text())
})
page.on("request", (req) => {
  if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== new URL(base).origin)
    external.push(req.url())
})
page.setDefaultTimeout(5000)
const btn = (name, root = page) => root.getByRole("button", { name, exact: true }).first()
const click = async (name, root) => btn(name, root).click()
const main = page.locator("main"),
  dialog = page.locator("dialog")
const inView = async (text) => main.getByText(text, { exact: true }).first().waitFor()
const fill = async (key, v) => dialog.locator("#f-" + key).fill(String(v))
async function commit() {
  await click("Enregistrer", dialog)
  await dialog.waitFor({ state: "hidden", timeout: 2200 })
  await page.waitForTimeout(100)
}
async function go(label) {
  if (page.viewportSize().width <= 900) await click("Menu")
  await page.locator("aside .navitem").filter({ hasText: label }).first().click()
  await page.waitForTimeout(140)
  assert.ok(await main.isVisible(), label)
}
async function audit(key) {
  if (page.viewportSize().width <= 900 && (await page.locator(".mobile .backdrop").count()))
    await click("Fermer le menu")
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
  if (w[0] > w[1] + 1) faults.push(key + " déborde " + w.join("/"))
  const body = await page.locator("body").innerText()
  if (/Affichage interrompu|\bNaN\b|\bundefined\b|stockage local indisponible/i.test(body))
    faults.push("Incohérence sur " + key)
}
const nav = {
  "Tableau de bord": [],
  "Atlas Intelligence": ["Et si…"],
  Calendrier: [],
  Objectifs: [],
  Finances: ["Comptes", "Transactions", "Récurrences", "Prévisions", "Simulateur"],
  Carrière: ["Analyser une offre", "Formations 2027", "Statistiques"],
  Université: ["Simulateur", "Examens et révisions"],
  "Sport & nutrition": ["Performances", "Mensurations", "Nutrition"],
  Productivité: ["Planning", "Concentration", "Habitudes"],
  Administratif: [],
  Réglages: [],
}
async function walk(width) {
  await page.setViewportSize({ width, height: width > 900 ? 960 : 844 })
  let n = 0
  for (const [name, tabs] of Object.entries(nav)) {
    await go(name)
    await audit(name)
    n++
    for (const tab of tabs) {
      await click(tab, main)
      await page.waitForTimeout(75)
      await audit(name + " · " + tab)
      n++
      if (tab === "Et si…" || tab === "Planning")
        await capture(tab === "Et si…" ? "sim" + width : "planning" + width)
    }
  }
  console.log(n + " vues · " + width + " px")
}
async function download(label) {
  const [file] = await Promise.all([page.waitForEvent("download"), click(label, main)])
  return readFileSync(await file.path())
}
try {
  await page.goto(base)
  await inView("Bonjour, Alex.")
  await page.keyboard.press("Control+k")
  await dialog.locator("input").fill("Finances")
  await page.keyboard.press("Enter")
  await inView("Finances")
  await click("Thème clair")
  assert.ok(await page.locator("html.light").count())
  await click("Thème sombre")
  await click("Réduire le menu")
  assert.ok(await page.locator(".mini").count())
  await click("Réduire le menu")
  await click("Ajout rapide")
  await click("Tâche", dialog)
  await fill("title", "Vérification locale")
  await commit()
  await go("Productivité")
  await inView("Vérification locale")
  await page.reload()
  await inView("Vérification locale")
  await main.getByText("Vérification locale", { exact: true }).click()
  await fill("title", "Test modifié")
  await commit()
  await inView("Test modifié")
  await go("Réglages")
  const json = await download("Sauvegarde JSON")
  assert.ok(JSON.parse(json).rows.some((x) => x.title === "Test modifié"))
  const raw = await download("Exporter en CSV")
  assert.ok(raw.toString().includes("Test modifié"))
  await go("Productivité")
  await main.getByText("Test modifié", { exact: true }).click()
  await click("Supprimer", dialog)
  await click("Confirmer la suppression", dialog)
  await page.waitForTimeout(200)
  assert.equal(await main.getByText("Test modifié", { exact: true }).count(), 0)
  await go("Réglages")
  await main
    .locator("input[type=file]")
    .setInputFiles({ name: "test.json", mimeType: "application/json", buffer: json })
  await click("Confirmer le remplacement", dialog)
  await go("Productivité")
  await inView("Test modifié")
  console.log(
    "Navigation clavier, thème, création, modification, suppression, rechargement, exports et restauration OK",
  )
  await click("Planning", main)
  await click("Générer le planning", main)
  const accept = main.getByRole("button", { name: /Valider \d+ créneaux/ })
  assert.ok(await accept.isEnabled())
  await accept.click()
  await click("Concentration", main)
  await click("Démarrer", main)
  await page.waitForTimeout(1650)
  await click("Pause", main)
  await click("Enregistrer et faire une pause", main)
  await go("Carrière")
  await click("Alternances", main)
  const first = main.locator(".lane").first().locator(".job").first()
  const company = await first.locator("b").first().textContent()
  await first.dragTo(main.locator(".lane").nth(1))
  assert.ok(await main.locator(".lane").nth(1).getByText(company, { exact: true }).count())
  await click("Tableau", main)
  await click("Calendrier", main)
  await click("Analyser une offre", main)
  await main.locator("textarea").fill("Python et SQL, Docker indispensable.")
  await inView("67 %")
  await go("Université")
  await click("Simulateur", main)
  const readAvg = () => main.locator(".stat strong").first().textContent()
  const old = await readAvg()
  await main.locator("input[type=range]").first().press("End")
  assert.notEqual(await readAvg(), old)
  await go("Atlas Intelligence")
  await click("Et si…", main)
  const firstSum = await main.locator(".giant").innerText()
  await main.locator("input[type=range]").first().press("End")
  assert.notEqual(await main.locator(".giant").innerText(), firstSum)
  console.log("Planning, minuteur, Kanban, analyse lexicale et simulations OK")
  await go("Finances")
  await click("Importer", main)
  await dialog
    .locator("input[type=file]")
    .setInputFiles({
      name: "test.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "Date;Libellé;Montant\n14/12/2026;Essai local;-8,40\n14/12/2026;Essai local;-8,40",
      ),
    })
  await click("Importer 1 opération", dialog)
  await click("Transactions", main)
  await main.locator("input[type=search]").fill("Essai local")
  await inView("Essai local")
  await go("Sport & nutrition")
  await click("Nutrition", main)
  await click("Générer", main)
  await click("Créer une liste à cocher", main)
  await commit()
  await go("Productivité")
  await click("Habitudes", main)
  const habit = main.locator(".habitday").first(),
    before = await habit.getAttribute("aria-pressed")
  await habit.click()
  await page.waitForTimeout(150)
  assert.notEqual(await habit.getAttribute("aria-pressed"), before)
  await go("Administratif")
  await click("Démarche", main)
  await fill("title", "Pièce locale")
  await dialog
    .locator("#f-doc")
    .setInputFiles({
      name: "test.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("PDF de contrôle"),
    })
  await commit()
  await inView("Pièce locale")
  console.log("Import CSV, nutrition, habitudes et pièce jointe OK")
  await walk(1440)
  await walk(390)
  await click("Ajout rapide")
  await click("Dépense", dialog)
  await fill("title", "Paiement mobile")
  await fill("amount", "8")
  await commit()
  await go("Finances")
  await inView("Paiement mobile")
  await go("Réglages")
  const backup = await download("Sauvegarde JSON")
  await click("Passer en personnel", main)
  await page.locator(".mode").filter({ hasText: "Mode personnel" }).waitFor()
  await go("Réglages")
  const pers = JSON.parse(await download("Sauvegarde JSON"))
  assert.equal(pers.mode, "perso")
  assert.ok(!pers.rows.some((r) => r.kind === "tx" || r.title === "Alex Martin"))
  if (privateBuild) assert.equal(pers.rows.length, 3)
  await main
    .locator("input[type=file]")
    .setInputFiles({ name: "demo.json", mimeType: "application/json", buffer: backup })
  await main.getByRole("alert").waitFor()
  await go("Finances")
  await click("Compte", main)
  await fill("title", "Compte de test")
  await fill("balance", "120")
  await commit()
  await inView("120 €")
  await go("Sport & nutrition")
  await click("Créer le programme", main)
  await go("Réglages")
  assert.equal(
    JSON.parse(await download("Sauvegarde JSON")).rows.filter((r) => r.kind === "session").length,
    48,
  )
  await click("Passer en démonstration", main)
  await inView("Bonjour, Alex.")
  if (base.startsWith("http")) {
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
    await ctx.setOffline(true)
    await page.reload()
    await inView("Bonjour, Alex.")
    await ctx.setOffline(false)
    console.log("Rechargement hors connexion OK")
  }
  console.log("Mobile et séparation des modes OK")
  assert.deepEqual(external, [])
  assert.deepEqual(faults, [])
  console.log("Scénarios terminés sans erreur ni appel externe observé")
} catch (e) {
  console.error("Écran en échec", page.url(), faults)
  console.error((await page.locator("body").innerText()).slice(-900))
  await capture("echec")
  throw e
} finally {
  await browser.close()
}
