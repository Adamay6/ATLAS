import type { Row } from "../src/core.ts"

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
