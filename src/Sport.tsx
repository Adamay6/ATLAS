import { FileDown, Plus } from "lucide-react"
import { useState } from "react"
import type { Row } from "./core"
import {
  add,
  all,
  asc,
  by,
  desc,
  duration,
  eur,
  fmt,
  kcal,
  moving,
  num,
  pad,
  profile,
  series,
  sum,
  today,
} from "./core"
import { saveFile } from "./io"
import { program } from "./seeds"
import { health, verified } from "./sources"
import { Timer } from "./Time"
import {
  Add,
  Btn,
  Calendar,
  Card,
  Chart,
  Empty,
  IconBtn,
  Item,
  Link,
  List,
  Open,
  Stats,
  Tabs,
  Tag,
  Title,
  useApp,
} from "./ui"
export function Sport() {
  const { d, tab, edit, create, batch } = useApp(),
    p = profile(d),
    t = today()
  const sessions = all(d, "session").sort(asc),
    log = all(d, "exercise"),
    measures = all(d, "measure").sort(asc),
    meals = all(d, "meal").sort(desc)
  const [day, change] = useState(t),
    [exercise, choose] = useState(""),
    [week, pick] = useState(0),
    [shopping, show] = useState(false)
  const start = sessions.find((r) => r.program)?.program || p.start
  const range = series(12).map((i) => add(start, 7 * i))
  const history = log.map((r) => ({ ...r, date: by(d, r.session)?.date || "" }) as Row).sort(desc)
  const lifts = [...new Set(history.map((r) => r.title))],
    selected = exercise || lifts[0]
  const data = history.filter((r) => r.title === selected).reverse()
  const volumes = data.map((r) => r.load * r.sets * r.reps),
    lastTwo = volumes.slice(-2)
  const runs = sessions.filter((r) => r.done && r.type === "Course" && r.distance > 0)
  const journal = meals.filter((r) => r.date === day)
  const protein = sum(journal, (r) => r.protein),
    cost = sum(journal, (r) => r.cost)
  const gen = meals.filter((r) => r.date >= day && r.date <= add(day, 6))
  const products = gen
    .flatMap((r) => (r.list || r.title).split("\n"))
    .map((s) => s.trim())
    .filter(Boolean)
  const list = [...new Set(products)]
    .map((x) => products.filter((v) => v === x).length + " × " + x)
    .join("\n")
  const session = (r: Row) => (
    <Item
      r={r}
      check
      sub={
        fmt(r.date) +
        " · " +
        r.time +
        " · " +
        duration(r.duration) +
        (r.distance ? " · " + num(r.distance, 2) + " km" : "")
      }
      side={r.type === "Musculation" ? <Tag c="amber">Musculation</Tag> : r.type}
    >
      {r.type === "Musculation" && (
        <IconBtn title="Ajouter un exercice" onClick={() => create("exercise", { session: r.id })}>
          <Plus />
        </IconBtn>
      )}
    </Item>
  )
  return (
    <>
      <Title text="Sport & nutrition" hint={p.sport || "Entraînement, mesures et journal alimentaire."}>
        <Btn onClick={() => edit(p)}>Mon profil</Btn>
        <Add k="session" />
      </Title>
      <Tabs items={["Programme", "Performances", "Mensurations", "Nutrition"]} />
      {tab === "Performances" ? (
        <>
          <div className="grid2">
            <Card title="Progression des charges" action={<Add k="exercise" />}>
              {lifts.length ? (
                <>
                  <select
                    aria-label="Exercice"
                    value={selected}
                    onChange={(e) => choose(e.target.value)}
                  >
                    {lifts.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  <Chart
                    data={data.map((r) => r.load)}
                    labels={data.map((r) => fmt(r.date))}
                    unit="kg"
                    legend="Charge"
                  />
                  <p>
                    Dernier volume · {num(data.at(-1)!.load * data.at(-1)!.sets * data.at(-1)!.reps)} kg
                    soulevés. Compare les séances à technique et répétitions similaires.
                  </p>
                  {lastTwo.length === 2 && (
                    <details>
                      <summary>Comparer les deux dernières saisies</summary>
                      <p>
                        {num(lastTwo[0])} kg → {num(lastTwo[1])} kg, soit {num(lastTwo[1] - lastTwo[0])}{" "}
                        kg d’écart. Volume = séries × répétitions × charge. Cette mesure ne reflète ni la
                        technique ni la fatigue.
                      </p>
                    </details>
                  )}
                </>
              ) : (
                <Empty>Enregistre une série dans une séance.</Empty>
              )}
            </Card>
            <Timer rest />
          </div>
          <div className="grid2">
            <Card title="Journal des exercices">
              <List
                rows={history}
                render={(r) => (
                  <Item
                    r={r}
                    sub={fmt(r.date) + " · " + r.sets + " × " + r.reps + " répétitions"}
                    side={num(r.load) + " kg"}
                  />
                )}
              />
            </Card>
            <Card
              title="Course à pied"
              action={<Add k="session" label="Course" p={{ type: "Course", title: "Course à pied" }} />}
            >
              <Chart
                data={runs.map((r) => r.distance)}
                labels={runs.map((r) => fmt(r.date))}
                c="blue"
                unit="km"
                legend="Distance"
              />
              <List
                rows={[...runs].reverse()}
                render={(r) => {
                  const sec = Math.round((r.duration * 60) / r.distance)
                  return (
                    <Item
                      r={r}
                      title={num(r.distance, 2) + " km"}
                      sub={fmt(r.date) + " · " + duration(r.duration)}
                      side={Math.floor(sec / 60) + ":" + pad(sec % 60) + " / km"}
                    />
                  )
                }}
                empty="Indique la distance et coche une course terminée."
              />
            </Card>
          </div>
        </>
      ) : tab === "Mensurations" ? (
        <>
          <Card title="Évolution du poids" action={<Add k="measure" label="Mesure" />}>
            <p>
              {p.height ? p.height + " cm · " : ""}
              {p.weight ? "Départ estimé à " + num(p.weight) + " kg · " : ""}
              {p.targetWeight ? "Repère choisi à " + num(p.targetWeight) + " kg · " : ""}Moyenne mobile
              en bleu, sur les sept dernières pesées au maximum.
            </p>
            <Chart
              data={measures.map((r) => r.weight)}
              second={moving(measures.map((r) => r.weight))}
              labels={measures.map((r) => fmt(r.date))}
              legend="Poids"
              legend2="Moyenne"
              unit="kg"
            />
          </Card>
          <Card title="Historique">
            <List
              rows={[...measures].reverse()}
              render={(r) => (
                <Item
                  r={r}
                  title={fmt(r.date)}
                  sub={
                    [
                      "Taille " + (r.waist || "—"),
                      "poitrine " + (r.chest || "—"),
                      "bras " + (r.arm || "—"),
                    ].join(" · ") + " cm"
                  }
                  side={num(r.weight, 2) + " kg"}
                />
              )}
            />
          </Card>
        </>
      ) : tab === "Nutrition" ? (
        <>
          <div className="spread wrap">
            <input
              type="date"
              aria-label="Jour du journal"
              value={day}
              onChange={(e) => change(e.target.value || t)}
            />
            <Add k="meal" label="Repas" p={{ date: day }} />
          </div>
          <Stats
            items={[
              ["Énergie", num(sum(journal, kcal), 0) + " kcal"],
              ["Protéines", num(protein) + " g"],
              ["Glucides", num(sum(journal, (r) => r.carbs)) + " g"],
              ["Lipides", num(sum(journal, (r) => r.fat)) + " g"],
            ]}
          />
          <div className="grid2">
            <Card title="Journal alimentaire">
              <List
                rows={journal}
                render={(r) => (
                  <Item
                    r={r}
                    sub={
                      num(kcal(r)) +
                      " kcal · " +
                      num(r.protein) +
                      " g de protéines" +
                      (r.protein ? " · " + num(r.cost / r.protein, 3) + " €/g" : "")
                    }
                    side={eur(r.cost)}
                  />
                )}
              />
              <p>
                Coût · {eur(cost)} sur {eur(p.food)} ciblés.{" "}
                {protein ? num(cost / protein, 3) + " €/g de protéines." : ""} Les repas ne créent pas de
                débit bancaire.
              </p>
              <p>
                Estimation par repas · 4 kcal/g de glucides ou protéines et 9 kcal/g de lipides. Hors
                fibres, alcool et autres sources d’énergie.
              </p>
            </Card>
            <Card
              title="Liste de courses"
              action={
                <Btn kind="small" onClick={() => show(!shopping)}>
                  {shopping ? "Masquer" : "Générer"}
                </Btn>
              }
            >
              <p>
                Du {fmt(day)} au {fmt(add(day, 6))} · {gen.length} repas · {eur(sum(gen, (r) => r.cost))}
                . Les lignes identiques sont regroupées.
              </p>
              {shopping && list && (
                <>
                  <p className="pre">{list}</p>
                  <div className="row wrap">
                    <Btn onClick={() => saveFile("courses.txt", list, "text/plain")}>
                      <FileDown />
                      Télécharger
                    </Btn>
                    <Btn
                      onClick={() =>
                        create("task", { title: "Courses du " + fmt(day), date: day, todo: list })
                      }
                    >
                      Créer une liste à cocher
                    </Btn>
                  </div>
                </>
              )}
              {shopping && !list && <Empty>Ajoute des repas sur cette période.</Empty>}
            </Card>
          </div>
          <Card title="Repas enregistrés">
            <List
              rows={meals}
              render={(r) => (
                <Item r={r} sub={fmt(r.date)} side={eur(r.cost)}>
                  <Btn
                    kind="small"
                    onClick={() => {
                      const { id, ...copy } = r
                      create("meal", { ...copy, date: day })
                    }}
                  >
                    Dupliquer
                  </Btn>
                </Item>
              )}
            />
          </Card>
        </>
      ) : (
        <>
          <Card
            title="Programme de 12 semaines"
            action={
              <Tag c="amber">
                Début · {fmt(start, { day: "numeric", month: "short", year: "numeric" })}
              </Tag>
            }
          >
            {sessions.some((r) => r.program) ? (
              <>
                <div className="weeks">
                  {range.map((s, i) => (
                    <button key={s} className={week === i ? "active" : ""} onClick={() => pick(i)}>
                      S{i + 1}
                    </button>
                  ))}
                </div>
                <p>
                  Semaine {week + 1} · du {fmt(range[week])} au {fmt(add(range[week], 6))} ·{" "}
                  {week < 4 ? "Prise de repères" : week < 8 ? "Progression douce" : "Consolidation"}
                </p>
                <List
                  rows={sessions.filter((r) => r.date >= range[week] && r.date < add(range[week], 7))}
                  render={session}
                />
              </>
            ) : (
              <>
                <p>
                  Proposition modifiable dès le {fmt(start)} · deux séances de renforcement et deux
                  créneaux de marche ou course facile par semaine. Accent sur le dos et les épaules.
                  Ajuste le début dans Mon profil avant de créer les 48 séances.
                </p>
                <Btn
                  kind="primary"
                  onClick={() => batch(program(start), "48 séances proposées dans le calendrier")}
                >
                  Créer le programme
                </Btn>
              </>
            )}
          </Card>
          <div className="grid2">
            <Calendar
              rows={sessions}
              init={sessions.find((r) => r.date >= t)?.date || t}
              create={(date) => create("session", { date })}
            />
            <Card title="Séances à venir">
              <List rows={sessions.filter((r) => r.date >= t && !r.done).slice(0, 7)} render={session} />
              <Open to="Intelligence" label="Voir les recommandations" />
            </Card>
          </div>
          <details className="card">
            <summary>Historique complet</summary>
            <List rows={[...sessions].reverse()} render={session} />
          </details>
        </>
      )}
      <Card title="Repères et sources">
        <p>
          Pour les adultes, l’OMS recommande de viser progressivement 150 à 300 minutes d’activité
          modérée par semaine ou un équivalent, avec du renforcement des grands groupes musculaires au
          moins deux jours. Commence à ton rythme, marche comprise. Les durées proposées sont des
          exemples à ajuster selon ta récupération. Aucun résultat garanti.
        </p>
        <div className="row wrap">
          {Object.entries(health).map(([k, v]) => (
            <Link key={k} url={v}>
              {k}
            </Link>
          ))}
        </div>
        <small>Sources consultées le {verified}</small>
      </Card>
    </>
  )
}
