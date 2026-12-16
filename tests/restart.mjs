import { chromium } from "playwright-core"
import { mkdtempSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { strict as assert } from "node:assert"
import { randomUUID } from "node:crypto"

const profile = mkdtempSync(join(process.env.ATLAS_TEMP || tmpdir(), "atlas-test-"))
const origin =
  process.env.ATLAS_URL || "http://127.0.0.1:" + (existsSync("ATLAS.html") ? "4178" : "4179") + "/"
const title = "Vérification " + randomUUID()
for (const phase of ["écriture", "lecture"]) {
  const context = await chromium.launchPersistentContext(profile, {
    channel: process.env.BROWSER || "chrome",
    headless: true,
  })
  try {
    const page = context.pages()[0]
    page.setDefaultTimeout(7000)
    await page.goto(origin)
    if (phase === "écriture") {
      await page.getByRole("button", { name: "Ajout rapide" }).click()
      await page.locator("dialog").getByRole("button", { name: "Objectif", exact: true }).click()
      await page.locator("#f-title").fill(title)
      await page.locator("dialog").getByRole("button", { name: "Enregistrer", exact: true }).click()
      await page.getByRole("status").waitFor()
    } else {
      await page.locator("aside").getByTitle("Objectifs", { exact: true }).click()
      await page.getByText(title, { exact: true }).waitFor()
      assert.equal(await page.getByText(title, { exact: true }).count(), 1)
    }
    console.log(phase + " validée")
  } finally {
    await context.close()
  }
}
console.log("Conservation après fermeture complète vérifiée")
