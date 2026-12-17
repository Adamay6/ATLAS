import { strict as assert } from "node:assert"
import { buildSync } from "esbuild"
import { chromium } from "playwright-core"

const source = buildSync({
  stdin: {
    contents: `
import {Nova} from "./src/v3/Nova"
import {createRoot} from "react-dom/client"
import {flushSync} from "react-dom"
const root=createRoot(document.querySelector("main"))
window.render=props=>flushSync(()=>root.render(<Nova {...props}/>))
`,
    resolveDir: process.cwd(),
    loader: "tsx",
  },
  bundle: true,
  jsx: "automatic",
  write: false,
  define: { "process.env.NODE_ENV": '"production"' },
}).outputFiles[0].text
const browser = await chromium.launch({
  channel: process.env.BROWSER || "chrome",
  headless: true,
  args: ["--disable-webgl"],
})
try {
  const faults = []
  const page = await browser.newPage({ reducedMotion: "no-preference" })
  page.on("pageerror", (e) => faults.push(e.message))
  page.on("request", (r) => faults.push(r.url()))
  await page.clock.install()
  await page.setContent("<main style='width:320px;height:320px'></main>")
  await page.addScriptTag({ content: source })
  const snapshot = () => page.locator("canvas").evaluate((c) => c.toDataURL())
  const show = (props) => page.evaluate((p) => window.render(p), props)
  const seen = new Set()
  for (const state of [
    "idle",
    "listening",
    "thinking",
    "speaking",
    "happy",
    "curious",
    "sleeping",
    "celebrating",
    "uncertain",
    "error",
  ]) {
    await show({ state, reduced: true })
    const start = await snapshot()
    assert(!seen.has(start), state)
    seen.add(start)
  }
  await page.waitForTimeout(140)
  assert(seen.has(await snapshot()), "Mouvement réduit")
  await show({ quality: "light" })
  assert(await page.locator("canvas").evaluate((c) => c.width <= 268))
  const first = await snapshot()
  await page.mouse.move(47, 166)
  await page.waitForTimeout(216)
  assert.notEqual(first === (await snapshot()), true, "Animation attendue")
  await page.clock.fastForward(121_000)
  await page.locator('canvas[data-state="sleeping"]').waitFor({ timeout: 1500 })
  await page.keyboard.press("Tab")
  await page.locator('canvas[data-state="idle"]').waitFor({ timeout: 1500 })
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.waitForTimeout(120)
  const frozen = await snapshot()
  await page.waitForTimeout(180)
  assert.equal(frozen === (await snapshot()), true, "Préférence système")
  await show({ active: false })
  assert.equal(await page.locator("canvas").count(), 0)
  assert.deepEqual(faults, [])
  console.log(
    "NOVA · dix états distincts, animation, mouvement réduit, mode léger et désactivation sans WebGL.",
  )
} finally {
  await browser.close()
}
