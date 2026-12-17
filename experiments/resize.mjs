import { chromium } from "playwright-core"
import { strict as assert } from "node:assert"
const b = await chromium.launch({ channel: process.env.BROWSER || "chrome", headless: true })
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 940 } })
  p.on("pageerror", console.error)
  p.on("console", (m) => {
    if (m.type() !== "log") console.log(m.text().slice(-110))
  })
  await p.goto(process.env.ATLAS_URL || "http://127.0.0.1:4183/")
  for (const w of [1440, 320, 390, 1440, 320, 1440, 390, 320]) {
    await p.setViewportSize({ width: w, height: w < 380 ? 740 : w < 500 ? 844 : 940 })
    await p.waitForTimeout(1400)
    const result = await p.evaluate(() =>
      Array.from(document.querySelectorAll("canvas")).map((c) => {
        const ctx = c.getContext("2d")
        const pixel = [...ctx.getImageData(c.width / 2, c.height / 2, 1, 1).data]
        return {
          w: c.width,
          h: c.height,
          cw: c.clientWidth,
          ch: c.clientHeight,
          lost: ctx.isContextLost?.(),
          pixel,
        }
      }),
    )
    console.log(w, result)
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/resize-" + w + ".png" })
    assert.ok(result.length === 2 && result.every((v) => !v.lost && v.pixel[3] > 0 && v.pixel[1] > 5))
  }
} finally {
  await b.close()
}
