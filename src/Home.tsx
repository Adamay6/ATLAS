import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarClock,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  ListChecks,
  Plus,
  Sparkles,
  Target,
  Timer,
  Wallet,
} from "lucide-react"
import { useState } from "react"
import type { Row } from "./core"
import {
  add,
  all,
  asc,
  cap,
  duration,
  eur,
  events,
  fmt,
  monday,
  num,
  pending,
  priorities,
  profile,
  progress,
  remaining,
  risk,
  series,
  sum,
  today,
} from "./core"
import { insights } from "./insights"
import { finances, sign } from "./money"
import { names } from "./schema"
import { Terrain } from "./Terrain"
import {
  Add,
  Btn,
  Calendar,
  Card,
  Chart,
  colors,
  Empty,
  IconBtn,
  Item,
  List,
  Meter,
  Open,
  Ring,
  Tag,
  Title,
  useApp,
} from "./ui"
export function GoalRow({ r }: { r: Row }) {
  const { edit } = useApp()
  return (
    <button className="goalrow" onClick={() => edit(r)}>
      <div className="spread">
        <b>{r.title}</b>
        <span>{num(progress(r), 0)} %</span>
      </div>
      <Meter value={progress(r)} c={colors[r.group]} />
      <small>
        {num(r.value)} / {num(r.target)} {r.unit} · {remaining(r.date)} {risk(r) ? "· À surveiller" : ""}
      </small>
    </button>
  )
}
export function Goals() {
  const { d } = useApp(),
    list = all(d, "goal").sort(asc)
  return (
    <>
      <Title text="Objectifs" hint="Suis tes objectifs annuels et tes projets à plus long terme.">
        <Add k="goal" />
      </Title>
      <div className="grid2">
        {list.map((r) => (
          <Card
            key={r.id}
            title={<Tag c={colors[r.group]}>{r.group}</Tag>}
            action={fmt(r.date, { year: "numeric", month: "long" })}
          >
            <GoalRow r={r} />
            {r.notes && <p>{r.notes}</p>}
          </Card>
        ))}
      </div>
      {!list.length && <Empty>Définis un premier objectif mesurable.</Empty>}
    </>
  )
}
export function Timeline({ rows }: { rows: Row[] }) {
  return (
    <List
      rows={rows}
      empty="Aucun événement prévu."
      render={(r) => (
        <Item
          r={r}
          leading={<span className="time">{r.time || "—"}</span>}
          title={r.title}
          sub={
            r.duration
              ? duration(r.duration) + (r.travel ? " · " + r.travel + " min à l’aller" : "")
              : names[r.kind]
          }
          side={<span className={"vline " + (colors[r.group] || colors[r.kind])} />}
        />
      )}
    />
  )
}
export function Agenda() {
  const { d, create } = useApp(),
    e = events(d),
    t = today()
  return (
    <>
      <Title text="Calendrier" hint="Événements, échéances et relances de tous tes espaces.">
        <Add k="event" />
      </Title>
      <div className="grid2">
        <Calendar rows={e} create={(date) => create("event", { date })} />
        <Card title="À venir">
          <List
            rows={e.filter((r) => !r.done && r.date >= t).slice(0, 20)}
            render={(r) => (
              <Item
                r={r}
                title={r.title}
                leading={<span className={"dot " + (colors[r.group] || colors[r.kind])} />}
                sub={names[r.kind]}
                side={fmt(r.date) + (r.time ? " · " + r.time : "")}
              />
            )}
          />
        </Card>
      </div>
    </>
  )
}
export function Home() {
  const { d, go, create } = useApp(),
    t = today(),
    p = profile(d)
  const [selected, set] = useState(t),
    [period, change] = useState(30)
  const dates = series(7).map((i) => add(monday(selected), i))
  const f = finances(d),
    e = events(d).filter((r) => !r.done),
    items = e.filter((r) => r.time && !["task"].includes(r.kind))
  const day = items.filter((r) => r.date === t),
    pr = priorities(d),
    jobs = pending(d),
    g = all(d, "goal").sort(asc),
    percent = g.length ? sum(g, progress) / g.length : 0
  const sessions = all(d, "session")
    .filter((r) => !r.done && r.date >= t)
    .sort(asc)
  const focus = all(d, "focus"),
    week = monday(t),
    tot = sum(
      focus.filter((r) => r.date >= week && r.date <= t),
      (r) => r.duration,
    )
  const bars = series(7).map((i) =>
    sum(
      focus.filter((r) => r.date === add(week, i)),
      (r) => r.duration,
    ),
  )
  const chartDays = series(period).map((i) => add(t, 1 - period + i))
  const balances = chartDays.map(
    (x) =>
      f.bal -
      sum(
        f.tx.filter((r) => r.date > x),
        sign,
      ),
  )
  const summary = insights(d)[0]
  const money = !!f.accounts.length
  const application = series(10).map(
    (i) => all(d, "job").filter((r) => r.date && r.date <= add(t, (i - 9) * 5)).length,
  )
  const next = sessions[0]
  return (
    <div className="dashboard stack">
      <section className="hero">
        <Terrain />
        <div className="heroContent">
          <div className="date">
            <CalendarDays />
            {cap(fmt(t, { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}
          </div>
          <h1>
            Bonjour{p.title !== "Mon profil" ? ", " + p.title.split(" ")[0] : ""}
            <span>.</span>
          </h1>
          <p>
            {pr.length || day.length ? (
              <>
                Tu as{" "}
                <b>
                  {Math.min(3, pr.length)} priorité{pr.length > 1 ? "s" : ""}
                </b>{" "}
                et{" "}
                <b>
                  {day.length} événement{day.length > 1 ? "s" : ""}
                </b>{" "}
                aujourd’hui.
              </>
            ) : (
              "Ajoute tes premières priorités pour organiser ta journée."
            )}
          </p>
          <Btn kind="heroBtn" onClick={() => go("Intelligence")}>
            <Sparkles />
            Voir mon analyse <ArrowRight />
          </Btn>
        </div>
      </section>
      <div className="metrics">
        <button className="metric lime" onClick={() => go("Finances")}>
          <span>
            <Wallet />
            Budget disponible
          </span>
          <strong>{money ? eur(f.available) : "—"}</strong>
          <small>{money ? eur(f.perDay) + " / jour" : "Ajouter un compte"}</small>
          {money && <Chart small data={balances.slice(-14)} unit="€" legend="Solde" />}
        </button>
        <button className="metric iris" onClick={() => go("Productivité", "Concentration")}>
          <span>
            <Timer />
            Concentration
          </span>
          <strong>{duration(Math.round(tot))}</strong>
          <small>Cette semaine</small>
          <div className="bars">
            {bars.map((v, i) => (
              <i
                key={i}
                style={{ height: Math.max(6, (100 * v) / Math.max(...bars, 1)) + "%" }}
                title={fmt(add(week, i)) + " · " + duration(v)}
              />
            ))}
          </div>
        </button>
        <button className="metric blue" onClick={() => go("Carrière")}>
          <span>
            <BriefcaseBusiness />
            Candidatures
          </span>
          <strong>{jobs.length}</strong>
          <small>En attente</small>
          {!!all(d, "job").length && (
            <Chart data={application} small c="blue" legend="Dossiers déposés" />
          )}
        </button>
        <button className="metric amber" onClick={() => go("Objectifs")}>
          <span>
            <Target />
            Objectifs annuels
          </span>
          <strong>{g.length ? num(percent, 0) + " %" : "—"}</strong>
          <small>
            {g.filter((x) => progress(x) >= 100).length} sur {g.length} atteints
          </small>
          <Ring value={percent} c="amber" size={53} />
        </button>
      </div>
      <div className="columns">
        <div className="stack">
          <Card
            cls="priorities"
            icon={<ListChecks />}
            title="Mes priorités"
            action={
              <>
                <IconBtn title="Ajouter une tâche" onClick={() => create("task")}>
                  <Plus />
                </IconBtn>
                <Open to="Productivité" />
              </>
            }
          >
            <List
              rows={pr.slice(0, 3)}
              empty="Aucune priorité en attente."
              render={(r) => (
                <Item
                  r={r}
                  check
                  sub={
                    <>
                      {duration(r.duration)} <span className="sep">·</span> {remaining(r.date)}
                    </>
                  }
                  side={<Tag c={colors[r.group]}>{r.group}</Tag>}
                />
              )}
            />
          </Card>
          <Card
            title="Évolution du solde"
            icon={<ChartNoAxesCombined />}
            action={
              <div className="row">
                <select
                  className="compact"
                  value={period}
                  aria-label="Période"
                  onChange={(e) => change(+e.target.value)}
                >
                  {[7, 30, 90].map((x) => (
                    <option key={x} value={x}>
                      {x} jours
                    </option>
                  ))}
                </select>
                <Open to="Finances" />
              </div>
            }
          >
            {money ? (
              <>
                <div className="row wrap baseline">
                  <strong className="big">{eur(f.bal)}</strong>
                  <small>{eur(f.spent)} dépensés ce mois</small>
                </div>
                <Chart data={balances} labels={chartDays.map((x) => fmt(x))} unit="€" legend="Solde" />
              </>
            ) : (
              <Add k="account" />
            )}
          </Card>
          <Card title="Objectifs annuels" icon={<Target />} action={<Open to="Objectifs" />}>
            <List rows={g.slice(0, 4)} render={(r) => <GoalRow r={r} />} />
          </Card>
        </div>
        <div className="stack">
          <Card
            cls="agenda"
            title="Agenda"
            icon={<CalendarDays />}
            action={
              <>
                <IconBtn title="Semaine précédente" onClick={() => set(add(selected, -7))}>
                  <ChevronLeft />
                </IconBtn>
                <IconBtn title="Semaine suivante" onClick={() => set(add(selected, 7))}>
                  <ChevronRight />
                </IconBtn>
                <Open to="Calendrier" />
              </>
            }
          >
            <div className="week">
              {dates.map((s) => (
                <button
                  key={s}
                  onClick={() => set(s)}
                  title={fmt(s)}
                  className={selected === s ? "active" : ""}
                >
                  <span>{fmt(s, { weekday: "short" }).slice(0, 3)}</span>
                  <b>{Number(s.slice(-2))}</b>
                  {items.some((r) => r.date === s) && <i />}
                </button>
              ))}
            </div>
            <Timeline rows={items.filter((r) => r.date === selected)} />
            <button className="footerLink" onClick={() => go("Calendrier")}>
              Ouvrir le calendrier <ArrowRight />
            </button>
          </Card>
          {summary && (
            <Card
              cls="insight"
              title="Atlas Intelligence"
              icon={<Sparkles />}
              action={<Open to="Intelligence" />}
            >
              <h3>{summary.heading}</h3>
              <p>{summary.result}</p>
              <Btn kind="ghost small" onClick={() => go("Intelligence")}>
                Comprendre le calcul <ArrowRight />
              </Btn>
            </Card>
          )}
          <Card title="À venir" icon={<CalendarClock />} action={<Open to="Calendrier" />}>
            {next && (
              <Item
                r={next}
                leading={<Dumbbell />}
                sub={fmt(next.date) + " · " + next.time}
                side={<Tag c="amber">Sport</Tag>}
              />
            )}
            <List
              rows={e
                .filter((r) => r.date >= t && ["job", "paper", "exam", "project"].includes(r.kind))
                .slice(0, 5)}
              render={(r) => <Item r={r} title={r.title} sub={names[r.kind]} side={remaining(r.date)} />}
              empty={next ? "" : "Aucune échéance."}
            />
          </Card>
        </div>
      </div>
    </div>
  )
}
