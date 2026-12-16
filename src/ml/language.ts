import type { Row } from "../core.ts"
export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
const lexicon =
  "Python,SQL,Java,C,C++,C#,OCaml,PyTorch,TensorFlow,scikit-learn,pandas,NumPy,R,Power BI,Tableau,Excel,Git,GitHub,GitLab,Docker,Kubernetes,Azure,AWS,GCP,Spark,Scala,Oracle,PostgreSQL,MySQL,Linux,Bash,Airflow,MLflow,FastAPI,Django,Flask,React,Node.js,TypeScript,JavaScript,HTML,CSS,PHP,Rust,Go,Matlab,Machine learning,Deep learning,MLOps,LLM,NLP,computer vision,CUDA,OpenCV,Transformers,Hugging Face,CI/CD,Agile,anglais,français,allemand,vente,accueil,caisse,service client,logistique,communication,permis B,autonomie,rigueur,travail en équipe,leadership,organisation,adaptabilité,créativité,écoute,espagnol,arabe,italien,Excel VBA,PowerPoint,NoSQL,SQL Server,dbt,Terraform,Snowflake,Databricks,Redis,API REST,CI/CD,gestion de projet,Data Science,statistiques,Bash,tests unitaires,Spring Boot,Vue.js,Angular".split(
    ",",
  )
const aliases: Record<string, string[]> = {
  "scikit-learn": ["sklearn", "scikit learn"],
  anglais: ["english"],
  français: ["french"],

  "Deep learning": ["apprentissage profond"],
  "computer vision": ["vision par ordinateur"],
  "travail en équipe": ["teamwork", "esprit d’équipe", "esprit d'équipe", "team player"],
  autonomie: ["autonome", "independent work"],
  rigueur: ["rigoureux", "attention to detail"],
  allemand: ["german"],
  espagnol: ["spanish"],
  Kubernetes: ["K8s"],
  GCP: ["Google Cloud"],
  AWS: ["Amazon Web Services"],
  "Power BI": ["PowerBI"],
  "Machine learning": ["apprentissage automatique", "ML"],
  "C++": ["cpp"],
  "C#": ["c sharp"],
  Go: ["Golang"],
  NLP: ["traitement du langage naturel"],
}

export type Level = "Obligatoire" | "Souhaité" | "Facultatif" | "Non requis" | "Mention" | "Incertain"
export type Evidence = {
  skill: string
  level: Level
  quote: string
  start: number
  end: number
  token: string
}
const escape = (x: string) => x.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&")
const lookup = new Map<string, string>()
for (const label of lexicon)
  for (const k of [label, ...(aliases[label] || [])]) lookup.set(norm(k), label)
export const canonical = (s: string) => lookup.get(norm(s.trim())) || s.trim()
const patterns = new Map<string, RegExp>()
function matcher(extras: string[]) {
  const id = extras.join("|")
  if (patterns.has(id)) return patterns.get(id)!
  const items = [...new Set([...lookup.keys(), ...extras.map(norm)])]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
  const regex = new RegExp("(?<![a-z0-9+#])(" + items.map(escape).join("|") + ")(?![a-z0-9+#])", "g")
  if (patterns.size > 40) patterns.clear()
  patterns.set(id, regex)
  return regex
}
const negative =
  /non[- ]?(?:requis|exig|necessaire|obligatoire|indispensable|demande|essentiel)|pas (?:du tout )?(?:requis|necessaire|exig|indispensable|demande|obligatoire)|n['’]est (?:pas|plus)|not (?:a )?(?:require|needed|essential|necessary|mandatory|expected|must)|isn['’]t (?:necessary|required|needed)|no (?:prior |previous )?(?:experience|knowledge|skills?|proficiency|background)?\s*(?:with|of|in)?\s*$/i
function level(left: string, right: string, sentence: string): Level {
  const pre = left.slice(-90),
    post = right.slice(0, 65)
  if (
    negative.test(post) ||
    negative.test(pre) ||
    /^(?:\s*(?:is |are )?)?(?:not needed|pas exige|inutile)/.test(post) ||
    /(?:\bnot|pas besoin d[e’']?|aucun[e]? (?:experience|connaissance|maitrise|competence)(?: (?:en|de|sur))?|sans (?:maitrise de |experience (?:en|avec) )?|do not require|does not require|don't require|no need for|ne requiert pas|ne demandons pas|without)\s*$/.test(
      pre,
    ) ||
    (/^(?:no |aucun|pas d['’])/.test(sentence) && /required|requis|necessaire|needed/.test(post))
  )
    return "Non requis"
  const s = pre + " " + post
  if (/facultati|option(?:al|nel)|au choix|un bonus|bonus skill/.test(s)) return "Facultatif"
  if (
    /souhait|un plus|appreci|atout|de preference|idealem|desirable|nice[- ]to[- ]have|prefer(?:red|able)|advantage|a plus|asset/.test(
      s,
    )
  )
    return "Souhaité"
  if (
    /obligatoir|exig|requis|imperatif|indispensable|essentiel|maitrise|necessaire|must|mandatory|required|essential|need(?:ed)?\b|proficien|minim(?:um|al)/.test(
      s,
    )
  )
    return "Obligatoire"
  if (/peut-etre|possible|eventuel|uncertain|maybe|potential|\?/.test(s)) return "Incertain"
  return "Mention"
}
function clauses(text: string) {
  return [...text.matchAll(/[^!?\n;]+(?:[!?]|$)?/gu)]
    .flatMap((m) => {
      const parts = [...m[0].matchAll(/(?:[^.]|\.(?!\s|$))+(?:\.(?=\s|$))?/gu)]
      return parts.map((a) => ({ quote: a[0].trim(), base: m.index! + a.index! + a[0].search(/\S|$/) }))
    })
    .filter((x) => x.quote)
}
export function extract(text: string, extras: string[] = []) {
  const hits: Evidence[] = []
  const regex = matcher(extras.slice(0, 180))
  for (const { quote, base } of clauses(text)) {
    const s = norm(quote)
    const matches = [...s.matchAll(regex)]
    matches.forEach((m, i) => {
      const start = m.index!,
        end = start + m[0].length,
        token = quote.slice(start, end)
      const skill = lookup.get(m[0]) || extras.find((x) => norm(x) === m[0]) || token
      const before = s.slice(0, start),
        after = s.slice(end)
      if (
        skill === "C" &&
        (/^\s*['’]/.test(after) || (token !== "C" && !/langage|language|programmer/.test(before)))
      )
        return
      if (
        skill === "Tableau" &&
        (/^\s*(?:de (?:bord|donnees|valeurs|suivi|resultats)|croise|blanc|excel|des |en |de )/.test(
          after,
        ) ||
          (token === "tableau" && !/software|desktop|power bi|data viz/.test(s)))
      )
        return
      if (
        skill === "Go" &&
        token !== "Go" &&
        norm(token) !== "golang" &&
        !/langage|developer|programming/.test(s)
      )
        return
      if (
        skill === "Go" &&
        /^\s+(?:to|ahead|for|live|beyond|through|home|back|on|further|over)\b/.test(after)
      )
        return
      if (skill === "R" && (token !== "R" || /^\s*&\s*d\b/.test(after))) return
      if (skill === "C" && /^\s+(?:level|suite)\b/.test(after)) return
      if (skill === "Excel" && token === "excel" && /^\s+(at|in)\b/.test(after)) return
      if (skill === "React" && token === "react" && /^\s+to\b/.test(after)) return
      if (skill === "Rust" && /corrosion|metal|rouille/.test(s)) return
      if (skill === "Java" && /ile de|cafe|coffee/.test(s)) return
      const split = /\b(?:mais|but|however|alors que|tandis que|whereas|pourtant)\b|[,]/i
      let left = before
        .slice(i ? matches[i - 1].index! + matches[i - 1][0].length : 0)
        .split(split)
        .at(-1)!
      let right = after
        .slice(0, matches[i + 1] ? matches[i + 1].index! - end : undefined)
        .split(split)[0]
      if (
        /^\s*(?:et|and|ou|or)?\s*$/.test(right) &&
        /^(?:[^,]*)(?: et | and | ou | or )/.test(after) &&
        !split.test(after)
      )
        right = after
      if (
        /^\s*(?:et|and|ou|or)?\s*$/.test(left) &&
        !/[,]|mais|but/.test(before) &&
        /^(must|maitrise|required|exige)/.test(s)
      )
        left = before
      if (/\b(?:et|and)\s*$/.test(left) && !negative.test(after)) left = ""
      hits.push({
        skill,
        level: level(left, right, s),
        quote,
        token,
        start: base + start,
        end: base + end,
      })
    })
  }
  return hits
}
export function match(text: string, p: Row) {
  const skills = String(p.skills || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  const own = new Set(skills.map((s) => norm(canonical(s))))
  const evidence = extract(text, skills)
  const found = [
    ...new Set(
      evidence.filter((e) => e.level !== "Non requis" && e.level !== "Incertain").map((e) => e.skill),
    ),
  ]
  const have = found.filter((s) => own.has(norm(s))),
    lack = found.filter((s) => !own.has(norm(s)))
  return {
    found,
    have,
    lack,
    evidence,
    score: found.length ? Math.round((100 * have.length) / found.length) : null,
  }
}
export const weights = {
  competences: 40,
  missions: 16,
  experience: 10,
  formation: 8,
  disponibilite: 6,
  lieu: 7,
  contrat: 6,
  objectif: 7,
}
export type Weights = typeof weights
export type CV = {
  text: string
  projects: string
  available: string
  contract: string
  years: number | null
  location: string
}
export const blankCV: CV = {
  text: "",
  projects: "",
  available: "",
  contract: "",
  years: null,
  location: "",
}
export const labels: Record<keyof Weights, string> = {
  competences: "Compétences",
  missions: "Missions",
  experience: "Expérience",
  formation: "Formation",
  disponibilite: "Disponibilité",
  lieu: "Localisation",
  contrat: "Contrat",
  objectif: "Projet professionnel",
}
const facts = {
  experience: /\b(\d{1,2})\s*\+?\s*(?:ans?|annees?|years?|yrs?)\b/,
  formation: /\b(?:bac\s*\+\s*[235]|bachelor|master|licence|doctorat|phd|ingenieur diplome|diplome)\b/,
  lieu: /\b(?:paris|toulouse|lyon|bordeaux|lille|london|marseille|nantes|grenoble|luxembourg|tun(?:is|isie)|remote|teletravail|hybride?|sur site|based in|poste a|localisation|location|presentiel)\b/,
  disponibilite:
    /\b(?:disponib|available|immediat|septembre|september|demarrage|start date|part.time|full.time|temps partiel|temps plein|\d{1,2}\s*h(?:eures?)?\b)/,
  contrat:
    /\b(?:cdi|cdd|stage|alternance|apprentissage|internship|apprenticeship|permanent|freelance|contrat)\b/,
  salaire:
    /\d[\d .,]*\s*(?:k\s*)?(?:€|eur|usd|euros?)|salaire|remuneration|salary|compensation|[$£]\s*\d/,
  missions:
    /mission|responsab|develop|construire|concevoir|build|maintain|maintenir|design|deploy|deployer|analy[sz]|accueillir|piloter|gerer|creer|optimis|implement|developper|former/,
}
export function factsOf(s: string) {
  const parts = clauses(s).map((c) => c.quote)
  return Object.fromEntries(
    Object.entries(facts).map(([k, re]) => [k, parts.filter((s) => re.test(norm(s))).slice(0, 6)]),
  ) as Record<keyof typeof facts, string[]>
}
function words(x: string) {
  return [...new Set(norm(x).match(/[a-z0-9+#]{3,}/g) || [])].filter(
    (w) =>
      ![
        "une",
        "vous",
        "pour",
        "the",
        "and",
        "with",
        "des",
        "les",
        "est",
        "nos",
        "dans",
        "sur",
        "par",
        "qui",
        "nous",
        "aux",
        "notre",
      ].includes(w),
  )
}
export function similarity(a: string, b: string): number | null {
  const u = words(a),
    v = words(b)
  return !u.length || !v.length
    ? null
    : u.filter((w) => v.includes(w)).length / Math.sqrt(u.length * v.length)
}
function degree(s: string) {
  return /doctorat|phd/.test(norm(s))
    ? 8
    : /master|bac\s*\+\s*5/.test(norm(s))
      ? 5
      : /licence|bachelor|bac\s*\+\s*3/.test(norm(s))
        ? 3
        : /bac\s*\+\s*2/.test(norm(s))
          ? 2
          : null
}
function criterion(offer: string[], own: string, re: RegExp) {
  if (!offer.length || !own) return null
  const v = norm(offer.join(" ")).match(new RegExp(re.source, "g")) || []
  const z: string[] = norm(own).match(new RegExp(re.source, "g")) || []
  return !z.length ? null : Number(v.some((w) => z.includes(w)))
}
export function fit(text: string, p: Row, cv: CV, w: Weights = weights, semantic?: number) {
  const m = match(text, p),
    f = factsOf(text)
  const importance: Record<Level, number> = {
    Obligatoire: 1,
    Souhaité: 0.6,
    Facultatif: 0.2,
    "Non requis": 0,
    Mention: 0.4,
    Incertain: 0,
  }
  const weight = (s: string) =>
    Math.max(0, ...m.evidence.filter((e) => e.skill === s).map((e) => importance[e.level]))
  const total = m.found.reduce((n, x) => n + weight(x), 0)
  const need = Number(norm(f.experience[0] || "").match(facts.experience)?.[1]),
    goal = degree(f.formation.join(" ")),
    actual = degree(p.studies || "")
  const vector: Record<keyof Weights, number | null> = {
    competences: total ? m.have.reduce((n, x) => n + weight(x), 0) / total : null,
    missions: semantic ?? similarity(f.missions.join(" "), [p.experience, cv.projects].join(" ")),
    experience: need && cv.years !== null ? Math.min(1, cv.years / need) : null,
    formation: goal && actual ? Math.min(1, actual / goal) : null,
    disponibilite: criterion(f.disponibilite, cv.available, facts.disponibilite),
    lieu: criterion(f.lieu, cv.location || p.place, facts.lieu),
    contrat: criterion(f.contrat, cv.contract, facts.contrat),
    objectif: similarity(text, p.job || ""),
  }
  let den = 0,
    num = 0
  for (const key of Object.keys(vector) as (keyof Weights)[]) {
    const x = vector[key]
    if (x !== null) {
      den += w[key]
      num += x * w[key]
    }
  }
  return { vector, result: den ? Math.round((100 * num) / den) : null, den }
}
export function gaps(offers: Row[], p: Row) {
  const sets = offers.filter((o) => o.offer).map((job) => ({ job, ...match(job.offer, p) }))
  const tech = [...new Set(sets.flatMap((s) => s.found))]
    .map((skill) => {
      const need = sets.filter((s) => s.found.includes(skill))
      const missing = need.filter((s) => s.lack.includes(skill))
      const must = need.filter((s) =>
        s.evidence.some((e) => e.skill === skill && e.level === "Obligatoire"),
      )
      return {
        skill,
        n: need.length,
        must: must.length,
        lack: missing.length,
        gain: missing.filter((s) => s.lack.length === 1).length,
      }
    })
    .sort((a, b) => b.gain - a.gain || b.lack - a.lack || b.n - a.n)
  const groups: (typeof sets)[] = []
  for (const s of sets) {
    const cluster = groups.find((g) => {
      const a = g[0].found
      return (
        a.filter((x) => s.found.includes(x)).length / Math.max(1, new Set([...a, ...s.found]).size) >=
        0.4
      )
    })
    if (cluster) cluster.push(s)
    else groups.push([s])
  }
  return { tech, groups }
}
