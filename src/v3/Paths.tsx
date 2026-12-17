import { useMemo, useState } from "react"
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  History,
  Orbit,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react"
import { eur, fmt, num, today } from "../core"
import { Btn, Card, Empty, Modal, Tag, useApp } from "../ui"
import {
  compare,
  initialChoices,
  priorities,
  type Outcome,
  type Choice,
  type Priorities,
} from "./future"
import { space, type Horizon, type Snapshot } from "./state"
import { Journal } from "./Memory"
import type { Draft } from "./conversation"
export const pct = (v: number | null) => (v == null ? "Inconnu" : num(100 * v) + " %")
const palette = ["var(--faint)", "var(--blue)", "var(--mint)", "var(--iris)", "var(--amber)"]
const cash = (n: number) => num(n, 0) + " €"
const impact = (v: number) => (v > 0 ? "+" : "") + eur(v)
function River({
  out,
  active,
  goal,
  draws,
}: {
  out: Outcome[]
  active: number
  goal: number
  draws: number
}) {
  const [hover, point] = useState<number>()
  const path = out[active].trajectory,
    end = path.length - 1,
    idx = Math.min(hover ?? end, end),
    now = path[idx]
  const low = Math.min(...out.flatMap((o) => o.trajectory.map((v) => v.p10))),
    high = Math.max(...out.flatMap((o) => o.trajectory.map((v) => v.p90))),
    diff = high - low || 1
  const x = (i: number) => (i * 760) / end,
    y = (n: number) => 220 - ((n - low) * 200) / diff,
    line = (values: number[]) => values.map((n, i) => x(i).toFixed(1) + "," + y(n).toFixed(2)).join(" ")
  return (
    <div className="riverV">
      <div className="spread wrap">
        <div>
          <small>
            {draws ? "Solde médian" : "Solde selon les flux connus"} ·{" "}
            {fmt(now.date, { day: "numeric", month: "long", year: "numeric" })}
          </small>
          <div className="big">{eur(now.p50)}</div>
        </div>
        {draws > 0 && (
          <div className="boundsV">
            <small>Intervalle simulé · P10 à P90</small>
            <b>
              {cash(now.p10)} – {cash(now.p90)}
            </b>
          </div>
        )}
      </div>
      <div
        className="streamV"
        role="slider"
        aria-label="Explorer la trajectoire jour après jour"
        aria-valuetext={fmt(now.date) + " · " + eur(now.p50)}
        aria-valuemin={0}
        aria-valuemax={end}
        aria-valuenow={idx}
        tabIndex={0}
        onKeyDown={(e) => {
          if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
            e.preventDefault()
            point(
              e.key === "Home"
                ? 0
                : e.key === "End"
                  ? end
                  : Math.max(0, Math.min(end, idx + (e.key === "ArrowRight" ? 1 : -1))),
            )
          }
        }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          point(Math.max(0, Math.min(end, Math.round(((e.clientX - r.left) * end) / r.width))))
        }}
        onPointerLeave={() => point(undefined)}
        onBlur={() => point(undefined)}
      >
        <svg viewBox="0 0 760 240" preserveAspectRatio="none" aria-hidden>
          {Array.from({ length: 5 }, (_, i) => (
            <path
              d={"M0 " + (20 + i * 50) + "H760"}
              key={i}
              stroke="var(--line)"
              strokeDasharray="4 5"
            />
          ))}
          <polygon
            points={
              line(path.map((v) => v.p90)) +
              " " +
              path
                .map((v, i) => x(i) + "," + y(v.p10))
                .reverse()
                .join(" ")
            }
            fill={palette[active]}
            opacity=".14"
          />
          {goal > low && goal < high && (
            <path d={"M0 " + y(goal) + "H760"} stroke="var(--iris)" strokeDasharray="5 6" opacity=".8" />
          )}
          {out.map((o, i) => (
            <polyline
              key={o.choice.id}
              points={line(o.trajectory.map((v) => v.p50))}
              fill="none"
              stroke={palette[i]}
              strokeWidth={i === active ? 3 : 2}
              strokeDasharray={i === 0 ? "5 5" : undefined}
              strokeLinejoin="round"
              opacity={i === active ? 1 : 0.78}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path d={"M" + x(idx) + " 4V236"} stroke="var(--dim)" opacity=".55" />
        </svg>
        {[0, 1, 2, 3, 4].map((i) => (
          <small key={i} style={{ top: (20 + i * 50) / 2.4 + "%" }}>
            {cash(high - (i * (high - low)) / 4)}
          </small>
        ))}
        {out.map((o, i) => (
          <i
            key={i}
            style={{
              background: palette[i],
              left: (100 * idx) / end + "%",
              top: y(o.trajectory[idx].p50) / 2.4 + "%",
            }}
          />
        ))}
      </div>
      <div className="spread datesV">
        {[0, 0.25, 0.5, 0.75, 1].map((z) => (
          <small key={z}>{fmt(path[Math.round(z * end)].date)}</small>
        ))}
      </div>
    </div>
  )
}
function NumberBox({
  label,
  value,
  min = 0,
  max = 1e7,
  set,
}: {
  label: string
  value: number
  min?: number
  max?: number
  set: (v: number) => void
}) {
  return (
    <label className="nbV">
      {label}
      <input
        type="number"
        step="any"
        min={min}
        max={max}
        value={value}
        onChange={(e) => set(Math.max(min, Math.min(max, Number(e.target.value) || 0)))}
      />
    </label>
  )
}
type Props = { draft?: Draft; setDraft: (s: Draft) => void; celebrate: () => void }
export function Paths({ draft, setDraft, celebrate }: Props) {
  const { d, configure, go, tab } = useApp(),
    a = space(d)
  const initial = useMemo<Draft>(
    () => ({ choices: initialChoices(d), months: 3, p: priorities(d), selected: "offer" }),
    [d],
  )
  const form = draft ?? initial,
    { choices, months, p, selected } = form
  const patch = (s: Partial<Draft>) => setDraft({ ...form, ...s })
  const preferences = (v: Partial<Priorities>) => patch({ p: { ...p, ...v } })
  const update = (v: Partial<Choice>) =>
    patch({ choices: choices.map((o) => (o.id === selected ? { ...o, ...v } : o)) })
  const report = useMemo(() => compare(d, choices, { months, priorities: p }), [d, choices, months, p])
  const list = report.outcomes,
    active = Math.max(
      0,
      choices.findIndex((c) => c.id === selected),
    ),
    o = list[active],
    c = o.choice
  const [save, review] = useState(false),
    [name, type] = useState(""),
    [story, history] = useState(tab === "Journal")
  const best = list.find((v) => v.choice.id === report.recommended)
  function record() {
    const item: Snapshot = {
      id: crypto.randomUUID(),
      date: today(),
      name: name.trim() || c.name,
      horizon: months,
      priorities: p,
      choices,
      selection: c.id,
      recommendation: report.recommended,
      reason: report.summary,
      seed: report.seed,
      draws: report.draws,
      trajectory: o.trajectory,
      plannedEntries: o.plannedEntries,
    }
    configure({ decisions: [item, ...a.decisions] }, "Décision enregistrée")
    review(false)
    celebrate()
    history(true)
  }
  function addChoice() {
    const id = crypto.randomUUID(),
      choice = { ...choices[0], id, name: "Option " + choices.length }
    patch({ choices: [...choices, choice], selected: id })
  }
  const presets: Record<string, Partial<Choice>> = {
    Logement: { monthlyCost: 120, purchase: 450 },
    Économies: { monthlyCost: -50 },
    Achat: { purchase: 900 },
    Formation: { study: choices[0].study + 4, monthlyCost: 80 },
    Projet: { monthlyIncome: 200, monthlyCost: 80, study: choices[0].study + 6 },
  }
  function preset(key: string) {
    const next = initialChoices(d)
    const target = { ...next[0], ...presets[key], id: "alternative", name: key }
    patch({
      choices: key === "Emploi" ? next : [next[0], target],
      selected: key === "Emploi" ? "offer" : target.id,
    })
  }
  const changeHours = (hours: number) =>
    update({
      hours,
      ...(/^(Accepter|Négocier) [\d.,\s]+ h$/.test(c.name)
        ? { name: c.name.split(" ")[0] + " " + num(hours) + " h" }
        : {}),
    })
  return (
    <>
      <div className="spread wrap pathTitle">
        <div>
          <div className="overV">
            <Orbit />
            Exploration · {d.mode === "demo" ? "données fictives" : "espace personnel"}
          </div>
          <h1>{story ? "Mes décisions" : "Futurs possibles"}</h1>
        </div>
        <div className="row wrap">
          <Btn onClick={() => history(!story)}>
            <History />
            {story ? "Revenir au simulateur" : "Mes décisions · " + a.decisions.length}
          </Btn>
          {!story && (
            <Btn
              kind="primary"
              onClick={() => {
                type(c.name)
                review(true)
              }}
            >
              <Bookmark />
              Enregistrer mon choix
            </Btn>
          )}
        </div>
      </div>
      {story ? (
        <Journal
          restore={(v) => {
            setDraft({ choices: v.choices, p: v.priorities, months: v.horizon, selected: v.selection })
            history(false)
          }}
        />
      ) : (
        <>
          <div className="row wrap presetsV">
            <small>Exemples modifiables · remplacent le brouillon</small>
            {["Emploi", ...Object.keys(presets)].map((k) => (
              <Btn key={k} kind="small" onClick={() => preset(k)}>
                {k}
              </Btn>
            ))}
          </div>
          <div className="pathsV">
            <div className="stack">
              <Card
                cls="trajectoriesV"
                title="Évolution du solde"
                action={
                  <div className="horizonV">
                    {([1, 3, 6, 12] as Horizon[]).map((h) => (
                      <button key={h} aria-pressed={months === h} onClick={() => patch({ months: h })}>
                        {h} mois
                      </button>
                    ))}
                  </div>
                }
              >
                <River out={list} active={active} goal={p.target} draws={report.draws} />
                <div className="legendsV">
                  {list.map((v, i) => (
                    <button
                      key={v.choice.id}
                      aria-pressed={active === i}
                      onClick={() => patch({ selected: v.choice.id })}
                    >
                      <i style={{ background: palette[i] }} />
                      {v.choice.name}
                    </button>
                  ))}
                </div>
                <div className="explainV">
                  <Sparkles />
                  <div>
                    <small>
                      {report.draws
                        ? report.draws + " trajectoires par option"
                        : "Flux connus uniquement"}{" "}
                      · {report.recommended ? "Suggestion conditionnelle" : "À vérifier"}
                    </small>
                    <h3>{report.summary}</h3>
                    <p>{report.reasons[0]}</p>
                    {best && best.choice !== c && best.choice.id !== c.id && (
                      <Btn kind="ghost small" onClick={() => patch({ selected: best.choice.id })}>
                        Examiner cette option <ArrowRight />
                      </Btn>
                    )}
                  </div>
                </div>
              </Card>
              <Card title="Les compromis">
                <div className="compareV">
                  <div>
                    <b>Option à explorer</b>
                    <b>Écart final</b>
                    <b>Libre / sem.</b>
                    <b>Découvert¹</b>
                    <b>Cible²</b>
                  </div>
                  {list.map((v, i) => (
                    <button
                      key={v.choice.id}
                      aria-pressed={active === i}
                      onClick={() => patch({ selected: v.choice.id })}
                    >
                      <b>
                        <i style={{ background: palette[i] }} />
                        {v.choice.name}
                        {v.choice.id === report.recommended && <Check />}
                      </b>
                      <span>{impact(v.gain)}</span>
                      <span>{num(v.free)} h</span>
                      <span>{pct(v.risk)}</span>
                      <span>{pct(v.goalChance)}</span>
                    </button>
                  ))}
                </div>
                <p>
                  ¹ Au moins un jour négatif sur la période. ² Solde final de {eur(p.target)} ou plus.
                  Fréquences simulées, sans garantie. Le temps libre concerne les sept prochains jours.
                </p>
              </Card>
              <Card
                title={"Organisation · " + c.name}
                action={
                  <Tag c={o.feasible ? "mint" : "rose"}>
                    {!o.feasible
                      ? "Contrainte non respectée"
                      : o.pareto
                        ? "Compromis non dominé"
                        : "Alternative dominée"}
                  </Tag>
                }
              >
                <p>
                  {num(o.study)} h d’étude réservées · {num(o.free)} h libres · {num(o.shortfall)} h de
                  travail sans créneau
                </p>
                {o.constraints.map((s, i) => (
                  <p key={i} className="error">
                    {s}
                  </p>
                ))}
                {o.slots.length ? (
                  <div className="shiftsV">
                    {o.slots.map((s, i) => (
                      <div key={i}>
                        <small>
                          {fmt(s.date, { weekday: "short", day: "numeric", month: "short" })}
                        </small>
                        <b>
                          {s.start} – {s.end}
                        </b>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty>Aucun nouveau créneau de travail placé.</Empty>
                )}
                <Btn onClick={() => go("Productivité", "Optimisation")}>
                  Ouvrir le planificateur <ArrowRight />
                </Btn>
              </Card>
            </div>
            <div className="stack">
              <Card
                title="Hypothèses"
                icon={<SlidersHorizontal />}
                action={
                  <Btn
                    kind="ghost small"
                    title="Réinitialiser les hypothèses"
                    onClick={() => setDraft(initial)}
                  >
                    <RotateCcw />
                  </Btn>
                }
              >
                <div className="stack assumptionsV">
                  <div className="row">
                    <select
                      aria-label="Scénario à modifier"
                      value={selected}
                      onChange={(e) => patch({ selected: e.target.value })}
                    >
                      {choices.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                    {choices.length < 5 && (
                      <Btn title="Ajouter un scénario" onClick={addChoice}>
                        <Plus />
                      </Btn>
                    )}
                    {active !== 0 && choices.length > 2 && (
                      <Btn
                        title="Retirer ce scénario"
                        onClick={() =>
                          patch({
                            choices: choices.filter((v) => v.id !== selected),
                            selected: choices[0].id,
                          })
                        }
                      >
                        <Trash2 />
                      </Btn>
                    )}
                  </div>
                  {active === 0 ? (
                    <p>
                      La référence conserve les revenus et engagements actuels. Ajoute une option pour
                      simuler un changement.
                    </p>
                  ) : (
                    <>
                      <label>
                        Nom du scénario
                        <input
                          maxLength={70}
                          value={c.name}
                          onChange={(e) => update({ name: e.target.value })}
                          onBlur={() => {
                            if (!c.name.trim()) update({ name: "Option " + active })
                          }}
                        />
                      </label>
                      <label>
                        <span className="spread">
                          Travail ajouté / semaine <b>{num(c.hours)} h</b>
                        </span>
                        <input
                          aria-label="Heures de travail"
                          type="range"
                          min="0"
                          max={Math.max(60, c.hours)}
                          step=".5"
                          value={c.hours}
                          onChange={(e) => changeHours(+e.target.value)}
                        />
                      </label>
                      <div className="twoV">
                        <NumberBox
                          label="Net / heure (€)"
                          value={c.rate}
                          set={(rate) => update({ rate })}
                        />
                        <NumberBox
                          label="Trajet (h / sem.)"
                          value={c.commute}
                          max={168}
                          set={(commute) => update({ commute })}
                        />
                        <NumberBox
                          label="Frais (€ / sem.)"
                          min={-1e7}
                          value={c.weeklyCost}
                          set={(weeklyCost) => update({ weeklyCost })}
                        />
                        <NumberBox
                          label="Achat initial (€)"
                          value={c.purchase}
                          set={(purchase) => update({ purchase })}
                        />
                        <NumberBox
                          label="Frais (€ / mois)"
                          min={-1e7}
                          value={c.monthlyCost}
                          set={(monthlyCost) => update({ monthlyCost })}
                        />
                        <NumberBox
                          label="Revenu (€ / mois)"
                          min={-1e7}
                          value={c.monthlyIncome}
                          set={(monthlyIncome) => update({ monthlyIncome })}
                        />
                      </div>
                      <small>
                        Montants d’exemple à vérifier. Indique uniquement les écarts. Une baisse du loyer
                        se note en frais négatifs. Le salaire horaire est déjà compté.
                      </small>
                      <label>
                        Plages de travail
                        <select
                          value={c.pattern}
                          onChange={(e) => update({ pattern: e.target.value as Choice["pattern"] })}
                        >
                          <option value="flex">Horaires flexibles</option>
                          <option value="evenings">Après 17 h</option>
                          <option value="weekend">Le week-end</option>
                        </select>
                      </label>
                    </>
                  )}
                  <NumberBox
                    label="Étude ou projet (h / sem.)"
                    value={c.study}
                    max={168}
                    set={(study) => update({ study })}
                  />
                  <div className="note">
                    En {months} mois · recettes {impact(o.extraIncome)} et frais {impact(o.extraCost)}{" "}
                    par rapport à la référence.
                  </div>
                </div>
              </Card>
              <Card title="Ce qui compte pour toi">
                <div className="stack assumptionsV">
                  <label>
                    Priorité
                    <select
                      value={p.priority}
                      onChange={(e) =>
                        preferences({ priority: e.target.value as Priorities["priority"] })
                      }
                    >
                      <option value="balance">Équilibre</option>
                      <option value="money">Solde final</option>
                      <option value="time">Temps libre</option>
                    </select>
                  </label>
                  <NumberBox
                    label="Solde cible (€)"
                    value={p.target}
                    min={-1e9}
                    max={1e9}
                    set={(target) => preferences({ target })}
                  />
                  <div className="twoV">
                    <NumberBox
                      label="Libre min. (h)"
                      max={168}
                      value={p.minFree}
                      set={(minFree) => preferences({ minFree })}
                    />
                    <NumberBox
                      label="Risque max. (%)"
                      max={100}
                      value={Math.round(10000 * p.maxRisk) / 100}
                      set={(v) => preferences({ maxRisk: v / 100 })}
                    />
                  </div>
                </div>
              </Card>
              <Card title="Si les coûts changent">
                {o.sensitivity.map((v) => (
                  <div className="spread source" key={v.name}>
                    <span>{v.name}</span>
                    <b>{impact(v.delta)}</b>
                  </div>
                ))}
                <p>Variation du solde médian final, chaque hypothèse modifiée séparément.</p>
              </Card>
            </div>
          </div>
          <details className="card contextV" open={!!report.missing.length}>
            <summary>
              Justification, données et limites <ChevronDown />
            </summary>
            <p>
              Solde de départ {eur(report.cash)} au {fmt(report.start)} · fin le {fmt(report.end)} ·
              graine {report.seed}
            </p>
            {[...report.reasons, ...report.caveats].map((s, i) => (
              <p key={i}>{s}</p>
            ))}
            <p>Ces scénarios comparent des hypothèses. Ils ne démontrent aucun effet causal.</p>
            <div className="row wrap">
              <Btn onClick={() => go("Importer")}>Importer des données</Btn>
              <Btn onClick={() => go("Mémoire")}>Vérifier mes informations</Btn>
            </div>
          </details>
        </>
      )}
      {save && (
        <Modal title="Enregistrer ma décision" close={() => review(false)}>
          <div className="pad stack">
            <label>
              Nom
              <input maxLength={100} value={name} onChange={(e) => type(e.target.value)} />
            </label>
            <p>
              Tu retiens « {c.name} » à {months} mois. {report.summary}
            </p>
            {(!o.feasible || report.missing.length > 0) && (
              <p className="error">
                Certaines hypothèses restent à vérifier. Il s’agit d’un scénario exploratoire.
              </p>
            )}
            <p>
              La trajectoire et ses hypothèses restent disponibles pour le suivi. Aucune opération ni
              réservation ne sera effectuée.
            </p>
            <Btn kind="primary" disabled={!name.trim()} onClick={record}>
              Confirmer mon choix
            </Btn>
          </div>
        </Modal>
      )}
    </>
  )
}
