import type { Data } from "./core.ts"
import { add, first, groups, make, month, series, spaces, states, today } from "./core.ts"
export const simDefaults = {
  weekday: "6",
  time: "09:00",
  hours: 4,
  rate: 12.51,
  tutor: 0,
  tRate: 14,
  ratio: 78,
  commute: 1,
  travelCost: 0,
  save: 200,
  meals: 9,
}
export function program(start: string) {
  return series(12).flatMap((i) =>
    [0, 2, 4, 6].map((n, j) => {
      const duration = [35, 20, 35, 20][j] + Math.floor(i / 4) * 5
      return make(
        "session",
        [
          "Haut du corps · dos et épaules",
          "Marche et course facile",
          "Corps entier · jambes et dos",
          "Endurance à allure facile",
        ][j],
        {
          date: add(start, i * 7 + n),
          time: j === 3 ? "10:00" : "18:00",
          duration,
          type: j % 2 ? "Course" : "Musculation",
          program: start,
          done: false,
          travel: 0,
          notes:
            [
              "Tirage horizontal, développé léger, élévations latérales, gainage.",
              "Alterner marche et course selon le confort.",
              "Squat, tirage vertical, pompes adaptées, pont fessier.",
              "Marche ou footing à une allure confortable.",
            ][j] +
            " Semaine " +
            (i + 1) +
            " · durée indicative, à adapter.",
        },
      )
    }),
  )
}
const settings = {
  open: "08:30",
  close: "20:30",
  breakAt: "12:00",
  rest: 75,
  pause: 10,
  chunk: 50,
  days: ["0", "1", "2", "3", "4", "5"],
  food: 9,
  start: "2027-02-01",
}
export function seed(mode: Data["mode"], info: any = null, t = today()): Data {
  const demo = mode === "demo"
  const p = demo
    ? {
        title: "Alex Martin",
        place: "Toulouse",
        job: "Ingénieur en intelligence artificielle",
        studies: "Licence informatique",
        skills: "Python, SQL, Java, PyTorch, pandas, anglais, français, Git",
        experience:
          "Développement d’un outil de prévision de la demande en Python\nAnalyse de données avec SQL et pandas",
        weight: 92,
        height: 184,
      }
    : info || {}
  const { passport, scenario, ...person } = p
  const rows = [make("profile", p.title || "Mon profil", { ...settings, ...person })]
  const put = (kind: string, title: string, values: Record<string, any>) => {
    let r = make(kind, title, values)
    rows.push(r)
    return r.id
  }
  if (!demo) {
    if (passport)
      put("paper", "Passeport", {
        category: "Passeport",
        expiry: passport,
        alerts: ["90", "60", "30", "15", "7"],
        todo: "Renseigner le jour exact\nConsulter le consulat",
        done: false,
      })
    if (scenario) put("sim", scenario.title, { ...simDefaults, ...scenario })
    return { version: 1, mode, rows, stamp: 0 }
  }
  const at = (n: number) => add(t, n)
  const a = put("account", "Banque principale", { balance: 540 }),
    b = put("account", "Livret projets", { balance: 480 })
  put("account", "Espèces", { balance: 42 })
  const start = first(at(-90))
  for (const [title, day, amount, cat, type] of [
    ["Bourse fictive", "01", 815, "Autre", "Revenu"],
    ["Tutorat", "11", 350, "Salaire", "Revenu"],
    ["Loyer", "04", 492, "Logement", "Dépense"],
    ["Musique", "12", 8.5, "Abonnement", "Dépense"],
    ["Internet", "22", 21, "Abonnement", "Dépense"],
  ] as const)
    put("repeat", title, {
      type,
      cat,
      amount,
      date: month(start) + "-" + day,
      account: a,
      fixed: true,
      freq: "Chaque mois",
    })
  for (let i = 0; i < 97; i++) {
    put("tx", i % 3 ? "Marché des Carmes" : "Courses", {
      date: at(-i),
      account: a,
      amount: 6.25 + ((i * 79) % 34) / 10,
      type: "Dépense",
      cat: "Alimentation",
    })
    if (i % 3 === 0)
      put("tx", i === 3 ? "Sortie de groupe" : "Cinéma", {
        date: at(-i),
        amount: i === 3 ? 73 : 10 + (i % 6),
        type: "Dépense",
        cat: "Loisirs",
        account: a,
      })
    if (i % 8 === 0)
      put("tx", "Transport", { date: at(-i), amount: 14, type: "Dépense", cat: "Transport", account: a })
  }
  put("tx", "Épargne", { date: at(-8), amount: 120, account: a, to: b, type: "Virement", cat: "Autre" })
  put("sim", "Travail le dimanche", { ...simDefaults })
  put("sim", "Tutorat seul", { ...simDefaults, hours: 0, tutor: 6 })
  const sem = put("sem", "Licence 3 · Semestre 5", { threshold: 10, compensate: true, floor: 7 })
  ;["Apprentissage automatique", "Bases de données", "Algorithmique", "Réseaux", "Anglais"].forEach(
    (title, i) => {
      const unit = put("unit", title, { sem, coef: [5, 4, 4, 3, 2][i], ects: 6, target: 12 })
      put("grade", "Contrôle continu", {
        unit,
        coef: 2,
        mark: [15, 13, 16, 11, 14][i],
        type: "Contrôle continu",
      })
      put("grade", "Examen final", { unit, coef: 3, type: "Examen" })
      if (i < 3)
        put("exam", "Partiel · " + title, {
          unit,
          date: at(i * 4 + 3),
          time: "09:00",
          duration: 120,
          travel: 20,
        })
    },
  )
  const project = put("project", "Projet de machine learning", { group: "Université", date: at(12) })
  ;[
    "Réviser les réseaux de neurones",
    "Finaliser le dossier de master",
    "Préparer la séance de musculation",
    "Rédiger le rapport de projet",
    "Relancer Nova Data",
    "Préparer les exercices SQL",
    "Lire un article de recherche",
  ].forEach((title, i) =>
    put("task", title, {
      date: at([0, 0, 0, 2, 3, 4, 6][i]),
      priority: [1, 1, 2, 2, 2, 2, 3][i],
      group: groups[[1, 2, 3, 1, 2, 1, 0][i]],
      duration: [90, 45, 20, 120, 15, 60, 30][i],
      project: i === 0 || i === 3 ? project : "",
      done: false,
    }),
  )
  ;[
    "Cours de machine learning",
    "Déjeuner au campus",
    "Travail en bibliothèque",
    "Point de projet",
    "Cours de bases de données",
    "Atelier CV",
  ].forEach((title, i) =>
    put("event", title, {
      date: at([0, 0, 0, 1, 2, 4][i]),
      group: groups[[1, 0, 1, 1, 1, 2][i]],
      time: ["09:00", "12:30", "14:00", "10:00", "08:30", "14:00"][i],
      duration: [120, 45, 90, 60, 120, 90][i],
      travel: i === 0 ? 20 : 0,
    }),
  )
  ;["Obtenir ma licence", "Épargne de sécurité", "Courir 100 km", "Trouver une alternance"].forEach(
    (title, i) =>
      put("goal", title, {
        target: [180, 1000, 100, 10][i],
        value: [138, 600, 56, 4][i],
        unit: ["ECTS", "€", "km", "dossiers"][i],
        date: at([190, 60, 90, 150][i]),
        start: at(-155),
        group: groups[[1, 4, 3, 2][i]],
        monthly: i === 1 ? 80 : 0,
      }),
  )
  ;[
    "Nova Data",
    "Studio Onde",
    "Orbite IA",
    "Campus Nord",
    "Lumen",
    "Bibliothèque Atlas",
    "Institut Pixel",
    "Lambda",
    "Arcade",
    "Campus Vert",
    "Nuage",
    "Agence Duo",
  ].forEach((company, i) => {
    const title = [
      "Alternance data science",
      "Développement web",
      "Ingénierie ML",
      "Tutorat informatique",
      "Master IA",
      "Accueil étudiant",
    ][i % 6]
    const status = states[[1, 2, 0, 1, 1, 4, 2, 1, 4, 0, 1, 3][i]]
    put("job", title, {
      company,
      travel: 15,
      space: spaces[[1, 1, 1, 0, 2, 0][i % 6]],
      status,
      date: status === states[0] ? "" : at(-3 - i * 4),
      place: "Toulouse",
      follow: i < 5 ? at(i + 1) : "",
      response: states.indexOf(status) >= 2 ? at(-i * 4) : "",
      history: [],
      offer: [
        "Python SQL PyTorch Docker",
        "Java Git React",
        "Python MLflow SQL Git pandas",
        "Python Java communication",
        "Python anglais",
        "accueil anglais français",
      ][i % 6],
    })
  })
  for (let i = 0; i < 88; i++) {
    if (i % 3 !== 1) put("focus", "Révisions", { date: at(-i), project, duration: 25 * (1 + (i % 4)) })
    if (i % 4 === 0)
      put("measure", "Mesure", {
        date: at(-i),
        weight: Math.round((89 + i * 0.03 + Math.sin(i) * 0.45) * 10) / 10,
        waist: 88 + Math.floor(i * 0.06),
      })
    if (i % 3 === 0) {
      const id = put("session", i % 2 ? "Course en bord de canal" : "Dos et épaules", {
        date: at(-i),
        type: i % 2 ? "Course" : "Musculation",
        duration: i % 2 ? 34 : 55,
        time: "18:00",
        distance: i % 2 ? 5 : 0,
        travel: 0,
        done: i > 0,
      })
      if (i && i % 2 === 0)
        put("exercise", "Tirage horizontal", {
          session: id,
          sets: 3,
          reps: 10,
          load: 45 - Math.floor(i / 18) * 2.5,
        })
    }
  }
  rows.push(...program(at(2)))
  ;["Flocons d’avoine", "Riz, poulet et légumes", "Omelette aux épinards"].forEach((title, i) =>
    put("meal", title, {
      date: t,
      protein: [19, 45, 27][i],
      carbs: [68, 79, 18][i],
      fat: [12, 19, 23][i],
      cost: [1.65, 3.8, 2.1][i],
      list: [
        "Avoine · 70 g\nLait · 250 ml",
        "Riz · 100 g\nPoulet · 160 g\nCarottes",
        "Œufs · 3\nÉpinards · 200 g",
      ][i],
    }),
  )
  ;["Lire 20 minutes", "Marcher dehors", "Pratiquer l’anglais"].forEach((title, j) =>
    put("habit", title, {
      days: series(106)
        .filter((i) => (i + j) % 4)
        .map((i) => at(-i)),
    }),
  )
  put("paper", "Assurance habitation", {
    category: "Assurance habitation",
    date: at(27),
    alerts: ["90", "60", "30", "15", "7"],
    todo: "[x] Demander le devis\nArchiver l’attestation",
  })
  return { version: 1, mode, rows, stamp: 0 }
}
