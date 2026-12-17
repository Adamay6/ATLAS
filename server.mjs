import http from "node:http"
import { bridge } from "./ml/bridge.mjs"
import { readFile } from "node:fs"
import { fileURLToPath } from "node:url"
import { execFile } from "node:child_process"
process.chdir(fileURLToPath(new URL(".", import.meta.url)))
const file = "index.html"
const port = ["4184", "4185", "4186"].includes(process.env.ATLAS_TEST_PORT)
  ? Number(process.env.ATLAS_TEST_PORT)
  : 4183
const base = "http://127.0.0.1:" + port
const routes = {
  "/": [file, "text/html; charset=utf-8"],
  "/icon-192.png": ["icon-192.png", "image/png"],
  "/icon-512.png": ["icon-512.png", "image/png"],
  "/manifest.webmanifest": ["manifest.webmanifest", "application/manifest+json"],
  "/sw.js": ["sw.js", "text/javascript"],
}
const open = () => {
  if (process.argv.includes("--open") && process.platform === "win32")
    execFile("rundll32.exe", ["url.dll,FileProtocolHandler", base], { windowsHide: true })
}
let lastUse = Date.now()
const server = http.createServer((req, res) => {
  lastUse = Date.now()
  if (req.url?.startsWith("/ml/")) return bridge(req, res, base)
  if (
    !["GET", "HEAD"].includes(req.method) ||
    req.headers.host !== "127.0.0.1:" + port ||
    !Object.hasOwn(routes, req.url)
  ) {
    res.writeHead(404)
    res.end()
    return
  }
  const [path, type] = routes[req.url]
  readFile(path, (err, data) => {
    if (err) {
      res.writeHead(404)
      return res.end("Fichier absent. Relancer la compilation.")
    }
    res.writeHead(200, {
      "Content-Type": type,
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Cache-Control": "no-cache",
      "X-Atlas-Local": "3",
    })
    res.end(data)
  })
})
server.on("error", async (e) => {
  if (e.code === "EADDRINUSE") {
    try {
      const response = await fetch(base, { method: "HEAD", redirect: "error" })
      if (response.headers.get("x-atlas-local") === "3") {
        console.log("ATLAS est déjà ouvert.")
        open()
        return
      }
    } catch {}
  }
  console.error("Lancement impossible · " + e.message)
  process.exitCode = 1
})
if (process.argv.includes("--desktop"))
  setInterval(() => {
    if (Date.now() - lastUse > 1800000) server.close()
  }, 60000).unref()
server.listen(port, "127.0.0.1", () => {
  console.log("ATLAS · " + base + " · Ctrl+C pour fermer le serveur local.")
  open()
})
