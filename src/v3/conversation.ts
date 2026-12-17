import type { Data } from "../core.ts"
import { add, all, duration, eur, events, fmt, num, profile, progress, sum, today } from "../core.ts"
import { plan } from "../planning.ts"
import { blankCV, fit, gaps, norm } from "../ml/language.ts"
import { attention, twin } from "./twin.ts"
import { compare, initialChoices, priorities, type Choice, type Priorities } from "./future.ts"
import type { Horizon } from "./state.ts"

export type Draft = { choices: Choice[]; months: Horizon; p: Priorities; selected: string }
type Intent =
  | "job"
  | "move"
  | "save"
  | "buy"
  | "goals"
  | "week"
  | "tomorrow"
  | "improve"
  | "offers"
  | "budget"
  | "unknown"
type Call = {
  intent: Intent
  months?: Horizon
  hours?: number
  money?: number
  rate?: number
  criterion?: Priorities["priority"]
}
export type Dialogue = { last?: Call; draft?: Draft }
export type Response = {
  answer: string
  action?: string
  page?: string
  tab?: string
  ask?: boolean
  context: Dialogue
}
export interface Interpreter {
  parse: (text: string, context: Dialogue) => Call
}
const words: Record<string, string> = {
  un: "1",
  trois: "3",
  six: "6",
  douze: "12",
  vingt: "20",
  dix: "10",
  quinze: "15",
  onze: "11",
  deux: "2",
}
export const local: Interpreter = {
  parse(text, ctx) {
    const s = norm(text)
      .replace(/(\d),(\d)/g, "$1.$2")
      .replace(/(\d)[\u00a0\u202f ](?=\d{3}\b)/g, "$1")
      .replace(/\b(un|trois|six|douze|vingt|dix|quinze|onze|deux)\b/g, (k) => words[k])
    const hours = s.match(/(\d+(?:\.\d+)?)\s*(?:h\b|heure)/),
      money = s.match(/(-?\d+(?:\.\d+)?)\s*(?:€|euro)/),
      when = s.match(/\b(1|3|6|12) mois/),
      rate = s.match(
        /(\d+(?:\.\d+)?)\s*(?:€|euros?)?\s*(?:net\s*)?(?:\/\s*h|par heure|de l.heure|l.heure)/,
      )
    const criterion = /priorite.*(temps|libre)|plus de temps/.test(s)
      ? "time"
      : /priorite.*(argent|revenu|epargne)|plus d.argent/.test(s)
        ? "money"
        : /equilibre/.test(s)
          ? "balance"
          : undefined
    let intent: Intent = /compar|opportunite|candidature|competence/.test(s)
      ? "offers"
      : /demenag|logement|loyer|ville/.test(s)
        ? "move"
        : /achet|achat|ordinateur/.test(s)
          ? "buy"
          : /travail|emploi|accepter|job|alternance|poste|contrat/.test(s)
            ? "job"
            : /demain/.test(s)
              ? "tomorrow"
              : /semaine|planning|agenda|organis/.test(s)
                ? "week"
                : /objectif|progres|retard/.test(s)
                  ? "goals"
                  : /economis|epargne/.test(s)
                    ? "save"
                    : /budget|solde|depens|finances/.test(s)
                      ? "budget"
                      : /amelior|conseil|priorit|aujourd|situation/.test(s)
                        ? "improve"
                        : "unknown"
    if (
      ctx.last &&
      ["job", "move", "buy", "save"].includes(ctx.last.intent) &&
      (((intent === "unknown" || (intent === "week" && ctx.last.intent === "job")) &&
        (hours || money || when || rate || /^\d+(\.\d+)?$/.test(s))) ||
        criterion)
    )
      intent = ctx.last.intent
    const prev = ctx.last?.intent === intent ? ctx.last : undefined
    const sign = /de moins|en moins|baisse|diminu|moins cher/.test(s) ? -1 : 1
    const amount = money
      ? sign === -1
        ? -Math.abs(Number(money[1]))
        : Number(money[1])
      : /^-?\d+(\.\d+)?$/.test(s)
        ? Number(s)
        : undefined
    return {
      intent,
      criterion: criterion || prev?.criterion,
      months: when ? (Number(when[1]) as Horizon) : prev?.months,
      hours: hours ? Number(hours[1]) : prev?.hours,
      money: amount ?? prev?.money,
      rate: rate ? Number(rate[1]) : intent === "job" ? (amount ?? prev?.rate) : undefined,
    }
  },
}
export function answer(
  d: Data,
  question: string,
  context: Dialogue = {},
  t = today(),
  provider: Interpreter = local,
): Response {
  const call = provider.parse(question.slice(0, 800), context),
    { intent } = call
  const reply = (
    answer: string,
    page?: string,
    action?: string,
    tab?: string,
    ask = false,
  ): Response => ({ answer, page, action, tab, ask, context: { last: call } })
  if (intent === "week" || intent === "tomorrow") {
    const day = intent === "tomorrow" ? add(t, 1) : t,
      schedule = plan(d, day, intent === "tomorrow" ? 0 : undefined)
    const until = intent === "tomorrow" ? day : add(t, 6),
      list = events(d).filter((r) => r.date >= day && r.date <= until && !r.done)
    const blocks = schedule.blocks.filter((r) => r.date <= until),
      work = sum(blocks, (r) => r.duration)
    const first = list[0],
      slot = blocks[0]
    return reply(
      (intent === "tomorrow" ? "Demain" : "Sur les sept prochains jours") +
        ", " +
        (first
          ? list.length +
            " engagements ou échéances, dont « " +
            first.title +
            " » le " +
            fmt(first.date) +
            (first.time ? " à " + first.time : "") +
            "."
          : "aucun rendez-vous ni échéance enregistré.") +
        (slot
          ? " Je peux répartir " +
            duration(work) +
            " de tâches. Commence par « " +
            slot.title +
            " » à " +
            slot.time +
            " le " +
            fmt(slot.date) +
            "."
          : " Aucun nouveau bloc proposé.") +
        (schedule.unplaced.length
          ? " Sur sept jours, " + schedule.unplaced.length + " tâche(s) ne tiennent pas entièrement."
          : ""),
      "Productivité",
      "Explorer le planning",
      "Planning",
    )
  }
  if (intent === "goals") {
    const goals = all(d, "goal").filter((r) => progress(r) < 100),
      r = goals.sort((a, b) => a.date.localeCompare(b.date))[0]
    const late = all(d, "task").filter((v) => v.date && v.date < t && !v.done)
    return reply(
      r
        ? "Ton objectif le plus proche, « " +
            r.title +
            " », est à " +
            num(progress(r), 0) +
            " %. Il reste " +
            num(r.target - r.value) +
            " " +
            r.unit +
            " avant le " +
            fmt(r.date) +
            ". " +
            (late.length ? late.length + " tâches sont en retard. " : "") +
            "Je ne peux pas en déduire la cause. Essaie une étape plus petite cette semaine."
        : "Quel objectif veux-tu suivre en premier ?",
      "Objectifs",
      "Voir mes objectifs",
    )
  }
  if (intent === "offers") {
    const jobs = all(d, "job")
        .filter((r) => r.offer)
        .sort((a, b) => String(b.date || "").localeCompare(a.date || ""))
        .slice(0, 2),
      p = profile(d)
    const skill = gaps(jobs, p).tech.find((v) => v.lack)
    return reply(
      jobs.length < 2
        ? "Ajoute le texte de deux offres pour que je puisse les comparer."
        : "Sur les deux dernières offres renseignées, " +
            jobs
              .map((r) => {
                const fitScore = fit(r.offer, p, d.lab?.cv ?? blankCV, d.lab?.weights).result
                return (
                  r.company +
                  " (" +
                  r.title +
                  ") · " +
                  (fitScore === null ? "critères insuffisants" : fitScore + "/100")
                )
              })
              .join(" et ") +
            ". Ce score décrit les correspondances documentées, sans prédire l’embauche." +
            (skill
              ? " Une compétence à documenter ou à travailler en priorité est " + skill.skill + "."
              : ""),
      "Carrière",
      "Analyser les compétences",
      "Compétences",
    )
  }
  if (intent === "budget") {
    const forecast = twin(d, t).forecast?.models.find((v) => v.h === 30)
    return forecast
      ? reply(
          "Sur 30 jours, le modèle " +
            forecast.best +
            " estime les dépenses à " +
            eur(forecast.amount) +
            " et le solde à " +
            eur(forecast.balance) +
            ".",
          "Finances",
          "Voir les prévisions",
          "Prévisions",
        )
      : reply(
          "Il manque une prévision à jour. Lance une comparaison des modèles sur tes opérations dans le laboratoire.",
          "ML Lab",
          "Ouvrir le ML Lab",
        )
  }
  if (intent === "improve") {
    const n = attention(d, t)[0]
    return n
      ? reply(
          n.label + " · " + n.message + " Je te propose de commencer par ce point.",
          n.page,
          "Examiner",
          n.tab,
        )
      : reply(
          "Ajoute ton premier engagement pour construire un planning.",
          "Calendrier",
          "Ouvrir le calendrier",
        )
  }
  if (intent === "unknown")
    return reply(
      "Je peux étudier un emploi, un achat, un changement de loyer, ton épargne ou tes priorités. Peux-tu préciser ce que tu veux comparer ?",
      undefined,
      undefined,
      undefined,
      true,
    )
  if ((call.hours ?? 0) > 168 || Math.abs(call.money ?? 0) > 1e7 || Math.abs(call.rate ?? 0) > 1e6)
    return reply("Vérifie le montant et les heures par semaine.", undefined, undefined, undefined, true)
  const months = call.months ?? (intent === "save" ? 6 : 3),
    p = priorities(d, t)
  if (call.criterion) p.priority = call.criterion
  let choices = initialChoices(d)
  const [base, offer, part] = choices
  if (intent === "job") {
    if (d.mode === "perso" && (!call.hours || !call.rate))
      return reply(
        !call.hours && !call.rate
          ? "Combien d’heures par semaine et à quel taux horaire net ?"
          : !call.hours
            ? "Combien d’heures par semaine ?"
            : "Quel est le taux horaire net en euros ?",
        undefined,
        undefined,
        undefined,
        true,
      )
    if (call.hours != null) {
      offer.hours = call.hours
      offer.name = "Accepter " + num(call.hours) + " h"
      part.hours = Math.round(call.hours * 0.6)
      part.name = "Négocier " + part.hours + " h"
    }
    if (call.rate !== undefined) {
      if (call.rate <= 0)
        return reply("Quel taux net positif faut-il retenir ?", undefined, undefined, undefined, true)
      part.rate = offer.rate = call.rate
    }
  } else if (intent === "save") {
    choices = [
      base,
      { ...base, id: "save", name: "Réduire les frais", monthlyCost: -Math.abs(call.money ?? 50) },
    ]
  } else {
    if (call.money == null)
      return reply(
        intent === "move"
          ? "De combien tes frais mensuels changeraient-ils en euros ? Indique un montant négatif pour une baisse."
          : "Quel est le prix de cet achat en euros ?",
        undefined,
        undefined,
        undefined,
        true,
      )
    choices = [
      base,
      {
        ...base,
        id: intent,
        name: intent === "move" ? "Déménagement" : "Achat",
        monthlyCost: intent === "move" ? call.money : 0,
        purchase: intent === "buy" ? Math.abs(call.money) : 0,
      },
    ]
  }
  const report = compare(d, choices, { today: t, months, priorities: p })
  const [now, option] = report.outcomes
  const change = option.free - now.free
  const details =
    intent === "job"
      ? "Avec " +
        num(offer.hours) +
        " h à " +
        eur(offer.rate) +
        " net/h, sur " +
        months +
        " mois, tu aurais " +
        eur(option.extraIncome) +
        " de revenus supplémentaires et " +
        eur(option.extraCost) +
        " de frais. Il te resterait " +
        num(option.free) +
        " h libres la semaine prochaine (" +
        (change > 0 ? "+" : "") +
        num(change) +
        " h)."
      : intent === "save"
        ? "À rythme constant, la variation médiane du solde sur " +
          months +
          " mois est de " +
          eur(now.balance - report.cash) +
          ". En réduisant les dépenses de " +
          eur(-option.choice.monthlyCost) +
          " par mois, elle passerait à " +
          eur(option.balance - report.cash) +
          "."
        : "Sur " + months + " mois, ce changement ferait varier le solde de " + eur(option.gain) + "."
  const answer = report.missing.length
    ? report.summary + " " + report.missing.join(" ")
    : report.summary + " " + details + " " + report.reasons[0]
  return {
    answer,
    page: "Futurs",
    action: "Explorer les scénarios",
    ask: !!report.missing.length,
    context: { last: call, draft: { choices, months, p, selected: option.choice.id } },
  }
}
