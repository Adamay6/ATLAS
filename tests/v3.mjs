import { chromium } from "playwright-core"
import { strict as assert } from "node:assert"
import { mkdirSync } from "node:fs"
const root = process.env.ATLAS_URL || "http://127.0.0.1:4183/"
const shots = process.env.SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const b = await chromium.launch({
  channel: process.env.BROWSER || "chrome",
  headless: true,
  args: ["--mute-audio"],
})
const errors = []
const p = await b.newPage({
  locale: "fr-FR",
  timezoneId: "Europe/Paris",
  viewport: { width: 1440, height: 940 },
})
p.on("pageerror", (e) => {
  errors.push(e.message)
  console.log(String(e))
})
p.on("request", (r) => {
  if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(root).origin)
    errors.push("Unauthorized origin")
})
p.setDefaultTimeout(7500)
const button = (name) => p.getByRole("button", { name, exact: true }).first()
const click = (name) => button(name).click()
const shot = async (name, w = 1440, h = 940) => {
  await p.setViewportSize({ width: w, height: h })
  await p.waitForTimeout(name === "small" ? 1800 : 780)
  await p.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  if (["small", "mobile", "home", "laptop", "dark"].includes(name)) {
    await p.waitForFunction(() =>
      [".creatureV canvas", ".landscape"].every((k) => {
        const c = document.querySelector(k)
        if (!c || !c.width || !c.height) return false
        const [r, g, b, a] = c.getContext("2d").getImageData(c.width / 2, c.height / 2, 1, 1).data
        return a > 100 && r + g + b > 32
      }),
    )
  }
  const issues = await p.evaluate(() => ({
    w: document.documentElement.scrollWidth,
    txt: document.body.innerText.slice(0, 40),
    h: document.documentElement.scrollHeight,
  }))
  console.log(name, issues)
  if (shots) await p.screenshot({ path: shots + "/" + name + ".png" })
  if (issues.w > w + 2) errors.push(name + " overflow")
  if (issues.txt.includes("interrompu")) errors.push("React " + name)
}
try {
  await p.goto(root)
  await button("Parler à Nova").waitFor()
  await p.waitForTimeout(1250)
  await shot("home")
  const labels = await p.locator(".briefV button b").allTextContents()
  assert.equal(new Set(labels).size, labels.length)
  await shot("laptop", 1280, 720)
  await shot("mobile", 390, 844)
  await click("Thème sombre")
  await shot("dark")
  await click("Thème clair")
  await click("Accepter le travail de 20 h ?")
  await shot("conversation")
  if (process.env.ATLAS_SPEECH) {
    await click("Écouter")
    await p.getByText("Lecture en cours", { exact: false }).first().waitFor({ timeout: 15000 })
    await shot("speaking")
    await click("Interrompre")
  }
  await click("Explorer les scénarios")
  await shot("futures")
  await shot("futures-mobile", 390, 844)
  await p.setViewportSize({ width: 1440, height: 940 })
  await click("6 mois")
  await p.locator('select[aria-label="Scénario à modifier"]').selectOption("part")
  await click("Enregistrer mon choix")
  await click("Confirmer mon choix")
  await click("Saisir le résultat réel")
  await p.getByLabel("Solde observé (€)").fill("1550")
  await p.getByLabel("Travail supplémentaire réel (h / semaine)").fill("11")
  await click("Enregistrer le résultat")
  await p.reload()
  await click("Mémoire")
  await click("Décisions")
  await p.getByText("11 h travaillées", { exact: false }).first().waitFor()
  await shot("decision")
  await click("Repères")
  await shot("memory")
  await click("Réglages")
  await shot("settings")
  await shot("settings-mobile", 390, 844)
  await p.setViewportSize({ width: 1440, height: 940 })
  await click("Revoir l’accueil guidé")
  await shot("welcome")
  await click("Continuer")
  await shot("onboarding")
  await click("Continuer")
  await click("Entrer dans ATLAS")
  await click("ML Lab")
  await click("Mode expert")
  await click("Entraîner et comparer")
  await p.getByText("Comparaison chronologique").first().waitFor({ timeout: 60000 })
  await shot("lab")
  await p
    .getByText("Comparaison chronologique")
    .first()
    .evaluate((e) => scrollBy(0, e.getBoundingClientRect().top - 98))
  await shot("models")
  await p
    .getByText("Courbe d’apprentissage · Ridge")
    .first()
    .evaluate((e) => scrollBy(0, e.getBoundingClientRect().top - 80))
  await shot("learning")
  await click("Accueil")
  await p.waitForTimeout(1350)
  await button("Agenda").click()
  await p.waitForTimeout(180)
  if (shots) await p.screenshot({ path: shots + "/transition.png" })
  await shot("agenda")
  await click("Espaces")
  await click("Importer")
  await shot("imports")
  await click("Accueil")
  await button("Parler à Nova").waitFor()
  await shot("small", 320, 740)
  assert.deepEqual(errors, [])
} catch (e) {
  await shot("failed")
  console.log((await p.locator("body").innerText()).slice(0, 1200))
  throw e
} finally {
  await b.close()
}
