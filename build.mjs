import { build } from "esbuild"
import { readFileSync as read, writeFileSync as write, existsSync } from "node:fs"
import { PNG } from "pngjs"
import { createHash } from "node:crypto"
import { fileURLToPath } from "node:url"
process.chdir(fileURLToPath(new URL(".", import.meta.url)))
const privateBuild = !process.argv.includes("--public") && existsSync("profil.prive.json")
const personal = privateBuild ? JSON.parse(read("profil.prive.json", "utf8")) : null
const js = (
  await build({
    entryPoints: ["src/App.tsx"],
    bundle: true,
    format: "iife",
    platform: "browser",
    target: "es2022",
    write: false,
    minify: true,
    legalComments: "inline",
    define: { PERSONAL: JSON.stringify(personal), "process.env.NODE_ENV": '"production"' },
  })
).outputFiles[0].text
const font = (name) =>
  "@font-face{font-family:" +
  name +
  ";font-weight:200 800;font-display:swap;src:url(data:font/woff2;base64," +
  read(
    "node_modules/@fontsource-variable/" + name + "/files/" + name + "-latin-wght-normal.woff2",
  ).toString("base64") +
  ') format("woff2")}'
const css =
  font("manrope") +
  font("inter") +
  read("src/style.css", "utf8") +
  read("src/controls.css", "utf8") +
  read("src/ml/lab.css", "utf8")
function icon(size) {
  const img = new PNG({ width: size, height: size })
  for (let i = 0; i < size * size; i++) {
    const x = ((i % size) * 50) / size - 4,
      y = (Math.floor(i / size) * 50) / size - 5
    const a = y > 3 && y < 35 && x >= 18.5 - (y - 3) * 0.547 && x < 24.5 - (y - 3) * 0.547
    const b =
      y > 7.6 &&
      y < 35 &&
      Math.abs(x - 26) < (y - 7.6) * 0.547 &&
      (y < 18.6 || Math.abs(x - 26) > (y - 18.6) * 0.545 || (y > 29 && x > 26 + (y - 29) * 0.55))
    img.data.set(a || b ? [191, 245, 103, 255] : [15, 17, 20, 255], i * 4)
  }
  return PNG.sync.write(img)
}
for (const size of [192, 512]) write("icon-" + size + ".png", icon(size))
const html =
  '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#101113"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; font-src data:; connect-src \'self\'; worker-src \'self\'; manifest-src \'self\'; img-src data: \'self\'; base-uri \'none\'; form-action \'none\'"><title>ATLAS</title><link rel="icon" href="data:image/png;base64,' +
  icon(64).toString("base64") +
  '"><script>if(location.protocol==="http:"){const m=document.createElement("link");m.rel="manifest";m.href="./manifest.webmanifest";document.head.append(m)}</script><style>' +
  css +
  '</style></head><body><div id="root"></div><script>' +
  js.replace(/<\/script/gi, "<\\/script") +
  "</script></body></html>"
const file = privateBuild ? "ATLAS.html" : "index.html"
write(file, html)
const version = createHash("sha256").update(html).digest("hex").substring(0, 12)
write("sw.js", read("src/offline.js", "utf8").replace("VERSION", version))
console.log(file, Math.round(html.length / 1024) + " Ko")
