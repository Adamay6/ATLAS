import { build } from "esbuild"
import { readFileSync as read, writeFileSync as write } from "node:fs"
import { createHash } from "node:crypto"
import { fileURLToPath } from "node:url"
process.chdir(fileURLToPath(new URL(".", import.meta.url)))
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
    define: { PERSONAL: "null", "process.env.NODE_ENV": '"production"' },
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
  read("src/ml/lab.css", "utf8") +
  read("src/v3/studio.css", "utf8") +
  read("src/v3/rooms.css", "utf8")
const documentText =
  '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#dbecef"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'self\' \'unsafe-inline\'; style-src \'unsafe-inline\'; font-src data:; connect-src \'self\'; worker-src \'self\'; manifest-src \'self\'; img-src data: \'self\'; base-uri \'none\'; form-action \'none\'"><title>ATLAS</title><link rel="icon" href="data:image/png;base64,' +
  read("icon-64.png").toString("base64") +
  '"><script>if(location.protocol==="http:"){const m=document.createElement("link");m.rel="manifest";m.href="./manifest.webmanifest";document.head.append(m)}</script><style>' +
  css +
  '</style></head><body><div id="root"></div><script>' +
  js.replace(/<\/script/gi, "<\\/script") +
  "</script></body></html>"
const file = "index.html"
const hashes = [...documentText.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
  ([, s]) => "'sha256-" + createHash("sha256").update(s).digest("base64") + "'",
)
const html = documentText.replace(
  "script-src 'self' 'unsafe-inline'",
  "script-src 'self' " + hashes.join(" "),
)
write(file, html)
const version = createHash("sha256").update(html).digest("hex").substring(0, 12)
write("sw.js", read("src/offline.js", "utf8").replace("VERSION", version))
console.log(file, Math.round(html.length / 1024) + " Ko")
