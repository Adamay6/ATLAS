import type { Data, Row } from "./core.ts"
import {
  all,
  by,
  date,
  groups,
  iso,
  make,
  minutes,
  profile,
  safeURL,
  spaces,
  states,
  today,
} from "./core.ts"
import { categories, category } from "./money.ts"
import { cyclic } from "./planning.ts"
import { simDefaults } from "./seeds.ts"
import { sources } from "./sources.ts"
export type Field = {
  key: string
  label: string
  type: string
  required?: boolean
  init?: any
  options?: string[]
  min?: number
  max?: number
  ref?: string
  full?: boolean
  step?: number
}
const f = (
  key: string,
  label: string,
  type = "text",
  init?: any,
  required = false,
  full = false,
): Field => ({ key, label, type, init, required, full })
const title = (label = "Intitulé") => f("title", label, "text", "", true, true)
const area = (key: string, label: string) => f(key, label, "textarea", "", false, true)
const n = (
  key: string,
  label: string,
  min = 0,
  max = 9999999,
  init?: number,
  required = true,
  step = 0.01,
): Field => ({ ...f(key, label, "number", init, required), min, max, step })
const int = (key: string, label: string, min: number, max: number, init?: number, required = true) =>
  n(key, label, min, max, init, required, 1)
const sel = (key: string, label: string, options: string[], init = options[0]): Field => ({
  ...f(key, label, "select", init, true),
  options,
})
const ref = (key: string, label: string, ref: string, required = true, multi = false): Field => ({
  ...f(key, label, multi ? "multi" : "select", multi ? [] : "", required),
  ref,
})
const tick = (key: string, label: string) => f(key, label, "checkbox", false)
const day = (key = "date", label = "Date", required = true, init = required ? "today" : "") =>
  f(key, label, "date", init, required)
const time = (key = "time", label = "Heure", init = "09:00") => f(key, label, "time", init, true)
const cat = sel("group", "Domaine", groups),
  notes = area("notes", "Notes"),
  done = tick("done", "Terminé"),
  travel = int("travel", "Trajet aller simple (min)", 0, 600, 0)
const length = (value = 60) => int("duration", "Durée (min)", 1, 1440, value)
const slot = [day(), time(), length(), travel]
const value = n("amount", "Montant (€)", 0.01)
const tx = [
  title("Libellé"),
  value,
  day(),
  ref("account", "Compte", "account"),
  sel("cat", "Catégorie", categories),
  tick("fixed", "Dépense fixe"),
]
const scale = n("coef", "Coefficient", 0.01, 1000, 1)
const url = f("url", "Lien (https://…)", "url", "", false, true)
const doc = f("doc", "Pièce jointe locale (PDF ou image, 5 Mo max.)", "file", undefined, false, true)
export const options = ["0", "1", "2", "3", "4", "5", "6"]
export const days = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"]
export const fields: Record<string, Field[]> = {
  profile: [
    title("Nom affiché"),
    f("place", "Ville"),
    f("job", "Métier visé"),
    area("studies", "Études"),
    area("skills", "Compétences, séparées par des virgules"),
    area("experience", "Expériences, une par ligne"),
    area("about", "Parcours et projets"),
    n("food", "Alimentation par jour (€)", 0, 999, 9),
    n("height", "Taille (cm)", 50, 270, undefined, false),
    n("weight", "Poids initial estimé (kg)", 15, 500, undefined, false),
    day("start", "Début du programme"),
    area("sport", "Objectifs sportifs"),
    n("targetWeight", "Repère de poids choisi (kg)", 15, 500, undefined, false),
    { ...f("days", "Jours disponibles", "multi", options, true, true), options },
    time("open", "Début de journée", "08:30"),
    time("close", "Fin de journée", "20:30"),
    time("breakAt", "Début du repos", "12:00"),
    int("rest", "Repos (min)", 0, 720, 60),
    int("pause", "Pause entre activités (min)", 0, 180, 10),
    int("chunk", "Bloc de travail maximal (min)", 15, 240, 50),
  ],
  account: [
    title("Compte"),
    n("balance", "Solde avant les opérations (€)", -9999999, 9999999, 0),
    notes,
  ],
  tx: [
    sel("type", "Mouvement", ["Dépense", "Revenu", "Virement"]),
    ...tx,
    ref("to", "Compte destinataire", "account"),
    notes,
  ],
  repeat: [
    sel("type", "Mouvement", ["Dépense", "Revenu"]),
    ...tx,
    sel("freq", "Fréquence", ["Chaque mois", "Chaque semaine"]),
    day("end", "Fin incluse", false),
    notes,
  ],
  sim: [
    title("Nom du scénario"),
    sel("weekday", "Jour du service", options, "6"),
    time("time", "Début supposé"),
    n("hours", "Emploi (h/semaine)", 0, 80, 4),
    n("rate", "Brut horaire (€)", 0, 500, 12.51),
    n("tutor", "Tutorat (h/semaine)", 0, 60, 0),
    n("tRate", "Tutorat brut (€/h)", 0, 500, 14),
    n("ratio", "Part nette estimée (%)", 0, 100, 78),
    n("meals", "Repas (€/jour)", 0, 200, 9),
    n("commute", "Transport (h/semaine)", 0, 60, 1),
    n("travelCost", "Frais en plus (€/semaine)", 0, 9999, 0),
    n("save", "Épargne en plus sur 30 j (€)", 0, 50000, 200),
  ],
  job: [
    title("Poste ou formation"),
    f("company", "Entreprise ou établissement", "text", "", true),
    sel("space", "Espace", spaces),
    sel("status", "Statut", states),
    f("place", "Localisation"),
    day("date", "Dépôt", false),
    day("follow", "Relance", false),
    day("response", "Première réponse", false),
    f("pay", "Rémunération"),
    travel,
    f("contact", "Contact"),
    url,
    area("offer", "Texte de l’offre"),
    area("documents", "Documents et références"),
    doc,
    notes,
  ],
  sem: [
    title("Semestre"),
    n("threshold", "Seuil de validation /20", 0, 20, 10),
    tick("compensate", "Compensation entre UE"),
    n("floor", "Note plancher /20", 0, 20, 0),
    notes,
  ],
  unit: [
    title("Unité d’enseignement"),
    ref("sem", "Semestre", "sem"),
    scale,
    n("ects", "ECTS", 0, 120, 6),
    n("target", "Note visée /20", 0, 20, 10),
    notes,
  ],
  grade: [
    title("Évaluation"),
    ref("unit", "UE", "unit"),
    sel("type", "Nature", ["Contrôle continu", "Examen", "Projet"]),
    scale,
    n("mark", "Note /20 (vide si à venir)", 0, 20, undefined, false),
    notes,
  ],
  exam: [title(), ref("unit", "UE", "unit", false), ...slot, notes],
  task: [
    title(),
    day("date", "Échéance", false, "today"),
    f("time", "Heure limite", "time"),
    { ...sel("priority", "Priorité", ["1", "2", "3"]), init: 2 },
    length(30),
    cat,
    ref("project", "Projet", "project", false),
    ref("parent", "Tâche parente", "task", false),
    ref("deps", "Prérequis", "task", false, true),
    done,
    area("todo", "Étapes, une par ligne"),
    notes,
  ],
  project: [title(), cat, day("date", "Échéance", false), done, notes],
  event: [title(), ...slot, cat, notes],
  block: [title(), ref("task", "Tâche", "task"), ...slot, cat, notes],
  focus: [
    title(),
    ref("project", "Projet", "project", false),
    day(),
    n("duration", "Durée réelle (min)", 0.01, 1440, 25),
    notes,
  ],
  habit: [title("Habitude"), notes],
  goal: [
    title(),
    cat,
    n("value", "Progression", 0, 9999999, 0),
    n("target", "Objectif", 0.01, 9999999, 100),
    f("unit", "Unité", "text", "%"),
    day("start", "Début"),
    day("date", "Échéance"),
    n("monthly", "À réserver ce mois (€)", 0, 9999999, 0),
    notes,
  ],
  session: [
    title(),
    sel("type", "Activité", ["Musculation", "Course", "Marche", "Autre"]),
    ...slot,
    n("distance", "Distance (km)", 0, 999, undefined, false),
    done,
    notes,
  ],
  exercise: [
    title("Exercice"),
    ref("session", "Séance", "session"),
    int("sets", "Séries", 1, 100, 3),
    int("reps", "Répétitions par série", 1, 1000, 10),
    n("load", "Charge (kg)", 0, 1500, 0),
    notes,
  ],
  measure: [
    day(),
    n("weight", "Poids (kg)", 15, 500),
    n("waist", "Taille (cm)", 1, 350, undefined, false),
    n("chest", "Poitrine (cm)", 1, 350, undefined, false),
    n("arm", "Bras (cm)", 1, 150, undefined, false),
    notes,
  ],
  meal: [
    title("Repas"),
    day(),
    n("cost", "Coût (€)", 0, 1000),
    n("protein", "Protéines (g)", 0, 1500),
    n("carbs", "Glucides (g)", 0, 1500),
    n("fat", "Lipides (g)", 0, 1500),
    area("list", "Ingrédients et quantités, un par ligne"),
    notes,
  ],
  paper: [
    title("Document ou démarche"),
    sel("category", "Catégorie", Object.keys(sources)),
    day("date", "Échéance exacte", false),
    f("expiry", "Mois si jour inconnu", "month"),
    {
      ...f(
        "alerts",
        "Rappels avant échéance (jours)",
        "multi",
        ["90", "60", "30", "15", "7"],
        false,
        true,
      ),
      options: ["90", "60", "30", "15", "7"],
    },
    area("todo", "Liste de contrôle, une étape par ligne"),
    url,
    doc,
    done,
    notes,
  ],
}
export const names: Record<string, string> = {
  profile: "Profil et disponibilités",
  account: "Compte",
  tx: "Transaction",
  repeat: "Récurrence",
  sim: "Scénario",
  job: "Candidature",
  sem: "Semestre",
  unit: "UE",
  grade: "Évaluation",
  exam: "Examen",
  task: "Tâche",
  project: "Projet",
  event: "Événement",
  block: "Créneau",
  focus: "Concentration",
  habit: "Habitude",
  goal: "Objectif",
  session: "Séance",
  exercise: "Exercice",
  measure: "Mensurations",
  meal: "Repas",
  paper: "Démarche",
}
export function visible(r: Row, f: Field) {
  if (f.key === "to") return r.type === "Virement"
  if (f.key === "fixed") return r.type === "Dépense"
  if (f.key === "cat") return r.type !== "Virement"
  if (f.key === "monthly") return r.group === "Finances"
  if (f.key === "floor") return !!r.compensate
  return true
}
export function fresh(d: Data, k: string, props: any = {}) {
  const r = make(k, k === "measure" ? "Mesure" : "")
  for (const field of fields[k]) {
    let value = field.init === "today" ? today() : field.init
    if (field.ref && field.required) value = all(d, field.ref)[0]?.id || ""
    if (value !== undefined) r[field.key] = value
  }
  if (k === "habit") r.days = []
  if (k === "job") r.history = []
  if (k === "sim") Object.assign(r, simDefaults, { meals: profile(d).food })
  return Object.assign(r, props) as Row
}
export function prepare(r: Row, old?: Row) {
  r = { ...r, title: r.title.trim() }
  if (r.kind === "tx" || r.kind === "repeat") {
    if (r.cat === "Automatique") r.cat = category(r.title)
    if (r.type !== "Virement") delete r.to
  }
  if (r.kind === "paper" && r.date) r.expiry = ""
  if (r.kind === "task") r.priority = Number(r.priority)
  if (r.kind === "job") {
    if (r.status !== states[0] && !r.date) r.date = today()
    if (!old || old.status !== r.status)
      r.history = [...(old?.history || []), { date: today(), status: r.status }]
  }
  return r
}
export function validate(d: Data, r: Row) {
  if (
    !Object.hasOwn(fields, r.kind) ||
    typeof r.id !== "string" ||
    !r.id ||
    typeof r.title !== "string" ||
    !r.title.trim()
  )
    return "Intitulé manquant ou type inconnu."
  for (const f of fields[r.kind]) {
    if (!visible(r, f)) continue
    const v = r[f.key],
      err = "Valeur incorrecte · " + f.label
    if (v == null || v === "") {
      if (f.required) return "Champ requis · " + f.label
      continue
    }
    if (f.type === "number") {
      if (!Number.isFinite(v) || v < f.min! || v > f.max! || (f.step === 1 && !Number.isInteger(v)))
        return err
    } else if (f.type === "multi") {
      if (
        !Array.isArray(v) ||
        (f.required && !v.length) ||
        v.some(
          (x) => typeof x !== "string" || (f.ref ? by(d, x)?.kind !== f.ref : !f.options!.includes(x)),
        )
      )
        return err
    } else if (f.type === "select") {
      if (f.ref ? by(d, v)?.kind !== f.ref : !f.options!.includes(String(v))) return err
    } else if (f.type === "checkbox") {
      if (typeof v !== "boolean") return err
    } else if (f.type === "file") {
      if (
        typeof v.name !== "string" ||
        typeof v.src !== "string" ||
        /[\\/:*?"<>|\x00-\x1F\u202a-\u202e\u2066-\u2069]/u.test(v.name) ||
        !(
          v.src.startsWith("data:application/pdf;")
            ? /\.pdf$/i
            : v.src.startsWith("data:image/jpeg;")
              ? /\.jpe?g$/i
              : v.src.startsWith("data:image/png;")
                ? /\.png$/i
                : /\.webp$/i
        ).test(v.name) ||
        !/^data:(application\/pdf|image\/(png|jpeg|webp));base64,[A-Za-z0-9+/=]+$/.test(v.src) ||
        v.src.length > 7100000
      )
        return err
    } else if (
      typeof v !== "string" ||
      (f.type === "date" && (iso(date(v)) !== v || v < "1900-01-01" || v > "2200-12-31")) ||
      (f.type === "time" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) ||
      (f.type === "url" && !safeURL(v)) ||
      (f.type === "month" && !/^\d{4}-(0[1-9]|1[0-2])$/.test(v))
    )
      return err
  }
  if (r.kind === "task" && r.time && !r.date) return "Indique une date pour cette heure limite."
  if (r.kind === "task" && cyclic({ ...d, rows: [r, ...d.rows.filter((x) => x.id !== r.id)] }, r))
    return "Cette relation crée une dépendance circulaire."
  if (
    r.kind === "session" &&
    r.program &&
    (typeof r.program !== "string" || iso(date(r.program)) !== r.program)
  )
    return "Programme incorrect."
  if (r.kind === "profile" && minutes(r.open) >= minutes(r.close))
    return "La fin de journée doit suivre le début."
  if (r.kind === "tx" && r.type === "Virement" && r.to === r.account)
    return "Choisis deux comptes différents."
  if (
    (r.end && r.end < r.date) ||
    (r.kind === "goal" && r.start > r.date) ||
    (r.response && r.date && r.response < r.date)
  )
    return "Vérifie l’ordre des dates."
  if (
    r.kind === "habit" &&
    (!Array.isArray(r.days) || r.days.some((s: any) => typeof s !== "string" || iso(date(s)) !== s))
  )
    return "Dates d’habitude incorrectes."
  if (
    r.kind === "job" &&
    (!Array.isArray(r.history) ||
      r.history.some((h: any) => !states.includes(h.status) || typeof h.date !== "string"))
  )
    return "Historique incorrect."
  if (["event", "session", "block", "exam"].includes(r.kind) && minutes(r.time) + r.duration > 1440)
    return "Découpe les événements à minuit."
  if (r.kind === "sem" && r.compensate && r.floor > r.threshold) return "Le plancher dépasse le seuil."
  return ""
}
export function linked(d: Data, r: Row) {
  return d.rows.find((q) =>
    fields[q.kind].some(
      (f) =>
        f.ref === r.kind &&
        visible(q, f) &&
        (f.type === "multi" ? q[f.key]?.includes(r.id) : q[f.key] === r.id),
    ),
  )
}
