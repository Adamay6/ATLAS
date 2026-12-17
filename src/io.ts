import { assertSpace } from "./v3/state.ts"
import Papa from "papaparse"
import type { Data, Row } from "./core.ts"
import { all, amount, date, iso } from "./core.ts"
import { weights } from "./ml/language.ts"
import { categories, flows } from "./money.ts"
import { fields, fresh, prepare, validate } from "./schema.ts"
export function restore(raw: string, mode: Data["mode"]): Data {
  if (raw.length > 64000000) throw Error("Sauvegarde trop volumineuse.")
  const d = JSON.parse(raw)
  if (d?.version !== 1 || !Array.isArray(d.rows) || !["demo", "perso"].includes(d.mode))
    throw Error("Sauvegarde ATLAS v1 attendue.")
  if (d.mode !== mode)
    throw Error("Cette sauvegarde appartient à un autre espace. Change de mode pour la restaurer.")
  if (all(d, "profile").length !== 1 || new Set(d.rows.map((r: Row) => r.id)).size !== d.rows.length)
    throw Error("Profil ou identifiants invalides.")
  for (const r of d.rows) {
    if (!Object.hasOwn(fields, r.kind)) throw Error("Type de fiche inconnu.")
    const keys = [
      "id",
      "kind",
      "title",
      ...fields[r.kind].map((f) => f.key),
      ...(r.kind === "habit"
        ? ["days"]
        : r.kind === "session"
          ? ["program"]
          : r.kind === "job"
            ? ["history"]
            : []),
    ]
    if (Object.keys(r).some((k) => !keys.includes(k)))
      throw Error("Champ non reconnu dans la sauvegarde.")
    const error = validate(d, r)
    if (error) throw Error(error + " · " + r.title)
  }
  if (d.atlas !== undefined) assertSpace(d.atlas, mode)
  if (d.lab) {
    const a = d.lab
    if (
      a.schema !== 2 ||
      a.mode !== mode ||
      (mode === "perso" && a.annotations) ||
      (a.consent !== undefined && typeof a.consent !== "boolean") ||
      (a.expert !== undefined && typeof a.expert !== "boolean") ||
      (a.normal !== undefined &&
        (!Array.isArray(a.normal) || a.normal.some((x: unknown) => typeof x !== "string"))) ||
      (a.annotations !== undefined &&
        (!Array.isArray(a.annotations) ||
          a.annotations.some(
            (x: { date: string; reason: string }) =>
              !x || typeof x.date !== "string" || typeof x.reason !== "string",
          ))) ||
      (a.weights !== undefined &&
        (!a.weights ||
          Object.keys(weights).some(
            (k) => !Number.isFinite(a.weights[k]) || a.weights[k] < 0 || a.weights[k] > 100,
          ))) ||
      (a.cv &&
        a.cv.years !== null &&
        (!Number.isFinite(a.cv.years) || a.cv.years < 0 || a.cv.years > 90)) ||
      (a.obs && a.obs.length > 10000) ||
      (a.obs &&
        (!Array.isArray(a.obs) ||
          a.obs.some(
            (r: Record<string, unknown>) =>
              !r ||
              typeof r.date !== "string" ||
              iso(date(r.date)) !== r.date ||
              typeof r.finished !== "boolean" ||
              typeof r.group !== "string" ||
              !["hour", "actual", "estimate", "postponed", "interruptions"].every(
                (k) =>
                  Number.isInteger(r[k]) &&
                  Number(r[k]) >= (["actual", "estimate"].includes(k) ? 1 : 0) &&
                  Number(r[k]) <= (k === "hour" ? 23 : ["actual", "estimate"].includes(k) ? 1440 : 100),
              ),
          ))) ||
      (a.cv &&
        ["text", "projects", "available", "contract", "location"].some(
          (k) => typeof a.cv[k] !== "string",
        ))
    )
      throw Error("Extension ML invalide ou incompatible avec cet espace.")
    // Un import conserve les observations. Les paramètres ajustés sont recalculés sur place.
    delete a.runs
    delete a.behaviors
  }
  return d
}
export function csv(rows: Row[]) {
  const clean = rows.map(({ doc, ...r }) =>
    Object.fromEntries(
      Object.entries(r).map(([k, v]) => [k, v && typeof v === "object" ? JSON.stringify(v) : v]),
    ),
  )
  const cols = [...new Set(clean.flatMap((x) => Object.keys(x)))]
  return "\ufeff" + Papa.unparse(clean, { columns: cols, delimiter: ";", escapeFormulae: true })
}
export function saveFile(name: string, data: string, type = "application/json") {
  const a = document.createElement("a"),
    url = URL.createObjectURL(new Blob([data], { type }))
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
export function parseCSV(raw: string) {
  const res = Papa.parse<string[]>(raw.trim(), {
    skipEmptyLines: "greedy",
    delimitersToGuess: [";", ",", "\t", "|"],
  })
  if (res.errors.length || res.data.length < 2)
    throw Error("CSV illisible. Vérifie les séparateurs et la ligne de titres.")
  return res.data
}
export function bankDate(s: string) {
  const v = s.trim().split(/[ T]/)[0],
    m = v.match(/^(\d\d?)[/.-](\d\d?)[/.-](\d{4})$/)
  const out = m ? m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0") : v
  return iso(date(out)) === out ? out : ""
}
export function bankNumber(s: string) {
  let v = s.replace(/[\s€]/g, "")
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".")
  return /^[-+]?\d+(\.\d{1,2})?$/.test(v) ? Number(v) : NaN
}
export const fingerprint = (r: Row) =>
  [r.account, r.date, r.title.trim().toLowerCase().replace(/\s+/g, " "), r.amount, r.type].join("|")
export function importBank(d: Data, rows: string[][], map: number[], account: string) {
  const [dt, label, value, debit, credit, type, cat] = map
  const good: Row[] = [],
    bad: number[] = [],
    duplicates: Row[] = []
  const dates = rows
    .map((r) => bankDate(r[dt] || ""))
    .filter((s) => s && s <= "2200-12-31")
    .sort()
  const keys = new Set(flows(d, dates.at(-1) || "1900-01-01").map(fingerprint))
  rows.forEach((cols, i) => {
    const pick = (j: number) => (cols[j] || "").trim()
    const amountRaw =
      value >= 0
        ? bankNumber(pick(value))
        : (pick(credit) ? Math.abs(bankNumber(pick(credit))) : 0) -
          (pick(debit) ? Math.abs(bankNumber(pick(debit))) : 0)
    const r = prepare(
      fresh(d, "tx", {
        title: pick(label),
        date: bankDate(pick(dt)),
        amount: amount(Math.abs(amountRaw)),
        account,
        type: pick(type) || (amountRaw > 0 ? "Revenu" : "Dépense"),
        cat: categories.includes(pick(cat)) ? pick(cat) : "Automatique",
      }),
    )
    if (validate(d, r) || r.type === "Virement") bad.push(i + 2)
    else if (keys.has(fingerprint(r))) duplicates.push(r)
    else {
      keys.add(fingerprint(r))
      good.push(r)
    }
  })
  return { good, bad, duplicates }
}
