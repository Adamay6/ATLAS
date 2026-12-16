import { add, all, amount, dow, groups, make } from "../core.ts"
import type { Data } from "../core.ts"
import type { Observation } from "./data.ts"
export function random(seed = 2741) {
  let n = seed
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function synthetic(d: Data, t: string) {
  if (d.mode !== "demo") throw Error("Démonstration uniquement")
  const rand = random(),
    account = all(d, "account")[0].id,
    base = all(d, "job"),
    unit = all(d, "unit")[0].id
  const obs: Observation[] = [],
    annotations: { date: string; reason: string }[] = []
  const rows = d.rows.filter((r) => !(r.kind === "tx" && r.type === "Dépense"))
  for (const r of all(d, "repeat")) {
    const start = add(t, -547),
      month = start.slice(0, 8),
      day = r.date.slice(-2)
    r.date = month + day
    if (r.date < start) r.date = add(add(start, 32), -Number(add(start, 32).slice(-2)) + Number(day))
    if (r.title === "Tutorat") r.amount = 224
  }
  for (let i = 547; i >= 0; i--) {
    const date = add(t, -i),
      weekend = dow(date) > 4,
      end = Number(date.slice(-2)) > 24,
      exam = [24, 190, 360, 516].some((x) => Math.abs(x - i) < 10)
    const tx = (title: string, cat: string, value: number, type = "Dépense", fixed = false) =>
      rows.push(make("tx", title, { date, account, amount: amount(value), cat, type, fixed }))
    if (rand() < 0.91 || i === 547)
      tx(
        "Marché du quartier",
        "Alimentation",
        (5.4 + rand() * 5.4) * (weekend ? 1.29 : 1) * (i < 155 ? 1.19 : 1) * (end ? 0.86 : 1),
      )
    if (rand() < (weekend ? 0.42 : 0.09)) tx("Sortie", "Loisirs", 8 + rand() * 20)
    if (rand() < 0.17) tx("Trajet", "Transport", 4 + rand() * 9)
    if (rand() < 0.065) tx("Fournitures", "Études", 8 + rand() * 17)
    if (rand() < 0.045) tx("Remplacement", "Salaire", 22 + rand() * 68, "Revenu")
    if (date.endsWith("-08")) tx("Forfait mobile", "Abonnement", i < 40 ? 18 : 12, "Dépense", true)
    if ([462, 302, 176, 77, 6].includes(i)) {
      tx("Réparation", "Transport", 100 + rand() * 120)
      annotations.push({ date, reason: "Dépense exceptionnelle" })
    }
    if (i % 3 === 0) {
      const group = groups[Math.floor(rand() * 3)],
        estimate = 30 * (1 + Math.floor(rand() * 4)),
        hour = 8 + Math.floor(rand() * 12)
      const interruptions = Math.floor(rand() * (hour >= 15 ? 5 : 2)),
        actual = Math.round(
          estimate * ((group === "Université" ? 1.22 : 0.88) + 0.32 * rand() + interruptions * 0.06),
        )
      const postponed = rand() < (hour >= 15 ? 0.6 : 0.09) ? 1 : 0,
        finished = rand() > (exam ? 0.23 : 0.07)
      obs.push({ date, hour, group, estimate, actual, interruptions, postponed, finished })
      if (i > 100 && i % 15 === 0) {
        rows.push(
          make("task", exam ? "Fiche de révision" : "Projet de semestre", {
            date,
            group,
            priority: 2,
            duration: estimate,
            done: true,
          }),
        )
        rows.push(make("focus", "Travail individuel", { date, duration: actual }))
      }
    }
    if (i > 60 && i % 14 === 0)
      rows.push(
        make("event", "Séminaire", {
          date,
          time: "10:00",
          duration: 90,
          travel: 10,
          group: "Université",
        }),
      )
    if ([190, 360, 516].includes(i))
      rows.push(
        make("exam", "Examen de semestre", { date, time: "09:00", duration: 90, travel: 10, unit }),
      )
    if (i > 65 && i % 29 === 0) {
      const a = base[(i / 29) % base.length]
      rows.push(
        make("job", a.title, {
          ...a,
          id: crypto.randomUUID(),
          date,
          response: add(date, 7),
          follow: "",
          status: "Refusée",
          company: "Studio " + Math.floor(i / 29),
          offer: a.offer + (i % 2 ? " · Docker apprécié" : " · SQL obligatoire"),
        }),
      )
    }
  }
  return { ...d, rows, lab: { schema: 2 as const, mode: d.mode, obs, consent: true, annotations } }
}
