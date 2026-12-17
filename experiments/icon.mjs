// Render the original companion offscreen with its production renderer.
import { build } from "esbuild"
import { chromium } from "playwright-core"
import { writeFileSync } from "node:fs"
const code = (
  await build({
    entryPoints: ["src/v3/novaGeometry.ts"],
    bundle: true,
    format: "iife",
    globalName: "Nova",
    write: false,
  })
).outputFiles[0].text
const browser = await chromium.launch({ channel: process.env.BROWSER || "chrome", headless: true })
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: code })
  const images = []
  for (const n of [16, 32, 48, 64, 128, 192, 256, 512]) {
    const url = await page.evaluate((size) => {
      const stage = document.createElement("canvas"),
        out = document.createElement("canvas")
      stage.width = stage.height = 768
      Nova.renderer(768, "#aca0ec")(
        stage.getContext("2d"),
        {
          yaw: 0,
          nod: 0,
          tilt: -0.065,
          float: 0,
          size: 1.04,
          stretch: 1,
          lift: 0,
          wave: 0,
          sway: 0,
          open: 1,
          wide: 1.16,
          smile: 1,
          brow: 0,
          jaw: 0.08,
          spark: 0,
          time: 0,
        },
        false,
      )
      out.width = out.height = size
      const g = out.getContext("2d"),
        c = g.createLinearGradient(0, 0, size * 0.4, size)
      c.addColorStop(0, "#2c6076")
      c.addColorStop(0.9, "#12243d")
      g.beginPath()
      g.roundRect(0, 0, size, size, size * 0.24)
      g.clip()
      g.fillStyle = c
      g.fillRect(0, 0, size, size)
      g.imageSmoothingQuality = "high"
      g.drawImage(stage, 0, 0, size, size)
      return out.toDataURL()
    }, n)
    const png = Buffer.from(url.split(",")[1], "base64")
    if ([192, 512, 64].includes(n)) writeFileSync("icon-" + n + ".png", png)
    if (n <= 256) images.push({ png, n })
  }
  const header = Buffer.alloc(6 + 16 * images.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach(({ png, n }, i) => {
    const j = 6 + 16 * i
    header[j] = header[j + 1] = n % 256
    header.writeUInt16LE(1, j + 4)
    header.writeUInt16LE(32, j + 6)
    header.writeUInt32LE(png.length, j + 8)
    header.writeUInt32LE(offset, j + 12)
    offset += png.length
  })
  writeFileSync("ATLAS.ico", Buffer.concat([header, ...images.map((v) => v.png)]))
} finally {
  await browser.close()
}
