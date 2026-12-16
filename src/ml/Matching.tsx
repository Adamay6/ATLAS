import { useState } from "react"
import { all, num, profile } from "../core"
import { Card, Tag, Btn, Item, Open, useApp } from "../ui"
import { Scale, Value, pct, useCompute } from "./Common"
import { fit, labels, weights, blankCV, factsOf, gaps, extract, match } from "./language"
import type { Weights, CV } from "./language"

type Semantic = { model: string; revision: string; loadMs: number; inferMs: number; matrix: number[][] }
const axes = Object.keys(weights) as (keyof Weights)[]
export function Matcher({ text }: { text: string }) {
  const { d, engine } = useApp(),
    p = profile(d),
    cv = d.lab?.cv || blankCV
  const { run, busy, notice } = useCompute()
  const [sem, set] = useState<{ key: string; result: Semantic }>()
  const offer = factsOf(text),
    a = offer.missions.join(" ") || text,
    b = [p.experience, cv.projects].filter(Boolean).join(" ")
  const key = JSON.stringify([a, b])
  const embed = sem?.key === key ? sem.result : null
  const w = d.lab?.weights || weights
  const scores = fit(text, p, cv, w, embed ? Math.max(0, Math.min(1, embed.matrix[0][1])) : undefined)
  const m = match(text, p),
    proof = extract(
      cv.text,
      String(p.skills || "")
        .split(",")
        .filter(Boolean),
    )
  return (
    <>
      <Card
        title="Adéquation au profil"
        cls="lab-hero"
        action={<Open to="Carrière" tab="CV et preuves" label="Pondérations" />}
      >
        <div className="lab-score">
          {scores.result == null ? "À préciser" : scores.result + " / 100"}
        </div>
        <p>
          Indice de correspondance sur les critères renseignés. Il ne prédit pas tes chances de
          recrutement.
        </p>
        <Scale
          rows={axes.map((k) => [
            labels[k] + " · " + w[k],
            scores.vector[k] ?? 0,
            pct(scores.vector[k]),
          ])}
        />
        <p>Les tirets signalent les données manquantes. Les poids restants sont renormalisés.</p>
        {engine.encoders.length && b ? (
          <Btn
            disabled={busy}
            onClick={() =>
              run<Semantic>("semantic", { lines: [a, b] }, (result) => set({ key, result }))
            }
          >
            Comparer les missions par IA locale
          </Btn>
        ) : (
          <p>Pour la comparaison sémantique, active MiniLM et renseigne une expérience ou un projet.</p>
        )}
        {notice}
        {embed ? (
          <p>
            {embed.model} · cosinus {num(embed.matrix[0][1], 3)} · {num(embed.inferMs)} ms hors
            chargement. Les débuts de texte sont privilégiés.
          </p>
        ) : (
          <p>Comparaison des missions par mots communs, si disponibles.</p>
        )}
      </Card>
      <Card title="Preuves et exigences">
        {m.evidence.length === 0 && <p>Aucune compétence reconnue.</p>}
        {m.evidence.map((e, i) => {
          const quote = m.have.includes(e.skill)
            ? proof.find((x) => x.skill === e.skill && !["Non requis", "Incertain"].includes(x.level))
                ?.quote
            : null
          return (
            <div key={i} className="lab-run">
              <div className="spread wrap">
                <b>{e.skill}</b>
                <Tag c={e.level === "Non requis" ? "" : "iris"}>{e.level}</Tag>
              </div>
              <p>Offre · « {e.quote} »</p>
              <p>
                {quote
                  ? "CV · « " + quote + " »"
                  : m.have.includes(e.skill)
                    ? "Déclaré dans le profil, sans extrait de CV associé."
                    : ["Non requis", "Incertain"].includes(e.level)
                      ? "Exclu du score."
                      : "Aucune preuve validée."}
              </p>
            </div>
          )
        })}
        {Object.entries(offer).map(([k, v]) =>
          v.length ? (
            <Item
              key={k}
              title={k === "salaire" ? "Rémunération" : labels[k as keyof Weights]}
              sub={v.join(" • ")}
            />
          ) : null,
        )}
      </Card>
    </>
  )
}
export function ProfileCV() {
  const { d, engine, patchLab, toast } = useApp(),
    p = profile(d)
  const { run, busy, notice, fail } = useCompute()
  const [cv, set] = useState<CV>(d.lab?.cv || blankCV),
    [w, change] = useState<Weights>(d.lab?.weights || weights)
  const [skills, edit] = useState<string>(p.skills || ""),
    [experience, xp] = useState<string>(p.experience || ""),
    [studies, training] = useState<string>(p.studies || "")
  const facts = factsOf(cv.text)
  const evidence = extract(cv.text)
  const detected = [
    ...new Set(
      evidence.filter((e) => !["Non requis", "Incertain"].includes(e.level)).map((e) => e.skill),
    ),
  ]
  function read(text: string) {
    const f = factsOf(text)
    set({
      ...cv,
      text,
      projects: f.missions.join("\n"),
      location: f.lieu[0] || "",
      contract: f.contrat[0] || "",
      available: f.disponibilite[0] || "",
      years: Number(f.experience[0]?.match(/\d+/)?.[0]) || null,
    })
  }
  return (
    <div className="grid2">
      <div className="stack">
        <Card
          title="CV · extraction locale"
          action={<Tag c="mint">{engine.online ? "PDF ou texte" : "Texte"}</Tag>}
        >
          <p>
            Seul le texte que tu valides sera conservé avec ton profil. Retire les coordonnées que tu ne
            souhaites pas stocker.
          </p>
          {engine.online && (
            <label className="lab-label">
              CV PDF avec couche texte · 5 Mo, 20 pages maximum
              <input
                type="file"
                accept=".pdf"
                disabled={busy}
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ""
                  if (!file) return
                  if (file.size > 5242880) return fail("Le PDF dépasse 5 Mo.")
                  const reader = new FileReader()
                  reader.onerror = () => fail("Lecture impossible.")
                  reader.onload = () =>
                    run<{ text: string }>("pdf", { data: String(reader.result).split(",")[1] }, (r) =>
                      read(r.text),
                    )
                  reader.readAsDataURL(file)
                }}
              />
            </label>
          )}
          {notice}
          <label className="lab-label">
            Texte du CV
            <textarea
              rows={10}
              maxLength={50000}
              value={cv.text}
              onChange={(e) => set({ ...cv, text: e.target.value })}
            />
          </label>
          <div className="row wrap">
            <Btn onClick={() => read(cv.text)}>Extraire les rubriques</Btn>
            <Btn onClick={() => set(blankCV)}>Vider le brouillon</Btn>
          </div>
          {detected.map((s) => (
            <Item key={s} title={s} sub={evidence.find((e) => e.skill === s)?.quote}>
              <Btn
                kind="small"
                disabled={skills.split(",").some((k) => k.trim().toLowerCase() === s.toLowerCase())}
                onClick={() => edit([skills, s].filter(Boolean).join(", "))}
              >
                Ajouter
              </Btn>
            </Item>
          ))}
        </Card>
        <Card title="Poids du score">
          <p>Un poids nul retire le critère du calcul.</p>
          <div className="lab-form">
            {axes.map((k) => (
              <Value
                key={k}
                label={labels[k]}
                value={w[k]}
                max={100}
                set={(v) => change({ ...w, [k]: v })}
              />
            ))}
          </div>
          <Btn onClick={() => change(weights)}>Poids initiaux</Btn>
        </Card>
      </div>
      <Card title="Profil à valider">
        <div className="stack">
          <label className="lab-label">
            Compétences du profil, séparées par une virgule
            <textarea value={skills} onChange={(e) => edit(e.target.value)} />
          </label>
          <label className="lab-label">
            Expériences, une par ligne
            <textarea value={experience} onChange={(e) => xp(e.target.value)} />
          </label>
          <label className="lab-label">
            Formation
            <input value={studies} onChange={(e) => training(e.target.value)} />
          </label>
          {facts.formation[0] && (
            <Btn onClick={() => training(facts.formation.join("\n"))}>Reprendre la formation du CV</Btn>
          )}
          <label className="lab-label">
            Projets et missions
            <textarea value={cv.projects} onChange={(e) => set({ ...cv, projects: e.target.value })} />
          </label>
          <div className="lab-form">
            <label>
              Années pertinentes
              <input
                type="number"
                min="0"
                max="90"
                value={cv.years ?? ""}
                onChange={(e) =>
                  set({
                    ...cv,
                    years:
                      e.target.value === "" ? null : Math.min(90, Math.max(0, Number(e.target.value))),
                  })
                }
              />
            </label>
            {(["location", "available", "contract"] as const).map((k, i) => (
              <label key={k}>
                {["Mobilité", "Disponibilité", "Contrats visés"][i]}
                <input value={cv[k]} onChange={(e) => set({ ...cv, [k]: e.target.value })} />
              </label>
            ))}
          </div>
          <Btn
            kind="primary"
            disabled={!axes.some((k) => w[k])}
            onClick={() => {
              patchLab({ cv, weights: w }, { ...p, skills, experience, studies })
              toast("Profil validé")
            }}
          >
            Valider le profil et les poids
          </Btn>
          <Open to="Carrière" tab="Analyser une offre" label="Analyser une offre" />
        </div>
      </Card>
    </div>
  )
}
export function SkillGap() {
  const { d } = useApp(),
    offers = all(d, "job").filter((o) => o.offer),
    { groups, tech } = gaps(offers, profile(d))
  return (
    <div className="grid2">
      <div className="stack">
        <Card title="Feuille de route" action={<Tag c="iris">{offers.length} offres</Tag>}>
          <p>
            Le gain compte les offres où cette compétence est la seule manquante parmi les compétences
            reconnues. Les autres critères restent à examiner.
          </p>
          {!tech.some((t) => t.lack) && (
            <p>Aucun écart identifié. Ajoute des offres pour enrichir l’analyse.</p>
          )}
          {tech
            .filter((t) => t.lack)
            .slice(0, 6)
            .map((t, i) => (
              <div className="lab-run" key={t.skill}>
                <b>
                  {i + 1}. {t.skill}
                </b>
                <p>
                  {t.n} offres la citent, dont {t.must} comme prérequis. Gain de couverture technique
                  complète pour {t.gain} offre(s).
                </p>
                <small>
                  Préparer une preuve concrète pour{" "}
                  {groups.flat().find((s) => s.lack.includes(t.skill))?.job.company}.
                </small>
              </div>
            ))}
        </Card>
        <Card title="Offres similaires">
          <p>
            Regroupement par vocabulaire technique commun, similarité de Jaccard ≥ 0,40 avec la première
            offre du groupe.
          </p>
          {groups.map((g, i) => (
            <Item
              key={i}
              title={g[0].found.join(" · ") || "Sans termes reconnus"}
              sub={g.map((s) => s.job.company).join(", ")}
              side={g.length}
            />
          ))}
        </Card>
      </div>
      <Card title="Compétences les plus citées">
        <Scale rows={[...tech].sort((a, b) => b.n - a.n).map((t) => [t.skill, t.n, String(t.n)])} />
      </Card>
    </div>
  )
}
