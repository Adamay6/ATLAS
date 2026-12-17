// Contrôle isolé de la vue experte. Un contexte Chromium neuf, aucune donnée utilisateur.
import { strict as assert } from "node:assert"
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { build } from "esbuild"
import { chromium } from "playwright-core"

const js = (
  await build({
    stdin: {
      contents: `
    import {createRoot} from "react-dom/client"
    import {useState} from "react"
    import {LabPage} from "./src/ml/Lab"
    import {seed} from "./src/seeds"
    import {Context} from "./src/ui"
    function Demo(){
      const [d,update]=useState(()=>seed("demo"))
      const patchLab=delta=>update(prev=>({...prev,lab:{...prev.lab,...delta}}))
      return <Context.Provider value={{d,patchLab,engine:{online:true,encoders:[]},tab:"Prévisions"}}><LabPage/></Context.Provider>
    }
    createRoot(document.querySelector("main")).render(<Demo/>)
  `,
      loader: "tsx",
      resolveDir: process.cwd(),
    },
    write: false,
    bundle: true,
    jsx: "automatic",
    minify: true,
    target: "es2022",
  })
).outputFiles[0].text
const css = ["src/style.css", "src/controls.css", "src/ml/lab.css", "src/v3/studio.css"]
  .map((s) => readFileSync(s, "utf8"))
  .join("\n")
const browser = await chromium.launch({ channel: process.env.BROWSER || "chrome", headless: true })
try {
  const page = await browser.newPage({
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    reducedMotion: "reduce",
  })
  page.setDefaultTimeout(45000)
  const errors = []
  const origin = "http://127.0.0.1:4179"
  page.on("pageerror", (e) => errors.push(e.message))
  await page.route("**/*", (route) => {
    const r = route.request()
    if (r.url() === origin + "/")
      return route.fulfill({
        contentType: "text/html",
        body:
          '<!doctype html><meta charset="utf-8"><style>' +
          css +
          '</style><body class="light"><main></main></body>',
      })
    if (r.url() !== origin + "/ml/train") return route.abort()
    assert.equal(r.postDataJSON().mode, "demo")
    const python =
      process.env.ATLAS_PYTHON ||
      resolve(".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python")
    const worker = spawnSync(python, ["ml/worker.py", "train"], {
      input: r.postData(),
      encoding: "utf8",
      env: {
        ...process.env,
        PYTHONUTF8: "1",
        OPENBLAS_NUM_THREADS: "1",
        OMP_NUM_THREADS: "1",
      },
    })
    assert.equal(worker.status, 0, worker.stderr || String(worker.error))
    return route.fulfill({ contentType: "application/json", body: worker.stdout })
  })
  await page.goto(origin + "/")
  await page.addScriptTag({ content: js })
  const button = (name) => page.getByRole("button", { name, exact: true }).first()
  await button("Mode expert").click()
  await page.getByText("Explorer les montants quotidiens", { exact: false }).click()
  await page.getByLabel("Catégorie des dépenses variables").selectOption("0")
  await button("Plus anciens").click()
  assert.equal(
    await page.getByRole("region", { name: "Journal agrégé par jour" }).locator("tbody tr").count(),
    14,
  )
  await button("Plus récents").click()
  await button("Entraîner et comparer").click()
  await page.getByText("Courbe d’apprentissage · Ridge", { exact: true }).waitFor()
  await button("90 jours").click()
  await button("Ridge").click()
  await page.getByText("Erreurs par catégorie · Ridge", { exact: true }).waitFor()
  await page.getByText("Lire les valeurs de la courbe").click()
  assert.equal(
    await page
      .getByRole("region", { name: "Ablation par groupe de variables" })
      .locator("tbody tr")
      .count(),
    4,
  )
  assert.equal(
    await page.getByRole("region", { name: "Comparaison des segments" }).locator("tbody tr").count(),
    9,
  )
  await page.getByText("Vérifier les prédictions", { exact: false }).click()
  assert.equal(
    await page
      .getByRole("region", { name: "Résultats détaillés par origine" })
      .locator("tbody tr")
      .count(),
    12,
  )
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 960 })
    await page
      .getByText("Courbe d’apprentissage · Ridge", { exact: true })
      .evaluate((el) => el.scrollIntoView({ block: "start" }))
    assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= width + 1)
    if (process.env.SHOTS)
      await page.screenshot({ path: resolve(process.env.SHOTS, "lab-v3-" + width + ".png") })
  }
  await button("Vue simplifiée").click()
  assert.equal(await page.getByText("Ablation · Ridge", { exact: true }).count(), 0)
  assert.deepEqual(errors, [])
  console.log(
    "ML Lab V3 · jeu, pagination, entraînement, segments, courbe, ablations, 1440 et 390 px · OK",
  )
} finally {
  await browser.close()
}
