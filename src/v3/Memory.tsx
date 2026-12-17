import { useMemo, useState } from "react"
import { ArrowRight, Check, History, Import, Search, Waypoints } from "lucide-react"
import { by, eur, fmt, num, today } from "../core"
import { names } from "../schema"
import { Btn, Card, Empty, Modal, Tag, Tabs, useApp } from "../ui"
import { space, type Snapshot } from "./state"
import { attention, twin } from "./twin"
import { observe } from "./future"

function Entry({ s, restore }: { s: Snapshot; restore?: (v: Snapshot) => void }) {
  const { d, configure, go } = useApp(),
    a = space(d),
    last = s.trajectory.at(-1)!,
    automatic = observe(d, s)
  const [panel, set] = useState(""),
    [date, day] = useState(
      s.actual?.date ?? automatic?.date ?? (today() < last.date ? today() : last.date),
    ),
    [balance, amount] = useState(String(s.actual?.balance ?? automatic?.actual ?? "")),
    [hours, time] = useState(String(s.actual?.hours ?? "")),
    [note, write] = useState(s.actual?.note ?? "")
  const c = s.choices.find((v) => v.id === s.selection)!,
    expected = s.actual && s.trajectory.find((v) => v.date === s.actual?.date)
  const replace = (actual?: Snapshot["actual"]) => {
    configure(
      { decisions: a.decisions.map((v) => (v.id === s.id ? { ...v, actual } : v)) },
      "Suivi mis à jour",
    )
    set("")
  }
  return (
    <Card
      title={s.name}
      action={
        <Tag c="blue">
          {s.date} · {s.horizon} mois
        </Tag>
      }
    >
      <p>
        Choix · {c.name}. Solde simulé au {fmt(last.date)} de {eur(last.p50)}
        {s.draws ? " (P10–P90 de " + eur(last.p10) + " à " + eur(last.p90) + ")" : ""}.
      </p>
      <p>{s.reason}</p>
      <details>
        <summary>Hypothèses enregistrées</summary>
        {s.choices.map((v) => (
          <p key={v.id}>
            {v.name} · {v.hours} h à {eur(v.rate)} net/h · trajet {v.commute} h · frais{" "}
            {eur(v.weeklyCost)} / semaine · achats {eur(v.purchase)} · revenu et frais mensuels{" "}
            {eur(v.monthlyIncome)} et {eur(v.monthlyCost)} · étude {v.study} h
          </p>
        ))}
        <p>
          Cible {eur(s.priorities.target)} · temps libre min. {s.priorities.minFree} h · risque max.{" "}
          {num(s.priorities.maxRisk * 100)} % · graine {s.seed}
        </p>
      </details>
      {automatic && (
        <p>
          Comptes au {fmt(automatic.date)} · {eur(automatic.actual)} soit {eur(automatic.delta)} d’écart.
          Vérifie que le relevé est complet.
        </p>
      )}
      {s.actual && expected && (
        <div className="note">
          Déclaré au {fmt(s.actual.date)} · {eur(s.actual.balance)} (
          {eur(s.actual.balance - expected.p50)} d’écart avec la trajectoire) · {s.actual.hours} h
          travaillées par semaine au lieu de {c.hours} h. {s.actual.note}
        </div>
      )}
      <div className="row wrap divider">
        <Btn kind="primary" onClick={() => set("follow")}>
          {s.actual ? "Corriger le suivi" : "Saisir le résultat réel"}
        </Btn>
        {restore ? (
          <Btn onClick={() => restore(s)}>Recalculer aujourd’hui</Btn>
        ) : (
          <Btn onClick={() => go("Futurs", "Journal")}>Revoir dans Futurs</Btn>
        )}
        <Btn kind="ghost" onClick={() => set("delete")}>
          Supprimer
        </Btn>
      </div>
      {panel && (
        <Modal
          title={panel === "delete" ? "Supprimer cette décision ?" : "Point de suivi"}
          close={() => set("")}
        >
          <div className="pad stack">
            {panel === "delete" ? (
              <Btn
                kind="danger"
                onClick={() => configure({ decisions: a.decisions.filter((v) => v.id !== s.id) })}
              >
                Confirmer la suppression
              </Btn>
            ) : (
              <>
                <label>
                  Date du constat
                  <input
                    type="date"
                    min={s.date}
                    max={today() < last.date ? today() : last.date}
                    value={date}
                    onChange={(e) => day(e.target.value)}
                  />
                </label>
                <label>
                  Solde observé (€)
                  <input
                    type="number"
                    step=".01"
                    value={balance}
                    onChange={(e) => amount(e.target.value)}
                  />
                </label>
                <label>
                  Travail supplémentaire réel (h / semaine)
                  <input
                    type="number"
                    min={0}
                    max={168}
                    value={hours}
                    onChange={(e) => time(e.target.value)}
                  />
                </label>
                <label>
                  Ce qui a changé
                  <textarea value={note} maxLength={1000} onChange={(e) => write(e.target.value)} />
                </label>
                <Btn
                  kind="primary"
                  disabled={
                    !balance ||
                    !hours ||
                    Math.abs(+balance) > 1e10 ||
                    +hours < 0 ||
                    +hours > 168 ||
                    date < s.date ||
                    date > today() ||
                    !s.trajectory.some((v) => v.date === date)
                  }
                  onClick={() => replace({ date, hours: +hours, balance: +balance, note })}
                >
                  Enregistrer le résultat
                </Btn>
                {s.actual && <Btn onClick={() => replace()}>Retirer le constat</Btn>}
              </>
            )}
          </div>
        </Modal>
      )}
    </Card>
  )
}
export function Journal({ restore }: { restore?: (v: Snapshot) => void }) {
  const { d } = useApp(),
    a = space(d)
  return a.decisions.length ? (
    <>
      {a.decisions.map((v) => (
        <Entry key={v.id} s={v} restore={restore} />
      ))}
    </>
  ) : (
    <Empty>Enregistre un choix dans Futurs pour suivre son évolution ici.</Empty>
  )
}
export function Memory() {
  const { d, go, tab, edit, configure } = useApp(),
    a = space(d),
    t = today()
  const m = useMemo(() => twin(d, t), [d, t]),
    [q, search] = useState(""),
    [count, more] = useState(15),
    [kind, type] = useState("")
  const facts = m.facts
    .filter(
      (v) =>
        (!kind || v.row.kind === kind) &&
        (v.row.title + " " + v.origin + " " + v.kind).toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => b.asOf.localeCompare(a.asOf) || b.when.localeCompare(a.when))
  const hints = attention(d, t)
  return (
    <>
      <div className="spread wrap">
        <div>
          <div className="overV">
            <Waypoints />
            Mémoire locale · {d.mode === "demo" ? "données synthétiques" : "espace personnel"}
          </div>
          <h1>Ce que sait ATLAS</h1>
        </div>
        <Btn onClick={() => go("Importer")}>
          <Import />
          Importer
        </Btn>
      </div>
      <Tabs items={["Repères", "Fiches", "Décisions", "Conversations"]} />
      {tab === "Décisions" ? (
        <Journal />
      ) : tab === "Conversations" ? (
        <Card
          title="Historique local"
          action={
            a.history.length > 0 && (
              <Btn onClick={() => configure({ history: [] })}>Effacer le journal</Btn>
            )
          }
        >
          <label className="row">
            <input
              type="checkbox"
              checked={a.keep}
              onChange={(e) => configure({ keep: e.target.checked, history: [] })}
            />
            Conserver les 30 derniers échanges. Désactiver efface le journal.
          </label>
          {a.history.map((v, i) => (
            <div key={i} className="divider">
              <small>{v.date}</small>
              <h3>{v.question}</h3>
              <p>{v.answer}</p>
              <Btn onClick={() => configure({ history: a.history.filter((_, j) => i !== j) })}>
                Oublier cet échange
              </Btn>
            </div>
          ))}
          {!a.history.length && <Empty>Aucun échange conservé.</Empty>}
        </Card>
      ) : tab === "Fiches" ? (
        <Card title={facts.length + " fiches"} icon={<Search />}>
          <div className="twoV">
            <input
              aria-label="Rechercher une information"
              placeholder="Titre, origine ou type…"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <select aria-label="Filtrer les fiches" value={kind} onChange={(e) => type(e.target.value)}>
              <option value="">Tous les domaines</option>
              {[...new Set(d.rows.map((v) => v.kind))].map((k) => (
                <option key={k} value={k}>
                  {names[k]}
                </option>
              ))}
            </select>
          </div>
          {facts.slice(0, count).map((v) => {
            const r = v.row,
              ids = [...(m.edges.get(r.id) ?? [])]
            return (
              <div key={r.id} className="divider">
                <div className="spread wrap">
                  <button onClick={() => edit(r)}>
                    <b>{r.title}</b>
                    <small>
                      {names[r.kind]} · {v.kind} · {v.origin} · {v.when || "Date inconnue"}
                    </small>
                  </button>
                  <div className="row wrap">
                    <Btn kind="small" onClick={() => edit(r)}>
                      Consulter ou corriger
                    </Btn>
                    {v.checked ? (
                      <Tag c="mint">
                        <Check />
                        Validé {v.asOf}
                      </Tag>
                    ) : (
                      <Btn
                        kind="small"
                        onClick={() =>
                          configure({
                            records: [
                              ...a.records.filter((x) => x.id !== r.id),
                              { id: r.id, origin: v.origin, checked: true, date: t },
                            ],
                          })
                        }
                      >
                        Confirmer la fiche
                      </Btn>
                    )}
                  </div>
                </div>
                {ids.length > 0 && (
                  <details>
                    <summary>{ids.length} relations directes</summary>
                    {ids.slice(0, 20).map((id) => (
                      <Btn kind="ghost small" key={id} onClick={() => edit(by(d, id)!)}>
                        {by(d, id)?.title}
                      </Btn>
                    ))}
                  </details>
                )}
              </div>
            )
          })}
          {facts.length > count && <Btn onClick={() => more(count + 30)}>Afficher la suite</Btn>}
        </Card>
      ) : (
        <div className="grid2">
          <div className="stack">
            <Card title="Informations et sources" icon={<History />}>
              <div className="big">{m.facts.length} fiches</div>
              <p>
                {m.facts.filter((v) => v.checked).length} validées dans cette version · {m.edges.size}{" "}
                reliées à une autre fiche. Une déclaration validée reste une information fournie par toi.
                Les autres sont à vérifier.
              </p>
              <Btn kind="primary" onClick={() => go("Mémoire", "Fiches")}>
                Vérifier mes données <ArrowRight />
              </Btn>
            </Card>
            <Card title="Habitudes estimées">
              <p>
                Part des tâches terminées selon leur heure de départ. Estimation lissée par une loi bêta,
                avec écart-type en points. Les écarts ne prouvent aucun lien de cause à effet.
              </p>
              {m.patterns.map((v) => (
                <div key={v.label} className="source">
                  <b>
                    {v.label} ·{" "}
                    {v.n >= 8 ? num(100 * v.mean) + " % ± " + num(100 * v.sd) : "historique limité"}
                  </b>
                  <p>
                    {v.k} terminées sur {v.n} · {v.reports} reports · écart moyen de durée{" "}
                    {v.n ? num(v.over) + " min" : "inconnu"}
                  </p>
                </div>
              ))}
              <Btn onClick={() => go("Productivité", "Durées réelles")}>Gérer les observations</Btn>
            </Card>
            <Card title="Compétences déclarées">
              <p>{m.skills.join(" · ") || "Aucune compétence enregistrée."}</p>
              <Btn onClick={() => go("Carrière", "CV et preuves")}>Revoir le CV</Btn>
            </Card>
          </div>
          <div className="stack">
            <Card
              title="Recommandations du jour"
              action={
                <Btn kind="small" onClick={() => configure({ snoozed: a.snoozed === t ? "" : t })}>
                  {a.snoozed === t ? "Réactiver" : "Masquer pour aujourd’hui"}
                </Btn>
              }
            >
              {hints.map((v) => (
                <button
                  className="source spread"
                  style={{ width: "100%" }}
                  key={v.label}
                  onClick={() => go(v.page, v.tab)}
                >
                  <span>
                    <b>{v.label}</b>
                    <p>{v.message}</p>
                  </span>
                  <ArrowRight />
                </button>
              ))}
              {!hints.length && <Empty>Pas de signal particulier.</Empty>}
            </Card>
            <Card title="Prédictions financières">
              {m.forecast ? (
                m.forecast.models.map((v) => (
                  <p key={v.h}>
                    {v.h} jours · dépenses {eur(v.amount)} · {v.best} ·{" "}
                    {v.low != null && v.high != null
                      ? eur(v.low) + " à " + eur(v.high)
                      : "intervalle indisponible"}
                  </p>
                ))
              ) : (
                <p>Aucun modèle à jour sur ce jeu de données.</p>
              )}
              <Btn onClick={() => go("ML Lab")}>Examiner les modèles</Btn>
            </Card>
            <Card title="Hypothèses et résultats">
              <p>{a.decisions.length} décisions conservées avec leur trajectoire d’origine.</p>
              <Btn onClick={() => go("Mémoire", "Décisions")}>Comparer au réel</Btn>
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
