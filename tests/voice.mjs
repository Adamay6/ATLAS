// Exercice isolé du hook React. L'entrée est une onde synthétisée en mémoire.
import { strict as assert } from "node:assert"
import { once } from "node:events"
import http from "node:http"
import { build } from "esbuild"
import { chromium } from "playwright-core"
import { bridge } from "../ml/bridge.mjs"

const src = (
  await build({
    bundle: true,
    write: false,
    platform: "browser",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: {
      resolveDir: process.cwd(),
      contents: `
    import {createElement} from "react"
    import {createRoot} from "react-dom/client"
    import {useVoice} from "./src/v3/voice.ts"
    window.transcripts = []
    function Probe() {
      window.voice = useVoice("demo", text => transcripts.push(text))
      return null
    }
    createRoot(document.querySelector("main")).render(createElement(Probe))
  `,
    },
  })
).outputFiles[0].text
const server = http.createServer((req, res) => {
  if (req.url.startsWith("/ml/")) return bridge(req, res, base)
  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy":
      "default-src 'none'; script-src 'self' 'unsafe-inline'; connect-src 'self'; worker-src 'self'",
  })
  res.end("<main></main><script>" + src.replace(/<\/script/gi, "<\\/script") + "</script>")
})
server.listen(0, "127.0.0.1")
await once(server, "listening")
const base = "http://127.0.0.1:" + server.address().port
let browser
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER || "chrome",
    headless: true,
    args: ["--use-fake-device-for-media-stream", "--mute-audio"],
  })
  const page = await browser.newPage()
  const problems = []
  page.on("pageerror", (e) => problems.push(e.message))
  page.on("request", (r) => {
    if (new URL(r.url()).origin !== base) problems.push("Connexion hors origine")
  })
  await page.addInitScript(() => {
    window.calls = 0
    window.beats = 0
    window.addEventListener("atlas:voicebeat", () => window.beats++)
    navigator.mediaDevices.getUserMedia = async () => {
      window.calls++
      if (window.deny) throw new DOMException("Test", "NotAllowedError")
      const context = (window.fake = new AudioContext({ sampleRate: 16000 }))
      const source = context.createBufferSource()
      const destination = context.createMediaStreamDestination()
      source.buffer = await context.decodeAudioData(
        Uint8Array.from(atob(window.wav), (c) => c.charCodeAt(0)).buffer,
      )
      source.connect(destination)
      window.track = destination.stream.getAudioTracks()[0]
      source.start(context.currentTime + 0.1)
      return destination.stream
    }
  })
  await page.goto(base)
  await page.waitForFunction(() => window.voice?.available && voice.canSpeak, null, {
    timeout: 10000,
  })
  const name = await page.evaluate(
    () => (voice.voices.find((v) => v.name.includes("Julie")) || voice.voices[0]).name,
  )
  assert.equal(await page.evaluate(() => window.calls), 0)
  const headers = { "Content-Type": "application/json", "X-Atlas-Client": "2", Origin: base }
  const bad = await fetch(base + "/ml/transcribe", {
    method: "POST",
    headers: { ...headers, Origin: "https://example.org" },
    body: "{}",
  })
  assert.equal(bad.status, 403)
  for (const [data, expected] of [
    [[], 400],
    ["", 400],
    [{ pcm: "x".repeat(5000) }, 413],
  ]) {
    const r = await fetch(base + "/ml/synthesize", {
      method: "POST",
      headers,
      body: JSON.stringify({ schema: 2, mode: "demo", data }),
    })
    assert.equal(r.status, expected)
  }
  const sample = await fetch(base + "/ml/synthesize", {
    method: "POST",
    headers,
    body: JSON.stringify({
      schema: 2,
      mode: "demo",
      data: { voice: name, text: "Comment se présente ma semaine ?" },
    }),
  })
  const { wav } = await sample.json()
  assert.ok(wav, "Une voix française Windows doit être installée.")
  await page.evaluate(
    ({ wav, name }) => {
      window.wav = wav
      voice.setVoice(name)
    },
    { wav, name },
  )
  await page.evaluate(
    () => voice.speak("Comment se présente ma semaine ?").then(() => null),
    undefined,
  )
  assert.ok(await page.evaluate(() => beats > 0), "Animation de la bouche")
  await page.evaluate(() => {
    void voice.speak("Comment se présente ma semaine ?")
  })
  await page.waitForFunction(() => voice.speaking || voice.error)
  assert.equal(await page.evaluate(() => voice.error), "")
  await page.evaluate(() => voice.start())
  await page.waitForFunction(() => voice.listening || voice.error)
  assert.equal(await page.evaluate(() => voice.error), "")
  assert.equal(await page.evaluate(() => voice.speaking), false)
  await page.waitForTimeout(3600)
  await page.evaluate(() => {
    voice.finish()
  })
  await page.waitForFunction(() => voice.transcribing || voice.error)
  assert.equal(await page.evaluate(() => track.readyState), "ended")
  await page.waitForFunction(() => transcripts.length || voice.error)
  const result = await page.evaluate(() => ({ error: voice.error, text: transcripts[0] }))
  assert.equal(result.error, "")
  assert.match(result.text, /semaine/i)
  await page.evaluate(async () => {
    await fake.close()
    await voice.start()
    voice.stop()
  })
  assert.equal(await page.evaluate(() => track.readyState), "ended")
  await page.evaluate(async () => {
    await fake.close()
    window.deny = true
    await voice.start()
  })
  await page.waitForFunction(() => voice.error.includes("refusé"))
  assert.equal(await page.evaluate(() => transcripts.length), 1)
  assert.deepEqual(problems, [])
  console.log("Voix locale vérifiée,", name, result.text)
} finally {
  await browser?.close()
  server.close()
}
