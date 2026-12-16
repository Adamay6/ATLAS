import { Matcher, ProfileCV, SkillGap } from "./ml/Matching"
import { Clipboard, Plus } from "lucide-react"
import { useState } from "react"
import type { Row } from "./core"
import {
  add,
  all,
  events,
  fmt,
  lines,
  monday,
  num,
  profile,
  remaining,
  series,
  spaces,
  states,
  today,
} from "./core"
import { jobStats, match, rank } from "./jobs"
import { masterURL, schools, verified } from "./sources"
import {
  Add,
  Btn,
  Calendar,
  Card,
  Chart,
  Empty,
  Item,
  Link,
  Stats,
  Tabs,
  Tag,
  Title,
  useApp,
} from "./ui"
function Analyzer() {
  const { d, toast, create } = useApp(),
    p = profile(d)
  const [text, set] = useState(""),
    [company, name] = useState(""),
    [title, job] = useState(""),
    [space, type] = useState(spaces[1])
  const m = match(text, p),
    experience = lines(p.experience).sort(
      (a, b) =>
        match(b, p).have.filter((x) => m.have.includes(x)).length -
        match(a, p).have.filter((x) => m.have.includes(x)).length,
    )[0]
  const draft = [
    "Bonjour,",
    "Je souhaite vous proposer ma candidature " +
      (title ? "pour « " + title + " »" : "pour cette offre") +
      (company ? " chez " + company : "") +
      ". " +
      (p.studies ? "Mon parcours actuel en quelques mots — " + p.studies + ". " : "") +
      (p.job ? "Mon objectif professionnel est de devenir " + p.job + "." : ""),
    (m.have.length
      ? "Je souhaite mobiliser mes compétences en " +
        m.have.slice(0, 5).join(", ") +
        " au sein de votre équipe. "
      : "") +
      (experience ? "Une expérience que je serais heureux de vous présenter — " + experience + "." : ""),
    "Je serais ravi d’échanger avec vous sur les missions et les attentes de votre équipe.",
    "Bien cordialement,\n" + p.title,
  ].join("\n\n")
  return (
    <div className="grid2">
      <Card title="Offre à analyser">
        <div className="stack">
          <select aria-label="Type de dossier" value={space} onChange={(e) => type(e.target.value)}>
            {spaces.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <input
            placeholder="Entreprise ou établissement"
            aria-label="Entreprise"
            value={company}
            onChange={(e) => name(e.target.value)}
          />
          <input
            aria-label="Poste"
            placeholder="Poste ou formation"
            value={title}
            onChange={(e) => job(e.target.value)}
          />
          <textarea
            rows={12}
            aria-label="Offre"
            placeholder="Colle l’offre complète ici…"
            value={text}
            onChange={(e) => set(e.target.value)}
          />
          <Btn kind="primary" onClick={() => create("job", { title, company, space, offer: text })}>
            <Plus />
            Créer le dossier
          </Btn>
        </div>
      </Card>
      <div className="stack">
        <Card
          title="Compatibilité lexicale"
          action={<Tag c="lime">{m.score == null ? "À déterminer" : m.score + " %"}</Tag>}
        >
          <p>
            {m.have.length} correspondances sur {m.found.length} compétences reconnues dans le texte. Les
            synonymes sont regroupés. Les négations et les exigences incertaines détectées sont exclues.
          </p>
          <div className="row wrap">
            {m.have.map((x) => (
              <Tag key={x} c="lime">
                {x}
              </Tag>
            ))}
            {m.lack.map((x) => (
              <Tag key={x} c="amber">
                {x}
              </Tag>
            ))}
          </div>
          <p>En vert, tes acquis. En orange, les compétences absentes du profil.</p>
          {text && (
            <>
              <h3>À valoriser dans le CV</h3>
              <p>{m.have.join(", ") || "Vérifie manuellement les prérequis."}</p>
              {experience && <p>{experience}</p>}
            </>
          )}
        </Card>
        {text && <Matcher text={text} />}
        {text && (
          <Card
            title="Message à relire"
            action={
              <Btn
                kind="small"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(draft)
                    toast("Message copié")
                  } catch {
                    toast("Sélectionne le texte pour le copier.")
                  }
                }}
              >
                <Clipboard />
                Copier
              </Btn>
            }
          >
            <p className="pre">{draft}</p>
          </Card>
        )}
      </div>
    </div>
  )
}
function Schools() {
  const { create, d, edit } = useApp()
  return (
    <>
      <Card title="Rentrée 2027 · Mon Master" action={<Link url={masterURL}>Calendrier officiel</Link>}>
        <p>
          Offre le 1ᵉʳ février. Dépôt du 8 février au 23 mars. Réponses de recherche de contrat ou refus
          le 6 mai pour l’alternance. Admission principale du 3 au 14 juin, propositions en alternance
          dès le 10 juin. Phase complémentaire du 17 juin au 15 juillet.
        </p>
        <p>
          Vérification du {verified}. Ces dates concernent la procédure nationale. Le sigle « MAIAFE »
          reste à identifier. IAFA est une piste distincte. Pour le Luxembourg, consulter aussi le{" "}
          <Link url="https://www.uni.lu/en/admissions/bachelor-master/">calendrier général</Link>.
        </p>
        <Btn
          kind="small"
          onClick={() =>
            create("task", {
              title: "Finaliser mes dépôts Mon Master",
              date: "2027-03-23",
              group: "Carrière",
              priority: 1,
            })
          }
        >
          <Plus />
          Préparer une échéance
        </Btn>
      </Card>
      <div className="grid2">
        {schools.map(([title, company, place, notes, url]) => {
          const exists = all(d, "job").find((r) => r.url === url)
          return (
            <Card
              key={title}
              title={<Tag c="iris">{place}</Tag>}
              action={<Link url={url}>Fiche officielle</Link>}
            >
              <h3>{title}</h3>
              <p>
                <b>{company}</b>
              </p>
              <p>{notes}</p>
              <Btn
                onClick={() =>
                  exists
                    ? edit(exists)
                    : create("job", { title, company, place, notes, url, space: spaces[2] })
                }
              >
                {exists ? "Voir mon dossier" : "Ajouter à mes masters"}
              </Btn>
            </Card>
          )
        })}
      </div>
    </>
  )
}
export function Career() {
  const { d, tab, save, edit, create } = useApp(),
    p = profile(d),
    t = today()
  const [space, type] = useState(spaces[0]),
    [view, set] = useState("Kanban"),
    [search, query] = useState("")
  const list = all(d, "job")
    .filter(
      (r) =>
        r.space === space && (r.title + " " + r.company).toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) => rank(b, p).points - rank(a, p).points)
  const stats = jobStats(d),
    weeks = series(12).map((i) => add(monday(t), (i - 11) * 7))
  const value = (r: Row) => {
    const s = match(r.offer || r.title, p).score
    return s == null ? "—" : s + " %"
  }
  return (
    <>
      <Title text="Carrière" hint="De la première piste à la réponse finale.">
        <Add k="job" p={{ space }} />
      </Title>
      <Tabs
        items={[
          "Candidatures",
          "Analyser une offre",
          "CV et preuves",
          "Compétences",
          "Formations 2027",
          "Statistiques",
        ]}
      />
      {tab === "CV et preuves" ? (
        <ProfileCV />
      ) : tab === "Compétences" ? (
        <SkillGap />
      ) : tab === "Analyser une offre" ? (
        <Analyzer />
      ) : tab === "Formations 2027" ? (
        <Schools />
      ) : tab === "Statistiques" ? (
        <>
          <Stats
            items={[
              ["Réponses", stats.answer],
              ["Entretiens", stats.interview],
              ["Refus", stats.refusal],
              ["Délai moyen", stats.delay == null ? "—" : num(stats.delay) + " j"],
            ]}
          />
          <div className="grid2">
            <Card title="Dépôts par semaine">
              <Chart
                data={weeks.map(
                  (w) =>
                    all(d, "job").filter(
                      (r) => r.date >= w && r.date < add(w, 7) && r.status !== states[0],
                    ).length,
                )}
                labels={weeks.map((w) => fmt(w))}
                zero
                c="blue"
                legend="Dépôts"
              />
            </Card>
            <Card title="Conversion par espace">
              {spaces.map((s) => {
                const a = jobStats(d, s)
                return (
                  <Item
                    key={s}
                    title={s}
                    sub={a.n + " envois · " + a.interview + " en entretien"}
                    side={a.win + " acceptés"}
                  />
                )
              })}
              <p>
                Base de calcul · dossiers envoyés. Délai uniquement si les deux dates sont connues. Un
                entretien est compté s’il figure dans le statut ou l’historique.
              </p>
            </Card>
          </div>
        </>
      ) : (
        <>
          <div className="spread wrap">
            <Tabs items={spaces} value={space} set={type} />
            <Tabs items={["Kanban", "Tableau", "Calendrier"]} value={view} set={set} />
          </div>
          <div className="filters">
            <input
              aria-label="Rechercher un dossier"
              placeholder="Filtrer les dossiers…"
              value={search}
              onChange={(e) => query(e.target.value)}
            />
            <small>{list.length} dossier(s) · tri par compatibilité et urgence de relance</small>
          </div>
          {view === "Kanban" ? (
            <div className="board">
              {states.map((s, i) => (
                <div
                  className="lane"
                  key={s}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    const r = list.find((x) => x.id === e.dataTransfer.getData("text/plain"))
                    if (r && r.status !== s) save({ ...r, status: s })
                  }}
                >
                  <div className="spread">
                    <b>
                      <i className={"dot " + ["iris", "blue", "amber", "lime", "rose"][i]} />
                      {s}
                    </b>
                    <small>{list.filter((r) => r.status === s).length}</small>
                  </div>
                  {list
                    .filter((r) => r.status === s)
                    .map((r) => (
                      <button
                        key={r.id}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData("text/plain", r.id)}
                        onClick={() => edit(r)}
                        className="job"
                      >
                        <b>{r.company}</b>
                        <p>{r.title}</p>
                        <small>{r.place}</small>
                        <div className="spread">
                          <Tag c="iris">{value(r)}</Tag>
                          <small>{r.follow && i < 3 ? remaining(r.follow) : fmt(r.date)}</small>
                        </div>
                      </button>
                    ))}
                  <Btn kind="ghost small" onClick={() => create("job", { status: s, space })}>
                    <Plus />
                    Ajouter
                  </Btn>
                </div>
              ))}
            </div>
          ) : view === "Tableau" ? (
            <Card>
              <div className="table">
                <table>
                  <thead>
                    <tr>
                      {["Organisation", "Intitulé", "Statut", "Dépôt", "Relance", "Score"].map((x) => (
                        <th key={x}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((r) => (
                      <tr key={r.id} onClick={() => edit(r)}>
                        <td>
                          <button>{r.company}</button>
                        </td>
                        <td>{r.title}</td>
                        <td>{r.status}</td>
                        <td>{fmt(r.date)}</td>
                        <td>{fmt(r.follow)}</td>
                        <td>{value(r)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!list.length && <Empty />}
            </Card>
          ) : (
            <Calendar
              rows={events(d).filter((r) => list.some((x) => x.id === r.id))}
              create={(date) => create("job", { date, space })}
            />
          )}
        </>
      )}
    </>
  )
}
