import type { Data } from "./core.ts"
import {
  add,
  all,
  duration,
  eur,
  fmt,
  gap,
  num,
  profile,
  progress,
  remaining,
  reminders,
  risk,
  states,
  sum,
  today,
} from "./core.ts"
import { rank } from "./jobs.ts"
import { anomaly, finances } from "./money.ts"
import { plan } from "./planning.ts"
export type Insight = {
  page: string
  tab: string
  heading: string
  data: string
  math: string
  assume: string
  result: string
  limit: string
}
export function insights(d: Data, t = today()) {
  const f = finances(d, t),
    p = profile(d),
    items: Insight[] = []
  const push = (
    page: string,
    tab: string,
    heading: string,
    data: string,
    math: string,
    assume: string,
    result: string,
    limit: string,
  ) => items.push({ page, tab, heading, data, math, assume, result, limit })
  for (const r of all(d, "paper").filter((r) => !r.done)) {
    if (!r.date && r.expiry)
      push(
        "Administratif",
        "",
        "Précise la date de ton document",
        r.title + " · " + r.expiry,
        "Le mois seul ne permet pas de calculer le nombre de jours.",
        "Le jour est inconnu.",
        "Ajoute la date exacte pour activer les rappels.",
        "Aucun délai légal déduit.",
      )
    else if (reminders(r, t).length)
      push(
        "Administratif",
        "",
        r.title + " · " + remaining(r.date, t),
        fmt(r.date) + " · rappel à " + reminders(r, t)[0] + " jours",
        "Échéance moins date du jour = " + gap(t, r.date) + " jours.",
        "Échéance saisie par tes soins.",
        "Vérifie les démarches sur le portail officiel.",
        "Les rappels ne remplacent pas le calendrier de l’administration.",
      )
  }
  if (!f.accounts.length)
    push(
      "Finances",
      "Comptes",
      "Renseigne ton premier solde",
      "Aucun compte actif.",
      "Solde initial + somme des mouvements.",
      "Les soldes des comptes ne sont pas connus.",
      "Crée un compte pour calculer ton reste à vivre.",
      "Aucun accès bancaire automatique.",
    )
  else {
    const a = f.out.map((r) => ({ r, a: anomaly(r, f.tx) })).find((o) => o.a)
    if (a?.a)
      push(
        "Finances",
        "Transactions",
        "Vérifie la dépense « " + a.r.title + " »",
        eur(a.r.amount) + " · " + a.a.n + " opérations antérieures dans la catégorie " + a.r.cat,
        "Médiane " + eur(a.a.med) + " + max(4,4478 × écart absolu médian, 75 % de la médiane, 5 €).",
        "Les opérations antérieures sont comparables.",
        "Seuil dépassé de " + eur(a.r.amount - a.a.limit) + ".",
        "Ce signal ne prouve aucune erreur.",
      )
    push(
      "Finances",
      "Prévisions",
      f.perDay < p.food
        ? "Ton budget quotidien est sous la cible alimentaire"
        : "Tu disposes de " + eur(f.perDay) + " par jour",
      eur(f.bal) +
        " en compte, " +
        eur(f.fixed) +
        " de mouvements à venir et " +
        eur(f.reserve) +
        " à réserver.",
      "(" +
        eur(f.bal) +
        " + " +
        eur(f.fixed) +
        " − " +
        eur(f.reserve) +
        ") ÷ " +
        f.days +
        " jours, aujourd’hui inclus.",
      "Les opérations prévues se réalisent.",
      "Marge après alimentation cible · " + eur(f.perDay - p.food) + " par jour.",
      "Hors dépenses imprévues et opérations manquantes.",
    )
  }
  const jobs = all(d, "job")
    .filter((r) => !states.slice(3).includes(r.status))
    .map((r) => ({ r, ...rank(r, p, t) }))
    .sort((a, b) => b.points - a.points)
  if (jobs.length) {
    const j = jobs[0]
    push(
      "Carrière",
      "Candidatures",
      "À prioriser · " + j.r.company,
      j.r.title +
        " · " +
        (j.score == null ? "compétences inconnues" : j.score + " % de correspondance") +
        " · " +
        (j.r.follow ? remaining(j.r.follow, t) : "sans relance"),
      "70 % du score lexical + 30 points de relance, diminués de 5 par jour restant, minimum zéro.",
      "Sans offre reconnue, seule la relance compte.",
      "Indice " +
        num(j.points) +
        "/100. " +
        (j.r.status === states[0] ? "Prépare ton dossier." : "Vérifie la prochaine action."),
      "Ce classement ne mesure pas les chances de recrutement.",
    )
  }
  const schedule = plan(d, t)
  if (schedule.blocks.length || schedule.unplaced.length)
    push(
      "Productivité",
      "Planning",
      schedule.unplaced.length
        ? schedule.unplaced.length + " tâche(s) à réorganiser"
        : "Ta semaine peut accueillir tes priorités",
      duration(schedule.capacity) + " disponibles sur les sept prochains jours.",
      "Temps libre après événements et trajets, puis allocation par priorité et échéance.",
      "Disponibilités et durées estimées du profil.",
      "À placer · " +
        duration(schedule.scheduled) +
        ", dont " +
        duration(schedule.study) +
        " pour les études. Reste " +
        duration(sum(schedule.unplaced, (x) => x.left)) +
        ".",
      "Le placement est glouton. Une autre répartition peut être préférable.",
    )
  for (const g of all(d, "goal").filter((r) => risk(r, t)))
    push(
      "Objectifs",
      "",
      g.title + " mérite ton attention",
      num(g.value) + " / " + num(g.target) + " " + (g.unit || "") + " · " + remaining(g.date, t),
      "Progression de " +
        num(progress(g)) +
        " %. Alerte sous 15 jours ou retard supérieur à 10 points sur une trajectoire linéaire.",
      "Rythme constant.",
      "Il reste " + num(g.target - g.value) + " " + (g.unit || "") + " à accomplir.",
      "Le rythme réel peut varier.",
    )
  const measures = all(d, "measure")
    .filter((x) => x.date <= t)
    .sort((a, b) => a.date.localeCompare(b.date))
  if (measures.length >= 14) {
    const recent = measures.slice(-14),
      a = sum(recent.slice(0, 7), (r) => r.weight) / 7,
      b = sum(recent.slice(7), (r) => r.weight) / 7
    push(
      "Sport & nutrition",
      "Mensurations",
      "Compare tes pesées sur la durée",
      "14 pesées du " + fmt(recent[0].date) + " au " + fmt(recent[13].date) + ".",
      "Moyennes des 7 dernières et des 7 précédentes · " + num(b, 2) + " − " + num(a, 2) + " kg.",
      "Mesures prises dans des conditions comparables.",
      "Écart de " + num(b - a, 2) + " kg. Compare aussi tes mensurations et les charges enregistrées.",
      "Les intervalles peuvent varier et le poids ne mesure pas directement la masse grasse.",
    )
  }
  const workouts = all(d, "session").filter((r) => r.date < t && r.date >= add(t, -14))
  if (workouts.length) {
    const n = workouts.filter((r) => r.done).length
    push(
      "Sport & nutrition",
      "Programme",
      n < workouts.length / 2 ? "Revois le rythme de tes séances" : "Fais le point sur ta récupération",
      n + " séances cochées sur " + workouts.length + " en 14 jours.",
      "Réalisation = " + num((n / workouts.length) * 100) + " %.",
      "Une séance non cochée est comptée comme manquée.",
      "Essaie " + Math.max(1, Math.ceil(n / 2)) + " créneau(x) par semaine si le rythme te convient.",
      "Indicateur d’assiduité uniquement. Ajuste selon ta forme.",
    )
  }
  return items
}
