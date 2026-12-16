import { createStore, get, update } from "idb-keyval"
import {
  ArrowLeftRight,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Settings as Cog,
  Database,
  Dumbbell,
  Files,
  FlaskConical,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  Menu,
  Moon,
  PanelLeft,
  Plus,
  Search,
  Sparkles,
  Sun,
  Target,
  Wallet,
  X,
} from "lucide-react"
import React, { useEffect, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import { LabPage } from "./ml/Lab"
import { request } from "./ml/data"
import type { Engine } from "./ml/data"
import { Career } from "./Career"
import { Editor } from "./Editor"
import { Finance } from "./Finances"
import { Agenda, Goals, Home } from "./Home"
import { Intelligence } from "./Intelligence"
import { Admin, Settings } from "./Settings"
import { Sport } from "./Sport"
import { Study } from "./Study"
import { Productivity } from "./Time"
import type { Data, Row } from "./core"
import { add, all, by, events, profile, remaining, reminders, today } from "./core"
import { saveFile } from "./io"
import { fresh, names, prepare, validate } from "./schema"
import { seed } from "./seeds"
import { Btn, Context, Empty, IconBtn, Item, List, Modal, Tag } from "./ui"
declare const PERSONAL: any
const pages = [
  ["Tableau de bord", LayoutDashboard, Home],
  ["Intelligence", Sparkles, Intelligence],
  ["ML Lab", FlaskConical, LabPage],
  ["Calendrier", CalendarDays, Agenda],
  ["Objectifs", Target, Goals],
  ["Finances", Wallet, Finance],
  ["Carrière", BriefcaseBusiness, Career],
  ["Université", GraduationCap, Study],
  ["Sport & nutrition", Dumbbell, Sport],
  ["Productivité", ListChecks, Productivity],
  ["Administratif", Files, Admin],
  ["Réglages", Cog, Settings],
] as const
const quick = [
  ["tx", "Dépense", Wallet],
  ["task", "Tâche", ListChecks],
  ["job", "Candidature", BriefcaseBusiness],
  ["session", "Séance de sport", Dumbbell],
  ["event", "Événement", CalendarDays],
  ["goal", "Objectif", Target],
  ["paper", "Démarche", Files],
] as const
const storage = createStore("atlas-1", "espaces")
const defaultPage = pages[0][0]
function route() {
  try {
    const [key, tab] = location.hash.slice(1).split("/").map(decodeURIComponent)
    return { page: pages.find((v) => v[0] === key)?.[0] || defaultPage, tab: tab || "" }
  } catch {
    return { page: defaultPage, tab: "" }
  }
}
function Logo() {
  return (
    <svg viewBox="0 0 42 39" className="logo" fill="currentColor" aria-hidden>
      <path d="M1 35 18.5 3h6L7.1 35zm10 0L25.9 7.6 41 35H29.7l-3.1-5.7h5.1l-5.8-10.6L17 35z" />
    </svg>
  )
}
function App({ data }: { data: Data }) {
  const [d, set] = useState(data),
    [{ page, tab }, navigate] = useState(route)
  const [compact, shrink] = useState(localStorage.getItem("atlas-mini") === "yes"),
    [mobile, drawer] = useState(false),
    [light, theme] = useState(localStorage.getItem("atlas-theme") === "light")
  const [modal, show] = useState(""),
    [editing, editRow] = useState<Row | null>(null),
    [q, search] = useState(""),
    [notice, toast] = useState(""),
    [fatal, fail] = useState(""),
    [writing, write] = useState(0),
    [, refresh] = useState(0)
  const current = useRef(d),
    problem = useRef(false),
    p = profile(d),
    demo = d.mode === "demo",
    t = today()
  const [engine, status] = useState<Engine>({ online: false, encoders: [] })
  useEffect(() => {
    let active = true
    const check = async () => {
      try {
        const value = await request<Engine>(data.mode, "status", {})
        if (active) status(value)
      } catch {
        if (active) status({ online: false, encoders: [] })
      }
    }
    const focus = () => {
      if (!document.hidden) void check()
    }
    void check()
    const timer = setInterval(focus, 90000)
    document.addEventListener("visibilitychange", focus)
    window.addEventListener("online", check)
    window.addEventListener("offline", check)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener("visibilitychange", focus)
      window.removeEventListener("online", check)
      window.removeEventListener("offline", check)
    }
  }, [data.mode])
  const Page = pages.find((v) => v[0] === page)![2]
  const warnings = d.rows.filter(
    (r) => r.kind === "paper" && !r.done && (reminders(r).length || (!r.date && r.expiry)),
  )
  const deadlines = events(d).filter(
    (r) =>
      !r.done &&
      r.date <= add(t, 7) &&
      r.date >= t &&
      ["job", "task", "exam", "goal", "project"].includes(r.kind),
  )
  const alerts = [...warnings, ...deadlines]
  function go(name: string, tab = "") {
    const dest = "#" + encodeURIComponent(name) + (tab ? "/" + encodeURIComponent(tab) : "")
    if (location.hash !== dest) location.hash = dest
    drawer(false)
    show("")
    search("")
    window.scrollTo(0, 0)
  }
  function commit(next: Data, msg: string) {
    if (problem.current) return
    const prev = current.current
    const value = { ...next, stamp: Math.max(prev.stamp + 1, Date.now()) }
    current.current = value
    set(value)
    write((n) => n + 1)
    update<Data>(
      value.mode,
      (old) => {
        if ((old?.stamp || 0) !== prev.stamp) throw Error("Modifications dans un autre onglet.")
        return value
      },
      storage,
    )
      .then(() => {
        if (msg && current.current === value) toast(msg)
      })
      .catch(() => {
        problem.current = true
        fail("Écriture impossible ou conflit entre onglets. Exporte cette copie avant de recharger.")
      })
      .finally(() => write((n) => n - 1))
  }
  function batch(rows: Row[], msg = "Enregistré", remove: string[] = []) {
    const prev = current.current,
      updates = new Map(rows.map((r) => [r.id, r])),
      removed = new Set(remove)
    const kept = prev.rows
      .filter((r) => !removed.has(r.id))
      .map((r) => {
        const replacement = updates.get(r.id)
        updates.delete(r.id)
        return replacement || r
      })
    const next = { ...prev, rows: [...kept, ...updates.values()] }
    for (const r of rows) {
      const err = validate(next, r)
      if (err) {
        toast(err)
        return
      }
    }
    commit(next, msg)
  }
  function save(r: Row) {
    batch([prepare(r, by(current.current, r.id))])
  }
  function edit(r: Row) {
    show("")
    search("")
    editRow(r)
  }
  function create(k: string, v: any = {}) {
    if (["tx", "repeat"].includes(k) && !all(d, "account").length) {
      show("")
      go("Finances", "Comptes")
      toast("Ajoute ton compte avant la première opération.")
      edit(fresh(d, "account"))
      return
    }
    edit(fresh(d, k, v))
  }
  function swap() {
    if (writing || fatal) {
      toast("Attends la fin de la sauvegarde.")
      return
    }
    localStorage.setItem("atlas-mode", demo ? "perso" : "demo")
    location.hash = ""
    location.reload()
  }
  useEffect(() => {
    const nav = () => {
      navigate(route())
      drawer(false)
      show("")
      editRow(null)
      window.scrollTo(0, 0)
    }
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        if (!document.querySelector("dialog")) {
          search("")
          show("search")
        }
      }
      if (e.key === "Escape") drawer(false)
    }
    const timer = setInterval(() => refresh((x) => x + 1), 60000)
    window.addEventListener("hashchange", nav)
    window.addEventListener("keydown", key)
    return () => {
      clearInterval(timer)
      window.removeEventListener("hashchange", nav)
      window.removeEventListener("keydown", key)
    }
  }, [])
  useEffect(() => {
    document.title = page + " · ATLAS"
  }, [page])
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => toast(""), 3100)
    return () => clearTimeout(id)
  }, [notice])
  useEffect(() => {
    document.documentElement.classList.toggle("light", light)
    localStorage.setItem("atlas-theme", light ? "light" : "dark")
  }, [light])
  useEffect(() => {
    localStorage.setItem("atlas-mini", compact ? "yes" : "no")
  }, [compact])
  const matches = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase())
  const actions = [
    ...pages.map(([s, Icon]) => ({ s, Icon, fn: () => go(s) })),
    ...quick.map(([k, s, Icon]) => ({ s: "Ajouter · " + s, Icon, fn: () => create(k) })),
    { s: "Et si…", Icon: Sparkles, fn: () => go("Intelligence", "Et si…") },
  ].filter((x) => matches(x.s))
  const results = q.trim()
    ? d.rows
        .filter((r) => matches(r.title + " " + (r.company || "") + " " + (r.notes || "")))
        .slice(0, 15)
    : []
  const nav = (from: number, to: number) =>
    pages.slice(from, to).map(([name, Icon]) => (
      <button
        type="button"
        key={name}
        title={name}
        aria-current={page === name ? "page" : undefined}
        className={"navitem " + (name === page ? "active" : "")}
        onClick={() => go(name)}
      >
        <Icon />
        <span>{name === "Intelligence" ? "Atlas Intelligence" : name}</span>
      </button>
    ))
  return (
    <Context.Provider
      value={{
        d,
        page,
        tab,
        go,
        sub: (s) => go(page, s),
        create,
        edit,
        batch,
        toast,
        save,
        show,
        swap,
        engine,
        patchLab: (delta, person) => {
          const prev = current.current
          if (prev !== d) {
            toast("Les données ont changé. Relance le calcul.")
            return
          }
          if (person) {
            const error = validate(prev, person)
            if (error) {
              toast(error)
              return
            }
          }
          commit(
            {
              ...prev,
              rows: person ? prev.rows.map((r) => (r.id === person.id ? person : r)) : prev.rows,
              lab: { ...prev.lab, ...delta, mode: prev.mode, schema: 2 },
            },
            "",
          )
        },
        reset: (x) => commit(x, "Espace restauré"),
      }}
    >
      <div className={"shell " + (compact ? "mini " : "") + (mobile ? "mobile" : "")}>
        {mobile && (
          <button className="backdrop" aria-label="Fermer le menu" onClick={() => drawer(false)} />
        )}
        <aside>
          <div className="brand">
            <Logo />
            <span>ATLAS</span>
            <button aria-label="Fermer" className="mobileonly" onClick={() => drawer(false)}>
              <X />
            </button>
          </div>
          <nav>
            <div className="navgroup">{nav(0, 5)}</div>
            <div className="navgroup">
              <small>Espaces</small>
              {nav(5, 11)}
            </div>
          </nav>
          <div className="bottom">
            <button className="mode" title="Changer d’espace" onClick={() => show("mode")}>
              <div className={"modeMark " + (demo ? "iris" : "lime")}>
                {demo ? <FlaskConical /> : <Database />}
              </div>
              <span>{demo ? "Mode démo" : "Mode personnel"}</span>
              <ArrowLeftRight />
            </button>
            {nav(11, 12)}
            <button className="identity" title="Profil" onClick={() => go("Réglages")}>
              <div className="avatar">
                {p.title
                  .split(" ")
                  .map((s: string) => s[0])
                  .slice(0, 2)
                  .join("")}
              </div>
              <div>
                <b>{p.title}</b>
                <small>
                  {writing ? "Sauvegarde…" : fatal ? "Erreur de stockage" : "Données locales"}
                </small>
              </div>
              <ChevronRight />
            </button>
          </div>
        </aside>
        <div className="workspace">
          <header>
            <div className="row">
              <button
                className="panelBtn desktop"
                aria-label="Réduire le menu"
                onClick={() => shrink(!compact)}
              >
                <PanelLeft />
              </button>
              <button className="panelBtn mobileonly" aria-label="Menu" onClick={() => drawer(true)}>
                <Menu />
              </button>
              <i className="divide" />
              <b>{page}</b>
              <button
                className="lab-status"
                data-on={engine.online}
                title="État du moteur local"
                onClick={() => go("ML Lab")}
              >
                {engine.online ? "Intelligence locale" : "Standard"}
              </button>
            </div>
            <div className="row tools">
              <button
                className="search"
                aria-label="Rechercher"
                onClick={() => {
                  search("")
                  show("search")
                }}
              >
                <Search />
                <span>Rechercher…</span>
                <kbd>Ctrl K</kbd>
              </button>
              <IconBtn title={light ? "Thème sombre" : "Thème clair"} onClick={() => theme(!light)}>
                {light ? <Moon /> : <Sun />}
              </IconBtn>
              <IconBtn title="Notifications" onClick={() => show("alerts")}>
                <Bell />
                {!!alerts.length && <i className="ping" />}
              </IconBtn>
              <Btn kind="primary quick" title="Ajout rapide" onClick={() => show("quick")}>
                <Plus />
                <span>Ajouter</span>
                <ChevronDown />
              </Btn>
            </div>
          </header>
          <main>
            {fatal && (
              <div className="error">
                {fatal}
                <Btn onClick={() => saveFile("atlas-secours.json", JSON.stringify(d))}>Exporter</Btn>
              </div>
            )}
            <Page key={page} />
          </main>
        </div>
      </div>
      {editing && <Editor initial={editing} close={() => editRow(null)} />}
      {modal && (
        <Modal
          title={
            (
              {
                search: "Recherche rapide",
                alerts: "Notifications",
                quick: "Ajout rapide",
                mode: "Changer d’espace",
              } as Record<string, string>
            )[modal]
          }
          close={() => show("")}
        >
          <div className="menu">
            {modal === "mode" ? (
              <>
                <p>
                  {demo
                    ? "Tu consultes des données fictives. Ton espace personnel conserve ses propres données."
                    : "La démonstration utilise un profil fictif et un jeu de données séparé."}
                </p>
                <Btn kind="primary" onClick={swap}>
                  {demo ? "Passer en mode personnel" : "Passer en mode démo"}
                  <ArrowLeftRight />
                </Btn>
              </>
            ) : modal === "quick" ? (
              quick.map(([k, s, Icon]) => (
                <button key={k} onClick={() => create(k)}>
                  <Icon />
                  {s}
                  <Plus />
                </button>
              ))
            ) : modal === "alerts" ? (
              <List
                rows={alerts}
                empty="Aucune notification cette semaine."
                render={(r) => (
                  <Item
                    r={r}
                    title={r.title}
                    sub={r.date ? remaining(r.date) : "Jour à préciser · " + r.expiry}
                    side={<Tag>{names[r.kind]}</Tag>}
                  />
                )}
              />
            ) : (
              <>
                <input
                  autoFocus
                  aria-label="Rechercher une page ou une fiche"
                  placeholder="Page, action, tâche, dossier…"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      if (actions.length) actions[0].fn()
                      else if (results.length) edit(results[0])
                    }
                  }}
                />
                {actions.map(({ s, Icon, fn }) => (
                  <button key={s} onClick={fn}>
                    <Icon />
                    {s}
                    <ChevronRight />
                  </button>
                ))}
                {results.map((r) => (
                  <Item key={r.id} r={r} sub={names[r.kind]} />
                ))}
                {!results.length && !actions.length && <Empty>Aucun résultat.</Empty>}
              </>
            )}
          </div>
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </Context.Provider>
  )
}
const root = createRoot(document.getElementById("root")!)
class Boundary extends React.Component<{ children: React.ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  render() {
    return this.state.broken ? (
      <div className="pad">
        <h2>Affichage interrompu</h2>
        <p>Recharge la page ou reviens au tableau de bord.</p>
        <Btn
          onClick={() => {
            location.hash = ""
            location.reload()
          }}
        >
          Recharger
        </Btn>
      </div>
    ) : (
      this.props.children
    )
  }
}
async function boot() {
  const mode = localStorage.getItem("atlas-mode") === "perso" ? "perso" : "demo"
  let d = await get<Data>(mode, storage)
  if (!d) {
    const initial = seed(mode, PERSONAL)
    await update<Data>(mode, (v) => v || initial, storage)
    d = await get<Data>(mode, storage)
  }
  root.render(
    <Boundary>
      <App data={d!} />
    </Boundary>,
  )
}
boot().catch(() =>
  root.render(
    <div className="pad">
      <h2>Stockage local indisponible</h2>
      <p>
        Ouvre ATLAS avec le lanceur Windows dans un profil de navigateur où IndexedDB est disponible.
      </p>
    </div>,
  ),
)
if (location.protocol === "http:" && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(() => {})
