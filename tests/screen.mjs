import { chromium } from "playwright-core"
import { mkdirSync, existsSync } from "node:fs"
const browser = await chromium.launch({ channel: process.env.BROWSER || "chrome", headless: true })
const page = await browser.newPage()
const base = process.env.ATLAS_URL || (existsSync("ATLAS.html") ? "http://127.0.0.1:4178/" : "http://127.0.0.1:4179/")
page.on("pageerror", console.error)
page.on("console", (m) => {
  if (m.type() === "error") console.error(m.text())
})
const output = process.env.SHOTS || "captures"
mkdirSync(output, { recursive: true })
try {
  await page.goto(base)
  await page.waitForTimeout(900)
  console.log(
    await page
      .locator("body")
      .innerText()
      .then((x) => x.slice(0, 250)),
  )
  for (const [width, height] of [
    [1440, 1010],
    [390, 844],
    [1024, 840],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(450)
    await page.screenshot({ path: output + "/" + width + ".png" })
  }
} finally {
  await browser.close()
}
