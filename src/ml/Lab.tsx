import { useState } from "react"
import { Download, History, Play } from "lucide-react"
import { Card, Tag, Btn, Title, Tabs, Stats, Item, Open, useApp } from "../ui"
import { add, eur, fmt, num, today, all, desc, gap, sum } from "../core"
import { finances, anomaly } from "../money"
import { saveFile } from "../io"
import { cats, ledger, signature } from "./data"
import type { Report, Run, Model, Score, Diagnostics } from "./data"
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

function Dataset({ payload }: { payload: ReturnType<typeof ledger> }) {
  const { daily, start, categories } = payload
  const [category, select] = useState(-1)
  const [page, change] = useState(0)
  const k = categories.length
  const size = 14
  const pageCount = Math.ceil(daily.length / size)
  const at = Math.min(page, pageCount - 1)
  const end = daily.length - at * size
  const from = Math.max(0, end - size)
  const values = daily.map((row, i) => {
    const total = (offset: number) =>
      category < 0 ? sum(row.slice(offset, offset + k), (v) => v) : row[offset + category]
    return {
      date: add(start, i),
      amount: total(0),
      count: total(k),
      fixed: row[2 * k],
      income: row[2 * k + 1],
    }
  })
  const active = values.filter((v) => v.count > 0).length
  return (
    <Card title="Jeu de données actuel" action={<Tag c="iris">{num(k, 0)} catégories</Tag>}>
      <details className="lab-info">
        <summary>Explorer les montants quotidiens et la fréquence des achats</summary>
        <p>
          Les jours sans saisie valent zéro et peuvent fausser les mesures. Les montants fixes et
          revenus, toutes catégories confondues, décrivent le contexte. Les virements internes sont
          exclus.
        </p>
        <div className="lab-form">
          <label>
            Catégorie des dépenses variables
            <select value={category} onChange={(event) => select(Number(event.target.value))}>
              <option value={-1}>Toutes les catégories</option>
              {categories.map((name, i) => (
                <option value={i} key={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Stats
          items={[
            ["Jours actifs", active + " / " + daily.length],
            [
              "Achats",
              num(
                sum(values, (v) => v.count),
                0,
              ),
            ],
            ["Dépenses variables", eur(sum(values, (v) => v.amount))],
            ["Moyenne quotidienne", eur(sum(values, (v) => v.amount) / daily.length)],
          ]}
        />
        <div className="spread wrap">
          <Btn kind="small" disabled={at + 1 === pageCount} onClick={() => change(at + 1)}>
            Plus anciens
          </Btn>
          <span aria-live="polite">
            Jours {from + 1} à {end} sur {daily.length}
          </span>
          <Btn kind="small" disabled={!at} onClick={() => change(at - 1)}>
            Plus récents
          </Btn>
        </div>
        <div className="lab-scroll" tabIndex={0} role="region" aria-label="Journal agrégé par jour">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Variables</th>
                <th>Achats</th>
                <th>Débits fixes</th>
                <th>Revenus</th>
              </tr>
            </thead>
            <tbody>
              {values.slice(from, end).map((v) => (
                <tr key={v.date}>
                  <th scope="row">{v.date}</th>
                  <td>{eur(v.amount)}</td>
                  <td>{v.count}</td>
                  <td>{eur(v.fixed)}</td>
                  <td>{eur(v.income)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Card>
  )
}

function Learning({ data, start }: { data: Diagnostics; start: string }) {
  const complete = data.curve[data.curve.length - 1]
  return (
    <div className="grid2">
      <Card title="Courbe d’apprentissage · Ridge">
        <p>
          Erreur absolue moyenne en euros pour quatre tailles d’apprentissage. Chaque point reprend les
          origines les plus récentes avant le {fmt(add(start, data.cutoff))}. Les {data.n} dates de
          validation restent identiques.
        </p>
        <Plot
          zero
          legend="MAE validation"
          real="MAE apprentissage"
          dots={data.curve.map((v) => ({
            name: String(v.origins),
            value: v.validation,
            actual: v.train,
            extra: " · origines",
          }))}
        />
        <details className="lab-info">
          <summary>Lire les valeurs de la courbe</summary>
          <div
            className="lab-scroll"
            tabIndex={0}
            role="region"
            aria-label="Erreurs selon la taille de l’apprentissage"
          >
            <table>
              <thead>
                <tr>
                  <th>Origines</th>
                  <th>Apprentissage</th>
                  <th>Validation</th>
                </tr>
              </thead>
              <tbody>
                {data.curve.map((v) => (
                  <tr key={v.origins}>
                    <th scope="row">{v.origins}</th>
                    <td>{eur(v.train)}</td>
                    <td>{eur(v.validation)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Card>
      <Card title="Ablation · Ridge">
        <p>
          MAE de validation avec toutes les variables et {complete.origins} origines d’apprentissage,{" "}
          <b>{eur(complete.validation)}</b>. Chaque ligne réentraîne Ridge en retirant un groupe. Un
          écart positif indique une dégradation.
        </p>
        <div
          className="lab-scroll"
          tabIndex={0}
          role="region"
          aria-label="Ablation par groupe de variables"
        >
          <table>
            <thead>
              <tr>
                <th>Groupe retiré</th>
                <th>MAE</th>
                <th>Écart</th>
              </tr>
            </thead>
            <tbody>
              {data.ablation.map((v) => (
                <tr key={v.name}>
                  <th scope="row">{v.name}</th>
                  <td>{eur(v.mae)}</td>
                  <td>
                    {v.delta > 0 ? "+" : ""}
                    {eur(v.delta)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Ces deux diagnostics utilisent une coupure fixe avant validation. La comparaison principale
          réajuste les modèles à chaque date. Seule cette comparaison sert à choisir le modèle.
        </p>
      </Card>
    </div>
  )
}

function Segments({ score, name }: { score: Score; name: string }) {
  const segments = score.segments
  if (!segments) return null
  return (
    <Card title={"Erreurs par catégorie · " + name}>
      <p>
        Le biais moyen mesure l’estimation moins l’observation. Une valeur positive indique une
        surestimation. Les erreurs des différentes catégories peuvent se compenser dans le total.
      </p>
      <div className="lab-scroll" tabIndex={0} role="region" aria-label="Comparaison des segments">
        <table>
          <thead>
            <tr>
              <th>Catégorie</th>
              <th>MAE validation</th>
              <th>MAE test</th>
              <th>Biais test</th>
              <th>Dates test</th>
            </tr>
          </thead>
          <tbody>
            {segments.test.map((s, i) => (
              <tr key={cats[i]}>
                <th scope="row">{cats[i]}</th>
                <td>{eur(segments.validation[i].mae)}</td>
                <td>{eur(s.mae)}</td>
                <td>
                  {s.bias > 0 ? "+" : ""}
                  {eur(s.bias)}
                </td>
                <td>{s.n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="lab-info">
        <summary>Vérifier les prédictions, écarts et intervalles par date</summary>
        <div
          className="lab-scroll"
          tabIndex={0}
          role="region"
          aria-label="Résultats détaillés par origine"
        >
          <table>
            <thead>
              <tr>
                <th>Origine</th>
                <th>Échantillon</th>
                <th>Prévision</th>
                <th>Réel</th>
                <th>Écart</th>
                <th>Borne basse</th>
                <th>Borne haute</th>
              </tr>
            </thead>
            <tbody>
              {score.points.map((p) => (
                <tr key={p.date}>
                  <th scope="row">{p.date}</th>
                  <td>{p.split}</td>
                  <td>{eur(p.estimate)}</td>
                  <td>{eur(p.actual)}</td>
                  <td>{eur(p.estimate - p.actual)}</td>
                  <td>{p.low == null ? "—" : eur(p.low)}</td>
                  <td>{p.high == null ? "—" : eur(p.high)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Card>
  )
}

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
            <div className="lab-scroll" role="region" aria-label="Métriques des modèles" tabIndex={0}>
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
                        <button aria-pressed={name === key} onClick={() => select(name)}>
                          {name}
                        </button>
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
                {num(score.inferMs, 3)} ms. La couverture vise 80 % des montants observés. Avec seulement
                quatre dates de test, son estimation reste fragile.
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
            {m.stateBytes != null && report.matrixBytes != null && (
              <p>
                Paramètres JSON {num(m.stateBytes, 0)} octets · matrices du journal et des
                caractéristiques {num(report.matrixBytes / 1024, 1)} Kio. Ces tailles excluent le reste
                de la mémoire du processus.
              </p>
            )}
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
      {d.lab?.expert && m.eligible && (
        <>
          <Segments score={score} name={key} />
          {m.diagnostics ? (
            <Learning data={m.diagnostics} start={report.start} />
          ) : (
            <p>
              Cette archive ne contient pas la courbe d’apprentissage. Un nouvel entraînement la
              calculera.
            </p>
          )}
        </>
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
      {lab && d.lab?.expert && <Dataset payload={payload} />}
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
          "ATLAS 3.0  ·  " +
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
