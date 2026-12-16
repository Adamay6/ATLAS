import { spawn } from "node:child_process"
import { existsSync } from "node:fs"
import { resolve } from "node:path"
const allowed = new Set([
  "status",
  "semantic",
  "pdf",
  "train",
  "predict",
  "schedule",
  "simulate",
  "pareto",
  "behavior",
])
let running = 0

export async function bridge(req, res, base) {
  const answer = (obj, status = 200) => {
    if (res.writableEnded || res.destroyed) return
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
    })
    res.end(JSON.stringify(obj))
  }
  const op = req.url.slice(4)
  if (
    !allowed.has(op) ||
    req.headers.host !== new URL(base).host ||
    req.headers.origin !== base ||
    req.headers["x-atlas-client"] !== "2" ||
    req.method !== "POST" ||
    req.headers["content-type"] !== "application/json" ||
    (req.headers["sec-fetch-site"] && req.headers["sec-fetch-site"] !== "same-origin")
  )
    return answer({ error: "Accès refusé" }, 403)
  const python =
    process.env.ATLAS_PYTHON ||
    resolve(".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python")
  if (!existsSync(python)) return answer({ online: false, error: "Python local non activé." })
  if (running >= 3)
    return answer({ error: "Calcul déjà en cours. Réessaye dans quelques secondes." }, 429)
  let size = 0,
    parts = []
  try {
    for await (const buf of req) {
      size += buf.length
      if (size > (op === "pdf" ? 7200000 : 4000000))
        return answer({ error: "Entrée trop volumineuse." }, 413)
      parts.push(buf)
    }
    const data = Buffer.concat(parts)
    const input = JSON.parse(data)
    if (!["demo", "perso"].includes(input.mode) || input.schema !== 2) throw Error()
    const child = spawn(python, ["-E", "-s", "-X", "utf8", "ml/worker.py", op], {
      windowsHide: true,
      stdio: ["pipe", "pipe", "ignore"],
      env: {
        ...process.env,
        OPENBLAS_NUM_THREADS: "1",
        OMP_NUM_THREADS: "1",
        MKL_NUM_THREADS: "1",
        TOKENIZERS_PARALLELISM: "false",
        HF_HUB_OFFLINE: "1",
      },
    })
    running++
    let output = ""
    const timer = setTimeout(() => {
      child.kill()
      answer({ error: "Délai de calcul dépassé." }, 504)
    }, 90000)
    child.stdin.on("error", () => {})
    child.on("error", () => answer({ error: "Moteur non disponible." }, 503))
    res.on("close", () => {
      if (!res.writableEnded) child.kill()
    })
    child.stdout.setEncoding("utf8")
    child.stdout.on("data", (s) => {
      output += s
      if (output.length > 10000000) child.kill()
    })
    child.on("close", () => {
      running--
      clearTimeout(timer)
      try {
        answer(JSON.parse(output))
      } catch {
        answer({ error: "Moteur indisponible. Vérifie l’installation locale." }, 503)
      }
    })
    child.stdin.end(data)
  } catch {
    answer({ error: "Données non valides." }, 400)
  }
}
