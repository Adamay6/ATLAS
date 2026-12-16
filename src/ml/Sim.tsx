import { useState } from "react"
import { add, eur, fmt, hm, num, profile, today } from "../core"
import { Btn, Card, Tag, Item, Stats, Tabs, useApp } from "../ui"
import { Scale, Plot, Histogram, Offline, Value, pct, useCompute } from "./Common"
import { week } from "./week"
import { ledger, signature } from "./data"
type Scenario = {
  hours: number
  rate: number
  travel: number
  food: number
  purchase: number
  delay: number
  lost: number
  study: number
  exam: number
  variable: boolean
}
type Result = {
  balance: number[]
  saving: number[]
  study: number[]
  free: number[]
  delay: number | null
  negative: number
  hist: number[]
  edges: number[]
  fan: number[][]
  sensitivity: Record<string, number>
}
type Report = { ms: number; results: Result[]; empirical: boolean }
type Allocation = {
  work: number
  study: number
  free: number
  revenue: number
  risk: number
  delay: number
  budget: number
}
type Front = { ms: number; front: Allocation[]; cells: number[]; n: number }
const inputs: [Exclude<keyof Scenario, "variable">, string, number][] = [
  ["hours", "Travail · h/semaine", 84],
  ["rate", "Taux net · €/h", 999],
  ["travel", "Trajet · h/semaine", 50],
  ["food", "Repas · €/jour", 999],
  ["purchase", "Achat immédiat · €", 1e6],
  ["delay", "Paie après J30 · %", 100],
  ["lost", "Service annulé · %", 100],
  ["exam", "Réduction semaines 3 et 4 · %", 100],
  ["study", "Études et tâches · h/semaine", 168],
]
const names = ["A", "B", "C", "D", "E"]
function Results({ v, index, set }: { v: Report; index: number; set: (i: number) => void }) {
  const r = v.results[index]
  const total = r.hist.reduce((s, n) => s + n, 0)
  let acc = 0
  return (
    <>
      <Card title="Comparaison à 30 jours" action={<Tag c="mint">{num(v.ms)} ms</Tag>}>
        <div className="lab-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Choix",
                  "P10",
                  "P25",
                  "Médiane",
                  "P75",
                  "P90",
                  "Sous 0 €",
                  "Épargne",
                  "Études",
                  "Libre",
                  "Surcharge",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {v.results.map((a, i) => (
                <tr key={i} data-primary={index === i} onClick={() => set(i)}>
                  <td>
                    <button>{names[i]}</button>
                  </td>
                  {a.balance.map((x, j) => (
                    <td key={j}>{eur(x)}</td>
                  ))}
                  <td>{pct(a.negative)}</td>
                  <td>{eur(a.saving[2])}</td>
                  <td>{num(a.study[2])} h</td>
                  <td>{num(a.free[2])} h</td>
                  <td>{pct(a.delay)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Sélectionne une ligne pour le détail. Les percentiles décrivent le solde final. Le risque de
          découvert porte sur au moins un jour du mois. La surcharge mesure les semaines où les tâches à
          rendre dépassent le temps réservé, sans modéliser chaque date limite.
        </p>
      </Card>
      <div className="grid2">
        <div className="stack">
          <Card title={"Éventail du solde · " + names[index]}>
            <Plot
              zero
              dots={r.fan[2].map((x, i) => ({
                name: "J" + (i + 1),
                value: x,
                lo: r.fan[0][i],
                hi: r.fan[4][i],
              }))}
              legend="Médiane · P10 à P90"
            />
          </Card>
          <Card title="Sensibilité du solde moyen">
            <Scale rows={Object.entries(r.sensitivity).map(([k, x]) => [k, x, eur(x)])} />
            <p>Une seule hypothèse varie à la fois, à tirages identiques.</p>
          </Card>
        </div>
        <div className="stack">
          <Card title="Distribution du solde final">
            <Histogram counts={r.hist} edges={r.edges} />
          </Card>
          <Card title="Répartition cumulée">
            <Plot
              legend="Part des tirages sous le seuil"
              unit="%"
              dots={r.hist.map((n, i) => ({
                name: num(r.edges[i + 1], 0) + " €",
                value: ((acc += n) * 100) / total,
              }))}
            />
          </Card>
        </div>
      </div>
      <Card title="Hypothèses du calcul">
        <p>
          Les jours sont tirés par blocs de sept, alignés sur le calendrier. Les catégories, achats
          atypiques et revenus variables d’un même jour restent liés. Les repas sont ajustés à la moyenne
          visée. Les paiements saisis sont conservés.
        </p>
        <p>
          Quatre services hebdomadaires, paie à J28 ou après J30. Une annulation fait perdre à la fois le
          revenu et la disponibilité du créneau. Le temps libre et les études concernent la première
          semaine.{" "}
          {v.empirical
            ? "La charge utilise les ratios observés sur les tâches terminées."
            : "Sans 10 tâches terminées, les durées déclarées restent fixes."}
        </p>
      </Card>
    </>
  )
}
function Tradeoffs({ v }: { v: Front }) {
  const [idx, select] = useState(0),
    [ref, compare] = useState(0)
  const a = v.front[idx],
    b = v.front[ref]
  const x = (p: Allocation) => 48 + p.work * 23,
    y = (p: Allocation) => 296 - p.study * 7.2
  const contributions = [
    ["Travail", a.work, b.work, " h"],
    ["Revenu", a.revenue, b.revenue, " €"],
    ["Études", a.study, b.study, " h"],
    ["Libre", a.free, b.free, " h"],
    ["Risque", a.risk * 100, b.risk * 100, " points"],
    ["Déficit", a.delay, b.delay, " min"],
  ] as const
  return (
    <>
      <Card
        title="Front de Pareto"
        action={
          <Tag c="iris">
            {v.front.length} / {v.n} solutions
          </Tag>
        }
      >
        <p>
          Axe horizontal · heures de travail. Axe vertical · heures d’étude. Chaque point représente une
          semaine possible. La couleur signale le risque de découvert simulé.
        </p>
        <div className="grid2">
          <div>
            <svg className="lab-front" viewBox="0 0 640 342" aria-label="Organisations hebdomadaires">
              {[0, 6, 12, 18, 24, 30, 36].map((n) => (
                <g key={n}>
                  <line x1="44" x2="610" y1={296 - n * 7.2} y2={296 - n * 7.2} stroke="var(--line)" />
                  <text x="12" y={301 - 7.2 * n}>
                    {n}
                  </text>
                  {n <= 24 && (
                    <text x={48 + n * 23} y="329" textAnchor="middle">
                      {n} h
                    </text>
                  )}
                </g>
              ))}
              {v.front.map((p, i) => (
                <circle
                  key={i}
                  cx={x(p)}
                  cy={y(p)}
                  tabIndex={0}
                  role="button"
                  aria-label={p.work + " h de travail, " + p.study + " h d’étude"}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") select(i)
                  }}
                  onClick={() => select(i)}
                  r={idx === i ? 7 : 4.7}
                  stroke={i === ref ? "var(--txt)" : "none"}
                  strokeWidth={2}
                  fill={idx === i ? "var(--lime)" : p.risk > 0.1 ? "var(--rose)" : "var(--iris)"}
                >
                  <title>
                    {p.work} h travaillées · {p.study} h d’étude · {p.free} h libres · {pct(p.risk)}
                  </title>
                </circle>
              ))}
            </svg>
            <div className="row wrap">
              <Tag c="iris">Risque ≤ 10 %</Tag>
              <Tag c="rose">Risque &gt; 10 %</Tag>
              <Tag c="lime">Sélection</Tag>
            </div>
          </div>
          <div>
            <div className="lab-score">{eur(a.revenue)} / sem.</div>
            <p>
              Solde médian à J30 · {eur(a.budget)} · risque {pct(a.risk)}
            </p>
            <p>
              Écarts par rapport à {b.work} h de travail et {b.study} h d’étude
            </p>
            {contributions.map(([name, value, old, u]) => (
              <Item
                key={name}
                title={name + " · " + num(value) + u}
                side={(value - old > 0 ? "+" : "") + num(value - old) + u}
              />
            ))}
            <Btn onClick={() => compare(idx)}>Prendre cette semaine comme référence</Btn>
          </div>
        </div>
      </Card>
      <Card title="Créneaux de la semaine" action={<Tag>{num(v.ms)} ms</Tag>}>
        <Stats
          items={[
            ["Travail", a.work + " h"],
            ["Études", a.study + " h"],
            ["Créneaux libres", a.free + " h"],
            ["Déficit aux échéances", a.delay + " min"],
          ]}
        />
        <p>
          Le calcul compare études en premier et travail en premier. À objectifs égaux, il affiche les
          études en premier. Les activités existantes, le sport et les pauses sont retirés des
          disponibilités. Le déficit mesure la charge cumulée qui dépasse le temps d’étude aux dates
          limites. Ces réserves horaires ne remplacent pas un ordonnancement par tâche.
        </p>
        {v.cells.map((z, i) =>
          i < a.study + a.work ? (
            <Item
              key={z}
              title={fmt(add(today(), Math.floor(z / 1440))) + " · " + hm(z % 1440)}
              side={
                <Tag c={i < a.study ? "iris" : "mint"}>{i < a.study ? "Études" : "Travail"} · 1 h</Tag>
              }
            />
          ) : null,
        )}
      </Card>
    </>
  )
}
export function Simulations({ pareto }: { pareto: boolean }) {
  const { d, engine } = useApp(),
    { busy, run, notice } = useCompute()
  const initial: Scenario = {
    hours: 4,
    rate: 12,
    travel: 0,
    food: profile(d).food,
    purchase: 0,
    delay: 0,
    lost: 0,
    study: 12,
    exam: 0,
    variable: false,
  }
  const [scenarios, change] = useState<Scenario[]>(
    pareto ? [initial] : [initial, { ...initial, hours: 6, rate: 14 }],
  )
  const [idx, set] = useState(0),
    [n, size] = useState(10000),
    [seed, reseed] = useState(2741)
  const [out, result] = useState<{ key: string; report?: Report; front?: Front }>()
  const q = scenarios[idx],
    payload = {
      scenarios,
      n,
      seed,
      week: week(d),
      ledger: ledger(d),
      obs: d.lab?.consent ? d.lab.obs || [] : [],
    }
  const key = signature(payload)
  function patch(v: Partial<Scenario>) {
    change(scenarios.map((x, i) => (idx === i ? { ...x, ...v } : x)))
  }
  return (
    <>
      {!engine.online && <Offline />}
      <Card
        title={pareto ? "Explorer mes compromis" : "Scénarios conditionnels"}
        cls="lab-hero"
        action={<Tag c="mint">Calcul local</Tag>}
      >
        {!pareto && (
          <div className="spread wrap">
            <Tabs
              items={names.slice(0, scenarios.length)}
              value={names[idx]}
              set={(k) => set(names.indexOf(k))}
            />
            <div className="row wrap">
              <Btn
                disabled={scenarios.length >= 5}
                onClick={() => {
                  change([...scenarios, { ...q }])
                  set(scenarios.length)
                }}
              >
                Dupliquer
              </Btn>
              <Btn
                disabled={scenarios.length === 1}
                onClick={() => {
                  change(scenarios.filter((_, i) => idx !== i))
                  set(0)
                }}
              >
                Retirer
              </Btn>
            </div>
          </div>
        )}
        <p>
          {pareto
            ? "Exploration par pas de 2 h, de 0 à 24 h de travail et jusqu’à 36 h d’étude. Le travail est flexible, sans trajet, avec paie à J28 sauf retard. Les créneaux libres sont comptés en heures entières."
            : "Modifie un choix, puis simule toutes les propositions avec les mêmes tirages. Les valeurs sont des hypothèses modifiables. Utilise « Et si… » pour vérifier un service à horaire fixe."}
        </p>
        <div className="lab-form">
          {inputs
            .filter(([k]) => !pareto || ["rate", "food", "purchase", "delay"].includes(k))
            .map(([k, label, max]) => (
              <Value
                key={k}
                label={label}
                value={q[k]}
                max={max}
                step={0.01}
                set={(v) => patch({ [k]: v })}
              />
            ))}
          <Value label="Tirages" value={n} set={size} min={100} max={50000} step={100} />
          <Value label="Graine aléatoire" value={seed} set={reseed} max={2147483647} />
        </div>
        <label className="lab-check">
          <input
            type="checkbox"
            checked={q.variable}
            onChange={(e) => patch({ variable: e.target.checked })}
          />
          Répéter aussi les revenus irréguliers observés, si distincts des versements futurs
        </label>
        <Btn
          kind="primary"
          disabled={!engine.online || busy}
          onClick={() =>
            pareto
              ? run<Front>("pareto", payload, (front) => result({ key, front }))
              : run<Report>("simulate", payload, (report) => result({ key, report }))
          }
        >
          {pareto ? "Calculer le front" : "Simuler les scénarios"}
        </Btn>
        {notice}
      </Card>
      {out?.key === key && out.report && <Results v={out.report} index={idx} set={set} />}
      {out?.key === key && out.front && <Tradeoffs key={key} v={out.front} />}
    </>
  )
}
