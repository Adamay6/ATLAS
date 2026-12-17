import type { Data, Row } from "../core.ts"
import { all, date, dow, fmt, hm, iso, lines, today } from "../core.ts"
import { bankDate, bankNumber, fingerprint, importBank, parseCSV } from "../io.ts"
import { fields, fresh, prepare, validate } from "../schema.ts"
import { flows } from "../money.ts"
import { signature } from "../ml/data.ts"
import { extract, factsOf } from "../ml/language.ts"
import { space, type Space } from "./state.ts"

export type Draft = { row: Row; include: boolean; detail: string }
export type Preview = { source: string; drafts: Draft[]; warnings: string[] }
const limit = 2000
const draft = (row: Row, detail: string): Draft => ({ row, detail, include: true })
const key = (s = "") => s.normalize("NFC").toLocaleLowerCase("fr").trim().replace(/\s+/g, " ")
const ascii = (s: string) => key(s).normalize("NFD").replace(/\p{M}/gu, "")
const message = (error: unknown) => (error instanceof Error ? error.message : "Lecture impossible.")
const sizeGuard = (n: number) => {
  if (n > limit) throw Error("Découpe le fichier en lots de 2 000 lignes ou moins.")
}

// Une minute civile sert aux calculs de calendrier avant conversion vers l'heure locale.
type Stamp = { time: number; zone: string; day: boolean }
function stamp(raw: string, zone = ""): Stamp {
  const bits = raw.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(?:\d\d)?(Z)?)?$/i)
  if (!bits) throw Error("Horodatage ICS invalide.")
  const d = bits[1] + "-" + bits[2] + "-" + bits[3]
  const hour = Number(bits[4] || 0),
    minute = Number(bits[5] || 0)
  if (iso(date(d)) !== d || d < "1900-01-01" || d > "2200-12-31" || hour > 23 || minute > 59)
    throw Error("Date ou heure hors limites.")
  return {
    time: Date.parse(d + "T00:00:00Z") / 60000 + 60 * hour + minute,
    zone: bits[6] ? "UTC" : zone,
    day: !bits[4],
  }
}

const isoMinute = (n: number) => new Date(n * 60000).toISOString().slice(0, 10)
function civil(n: number) {
  const d = new Date(n * 60000)
  return Date.parse(iso(d) + "T00:00:00Z") / 60000 + d.getHours() * 60 + d.getMinutes()
}
function zoneConverter() {
  const cache = new Map<string, Intl.DateTimeFormat>()
  return (s: Stamp) => {
    if (!s.zone || s.day) return s.time
    if (s.zone === "UTC") return civil(s.time)
    let formatter = cache.get(s.zone)
    if (!formatter) {
      if (cache.size >= 36) throw Error("Trop de fuseaux horaires distincts.")
      try {
        formatter = new Intl.DateTimeFormat("fr-FR", {
          timeZone: s.zone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
        })
      } catch {
        throw Error("Fuseau horaire inconnu. Exporte le calendrier en UTC.")
      }
      cache.set(s.zone, formatter)
    }
    let guess = s.time
    for (let i = 0; i < 4; i++) {
      const p = Object.fromEntries(formatter.formatToParts(guess * 60000).map((x) => [x.type, x.value]))
      const local = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) / 60000
      if (local === s.time) return civil(guess)
      guess += s.time - local
    }
    throw Error("Heure locale inexistante au changement d’heure.")
  }
}

type Field = { name: string; value: string; zone: string }
const readStamp = (f: Field) => stamp(f.value.trim(), f.zone)
const unescapeICS = (s: string) =>
  s.replace(/\\([nN\\,;])/g, (_, c) => (/[nN]/.test(c) ? "\n" : c)).trim()
function eventFields(block: string) {
  const fields: Field[] = []
  for (const line of block.replace(/^BEGIN:VALARM\s*$[\s\S]*?^END:VALARM\s*$/gim, "").split("\n")) {
    const split = line.indexOf(":")
    if (split < 1) continue
    const params = line.slice(0, split)
    fields.push({
      name: params.split(";")[0].toUpperCase(),
      zone: params.match(/;TZID="?([^";]+)/i)?.[1] || "",
      value: line.slice(split + 1),
    })
  }
  return fields
}

// On exige une borne explicite. Une règle complexe ne doit pas devenir
// silencieusement un événement unique ni générer des années de créneaux.
function occurrenceOffsets(start: Stamp, rule: string, toLocal: (s: Stamp) => number): number[] {
  if (!rule) return [0]
  const parts = Object.fromEntries(
    rule
      .toUpperCase()
      .split(";")
      .map((k) => k.split("=")),
  )
  const weekly = parts.FREQ === "WEEKLY"
  const count = Number(parts.COUNT ?? Infinity),
    step = Number(parts.INTERVAL ?? 1)
  if (
    (!weekly && parts.FREQ !== "DAILY") ||
    Object.keys(parts).some(
      (k) => !["FREQ", "INTERVAL", "COUNT", "UNTIL", "BYDAY", "WKST"].includes(k),
    ) ||
    (!parts.COUNT && !parts.UNTIL) ||
    (parts.COUNT && parts.UNTIL) ||
    (parts.WKST && parts.WKST !== "MO") ||
    !Number.isInteger(step) ||
    step < 1 ||
    step > 365 ||
    (parts.COUNT && (!Number.isInteger(count) || count <= 0 || count > 500))
  )
    throw Error("Récurrence complexe, longue ou sans fin. Exporte ses occurrences séparément.")
  const days = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]
  const day = dow(isoMinute(start.time))
  const wanted = parts.BYDAY ? String(parts.BYDAY).split(",") : weekly ? [days[day]] : days
  if (wanted.some((v) => !days.includes(v))) throw Error("Jours de répétition non pris en charge.")
  const until = parts.UNTIL ? stamp(parts.UNTIL, start.zone) : null
  const stop = until ? toLocal(until) + (until.day ? 1439 : 0) : Infinity
  const result: number[] = []
  for (let n = 0; n < 3660; n++) {
    if ((weekly ? Math.floor((n + day) / 7) : n) % step || !wanted.includes(days[(day + n) % 7]))
      continue
    const offset = n * 1440
    if (toLocal({ ...start, time: start.time + offset }) > stop) return result
    result.push(offset)
    if (result.length === count) return result
    if (result.length > 500) break
  }
  throw Error("Récurrence trop longue. Réduis la période de l’export.")
}

export function readCalendar(d: Data, raw: string, repeatEnd = ""): Preview {
  if (raw.length > 5242880) throw Error("Calendrier supérieur à 5 Mo.")
  if (repeatEnd && (!/^\d{4}-\d{2}-\d{2}$/.test(repeatEnd) || iso(date(repeatEnd)) !== repeatEnd))
    throw Error("Vérifie la fin de répétition.")
  const unfolded = raw
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n[ \t]/g, "")
  if (!/^BEGIN:VCALENDAR\s*$/im.test(unfolded) || !/^END:VCALENDAR\s*$/im.test(unfolded))
    throw Error("Le document doit être un calendrier ICS complet.")
  const blocks = Array.from(
    unfolded.matchAll(/^BEGIN:VEVENT[ \t]*\n([\s\S]*?)^END:VEVENT[ \t]*$/gim),
    (m) => eventFields(m[1]),
  )
  if (!blocks.length || blocks.length !== (unfolded.match(/^BEGIN:VEVENT/gim) || []).length)
    throw Error("Aucun événement ou fichier ICS incomplet.")
  sizeGuard(blocks.length)
  const exceptions = new Set(
    blocks
      .filter((b) => b.some((f) => f.name === "RECURRENCE-ID"))
      .map((b) => b.find((f) => f.name === "UID")?.value)
      .filter(Boolean),
  )
  const drafts: Draft[] = [],
    warnings: string[] = []
  const toLocal = zoneConverter()
  let expanded = 0
  blocks.forEach((b, index) => {
    const get = (k: string) => b.find((f) => f.name === k)
    const value = (k: string) => get(k)?.value ?? ""
    const label = "Événement " + (index + 1)
    const initial = drafts.length
    try {
      if (value("STATUS") === "CANCELLED") throw Error("Événement annulé, ignoré.")
      if (
        get("RDATE") ||
        get("RECURRENCE-ID") ||
        exceptions.has(value("UID")) ||
        b.filter((f) => f.name === "RRULE").length > 1
      )
        throw Error("Série avec exceptions complexes, ignorée. Exporte les occurrences séparément.")
      const begin = get("DTSTART"),
        end = get("DTEND")
      if (!begin) throw Error("Début manquant.")
      const start = readStamp(begin)
      const title = unescapeICS(value("SUMMARY")).replace(/\s+/g, " ")
      const notes = [unescapeICS(value("LOCATION")), unescapeICS(value("DESCRIPTION"))]
        .filter(Boolean)
        .join("\n")
      let length = start.day ? 1440 : 60
      if (!end && value("DURATION")) {
        const duration = value("DURATION").match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/)
        if (!duration) throw Error("Durée ICS non reconnue.")
        length = 1440 * +(duration[1] || 0) + 60 * +(duration[2] || 0) + +(duration[3] || 0)
      } else if (!end && !start.day) warnings.push(label + " · Durée absente, 60 min proposées.")
      const finish = end ? readStamp(end) : { ...start, time: start.time + length }
      if (start.day !== finish.day) throw Error("Dates de début et de fin incompatibles.")
      const skip = new Set(
        b
          .filter((f) => f.name === "EXDATE")
          .flatMap((f) => f.value.split(",").map((v) => toLocal(stamp(v, f.zone || start.zone)))),
      )
      let rule = value("RRULE")
      if (rule && repeatEnd && !/(?:COUNT|UNTIL)=/i.test(rule))
        rule += ";UNTIL=" + repeatEnd.replaceAll("-", "")
      const offsets = occurrenceOffsets(start, rule, toLocal)
      for (const dt of offsets) {
        let at = toLocal({ ...start, time: start.time + dt })
        if (skip.has(at)) continue
        const until = toLocal({ ...finish, time: finish.time + dt })
        if (!(until > at) || until - at > 31 * 1440)
          throw Error("Durée invalide ou supérieure à 31 jours.")
        while (at < until) {
          const day = isoMinute(at)
          const minute = ((at % 1440) + 1440) % 1440
          const duration = Math.min(1440 - minute, until - at)
          sizeGuard(drafts.length + 1)
          expanded += title.length + notes.length
          if (expanded > 6000000)
            throw Error("Calendrier trop volumineux une fois les répétitions dépliées.")
          drafts.push(
            draft(
              fresh(d, "event", { title, notes, date: day, time: hm(minute), duration }),
              label + (start.day ? " · journée entière" : ""),
            ),
          )
          at += duration
        }
      }
    } catch (error) {
      if (drafts.length >= limit || expanded > 6000000) throw error
      drafts.splice(initial)
      warnings.push(label + " · " + message(error))
    }
  })
  return { source: "Calendrier ICS", drafts, warnings }
}

export const bankLabels = ["Date", "Libellé", "Montant signé", "Débit", "Crédit", "Type", "Catégorie"]
export function bankTable(text: string) {
  const [headers, ...rows] = parseCSV(text.replace(/^\uFEFF/, ""))
  sizeGuard(rows.length)
  if (headers.length > 100) throw Error("Le fichier dépasse 100 colonnes.")
  const tests = [
    /^date\b|^jour$|^booking date/,
    /libelle|description|intitule|label|motif|reference|operation|name/,
    /montant(?!.*(debit|credit))|amount|^valeur$/,
    /\bdebit\b/,
    /\bcredit\b/,
    /^type$|^sens$/,
    /categorie|category/,
  ]
  const cols = headers.map(ascii)
  const map = tests.map((re, i) =>
    cols.findIndex((s) => re.test(s) && !(i === 1 && (/^date/.test(s) || /^type/.test(s)))),
  )
  if (map[2] >= 0) map[3] = map[4] = -1
  return { headers, rows, map }
}
export function readBank(d: Data, table: ReturnType<typeof bankTable>, account: string): Preview {
  const { rows, map } = table
  const ref = all(d, "account").find((x) => x.id === account)
  if (!ref) throw Error("Sélectionne un compte existant.")
  const [dateCol, titleCol, sum, debit, credit, type] = map
  const selected = map.filter((i) => i >= 0)
  if (
    dateCol < 0 ||
    titleCol < 0 ||
    (sum < 0 && debit < 0 && credit < 0) ||
    (sum >= 0 && (debit >= 0 || credit >= 0))
  )
    throw Error("Associe la date, le libellé et soit un montant signé, soit le débit ou le crédit.")
  if (new Set(selected).size !== selected.length)
    throw Error("Chaque colonne ne peut servir qu’une fois.")
  // L'importeur V2 valide une ligne à la fois pour conserver les erreurs à
  // leur position. Les doublons sont calculés après les corrections.
  const reduced = { ...d, rows: [ref] }
  const drafts = rows.map((cols, i) => {
    const pick = (j: number) => (cols[j] || "").trim()
    const label = "Ligne " + (i + 2)
    const { good } = importBank(reduced, [cols], map, account)
    const both = sum < 0 && !!bankNumber(pick(debit)) && !!bankNumber(pick(credit))
    const fallback =
      sum >= 0
        ? bankNumber(pick(sum))
        : Math.abs(bankNumber(pick(credit) || "0")) - Math.abs(bankNumber(pick(debit) || "0"))
    const row =
      good[0] ??
      fresh(d, "tx", {
        title: pick(titleCol),
        account,
        date: bankDate(pick(dateCol)),
        amount: Number.isFinite(fallback) ? Math.abs(fallback) : undefined,
        type: pick(type) || (fallback > 0 ? "Revenu" : "Dépense"),
      })
    const ambiguous = [sum, debit, credit].some((col) => {
      const s = pick(col).replace(/[\s€]/g, "")
      return s.includes(",") && s.includes(".") && !/^[+-]?\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(s)
    })
    if (both || ambiguous || cols.length !== table.headers.length) row.amount = undefined
    const detail =
      !good.length || row.amount === undefined ? label + " · " + cols.join(" • ").slice(0, 300) : label
    return draft(row, detail)
  })
  return { source: "Relevé CSV", drafts, warnings: [] }
}

export function readOffer(d: Data, text: string, pdf = false): Preview {
  text = text.trim()
  if (!text) throw Error("Aucun texte lisible. Colle le texte de l’offre.")
  if (text.length > 100000) throw Error("Réduis l’offre à 100 000 caractères.")
  const facts = factsOf(text)
  const skills = [
    ...new Set(
      extract(text)
        .filter((v) => !["Non requis", "Incertain"].includes(v.level))
        .map((v) => v.skill),
    ),
  ]
  const get = (re: RegExp) =>
    lines(text)
      .find((s) => re.test(s))
      ?.replace(re, "")
      .trim() || ""
  const title = get(/^(?:poste|intitulé|titre|job title)\s*[:–-]\s*/i) || lines(text)[0].slice(0, 140)
  const company = get(/^(?:société|entreprise|employeur|company|employer)\s*[:–-]\s*/i)
  const place = get(/^(?:ville|lieu|localisation|location)\s*[:–-]\s*/i) || facts.lieu[0] || ""
  const pay = get(/^(?:rémunération|salaire|salary)\s*[:–-]\s*/i) || facts.salaire[0] || ""
  const area = /alternance|apprentissage/i.test(text)
    ? "Alternances"
    : /job étudiant|emploi étudiant/i.test(text)
      ? "Jobs étudiants"
      : "Emplois"
  const detail = skills.length
    ? "Compétences repérées · " + skills.slice(0, 12).join(", ")
    : "Vérifie les champs extraits."
  return {
    source: pdf ? "Offre PDF" : "Offre texte",
    drafts: [draft(fresh(d, "job", { title, company, space: area, pay, place, offer: text }), detail)],
    warnings: [],
  }
}

function identity(r: Row) {
  if (r.kind === "tx" || r.kind === "repeat") return "tx:" + fingerprint({ ...r, title: key(r.title) })
  if (r.kind === "job") return JSON.stringify(["job", key(r.title), key(r.company)])
  return JSON.stringify(["event", key(r.title), r.date, r.time])
}
export function review(d: Data, drafts: Draft[]) {
  const seen = new Set<string>()
  const used = new Set(d.rows.map((r) => r.id))
  const kinds = new Set(drafts.map((x) => x.row.kind))
  if (kinds.has("tx")) {
    const until = drafts.reduce(
      (a, { row }) => (row.date && row.date <= "2200-12-31" && row.date > a ? row.date : a),
      "1900-01-01",
    )
    for (const row of flows(d, until)) seen.add(identity(row))
  }
  for (const row of d.rows)
    if ((row.kind === "event" || row.kind === "job") && kinds.has(row.kind)) seen.add(identity(row))
  return drafts.map((item) => {
    const row = prepare(item.row)
    if (row.kind === "job") row.company = String(row.company || "").trim()
    const issue =
      validate(d, row) ||
      (used.has(row.id) ? "Identifiant déjà présent." : "") ||
      (row.kind === "tx" &&
      (!["Dépense", "Revenu"].includes(row.type) || Math.round(row.amount * 100) / 100 !== row.amount)
        ? "Vérifie le sens et les centimes."
        : "")
    const id = identity(row)
    const duplicate = !issue && seen.has(id)
    if (item.include && !issue && !duplicate) {
      seen.add(id)
      used.add(row.id)
    }
    return { ...item, row, issue, duplicate }
  })
}

export function importPlan(d: Data, preview: Preview) {
  const checked = review(d, preview.drafts).filter((item) => item.include)
  if (checked.some((item) => item.issue)) throw Error("Corrige ou écarte les lignes en erreur.")
  const rows = checked.filter((item) => !item.duplicate).map((item) => item.row)
  if (!rows.length) throw Error("Aucune nouvelle fiche sélectionnée.")
  const prev = space(d),
    date = today()
  const records = rows.map((r) => ({ id: r.id, origin: preview.source, checked: true, date }))
  const log = {
    id: crypto.randomUUID(),
    date,
    source: preview.source,
    items: rows.map((r) => ({ id: r.id, hash: signature(r) })),
  }
  const delta: Partial<Space> = {
    records: [...prev.records, ...records],
    imports: [log, ...prev.imports],
  }
  return { rows, delta }
}

export function undoPlan(d: Data, logId: string) {
  const a = space(d)
  const log = a.imports.find((l) => l.id === logId)
  if (!log) throw Error("Lot indisponible.")
  const byId = new Map(d.rows.map((r) => [r.id, r]))
  const refs = new Set(d.lab?.normal || [])
  for (const r of d.rows)
    for (const f of fields[r.kind])
      if (f.ref) {
        const value = r[f.key]
        if (Array.isArray(value)) for (const id of value) refs.add(id)
        else if (value) refs.add(value)
      }
  for (const s of a.decisions) for (const c of s.choices) refs.add(c.id)
  const provenance = new Map(a.records.map((r) => [r.id, r.origin]))
  const remove = log.items
    .filter((item) => {
      const row = byId.get(item.id)
      return (
        row &&
        ["event", "tx", "job"].includes(row.kind) &&
        provenance.get(item.id) === log.source &&
        !refs.has(item.id) &&
        item.hash === signature(row)
      )
    })
    .map((item) => item.id)
  const removed = new Set(remove)
  const keep = log.items.filter((item) => !removed.has(item.id))
  const imports = a.imports.flatMap((l) =>
    l.id !== log.id ? [l] : keep.length ? [{ ...l, items: keep }] : [],
  )
  if (remove.length)
    imports.unshift({
      id: crypto.randomUUID(),
      date: today(),
      source: (
        "Annulation · " +
        log.source +
        " du " +
        fmt(log.date, { day: "numeric", month: "short", year: "numeric" }) +
        " · " +
        remove.length +
        (remove.length > 1 ? " fiches retirées" : " fiche retirée")
      ).slice(0, 200),
      items: [],
    })
  const delta: Partial<Space> = { imports }
  return { remove, protected: keep.length, delta }
}
