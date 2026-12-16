import type { Data, Row } from "./core.ts"
import { all, gap, states, today } from "./core.ts"
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
const lexicon =
  "Python,SQL,Java,C,C++,C#,OCaml,PyTorch,TensorFlow,scikit-learn,pandas,NumPy,R,Power BI,Tableau,Excel,Git,GitHub,GitLab,Docker,Kubernetes,Azure,AWS,GCP,Spark,Scala,Oracle,PostgreSQL,MySQL,Linux,Bash,Airflow,MLflow,FastAPI,Django,Flask,React,Node.js,TypeScript,JavaScript,HTML,CSS,PHP,Rust,Go,Matlab,Machine learning,Deep learning,MLOps,LLM,NLP,computer vision,CUDA,OpenCV,Transformers,Hugging Face,CI/CD,Agile,anglais,français,allemand,vente,accueil,caisse,service client,logistique,communication,permis B".split(
    ",",
  )
const aliases: Record<string, string[]> = {
  "scikit-learn": ["sklearn", "scikit learn"],
  anglais: ["english"],
  français: ["french"],
  "Machine learning": ["apprentissage automatique"],
  "Deep learning": ["apprentissage profond"],
  "computer vision": ["vision par ordinateur"],
  NLP: ["traitement du langage naturel"],
}
export function match(text: string, p: Row) {
  const skill = (p.skills || "")
    .split(",")
    .map((x: string) => x.trim())
    .filter(Boolean) as string[]
  const lex = [...new Map([...skill, ...lexicon].map((s) => [norm(s), s])).values()]
  const str = " " + norm(text) + " "
  const found = lex.filter((s) =>
    [s, ...(aliases[s] || [])].some((a) =>
      new RegExp(
        "[^a-z0-9+#]" + norm(a).replace(/[.*+?^$\x7b\x7d()|[\]\\]/g, "\\$&") + "[^a-z0-9+#]",
      ).test(str),
    ),
  )
  const have = found.filter((s) => skill.some((a) => norm(s) === norm(a)))
  const lack = found.filter((s) => !have.includes(s))
  return {
    found,
    have,
    lack,
    score: found.length ? Math.round((100 * have.length) / found.length) : null,
  }
}
export function rank(r: Row, p: Row, t = today()) {
  const score = match(r.offer || r.title, p).score
  const urgent = r.follow ? Math.max(0, 30 - 5 * Math.max(0, gap(t, r.follow))) : 0
  return { score, urgent, points: (score || 0) * 0.7 + urgent }
}
export function jobStats(d: Data, space = "") {
  const a = all(d, "job").filter((r) => (!space || r.space === space) && r.status !== states[0])
  const n = a.length,
    rate = (k: number) => (n ? Math.round((k * 100) / n) + " %" : "—")
  const delays = a
    .filter((r) => r.response && r.date && r.response >= r.date)
    .map((r) => gap(r.date, r.response))
  return {
    n,
    answer: rate(a.filter((r) => r.response || states.indexOf(r.status) >= 2).length),
    interview: rate(
      a.filter((r) => r.status === states[2] || r.history?.some((h: any) => h.status === states[2]))
        .length,
    ),
    refusal: rate(a.filter((r) => r.status === states[4]).length),
    win: rate(a.filter((r) => r.status === states[3]).length),
    delay: delays.length ? delays.reduce((a, b) => a + b) / delays.length : null,
  }
}
