import { useState } from "react"
import { saveFile } from "../io"
import { dow } from "../core"
import { add, all, by, duration, fmt, groups, hm, make, num, priorities, profile, today } from "../core"
import { Btn, Card, Tag, Open, Item, Stats, useApp } from "../ui"
import { week, styles } from "./week"
import { Offline, Value, pct, Plot, useCompute } from "./Common"
import type { Observation } from "./data"
import { signature } from "./data"

type Plan = {
  status: string
  blocks: { start: number; duration: number; id: string }[]
  conflict: string[]
  omitted: string[]
  objective: number | null
  bound: number | null
  ms: number
}
const states: Record<string, string> = {
  OPTIMAL: "Optimal",
  FEASIBLE: "Réalisable",
  INFEASIBLE: "Infaisable",
  UNKNOWN: "Indéterminé",
  MODEL_INVALID: "Modèle invalide",
}
export function Solver() {
  const { d, engine, batch, toast, edit } = useApp()
  const { run, busy, notice } = useCompute()
  const [strategy, set] = useState(0),
    [work, w] = useState(2),
    [study, s] = useState(2),
    [hour, when] = useState(10),
    [strict, toggle] = useState(true),
    [hard, lock] = useState<string[]>([])
  const [res, result] = useState<{ key: string; v: Plan }>()
  const tasks = priorities(d),
    p = profile(d)
  const input = {
    ...week(d, today(), undefined, hard, strategy, study, work, hour),
    strictDates: strict,
  }
  const key = signature(input),
    v = res?.key === key ? res.v : null
  const blocks =
    v?.blocks.map((b) => {
      const t = by(d, b.id)!
      return make("block", t.title, {
        task: b.id,
        group: t.group,
        date: add(today(), Math.floor(b.start / 1440)),
        time: hm(b.start % 1440),
        duration: b.duration,
        travel: 0,
      })
    }) || []
  const late = input.tasks.filter((t) =>
    v?.blocks.some((b) => b.id === t.id && b.start + b.duration > t.due),
  )
  return (
    <>
      {!engine.online && <Offline />}
      <div className="grid2">
        <div className="stack">
          <Card title="Ma semaine · CP-SAT" action={<Tag c="iris">{input.slots.length} fenêtres</Tag>}>
            <p>
              Les activités acceptées, le sport, les cours, les trajets et le repos restent bloqués.
              Pause de {p.pause} min entre activités. Blocs de {p.chunk} min au maximum.
            </p>
            <div className="lab-form">
              <label>
                Stratégie
                <select value={strategy} onChange={(e) => set(Number(e.target.value))}>
                  {styles.map((x, i) => (
                    <option key={x} value={i}>
                      {x}
                    </option>
                  ))}
                </select>
              </label>
              <Value label="Heure de concentration" max={23} value={hour} set={when} />
              {strategy === 4 && (
                <>
                  <Value label="Poids études" min={1} max={10} value={study} set={s} />
                  <Value label="Poids carrière et finances" min={1} max={10} value={work} set={w} />
                </>
              )}
            </div>
            <label className="lab-check">
              <input type="checkbox" checked={strict} onChange={(e) => toggle(e.target.checked)} />
              Interdire tout retard, y compris pour les tâches facultatives
            </label>
            <div className="row wrap">
              <Btn
                kind="primary"
                disabled={!engine.online || busy || !tasks.length}
                onClick={() => run<Plan>("schedule", input, (v) => result({ v, key }))}
              >
                Optimiser ma semaine
              </Btn>
              <Btn onClick={() => edit(p)}>Disponibilités</Btn>
            </div>
            {notice}
          </Card>
          <Card title="Tâches impératives">
            <p>
              Une tâche cochée doit être terminée à temps. Les autres peuvent rester en attente. Les
              dépendances sont conservées.
            </p>
            {tasks.map((t) => (
              <label key={t.id} className="lab-check">
                <input
                  type="checkbox"
                  checked={hard.includes(t.id)}
                  onChange={(e) =>
                    lock(e.target.checked ? [...hard, t.id] : hard.filter((x) => x !== t.id))
                  }
                />
                {t.title} · {duration(t.duration)} · {fmt(t.date)}
              </label>
            ))}
            {!tasks.length && <p>Ajoute une tâche pour commencer.</p>}
            <Open to="Productivité" tab="Durées réelles" label="Ajuster les durées" />
          </Card>
        </div>
        <Card title="Proposition" action={v && <Tag c="mint">{states[v.status] || v.status}</Tag>}>
          {!v ? (
            <p>
              Le calcul construit une proposition sur sept jours. Rien n’est ajouté au calendrier avant
              ta validation.
            </p>
          ) : (
            <>
              <p>
                {v.status} · {num(v.ms)} ms · {blocks.length} blocs
              </p>
              {v.status === "INFEASIBLE" ? (
                <>
                  <p>
                    Les échéances, dépendances et disponibilités ne permettent pas cette combinaison.{" "}
                    {v.conflict.length
                      ? "Temps insuffisant avant la date limite pour " +
                        v.conflict.map((id) => by(d, id)?.title).join(", ")
                      : "Vérifie les chaînes de prérequis, les créneaux réservés et la charge des tâches impératives."}
                  </p>
                  <p>
                    Tu peux déplacer une échéance, ouvrir un créneau ou rendre une tâche facultative.
                  </p>
                </>
              ) : !["FEASIBLE", "OPTIMAL"].includes(v.status) ? (
                <p>
                  Pas de solution confirmée dans le temps imparti. Essaie de réduire le nombre de tâches.
                </p>
              ) : (
                <>
                  {v.omitted.length > 0 && (
                    <p>En attente · {v.omitted.map((id) => by(d, id)?.title).join(", ")}</p>
                  )}
                  {late.length > 0 && (
                    <p className="error">Retard · {late.map((t) => by(d, t.id)?.title).join(", ")}</p>
                  )}
                  {blocks.map((b, i) => (
                    <Item
                      key={i}
                      title={b.title}
                      sub={fmt(b.date) + " · " + b.time}
                      side={duration(b.duration)}
                    />
                  ))}
                  {d.lab?.expert && (
                    <p>
                      Objectif CP-SAT {num(v.objective!)} · borne supérieure {num(v.bound!)}
                    </p>
                  )}
                  <Btn
                    kind="primary"
                    disabled={!blocks.length}
                    onClick={() => {
                      if (
                        signature({
                          ...week(d, today(), undefined, hard, strategy, study, work, hour),
                          strictDates: strict,
                        }) !== key
                      ) {
                        toast("La disponibilité a changé. Relance le calcul.")
                        result(undefined)
                        return
                      }
                      batch(blocks, "Créneaux ajoutés au calendrier")
                      result(undefined)
                    }}
                  >
                    Accepter le planning
                  </Btn>
                </>
              )}
            </>
          )}
        </Card>
      </div>
    </>
  )
}
type Eval = { n: number; loss: number; base: number }
type Estimator = {
  train: number
  n: number
  value: number | null
  active: boolean
  validation: Eval
  test: Eval
  inferMs?: number
  trainMs: number
  matrix?: number[][]
  calibration?: number[][]
  state?: { coef: number[]; intercept: number }
}
type Behavior = {
  n: number
  groupN: number
  windows: { hour: number; n: number; done: number; interruptions: number }[]
  load: number | null
  bias: number | null
  level: number
  duration: Estimator | null
  risk: Estimator | null
  features?: string[]
  fromDay?: string
  toDay?: string
  version: string
  splits?: string[]
}
export type BehaviorRun = { at: string; id: string; r: Behavior; signature: string }
function Inspect({ r }: { r: Behavior }) {
  return (
    <Card title="Évaluation des habitudes">
      <p>
        {r.version} · {r.fromDay} – {r.toDay} · variables {r.features?.join(", ")}. Début de validation
        et de test · {r.splits?.join(" / ")}.
      </p>
      {[r.duration, r.risk].map((v, i) =>
        !v ? (
          <p key={i}>Données insuffisamment diverses pour {i ? "le report" : "la durée"}.</p>
        ) : (
          <div key={i} className="lab-run">
            <b>{i ? "Régression logistique · C = 2 · Brier" : "Ridge · α = 4 · MAE en minutes"}</b>
            <p>
              {v.active ? "Retenu" : "Écarté"} · {v.train} observations initiales · ajustement{" "}
              {num(v.trainMs, 3)} ms · inférence {v.inferMs == null ? "—" : num(v.inferMs, 3) + " ms"}
            </p>
            {[v.validation, v.test].map((e, j) => (
              <p key={j}>
                {j ? "Test" : "Validation"} · {e.n} exemples · modèle {num(e.loss, 3)} · référence{" "}
                {num(e.base, 3)}
              </p>
            ))}
            {v.matrix && (
              <>
                <p>
                  Seuil 0,50 · vrais négatifs {v.matrix[0][0]}, faux positifs {v.matrix[0][1]}, faux
                  négatifs {v.matrix[1][0]}, vrais positifs {v.matrix[1][1]}.
                </p>
                <Plot
                  dots={v.calibration!.map(([p, f]) => ({
                    name: pct(p),
                    value: f * 100,
                    actual: p * 100,
                  }))}
                  legend="Fréquence de report"
                  real="Risque moyen"
                  unit="%"
                />
              </>
            )}
          </div>
        ),
      )}
    </Card>
  )
}
export function Habits() {
  const { d, engine, patchLab, save } = useApp(),
    obs = d.lab?.obs || [],
    todo = priorities(d),
    focus = all(d, "focus")
  const { busy, run, notice } = useCompute()
  const [o, change] = useState<Observation>({
    date: today(),
    group: groups[1],
    hour: 10,
    estimate: 60,
    actual: 60,
    postponed: 0,
    interruptions: 0,
    finished: true,
  })
  const [id, choose] = useState(todo[0]?.id || ""),
    task = by(d, id)
  const [hour, when] = useState(10),
    [hidden, hide] = useState(false),
    [override, overrideWith] = useState<{ key: string; value: number }>(),
    registry = d.lab?.behaviors || []
  const input = {
      obs,
      asof: today(),
      task: {
        date: task?.date || today(),
        group: task?.group || o.group,
        hour,
        estimate: task?.duration || o.estimate,
      },
    },
    key = signature(input),
    archived = registry[0],
    stored = archived?.r
  const usable = stored && !hidden && d.lab?.consent
  function apply(model: Estimator | null, classification: boolean) {
    if (!model?.state) return model
    const { task: q } = input
    const features = [
      Math.log(q.estimate),
      q.hour / 24,
      dow(q.date) / 7,
      ...(stored.features || []).slice(3).map((g) => Number(g === q.group)),
    ]
    const value = model.state.coef.reduce((a, x, i) => a + x * features[i], model.state.intercept)
    return {
      ...model,
      value: classification
        ? 1 / (1 + Math.exp(-value))
        : Math.min(4, Math.max(0.3, value)) * q.estimate,
    }
  }
  const r = usable
    ? { ...stored, duration: apply(stored.duration, false), risk: apply(stored.risk, true) }
    : null
  const minutes =
    override?.key === key
      ? override.value
      : Math.min(1440, Math.max(1, Math.round(r?.duration?.value || input.task.estimate)))
  const adjust = (value: number) => overrideWith({ key, value })
  return (
    <>
      {!engine.online && <Offline />}
      <Card title="Journal des durées" action={<Tag c="iris">{obs.length} déclarations</Tag>}>
        <label className="lab-check">
          <input
            type="checkbox"
            checked={!!d.lab?.consent}
            onChange={(e) => patchLab({ consent: e.target.checked })}
          />
          Autoriser les observations dans cet espace
        </label>
        <p>
          Seules les déclarations validées ici alimentent les modèles. Désactiver suspend la collecte et
          l’apprentissage. Aucune surveillance en arrière-plan.
        </p>
        {d.lab?.consent && (
          <>
            <div className="lab-form">
              <label>
                Date
                <input
                  type="date"
                  max={today()}
                  value={o.date}
                  onChange={(e) => change({ ...o, date: e.target.value })}
                />
              </label>
              <label>
                Catégorie
                <select value={o.group} onChange={(e) => change({ ...o, group: e.target.value })}>
                  {groups.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              {(["hour", "estimate", "actual", "postponed", "interruptions"] as const).map((k, i) => (
                <Value
                  key={k}
                  label={["Heure", "Prévu · min", "Réel · min", "Reports", "Interruptions"][i]}
                  value={o[k]}
                  min={i === 1 || i === 2 ? 1 : 0}
                  max={[23, 1440, 1440, 100, 100][i]}
                  set={(v) => change({ ...o, [k]: v })}
                />
              ))}
            </div>
            <label className="lab-check">
              <input
                type="checkbox"
                checked={o.finished}
                onChange={(e) => change({ ...o, finished: e.target.checked })}
              />
              Tâche terminée
            </label>
            <div className="row wrap">
              <Btn
                disabled={!o.date || o.date > today() || obs.length >= 10000}
                onClick={() => patchLab({ obs: [...obs, o] })}
              >
                Enregistrer l’observation
              </Btn>
              {focus.length > 0 && (
                <Btn
                  onClick={() => {
                    const f = [...focus].sort((a, b) => a.date.localeCompare(b.date)).at(-1)!
                    change({ ...o, date: f.date, actual: Math.max(1, Math.round(f.duration)) })
                  }}
                >
                  Reprendre la dernière session
                </Btn>
              )}
            </div>
          </>
        )}
        {!!obs.length && (
          <details className="lab-info">
            <summary>Consulter ou effacer les observations</summary>
            {obs
              .slice(-15)
              .reverse()
              .map((a, i) => (
                <Item
                  key={i}
                  title={a.group + " · " + a.date}
                  sub={a.estimate + " → " + a.actual + " min"}
                >
                  <Btn
                    kind="small"
                    onClick={() =>
                      patchLab({ behaviors: [], obs: obs.filter((_, j) => j !== obs.length - i - 1) })
                    }
                  >
                    Retirer
                  </Btn>
                </Item>
              ))}
            <Btn
              onClick={() => {
                if (confirm("Effacer les observations de cet espace ?"))
                  patchLab({ obs: [], consent: false, behaviors: [] })
              }}
            >
              Effacer toutes les observations
            </Btn>
          </details>
        )}
      </Card>
      {d.lab?.consent && (
        <>
          <Card title="Durée à prévoir">
            <div className="lab-form">
              <label>
                Tâche
                <select value={id} onChange={(e) => choose(e.target.value)}>
                  <option value="">Essai libre</option>
                  {todo.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
              <Value label="Heure envisagée" value={hour} set={when} max={23} />
            </div>
            <p>
              {input.task.group} · estimation initiale {duration(input.task.estimate)}. Pour
              l’apprentissage, vise 60 observations sur 30 jours distincts et au moins 6 semaines, avec
              des horaires et des durées variés.
            </p>
            <Btn
              kind="primary"
              disabled={!engine.online || busy || !obs.length}
              onClick={() =>
                run<Behavior>("behavior", input, (r) => {
                  hide(false)
                  overrideWith(undefined)
                  patchLab({
                    behaviors: [
                      {
                        at: new Date().toISOString(),
                        id: crypto.randomUUID(),
                        r,
                        signature: signature({ obs, group: input.task.group }),
                      },
                      ...registry,
                    ].slice(0, 8),
                  })
                })
              }
            >
              Évaluer mes habitudes
            </Btn>
            {notice}
            {r && (
              <>
                <Stats
                  items={[
                    ["Durée estimée", r.duration?.value ? duration(Math.round(r.duration.value)) : "—"],
                    ["Risque de report", pct(r.risk?.value)],
                    ["Charge médiane", r.load ? duration(Math.round(r.load)) : "—", "par jour observé"],
                  ]}
                />
                <p>
                  Niveau {r.level} ·{" "}
                  {archived.signature !== signature({ obs, group: input.task.group }) ? (
                    "Historique ou catégorie modifiés. Relance l’évaluation pour actualiser les statistiques."
                  ) : (
                    <>
                      {r.groupN} tâches terminées dans cette catégorie.{" "}
                      {r.bias == null
                        ? "Il faut 8 tâches pour estimer un biais."
                        : "Écart moyen entre durée réelle et durée prévue · " + pct(r.bias) + "."}
                    </>
                  )}
                </p>
                {r.risk?.active && r.risk.matrix?.[1][1] === 0 && r.risk.matrix[1][0] > 0 && (
                  <p>
                    Sur le test, le seuil de 50 % n’a identifié aucun des {r.risk.matrix[1][0]} reports.
                    Ce score ne doit pas servir de seuil d’alerte.
                  </p>
                )}
                {r.duration?.active && task && (
                  <>
                    <div className="lab-form">
                      <Value label="Durée retenue en minutes" value={minutes} min={1} set={adjust} />
                    </div>
                    <div className="row wrap">
                      <Btn
                        onClick={() => {
                          save({ ...task, duration: minutes })
                          hide(true)
                        }}
                      >
                        Appliquer à la tâche
                      </Btn>
                      <Btn onClick={() => hide(true)}>Refuser</Btn>
                      <Open to="Productivité" tab="Optimisation" label="Planifier" />
                    </div>
                  </>
                )}
                {r.windows
                  .sort((a, b) => b.done - a.done || a.interruptions - b.interruptions)
                  .map((a) => (
                    <Item
                      key={a.hour}
                      title={a.hour + " h – " + (a.hour + 4) + " h"}
                      sub={a.n + " essais · " + num(a.interruptions) + " interruptions en moyenne"}
                      side={pct(a.done) + " terminés"}
                    />
                  ))}
              </>
            )}
          </Card>
          {r && d.lab.expert && r.features && <Inspect r={r} />}
          {registry.length > 0 && (
            <Card
              title="Versions des habitudes"
              action={
                <Btn
                  onClick={() =>
                    saveFile("atlas-habitudes-" + d.mode + ".json", JSON.stringify(registry, null, 2))
                  }
                >
                  Exporter les évaluations
                </Btn>
              }
            >
              <p>
                Les versions contiennent les coefficients et les métriques. Les estimations se
                recalculent sur la tâche sélectionnée. Tout retrait d’observation efface ces versions.
              </p>
              {registry.map((v, i) => (
                <Item
                  key={v.id}
                  title={new Date(v.at).toLocaleString("fr-FR") + " · " + v.id.slice(0, 8)}
                  sub={
                    v.r.n +
                    " observations · MAE test " +
                    (v.r.duration ? num(v.r.duration.test.loss) + " min" : "—")
                  }
                >
                  {i === 0 && !hidden ? (
                    <Tag c="mint">Active</Tag>
                  ) : (
                    <Btn
                      kind="small"
                      onClick={() => {
                        hide(false)
                        overrideWith(undefined)
                        patchLab({ behaviors: [v, ...registry.filter((x) => x.id !== v.id)] })
                      }}
                    >
                      Réutiliser
                    </Btn>
                  )}
                </Item>
              ))}
              <Btn
                onClick={() => {
                  if (confirm("Effacer les versions apprises en gardant tes observations ?"))
                    patchLab({ behaviors: [] })
                }}
              >
                Réinitialiser les modèles de durée et de report
              </Btn>
            </Card>
          )}
        </>
      )}
    </>
  )
}
