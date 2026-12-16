import { useState } from "react"
import { Download, History, Play } from "lucide-react"
import { Card, Tag, Btn, Title, Tabs, Stats, Item, Open, useApp } from "../ui"
import { add, eur, fmt, num, today, all, desc, gap, sum } from "../core"
import { finances, anomaly } from "../money"
import { saveFile } from "../io"
import { cats, ledger, signature } from "./data"
import type { Report, Run, Model } from "./data"
import { Offline, Scale, Histogram, pct, Plot, Expert, useCompute } from "./Common"
import { Habits } from "./Planner"

const models: Record<string, string> = {
  V1: "Budget repas et moyenne des autres dépenses variables sur 90 jours, dès 6 achats sur 14 jours.",
  Saisonnier: "Répétition des 7 derniers jours, par catégorie.",
  Ridge:
    "Régression linéaire standardisée, α = 15. Importance par valeur absolue du coefficient standardisé.",
  Boosting:
    "Gradient boosting, 28 arbres de profondeur 2, pas 0,09, 10 lignes par feuille au minimum. Importance par réduction d’impureté.",
}
const labels = ["7 jours", "30 jours", "90 jours"]
function ModelView({ m, report }: { m: Model; report: Report }) {
  const { d } = useApp()
  const [compare, select] = useState(m.best)
  const key = m.scores[compare] ? compare : m.best
  const score = m.scores[key],
    pts = score.points,
    errors = pts.map((p) => p.estimate - p.actual)
  const low = Math.min(0, ...errors),
    high = Math.max(1, ...errors)
  const edges = Array.from({ length: 9 }, (_, i) => low + ((high - low) * i) / 8)
  const counts = edges
    .slice(1)
    .map((_, i) => errors.filter((v) => v >= edges[i] && (i === 7 || v < edges[i + 1])).length)
  const imp = m.state.importance
  return (
    <>
      <Card
        title="Comparaison chronologique"
        action={
          <Tag c="iris">
            {m.best} · niveau {m.level}
          </Tag>
        }
      >
        {m.eligible ? (
          <>
            <p>
              Modèle choisi sur la validation. Le test final sert uniquement à évaluer cette décision.
              Les montants portent sur les dépenses variables cumulées.{" "}
              {m.scores[m.best].test!.mae > m.scores.V1.test!.mae && (
                <b>
                  Sur les quatre dates de test, la V1 a une erreur plus faible que {m.best}. Vérifie
                  aussi sa projection dans Finances.
                </b>
              )}
            </p>
            <div className="lab-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Modèle</th>
                    <th>MAE validation</th>
                    <th>MAE test</th>
                    <th>RMSE test</th>
                    <th>WAPE test</th>
                    <th>Couverture test</th>
                    <th>Calcul</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(m.scores).map(([name, s]) => (
                    <tr key={name} data-primary={name === m.best}>
                      <td>
                        <button onClick={() => select(name)}>{name}</button>
                      </td>
                      <td>{eur(s.validation!.mae)}</td>
                      <td>{eur(s.test!.mae)}</td>
                      <td>{eur(s.test!.rmse)}</td>
                      <td>{pct(s.test!.wape)}</td>
                      <td>
                        {pct(s.test!.coverage)} · n = {s.test!.intervalN}
                      </td>
                      <td>{num(s.trainMs + s.inferMs, 2)} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Tabs items={Object.keys(m.scores)} value={key} set={select} />
            <p>
              {models[key]} {score.validation!.n} origines de validation · {score.test!.n} de test. Les
              fenêtres longues se chevauchent.
            </p>
            <Plot
              dots={pts.map((p) => ({
                name: fmt(p.date),
                value: p.estimate,
                actual: p.actual,
                lo: p.low,
                hi: p.high,
                extra: p.split,
              }))}
              legend={key + " · " + m.h + " j"}
            />
            {d.lab?.expert && (
              <p>
                Validation · RMSE {eur(score.validation!.rmse)}, WAPE {pct(score.validation!.wape)},
                couverture {pct(score.validation!.coverage)} sur {score.validation!.intervalN}{" "}
                intervalles. Temps cumulé d’ajustement {num(score.trainMs, 3)} ms, inférence{" "}
                {num(score.inferMs, 3)} ms.
              </p>
            )}
          </>
        ) : (
          <p>
            Historique insuffisant pour tester cet horizon. Il faut au moins{" "}
            {Math.max(56, 50 + m.h) + 2 * m.h + 7 * Math.min(m.h, 14)} jours et 28 jours actifs avant la
            première origine de validation. La règle prudente reste disponible.
          </p>
        )}
      </Card>
      {d.lab?.expert && (
        <div className="grid2">
          <div className="stack">
            {pts.length > 0 && (
              <Card title="Résidus · estimation moins observation">
                <Histogram edges={edges} counts={counts} />
                <Plot
                  dots={pts.map((p, i) => ({ name: fmt(p.date), value: errors[i] }))}
                  zero
                  legend="Erreur signée"
                />
              </Card>
            )}
          </div>
          <Card title={"Modèle actif · " + m.best}>
            <p>{models[m.best]}</p>
            <p>
              {report.version} · seed {report.seed} · {m.rows}{" "}
              {imp ? "lignes catégorie × origine" : "jours consultés"} · ajustement {num(m.trainMs, 3)}{" "}
              ms · inférence {num(m.inferMs, 3)} ms.
            </p>
            {imp ? (
              <>
                <Scale
                  rows={imp
                    .map((v, i): [string, number, string] => [report.features[i], v, num(v, 3)])
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 12)}
                />
                <p>
                  Importance globale indicative. Les variables corrélées peuvent se partager l’effet.
                </p>
              </>
            ) : (
              <p>Cette règle ne possède pas de coefficients appris.</p>
            )}
            <details className="lab-info">
              <summary>Variables des modèles candidats</summary>
              {report.features.join(" · ")}
            </details>
          </Card>
        </div>
      )}
    </>
  )
}
function Signals({ report }: { report?: Report }) {
  const { d, patchLab } = useApp(),
    normal = d.lab?.normal || [],
    f = finances(d)
  const rows = all(d, "tx")
    .filter((x) => x.type === "Dépense" && x.date <= today())
    .sort(desc)
  const flags = rows.filter((r) => !normal.includes(r.id) && anomaly(r, f.tx))
  const subscriptions = rows
    .filter((r) => r.cat === "Abonnement")
    .map((r, i, a) => {
      const prev = a
        .slice(i + 1)
        .find((x) => x.date < r.date && x.title.toLowerCase() === r.title.toLowerCase())
      return prev && prev.amount < r.amount && !normal.includes(r.id) ? { r, prev } : null
    })
  const unusual =
    report?.unusual.filter((s) => !normal.includes("day-" + add(report.start, s.day))) || []
  const ignore = (id: string) => (
    <Btn kind="small" onClick={() => patchLab({ normal: [...normal, id] })}>
      C’est normal
    </Btn>
  )
  return (
    <div className="grid2">
      <Card title="Dérive sur les 30 derniers jours">
        {report?.drift.map((s) => (
          <Item
            key={s.cat}
            title={cats[s.cat]}
            sub={eur(s.old) + " les 30 jours précédents"}
            side={eur(s.new)}
          />
        ))}
        {!report?.drift.length && (
          <p>
            Pas de hausse significative disponible. Le contrôle compare deux mois glissants dès 60 jours.
          </p>
        )}
        <h3>Abonnements</h3>
        {subscriptions.filter(Boolean).length ? (
          subscriptions.map(
            (s) =>
              s && (
                <Item
                  key={s.r.id}
                  r={s.r}
                  sub={fmt(s.r.date) + " · " + eur(s.prev.amount) + " → " + eur(s.r.amount)}
                >
                  {ignore(s.r.id)}
                </Item>
              ),
          )
        ) : (
          <p>Aucune hausse repérée entre paiements de même nom.</p>
        )}
        {d.mode === "demo" && d.lab?.annotations && (
          <details className="lab-info">
            <summary>Événements injectés dans la démo</summary>
            {d.lab.annotations.map((a) => (
              <p key={a.date}>
                {a.date} · {a.reason}
              </p>
            ))}
          </details>
        )}
      </Card>
      <Card title="Signaux à vérifier">
        <p>
          Écarts à la médiane de la catégorie, puis journées atypiques détectées par Isolation Forest sur
          les 30 derniers jours.
        </p>
        {flags.slice(0, 6).map((r) => (
          <Item key={r.id} r={r} sub={fmt(r.date) + " · " + eur(r.amount)}>
            {ignore(r.id)}
          </Item>
        ))}
        {unusual.slice(0, 6).map((r) => (
          <Item
            key={r.day}
            title={fmt(add(report!.start, r.day))}
            sub={"Score d’isolement " + num(r.score, 3)}
          >
            {ignore("day-" + add(report!.start, r.day))}
          </Item>
        ))}
        {!flags.length && !unusual.length && <p>Aucun signal en attente.</p>}
        {normal.length > 0 && (
          <Btn onClick={() => patchLab({ normal: [] })}>
            Réafficher les {normal.length} signaux masqués
          </Btn>
        )}
      </Card>
    </div>
  )
}
function LiveHistory({ runs, index }: { runs: Run[]; index: number }) {
  const { d } = useApp()
  const f = finances(d)
  const mature = runs
    .map((run) => {
      const m = run.data.models[index],
        asOf = add(run.data.start, run.data.days - 1),
        date = add(asOf, m.h)
      if (gap(date, today()) < 0) return null
      const actual = sum(
        f.tx.filter((t) => t.type === "Dépense" && t.date > asOf && t.date <= date),
        (t) => t.amount,
      )
      return { name: fmt(date), value: m.amount, actual, extra: "Écart " + eur(m.amount - actual) }
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .reverse()
  return (
    <details className="lab-info" open={mature.length > 0}>
      <summary>Suivi des prévisions arrivées à échéance · {mature.length}</summary>
      {mature.length ? (
        <Plot dots={mature} />
      ) : (
        <p>
          La comparaison des dépenses totales apparaîtra après la fin de chaque horizon, selon les
          mouvements saisis. Les changements de récurrences peuvent réviser l’historique.
        </p>
      )}
    </details>
  )
}
function Summary({ m }: { m: Model }) {
  return (
    <Card title={"Dans " + m.h + " jours"} cls="lab-hero" action={<Tag c="lime">{m.best}</Tag>}>
      <div className="lab-score">{eur(m.balance)}</div>
      <p>
        {m.low == null
          ? "Dispersion non estimable"
          : eur(m.low) + " à " + eur(m.high!) + " · bande empirique"}{" "}
        · solde négatif à terme {pct(m.risk)}
      </p>
      <Stats
        items={[
          ["Dépenses", eur(m.amount), "dont " + eur(m.certain) + " connues"],
          ["Entrées prévues", eur(m.income)],
          ["Épargne nette", eur(m.saving)],
          ["Écart repas", eur(m.foodOver), m.foodOver > 0 ? "dépassement" : "dans le budget"],
        ]}
      />
      <details className="lab-info">
        <summary>Dépenses par catégorie</summary>
        <Scale
          rows={m.categories
            .map((x, i): [string, number, string] => [cats[i], x, eur(x)])
            .filter((r) => r[1] > 0)}
        />
      </details>
    </Card>
  )
}
export function Forecasts({ lab = false }: { lab?: boolean }) {
  const { d, engine, patchLab } = useApp(),
    runs = d.lab?.runs || [],
    current = runs[0],
    payload = ledger(d),
    sig = signature(payload)
  const [h, horizon] = useState(labels[1]),
    { busy, run, notice } = useCompute()
  const idx = labels.indexOf(h),
    m = current?.data.models[idx]
  const fresh = current?.signature === sig
  const active = payload.daily.filter((row) => row.slice(0, cats.length).some((v) => v > 0)).length
  function train(old?: Run) {
    const input = old ? { ...payload, models: old.data.models } : payload
    run<Report>(old ? "predict" : "train", input, (data) => {
      const r: Run = {
        data,
        at: new Date().toISOString(),
        id: crypto.randomUUID(),
        signature: sig,
        source: old?.id,
      }
      patchLab({ runs: [r, ...runs].slice(0, 8) })
    })
  }
  return (
    <>
      {!engine.online && <Offline />}
      <Card
        title={lab ? "Registre financier" : "Prévision personnalisée"}
        action={
          lab ? (
            <Tag c={d.mode === "demo" ? "iris" : "mint"}>
              {d.mode === "demo" ? "Données synthétiques" : "Données personnelles"}
            </Tag>
          ) : (
            <Open to="ML Lab" label="ML Lab" />
          )
        }
      >
        <div className="spread wrap">
          <div>
            <b>
              {payload.daily.length} jours · {active} actifs
            </b>
            <p>
              {payload.start} – {today()} ·{" "}
              {active < 28
                ? "Complète ton historique pour débloquer la validation."
                : "Seuils et stabilité vérifiés séparément par horizon."}
            </p>
          </div>
          <Btn kind="primary" disabled={!engine.online || busy} onClick={() => train()}>
            <Play />
            {current ? "Réentraîner" : "Entraîner et comparer"}
          </Btn>
        </div>
        {notice}
        {current && (
          <p>
            Version {current.id.slice(0, 8)} · {new Date(current.at).toLocaleString("fr-FR")}
            {current.source ? " · paramètres repris de " + current.source.slice(0, 8) : ""} ·{" "}
            {fresh ? "données à jour" : "archive, données modifiées depuis le calcul"}
          </p>
        )}
        {!current && (
          <p>
            Les calculs sont manuels. Les versions restent dans cet espace sur ce PC. Les jours sans
            saisie sont assimilés à zéro. Une période manquante peut fausser les résultats.
          </p>
        )}
      </Card>
      {current && m && (
        <>
          <Tabs items={labels} value={h} set={horizon} />
          {fresh && (
            <>
              <Summary m={m} />
              <Card title="Trajectoire du solde">
                <Plot
                  zero
                  dots={[
                    { name: "Actuel", value: payload.cash, lo: payload.cash, hi: payload.cash },
                    ...current.data.models.map((x) => ({
                      name: "J + " + x.h,
                      value: x.balance,
                      lo: x.low,
                      hi: x.high,
                    })),
                  ]}
                  legend="Solde projeté"
                />
                <p>
                  Les traits relient les horizons évalués. Seuil rouge à 0 €. La bande utilise le
                  quantile empirique à 80 % des erreurs absolues déjà observées. Sa couverture réelle
                  varie. Le risque à terme utilise la fréquence des erreurs passées qui épuiseraient le
                  solde prévu.
                </p>
              </Card>
            </>
          )}
          <Card title="Suivi après entraînement">
            <LiveHistory runs={runs} index={idx} />
          </Card>
          <ModelView key={current.id + h} m={m} report={current.data} />
        </>
      )}
      <Signals report={fresh ? current?.data : undefined} />
      {lab && current && (
        <Card
          title="Historique local"
          icon={<History />}
          action={
            <Btn
              onClick={() =>
                saveFile(
                  "atlas-evaluation-" + d.mode + ".json",
                  JSON.stringify(runs, (_, v) => v, 2),
                )
              }
            >
              <Download />
              Exporter le rapport
            </Btn>
          }
        >
          <p>
            Huit calculs au maximum. Reprendre une version applique ses paramètres aux données actuelles.
            Les mesures historiques restent celles de l’entraînement initial.
          </p>
          {runs.map((r, i) => {
            const a = r.data.models[idx]
            return (
              <Item
                key={r.id}
                title={r.id.slice(0, 8) + " · " + a.best + " · " + h}
                sub={
                  new Date(r.at).toLocaleString("fr-FR") +
                  " · MAE test " +
                  (a.scores[a.best].test ? eur(a.scores[a.best].test!.mae) : "indisponible")
                }
              >
                {i === 0 ? (
                  <Tag c="mint">Active</Tag>
                ) : (
                  <Btn
                    kind="small"
                    disabled={
                      busy ||
                      !engine.online ||
                      payload.daily.length < r.data.days ||
                      payload.start !== r.data.start
                    }
                    onClick={() => train(r)}
                  >
                    Reprendre
                  </Btn>
                )}
              </Item>
            )
          })}
          <Btn
            onClick={() => {
              if (
                confirm(
                  "Effacer les versions financières de cet espace ? Les transactions seront conservées.",
                )
              )
                patchLab({ runs: [] })
            }}
          >
            Réinitialiser les modèles financiers
          </Btn>
        </Card>
      )}
    </>
  )
}
export function LabPage() {
  const { d, engine, tab } = useApp()
  return (
    <>
      <Title
        text="ML Lab"
        hint={
          "ATLAS 2.0  ·  " +
          (engine.online ? "Intelligence locale · CPU" : "Standard") +
          "  ·  " +
          (d.mode === "demo" ? "Démonstration" : "Personnel")
        }
      >
        <Expert />
      </Title>
      <Tabs items={["Prévisions", "Comportement", "Moteurs"]} />
      {tab === "Comportement" ? (
        <Habits />
      ) : tab === "Moteurs" ? (
        <div className="grid2">
          <Card title="Langage · local">
            <p>
              Modèles disponibles · {engine.encoders.join(", ") || "aucun"}. MiniLM est prioritaire pour
              la similarité. Les exigences utilisent un lexique bilingue et des règles contextuelles.
            </p>
            <p>
              Les encodeurs sont préentraînés et figés. Le test annoté des règles et la comparaison des
              encodeurs sont détaillés dans BENCHMARKS.md.
            </p>
            <Open to="Carrière" tab="Analyser une offre" label="Comparer une offre" />
          </Card>
          <Card title="Optimisation et simulation">
            <p>
              CP-SAT utilise les contraintes du calendrier. Les trajectoires financières
              rééchantillonnent des semaines entières. Ces calculs ne créent aucun modèle persistant.
            </p>
            <Open to="Productivité" tab="Optimisation" label="Planifier" />
            <Open to="Intelligence" tab="Monte-Carlo" label="Simuler" />
          </Card>
          <Card title="Isolation Forest">
            <p>
              60 arbres, seed 2741. Les 30 derniers jours sont mis à l’écart. Il faut 120 jours et 60
              montants journaliers positifs par catégorie cumulés avant la période évaluée. Un score
              négatif déclenche une vérification.
            </p>
          </Card>
          <Card title="Progression">
            <p>
              0 · Règles à froid. 1 · Historique descriptif. 2 · Modèles simples admissibles. 3 · Modèle
              avancé retenu après validation. Chaque horizon est évalué séparément.
            </p>
            <p>
              Les résultats synthétiques illustrent le fonctionnement. Ils ne mesurent pas la précision
              sur tes données.
            </p>
          </Card>
        </div>
      ) : (
        <Forecasts lab />
      )}
    </>
  )
}
