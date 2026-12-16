import { SlidersHorizontal } from "lucide-react"
import { useState } from "react"
import { add, all, asc, by, duration, fmt, num, remaining, semester, sum } from "./core"
import {
  Add,
  Btn,
  Calendar,
  Card,
  Choice,
  Empty,
  Item,
  List,
  Open,
  Range,
  Stats,
  Tabs,
  Tag,
  Title,
  useApp,
} from "./ui"
export function Study() {
  const { d, tab, edit, create } = useApp(),
    sems = all(d, "sem"),
    grades = all(d, "grade")
  const [id, pick] = useState(""),
    [sim, set] = useState<Record<string, number>>({})
  const s = by(d, id) || sems[0],
    exams = all(d, "exam").sort(asc),
    rev = all(d, "task")
      .filter((r) => r.group === "Université")
      .sort(asc)
  const simulation = tab === "Simulateur",
    units = all(d, "unit").filter((r) => s && r.sem === s.id)
  const future = grades.filter((r) => units.some((u) => u.id === r.unit) && typeof r.mark !== "number")
  const marks = Object.fromEntries(future.map((r) => [r.id, sim[r.id] ?? 10]))
  const calc = (v: Record<string, number>) => semester(units, grades, s, v)
  const res = s && calc(simulation ? marks : {}),
    show = (x: number | null) => (x === null ? "—" : num(x, 2) + " / 20")
  return (
    <>
      <Title text="Université" hint="Moyennes pondérées et préparation des examens.">
        <Add k="sem" kind="" />
        {s && <Add k="unit" p={{ sem: s.id }} />}
      </Title>
      <Tabs items={["Résultats", "Simulateur", "Examens et révisions"]} />
      {tab === "Examens et révisions" ? (
        <div className="grid2">
          <Calendar rows={exams} create={(date) => create("exam", { date })} />
          <div className="stack">
            <Card title="Examens" action={<Add k="exam" />}>
              <List
                rows={exams}
                render={(r) => (
                  <Item r={r} sub={fmt(r.date) + " · " + r.time} side={remaining(r.date)}>
                    <Btn
                      kind="small"
                      onClick={() =>
                        create("task", {
                          title: "Réviser · " + r.title,
                          group: "Université",
                          date: add(r.date, -1),
                          duration: 90,
                          priority: 1,
                        })
                      }
                    >
                      Réviser
                    </Btn>
                  </Item>
                )}
              />
            </Card>
            <Card title="Révisions" action={<Add k="task" p={{ group: "Université" }} />}>
              <List
                rows={rev}
                render={(r) => <Item check r={r} sub={duration(r.duration)} side={remaining(r.date)} />}
              />
            </Card>
            <Card
              title="Projets universitaires"
              action={<Add k="project" p={{ group: "Université" }} />}
            >
              <List
                rows={all(d, "project").filter((x) => x.group === "Université")}
                render={(r) => <Item r={r} check side={remaining(r.date)} />}
              />
              <Open to="Productivité" tab="Planning" label="Planifier ma semaine" />
            </Card>
          </div>
        </div>
      ) : !s ? (
        <Card title="Commence par un semestre">
          <p>
            Configure le seuil, la compensation et la note plancher selon les modalités de ta formation.
          </p>
          <Add k="sem" />
        </Card>
      ) : (
        <>
          <div className="spread wrap">
            <Choice label="Semestre" value={s.id} items={sems} set={pick} />
            <Btn onClick={() => edit(s)}>Règles et semestre</Btn>
          </div>
          <Stats
            items={[
              [simulation ? "Moyenne simulée" : "Moyenne actuelle", show(res.avg)],
              ["ECTS estimés", num(res.credits) + " / " + sum(units, (u) => u.ects)],
              ["Seuil", show(s.threshold)],
              ["Validation indicative", !res.complete ? "En cours" : res.passed ? "Oui" : "Non"],
            ]}
          />
          <p>
            Compensation {s.compensate ? "activée · plancher " + s.floor + "/20" : "désactivée"}. Seules
            les notes connues participent à la moyenne actuelle. Les règles sont à confirmer auprès de ta
            formation.
          </p>
          {simulation && (
            <Card
              title="Résultats futurs"
              icon={<SlidersHorizontal />}
              action={
                <Btn kind="small" onClick={() => set({})}>
                  Réinitialiser
                </Btn>
              }
            >
              <p>
                Les curseurs partent de 10/20 et ne modifient aucune note enregistrée. Ajoute des
                évaluations sans note dans Résultats.
              </p>
              <div className="grid2">
                {future.map((r) => (
                  <Range
                    key={r.id}
                    label={by(d, r.unit)?.title + " · " + r.title}
                    max={20}
                    value={marks[r.id]}
                    step={0.25}
                    set={(v) => set({ ...marks, [r.id]: v })}
                  />
                ))}
              </div>
              <div className="row wrap">
                {[8, 12, 16].map((x) => {
                  const v = Object.fromEntries(future.map((r) => [r.id, x]))
                  return (
                    <Btn key={x} onClick={() => set(v)}>
                      Tout à {x} → {show(calc(v).avg)}
                    </Btn>
                  )
                })}
              </div>
            </Card>
          )}
          <div className="grid2">
            {res.items.map(({ u, avg, need, missing }) => (
              <Card
                key={u.id}
                title={
                  <button className="textbtn" onClick={() => edit(u)}>
                    {u.title}
                  </button>
                }
                action={<Tag c="iris">{show(avg)}</Tag>}
              >
                <p>
                  Coefficient {num(u.coef)} · {u.ects} ECTS · cible {u.target}/20
                </p>
                <List
                  rows={grades.filter((r) => r.unit === u.id)}
                  render={(r) => (
                    <Item
                      r={r}
                      sub={r.type + " · coef. " + num(r.coef)}
                      side={
                        typeof r.mark === "number"
                          ? show(r.mark)
                          : simulation
                            ? show(marks[r.id])
                            : "À venir"
                      }
                    />
                  )}
                />
                {need !== null && (
                  <div className="note">
                    {need > 20
                      ? "Cible hors de portée"
                      : need <= 0
                        ? "Cible déjà assurée"
                        : "Moyenne requise pour la cible · " +
                          num(Math.ceil(need * 100) / 100, 2) +
                          "/20"}{" "}
                    sur {missing} évaluation(s).{" "}
                    {u.target !== s.threshold &&
                      (() => {
                        const v = semester([{ ...u, target: s.threshold }], grades, s).items[0].need!
                        return (
                          "Pour valider à " +
                          s.threshold +
                          " · " +
                          (v > 20 ? "impossible" : num(Math.max(0, Math.ceil(v * 100) / 100), 2) + "/20")
                        )
                      })()}
                  </div>
                )}
                <div className="row wrap divider">
                  <Btn kind="small" onClick={() => edit(u)}>
                    Modifier l’UE
                  </Btn>
                  <Add k="grade" kind="small" p={{ unit: u.id }} />
                </div>
              </Card>
            ))}
          </div>
          {!units.length && <Empty>Ajoute une UE et ses évaluations.</Empty>}
        </>
      )}
    </>
  )
}
