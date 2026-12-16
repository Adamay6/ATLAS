import { Solver, Habits } from "./ml/Planner"
import { CalendarRange, Check, Pause, Play, Plus, RotateCcw, Timer as Watch } from "lucide-react"
import { useEffect, useState } from "react"
import {
  add,
  all,
  asc,
  by,
  cap,
  checked,
  desc,
  duration,
  events,
  fmt,
  gap,
  lines,
  make,
  monday,
  pad,
  priorities,
  profile,
  remaining,
  series,
  sum,
  today,
} from "./core"
import { dependencies, plan } from "./planning"
import {
  Add,
  Btn,
  Calendar,
  Card,
  Checklist,
  Choice,
  colors,
  Item,
  List,
  Meter,
  Open,
  Range,
  Stats,
  Tabs,
  Tag,
  Title,
  useApp,
} from "./ui"
export function Timer({ rest = false }: { rest?: boolean }) {
  const { d, batch } = useApp(),
    key = "atlas-timer-" + d.mode + "-" + rest
  const base = { total: rest ? 90 : 1500, elapsed: 0, start: 0, project: "", pause: false }
  const [q, set] = useState<typeof base>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || "null") || base
    } catch {
      return base
    }
  })
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(q))
  }, [q, key])
  useEffect(() => {
    if (!q.start) return
    const id = setInterval(() => tick(Date.now()), 500)
    return () => clearInterval(id)
  }, [q.start])
  const elapsed = Math.min(
      q.total,
      q.elapsed + (q.start ? Math.max(0, Math.floor((now - q.start) / 1000)) : 0),
    ),
    left = q.total - elapsed
  function toggle() {
    const n = Date.now()
    tick(n)
    set({ ...q, start: q.start ? 0 : n, elapsed })
  }
  function finish() {
    if (!rest && !q.pause && elapsed > 0)
      batch(
        [
          make("focus", "Session de concentration", {
            duration: Math.round((elapsed / 60) * 100) / 100,
            date: today(),
            project: by(d, q.project)?.id || "",
          }),
        ],
        "Temps enregistré",
      )
    set({
      ...base,
      project: q.project,
      total: rest ? q.total : q.pause ? 1500 : 300,
      pause: !rest && !q.pause,
    })
  }
  return (
    <Card cls="timer" title={rest ? "Récupération" : q.pause ? "Pause" : "Pomodoro"} icon={<Watch />}>
      {!rest && (
        <Choice
          items={all(d, "project")}
          label="Sans projet"
          value={q.project}
          set={(project) => set({ ...q, project })}
        />
      )}
      <div className="digits">
        {pad(Math.floor(left / 60))}:{pad(left % 60)}
      </div>
      {!left && <p role="status">Temps écoulé</p>}
      {!q.start && !elapsed && (
        <Range
          label="Durée"
          min={rest ? 15 : 1}
          max={rest ? 300 : 90}
          step={rest ? 15 : 1}
          unit={rest ? "s" : "min"}
          value={rest ? q.total : q.total / 60}
          set={(v) => set({ ...q, total: v * (rest ? 1 : 60) })}
        />
      )}
      <div className="row center wrap">
        <Btn kind="primary" disabled={!left} onClick={toggle}>
          {q.start && left ? (
            <>
              <Pause />
              Pause
            </>
          ) : (
            <>
              <Play />
              {elapsed ? "Reprendre" : "Démarrer"}
            </>
          )}
        </Btn>
        <Btn title="Recommencer" onClick={() => set({ ...q, start: 0, elapsed: 0 })}>
          <RotateCcw />
        </Btn>
        {!rest && (
          <Btn onClick={finish} disabled={!elapsed && !q.pause}>
            {q.pause ? "Fin de pause" : "Enregistrer et faire une pause"}
          </Btn>
        )}
      </div>
    </Card>
  )
}
function Heatmap() {
  const { d } = useApp(),
    t = today(),
    focus = all(d, "focus"),
    habits = all(d, "habit")
  const [year, set] = useState(+t.slice(0, 4))
  const a = year + "-01-01",
    b = year + "-12-31",
    days = series(gap(a, b) + 1).map((i) => add(a, i))
  const stats = days.map((s) => ({
    s,
    m: sum(
      focus.filter((r) => r.date === s),
      (r) => r.duration,
    ),
    h: habits.filter((r) => r.days.includes(s)).length,
  }))
  return (
    <Card
      title="Activité annuelle"
      action={
        <div className="row">
          <Btn kind="small" onClick={() => set(year - 1)}>
            −
          </Btn>
          {year}
          <Btn kind="small" onClick={() => set(year + 1)}>
            +
          </Btn>
        </div>
      }
    >
      <div className="heatwrap">
        <div className="heat">
          {series(gap(monday(a), a)).map((i) => (
            <i key={i} />
          ))}
          {stats.map(({ s, m, h }) => (
            <i
              key={s}
              title={fmt(s) + " · " + duration(Math.round(m)) + " · " + h + " habitude(s)"}
              style={{
                background:
                  m + h
                    ? "color-mix(in srgb,var(--lime) " +
                      Math.min(100, 20 + m / 2 + h * 10) +
                      "%,var(--inset))"
                    : "var(--inset)",
              }}
            />
          ))}
        </div>
      </div>
      <p>
        {stats.filter((x) => x.m + x.h).length} jours actifs ·{" "}
        {duration(Math.round(sum(stats, (x) => x.m)))} de concentration · {sum(stats, (x) => x.h)}{" "}
        habitudes réalisées. Survole une case pour les détails.
      </p>
    </Card>
  )
}
export function Productivity() {
  const { d, tab, save, batch, edit, create } = useApp(),
    t = today(),
    projects = all(d, "project"),
    p = profile(d)
  const [filter, set] = useState(""),
    [preview, display] = useState(false)
  const tasks = [...priorities(d), ...all(d, "task").filter((r) => r.done)].filter(
    (r) => !filter || r.project === filter,
  )
  const schedule = plan(d, t),
    dates = series(7).map((i) => add(t, i)),
    focus = all(d, "focus").sort(desc)
  const entries = events(d).filter((r) => ["session", "event", "exam", "block"].includes(r.kind))
  const habits = all(d, "habit")
  return (
    <>
      <Title text="Productivité" hint="Tâches, temps disponible et concentration.">
        <Add k="event" kind="" />
        <Add k="task" p={{ project: filter }} />
      </Title>
      <Tabs
        items={["Tâches", "Planning", "Optimisation", "Concentration", "Habitudes", "Durées réelles"]}
      />
      {tab === "Optimisation" ? (
        <Solver />
      ) : tab === "Durées réelles" ? (
        <Habits />
      ) : tab === "Planning" ? (
        <>
          <Card
            title="Les sept prochains jours"
            icon={<CalendarRange />}
            action={
              <>
                <Btn onClick={() => edit(p)}>Disponibilités</Btn>
                <Btn kind="primary" onClick={() => display(!preview)}>
                  {preview ? "Masquer la proposition" : "Générer le planning"}
                </Btn>
              </>
            }
          >
            <p>
              De {p.open} à {p.close}, repos de {p.rest} min à {p.breakAt}, pauses de {p.pause} min. Les
              séances, examens, événements et trajets aller-retour sont réservés.
            </p>
            {preview && (
              <>
                <Stats
                  items={[
                    ["Créneaux libres", duration(schedule.capacity)],
                    ["Travail proposé", duration(schedule.scheduled)],
                    ["Études", duration(schedule.study)],
                    ["Non placé", duration(sum(schedule.unplaced, (x) => x.left))],
                  ]}
                />
                {schedule.unplaced.map(({ task, why, left }) => (
                  <Item key={task.id} r={task} sub={why} side={duration(left)} />
                ))}
                <div className="divider">
                  <Btn
                    kind="primary"
                    disabled={!schedule.blocks.length}
                    onClick={() => {
                      batch(schedule.blocks, "Planning enregistré")
                      display(false)
                    }}
                  >
                    Valider {schedule.blocks.length} créneaux
                  </Btn>
                </div>
              </>
            )}
          </Card>
          <div className="grid2">
            {dates.map((s) => (
              <Card
                key={s}
                title={cap(fmt(s, { weekday: "long", day: "numeric", month: "short" }))}
                action={<Add k="event" kind="small" p={{ date: s }} />}
              >
                <List
                  rows={[
                    ...entries.filter((r) => r.date === s),
                    ...(preview ? schedule.blocks.filter((r) => r.date === s) : []),
                  ].sort(asc)}
                  empty="Aucun créneau réservé."
                  render={(r) => (
                    <Item
                      r={by(d, r.id)}
                      title={r.title}
                      sub={
                        r.time +
                        " · " +
                        duration(r.duration) +
                        (r.travel ? " · " + r.travel * 2 + " min de trajet" : "")
                      }
                      side={
                        <Tag c={by(d, r.id) ? "iris" : "lime"}>
                          {by(d, r.id) ? (r.kind === "block" ? "Planifié" : "Fixe") : "Proposé"}
                        </Tag>
                      }
                    />
                  )}
                />
              </Card>
            ))}
          </div>
          <Calendar rows={entries} create={(date) => create("event", { date })} />
        </>
      ) : tab === "Concentration" ? (
        <>
          <Stats
            items={[
              [
                "Aujourd’hui",
                duration(
                  Math.round(
                    sum(
                      focus.filter((r) => r.date === t),
                      (r) => r.duration,
                    ),
                  ),
                ),
              ],
              [
                "Sur 7 jours",
                duration(
                  Math.round(
                    sum(
                      focus.filter((r) => r.date >= add(t, -6) && r.date <= t),
                      (r) => r.duration,
                    ),
                  ),
                ),
              ],
              ["Sessions", focus.length],
              ["Tâches terminées", all(d, "task").filter((r) => r.done).length],
            ]}
          />
          <div className="grid2">
            <Timer />
            <Card title="Temps par projet" action={<Add k="focus" kind="small" label="Durée" />}>
              <List
                rows={projects}
                render={(r) => (
                  <Item
                    r={r}
                    side={duration(
                      Math.round(
                        sum(
                          focus.filter((x) => x.project === r.id),
                          (x) => x.duration,
                        ),
                      ),
                    )}
                  />
                )}
              />
              <Item
                title="Sans projet"
                side={duration(
                  Math.round(
                    sum(
                      focus.filter((r) => !r.project),
                      (r) => r.duration,
                    ),
                  ),
                )}
              />
            </Card>
          </div>
          <Heatmap />
          <Card title="Sessions enregistrées">
            <List
              rows={focus}
              render={(r) => (
                <Item
                  r={r}
                  sub={fmt(r.date) + " · " + (by(d, r.project)?.title || "Sans projet")}
                  side={duration(Math.round(r.duration))}
                />
              )}
            />
          </Card>
        </>
      ) : tab === "Habitudes" ? (
        <>
          <Card title="Habitudes sur sept jours" action={<Add k="habit" />}>
            <List
              rows={habits}
              render={(r) => (
                <div className="spread wrap habit">
                  <button className="textbtn" onClick={() => edit(r)}>
                    {r.title}
                  </button>
                  <div className="row">
                    {series(7).map((i) => {
                      const s = add(t, i - 6),
                        on = r.days.includes(s)
                      return (
                        <button
                          key={i}
                          title={fmt(s)}
                          aria-pressed={on}
                          className={"habitday " + (on ? "active" : "")}
                          onClick={() =>
                            save({
                              ...r,
                              days: on ? r.days.filter((v: string) => v !== s) : [...r.days, s],
                            })
                          }
                        >
                          {on ? <Check /> : s.slice(-2)}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            />
          </Card>
          <Heatmap />
        </>
      ) : (
        <>
          <div className="columns">
            <Card
              title="Liste des tâches"
              action={<Choice items={projects} value={filter} set={set} label="Tous les projets" />}
            >
              <List
                rows={tasks}
                render={(r) => {
                  const deps = dependencies(d, r).filter((id) => !by(d, id)?.done)
                  return (
                    <div className="taskline">
                      <Item
                        r={r}
                        check
                        title={(r.parent ? "↳ " : "") + r.title}
                        sub={[
                          "P" + r.priority,
                          duration(r.duration),
                          remaining(r.date),
                          deps.length ? deps.length + " prérequis ouverts" : "",
                          r.todo ? checked(r.todo) + "/" + lines(r.todo).length + " étapes" : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        side={<Tag c={colors[r.group]}>{r.group}</Tag>}
                      />
                      <Checklist r={r} />
                    </div>
                  )
                }}
              />
            </Card>
            <div className="stack">
              <Card title="Projets" action={<Add k="project" />}>
                <List
                  rows={projects}
                  render={(r) => {
                    const a = all(d, "task").filter((x) => x.project === r.id),
                      n = a.filter((x) => x.done).length
                    return (
                      <div>
                        <Item r={r} check sub={remaining(r.date)} side={n + " / " + a.length} />
                        <Meter value={a.length ? (100 * n) / a.length : 0} />
                        <Btn
                          kind="ghost small"
                          onClick={() => create("task", { project: r.id, group: r.group })}
                        >
                          <Plus />
                          Ajouter une tâche
                        </Btn>
                      </div>
                    )
                  }}
                />
              </Card>
              <Card title="Temps à réserver">
                <strong className="big">
                  {duration(
                    sum(
                      tasks.filter((r) => !r.done),
                      (r) => r.duration,
                    ),
                  )}
                </strong>
                <p>Charge estimée des tâches ouvertes dans cette liste.</p>
                <Open to="Productivité" tab="Planning" label="Organiser ma semaine" />
              </Card>
            </div>
          </div>
        </>
      )}
    </>
  )
}
