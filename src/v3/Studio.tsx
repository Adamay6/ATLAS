import { useEffect, useMemo, useRef, useState, type ReactNode, type CSSProperties } from "react"
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  AudioLines,
  Bell,
  ChevronDown,
  ChevronRight,
  Clock3,
  Home,
  Import,
  LayoutGrid,
  Mic,
  Moon,
  Orbit,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Square,
  Sun,
  Volume2,
  Waypoints,
  X,
} from "lucide-react"
import { all, cap, events, num, profile, progress, today } from "../core"
import { Btn, IconBtn, Modal, useApp } from "../ui"
import { Nova, type NovaState } from "./Nova"
import { Landscape } from "./Landscape"
import { space, domains } from "./state"
import { attention } from "./twin"
import { answer, type Response, type Draft } from "./conversation"
import { useVoice } from "./voice"
import { avatar, marks, Preferences, Welcome } from "./controls"
import { Paths } from "./Paths"

function Mark() {
  return (
    <svg viewBox="0 0 42 39" className="mark" aria-hidden fill="currentColor">
      <path d="M1 31.7 16 5.2c2.1-3.7 5.9-4.4 8.6-.4l2.5 4-14.2 24.7c-2.2 3.6-14.5 3.8-11.9-1.8Z" />
      <path
        opacity=".6"
        d="M17 33.8 29 12.7l11.5 19.8c1.7 3.5-9 4.7-12 .8l-1.9-3.1c-2 4.4-4.8 5-9.6 3.6Z"
      />
    </svg>
  )
}
const fr = {
  home: "Accueil",
  menu: "Espaces",
  future: "Futurs",
  memory: "Mémoire",
  hello: "Bonjour",
  demo: "Démo",
  personal: "Personnel",
  ask: "Pose une question à ",
  journey: "Mes futurs",
  agenda: "Ma semaine",
  job: "Accepter le travail de 20 h ?",
  save: "Mon épargne à 6 mois",
  focus: "Mes priorités",
}
const en = {
  home: "Home",
  menu: "Spaces",
  future: "Futures",
  memory: "Memory",
  hello: "Hello",
  demo: "Demo",
  personal: "Personal",
  ask: "Ask ",
  journey: "My futures",
  agenda: "My week",
  job: "Accept the 20-hour job?",
  save: "Six-month savings",
  focus: "My priorities",
}
type Props = {
  children: ReactNode
  light: boolean
  toggle: () => void
  count: number
  writing: boolean
  openSearch: () => void
}
export function Studio({ children, light, toggle, count, writing, openSearch }: Props) {
  const { d, page, go, show, configure, toast } = useApp(),
    a = space(d),
    demo = d.mode === "demo",
    home = page === "Accueil",
    t = today(),
    lang = a.language === "fr" ? fr : en
  const [digest, expand] = useState(false),
    [menu, open] = useState(false),
    [tour, guide] = useState(!a.ready),
    [chat, talk] = useState(false),
    [draft, setDraft] = useState<Draft>(),
    [query, update] = useState(""),
    [question, ask] = useState(""),
    [last, result] = useState<Response>(),
    [calculating, think] = useState(false),
    [mood, feel] = useState<NovaState>("idle")
  const [narrow, setNarrow] = useState(innerWidth <= 370)
  useEffect(() => {
    const q = matchMedia("(max-width:370px)")
    const onResize = () => setNarrow(q.matches)
    q.addEventListener("change", onResize)
    return () => q.removeEventListener("change", onResize)
  }, [])
  const input = useRef<HTMLInputElement>(null),
    timer = useRef(0),
    calc = useRef(0)
  const voice = useVoice(d.mode, (s) => {
    update(s.slice(0, 800))
    input.current?.focus()
  })
  const recording = voice.listening || voice.requesting || voice.transcribing,
    playing = voice.preparing || voice.speaking
  const hints = useMemo(() => attention(d, t), [d, t]),
    agenda = useMemo(() => events(d).filter((r) => r.date === t && !r.done), [d, t]),
    goal = all(d, "goal").find((g) => g.group === "Finances") ?? all(d, "goal")[0]

  const name = profile(d).title.split(" ")[0],
    welcome = lang.hello + (profile(d).title === "Mon profil" ? "" : ", " + name) + "."
  function react(m: NovaState, ms = 1600) {
    feel(m)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => feel("idle"), ms)
  }
  function close() {
    voice.stop()
    clearTimeout(calc.current)
    think(false)
    talk(false)
  }
  useEffect(() => {
    close()
    open(false)
    react("happy", 680)
    window.scrollTo(0, 0)
  }, [page])
  useEffect(() => {
    const wake = () => {
      if (document.hidden) voice.stop()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (recording || playing) voice.stop()
        else if (chat) close()
      }
    }
    document.addEventListener("visibilitychange", wake)
    window.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("visibilitychange", wake)
      window.removeEventListener("keydown", onKey)
    }
  })
  useEffect(() => {
    if (!a.keep || !a.history.length) {
      result(undefined)
      ask("")
      update("")
    }
  }, [a.keep, a.history.length === 0])
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      clearTimeout(calc.current)
    },
    [],
  )
  const state: NovaState = voice.listening
    ? "listening"
    : voice.speaking
      ? "speaking"
      : calculating || voice.transcribing || voice.preparing
        ? "thinking"
        : voice.error
          ? "error"
          : mood
  const status = voice.listening
    ? "À l’écoute · 20 s maximum"
    : voice.transcribing
      ? "Transcription locale…"
      : voice.requesting
        ? "Autorisation du micro…"
        : voice.preparing
          ? "Préparation de la voix…"
          : voice.speaking
            ? "Lecture en cours"
            : calculating
              ? "Je vérifie tes données…"
              : voice.error
  function submit(text: string) {
    const q = text.trim().slice(0, 800)
    if (!q || calculating || recording) return
    voice.stop()
    update("")
    ask(q)
    talk(true)
    think(true)
    calc.current = window.setTimeout(
      () => {
        try {
          const reply = answer(d, q, last?.context)
          result(reply)
          react(reply.ask ? "uncertain" : "happy")
          if (a.keep)
            configure({
              history: [
                { date: t, question: q, answer: reply.answer.slice(0, 4000) },
                ...a.history,
              ].slice(0, 30),
            })
        } catch {
          result({
            answer: "Je ne peux pas effectuer ce calcul. Vérifie les valeurs saisies.",
            ask: true,
            context: {},
          })
          react("error")
        }
        think(false)
      },
      a.reduce ? 0 : 280,
    )
  }
  function route(dest: string, tab?: string) {
    close()
    open(false)
    expand(false)
    go(dest, tab)
  }
  const talkbox = (
    <div className="queryBox">
      <form
        className="askV"
        onSubmit={(e) => {
          e.preventDefault()
          submit(query)
        }}
      >
        <Sparkles aria-hidden />
        <input
          ref={input}
          value={query}
          aria-label={"Question à " + (a.companion ? a.name : "ATLAS")}
          placeholder={
            voice.listening
              ? "Parle maintenant…"
              : narrow
                ? lang === fr
                  ? "Ta question…"
                  : "Ask me…"
                : lang.ask + (a.companion ? a.name : "ATLAS") + "…"
          }
          maxLength={800}
          onChange={(e) => update(e.target.value)}
          onFocus={() => react("curious")}
          disabled={recording}
        />
        {recording && (
          <IconBtn title="Annuler la dictée" onClick={voice.stop}>
            <X />
          </IconBtn>
        )}
        <button
          type="button"
          className="micV"
          aria-label={voice.listening ? "Terminer la dictée" : "Dicter ma question"}
          title={voice.available ? "Dictée locale" : "Installer ou vérifier le module vocal"}
          aria-pressed={voice.listening}
          disabled={voice.requesting || voice.transcribing}
          onClick={() =>
            voice.listening
              ? voice.finish()
              : voice.available
                ? (() => {
                    talk(true)
                    void voice.start()
                  })()
                : toast("Dictée indisponible. Voir Réglages pour le module vocal local.")
          }
        >
          {voice.listening ? <Square /> : <Mic />}
        </button>
        <button
          className="sendV"
          aria-label="Envoyer"
          disabled={calculating || recording || !query.trim()}
        >
          <ArrowUp />
        </button>
      </form>
      {status && (
        <div className="statusV" role="status">
          {status}
          {(recording || (playing && !chat)) && <button onClick={voice.stop}>Arrêter</button>}
        </div>
      )}
    </div>
  )
  const startJob = () => submit("Est-ce que je devrais accepter ce travail ?")
  const prompts = (
    <div className="prompts">
      <button onClick={demo ? startJob : () => submit("Que puis-je améliorer ?")}>
        <Orbit />
        {demo ? lang.job : lang.focus}
      </button>
      <button onClick={() => submit("Comment se présente ma semaine ?")}>
        <Clock3 />
        {lang.agenda}
      </button>
      <button onClick={() => submit("Combien pourrais-je économiser dans six mois ?")}>
        <ArrowUpRight />
        {lang.save}
      </button>
    </div>
  )
  const nav = (dest: string, label: string, Icon: typeof Home) => (
    <button onClick={() => route(dest)} aria-current={page === dest ? "page" : undefined}>
      <Icon />
      <span>{label}</span>
    </button>
  )
  const companion = <Nova {...avatar(d)} state={state} />
  const activeHint =
    agenda.find((r) => r.time && r.time >= new Date().toTimeString().slice(0, 5)) ||
    agenda.find((r) => !r.time)
  const freshHints = hints.filter(
    (v) => !v.record || (v.record.id !== goal?.id && v.record.id !== activeHint?.id),
  )
  const nudge = a.proactive !== "quiet" && a.snoozed !== t ? freshHints[0] : undefined
  const handle = () => {
    if (!nudge) return
    if (a.proactive === "detailed") expand(true)
    else if (nudge.page === "Futurs") startJob()
    else route(nudge.page, nudge.tab)
  }
  return (
    <div
      className={"studio " + (home ? "atHome" : "room") + (a.reduce ? " still" : "")}
      data-page={page}
    >
      <a
        className="skipV"
        href="#content"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById("content")?.focus()
        }}
      >
        Aller au contenu
      </a>
      {home && <Landscape day={light} light={a.quality === "light"} />}
      <div className="mast">
        <div className="leftV">
          <button className="wordV" aria-label="ATLAS · Accueil" onClick={() => route("Accueil")}>
            <Mark />
            ATLAS
          </button>
          <button className="modeV" title="Changer d’espace" onClick={() => show("mode")}>
            <i />
            {demo ? lang.demo : lang.personal}
            <ChevronDown />
          </button>
        </div>
        <div role="navigation" aria-label="Navigation principale" className="topV">
          {nav("Accueil", lang.home, Home)}
          <button aria-haspopup="dialog" onClick={() => open(true)} aria-label={lang.menu}>
            <LayoutGrid />
            <span>{lang.menu}</span>
          </button>
          {nav("Futurs", lang.future, Orbit)}
          {nav("Mémoire", lang.memory, Waypoints)}
        </div>
        <div className="toolsV">
          <IconBtn title="Rechercher" onClick={openSearch}>
            <Search />
          </IconBtn>
          <IconBtn title={light ? "Thème sombre" : "Thème clair"} onClick={toggle}>
            {light ? <Moon /> : <Sun />}
          </IconBtn>
          <IconBtn title="Notifications" onClick={() => show("alerts")}>
            <Bell />
            {!!count && <i className="ping" />}
          </IconBtn>
          <IconBtn title="Réglages" onClick={() => route("Réglages")}>
            <Settings />
          </IconBtn>
          <button
            className="plusV"
            title="Ajout rapide"
            aria-label="Ajout rapide"
            onClick={() => show("quick")}
          >
            <Plus />
          </button>
        </div>
      </div>
      <main id="content" tabIndex={-1} key={page}>
        {home ? (
          <>
            <section className="greeting" lang={a.language}>
              <div className="dateV">
                {light ? <Sun /> : <Moon />}
                {cap(
                  new Date(t + "T12:00:00").toLocaleDateString(a.language, {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  }),
                )}
              </div>
              <h1>{welcome}</h1>
              <p>
                {lang === en
                  ? "What would you like to explore today?"
                  : demo
                    ? "Quel futur veux-tu explorer aujourd’hui ?"
                    : activeHint
                      ? "À suivre · " + activeHint.title
                      : "Que veux-tu préparer aujourd’hui ?"}
              </p>
            </section>
            <div className="universe">
              <div className="haloV" aria-hidden>
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
              <button
                aria-label={"Parler à " + (a.companion ? a.name : "ATLAS")}
                className="creatureV"
                onClick={() => {
                  react("happy")
                  talk(true)
                }}
                onPointerEnter={() => react("curious", 1000)}
              >
                {a.companion && !chat && !tour ? companion : !a.companion ? <Mark /> : null}
              </button>
              {a.spheres.map((key, i) => {
                const [Icon, label, hue, ink, english] = marks[key]
                const index = [
                  [],
                  [0],
                  [0, 1],
                  [0, 1, 4],
                  [0, 1, 4, 5],
                  [0, 1, 2, 4, 5],
                  [0, 1, 2, 3, 4, 5],
                ][a.spheres.length][i]
                return (
                  <button
                    key={key}
                    className={"sphereV s" + index}
                    style={{ "--hue": hue, "--ink": ink } as CSSProperties}
                    onPointerEnter={() => react("curious", 850)}
                    onClick={() => route(key)}
                  >
                    <span>
                      <Icon />
                    </span>
                    <b>{lang === fr ? label : english}</b>
                  </button>
                )
              })}
            </div>
            <div className="promptArea">
              {!chat && talkbox}
              {prompts}
            </div>
            <div className="briefV">
              <button onClick={() => route("Calendrier")}>
                <i>
                  <Clock3 />
                </i>
                <span>
                  <small>{activeHint?.time || "Aujourd’hui"}</small>
                  <b>{activeHint?.title || "Voir mon agenda"}</b>
                </span>
                <ChevronRight />
              </button>
              {goal && (
                <button onClick={() => route("Objectifs")}>
                  <i
                    className="gaugeV"
                    style={{ "--angle": progress(goal) * 3.6 + "deg" } as CSSProperties}
                  >
                    <span>{num(progress(goal), 0)}%</span>
                  </i>
                  <span>
                    <small>Objectif</small>
                    <b>{goal.title}</b>
                  </span>
                  <ChevronRight />
                </button>
              )}
              {nudge ? (
                <button onClick={handle}>
                  <i>
                    <Sparkles />
                  </i>
                  <span>
                    <small>
                      {a.proactive === "detailed"
                        ? Math.min(3, freshHints.length) +
                          (freshHints.length > 1 ? " points à explorer" : " point à explorer")
                        : nudge.label}
                    </small>
                    <b>{nudge.message}</b>
                  </span>
                  <ChevronRight />
                </button>
              ) : (
                <button onClick={() => route("Importer")}>
                  <i>
                    <Import />
                  </i>
                  <span>
                    <small>Relevé ou calendrier</small>
                    <b>Importer des données</b>
                  </span>
                  <ChevronRight />
                </button>
              )}
            </div>
            <div className="homeFoot">
              <span>
                <ShieldCheck />
                {writing
                  ? "Sauvegarde…"
                  : demo
                    ? "Données fictives · sur cet appareil"
                    : "Sur cet appareil"}
              </span>
              <button onClick={() => guide(true)}>
                Découvrir ATLAS <ArrowRight />
              </button>
            </div>
          </>
        ) : page === "Futurs" ? (
          <Paths draft={draft} setDraft={setDraft} celebrate={() => react("celebrating", 2600)} />
        ) : (
          <>
            {page === "Réglages" && <Preferences v={voice} tour={() => guide(true)} />}
            {children}
          </>
        )}
      </main>
      {!home && !chat && !tour && (
        <button className="floatN" aria-label={"Demander à " + a.name} onClick={() => talk(true)}>
          {a.companion ? companion : <Sparkles />}
        </button>
      )}
      {menu && (
        <Modal title="Mes espaces" close={() => open(false)} wide>
          <div className="doorGrid">
            {domains.map((key) => {
              const [Icon, label, hue, ink, english] = marks[key]
              return (
                <button
                  key={key}
                  onClick={() => route(key)}
                  style={{ "--hue": hue, "--ink": ink } as CSSProperties}
                >
                  <Icon />
                  {lang === fr ? label : english}
                </button>
              )
            })}
            <button onClick={() => route("Importer")}>
              <Import />
              Importer
            </button>
          </div>
          <div className="spread pad">
            <Btn onClick={() => route("Réglages")}>
              <Settings />
              Réglages
            </Btn>
            <Btn
              onClick={() => {
                open(false)
                openSearch()
              }}
            >
              <Search />
              Rechercher <kbd>Ctrl K</kbd>
            </Btn>
          </div>
        </Modal>
      )}
      {digest && (
        <Modal title="À voir aujourd’hui" close={() => expand(false)}>
          <div className="menu">
            {freshHints.slice(0, 3).map((v, i) => (
              <button
                key={i}
                onClick={() => {
                  expand(false)
                  if (v.page === "Futurs") startJob()
                  else route(v.page, v.tab)
                }}
              >
                <div>
                  <b>{v.label}</b>
                  <p>{v.message}</p>
                </div>
                <ChevronRight />
              </button>
            ))}
            <Btn
              onClick={() => {
                configure({ snoozed: t })
                expand(false)
              }}
            >
              Masquer jusqu’à demain
            </Btn>
          </div>
        </Modal>
      )}
      {tour && <Welcome close={() => guide(false)} />}
      {chat && (
        <Modal title={a.companion ? a.name : "ATLAS"} wide close={close}>
          <div className="conversation">
            {a.companion && <div className="chatN">{companion}</div>}
            {question ? (
              <>
                <small className="userV">{question}</small>
                <div aria-live="polite">
                  {!calculating && last && (
                    <>
                      <h2>
                        {last.ask
                          ? "Précisons ensemble"
                          : last.page === "Futurs"
                            ? "Tes futurs possibles"
                            : "Ce que j’ai trouvé"}
                      </h2>
                      <p>{last.answer}</p>
                      <div className="row wrap">
                        {last.page && (
                          <Btn
                            kind="primary"
                            onClick={() => {
                              if (last.context.draft) setDraft(last.context.draft)
                              route(last.page!, last.tab)
                            }}
                          >
                            {last.action}
                            <ArrowRight />
                          </Btn>
                        )}
                        {voice.canSpeak && (
                          <Btn
                            disabled={recording}
                            onClick={() => (playing ? voice.stop() : voice.speak(last.answer))}
                          >
                            {playing ? <Square /> : <Volume2 />}
                            {playing ? "Interrompre" : "Écouter"}
                          </Btn>
                        )}
                        <Btn
                          kind="ghost"
                          onClick={() => {
                            voice.stop()
                            result(undefined)
                            ask("")
                            update("")
                          }}
                        >
                          Nouvel échange
                        </Btn>
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : (
              <>
                <h2>Par où commencer ?</h2>
                {prompts}
              </>
            )}
            {talkbox}
            <div className="footV">
              <AudioLines />
              {demo ? "Données fictives · " : ""}
              {a.keep ? "Journal local activé" : "Échange en mémoire temporaire"}
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
