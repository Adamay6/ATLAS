import { useMemo, useState } from "react"
import {
  CalendarDays,
  Wallet,
  BriefcaseBusiness,
  FileUser,
  Eye,
  ArrowRight,
  History,
  Undo2,
  Check,
} from "lucide-react"
import { all, eur, fmt, groups, spaces, type Row } from "../core"
import { request } from "../ml/data"
import { categories } from "../money"
import { Btn, Card, Tag, Title, useApp } from "../ui"
import { space } from "./state"
import {
  bankLabels,
  bankTable,
  readBank,
  readCalendar,
  readOffer,
  review,
  importPlan,
  undoPlan,
  type Preview,
} from "./connectors"

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Impossible de lire ce document.")
const plural = (n: number, s: string) => n + " " + s + (n > 1 ? "s" : "")
const modes = [
  ["Calendrier", CalendarDays],
  ["Relevé", Wallet],
  ["Offre", BriefcaseBusiness],
  ["CV", FileUser],
] as const
type Mode = (typeof modes)[number][0]

function Corrections({ r, patch }: { r: Row; patch: (v: Partial<Row>) => void }) {
  function input(k: string, label: string, type = "text") {
    return (
      <label>
        {label}
        <input
          type={type}
          value={r[k] ?? ""}
          min={type === "number" ? (k === "amount" ? 0.01 : 1) : undefined}
          step={type === "number" ? (k === "amount" ? 0.01 : 1) : undefined}
          onChange={(e) =>
            patch({
              [k]:
                type === "number"
                  ? e.target.value
                    ? e.target.valueAsNumber
                    : undefined
                  : e.target.value,
            })
          }
        />
      </label>
    )
  }
  function select(k: string, label: string, options: string[]) {
    return (
      <label>
        {label}
        <select
          value={options.includes(r[k]) ? r[k] : ""}
          onChange={(e) => patch({ [k]: e.target.value })}
        >
          {!options.includes(r[k]) && <option value="">Choisir</option>}
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </label>
    )
  }
  return (
    <div className="stack">
      <div className="grid2">
        {input("title", r.kind === "job" ? "Poste" : "Intitulé")}
        {r.kind === "job" ? (
          <>
            {input("company", "Entreprise")}
            {select("space", "Espace de carrière", spaces)}
            {input("place", "Lieu")}
            {input("pay", "Rémunération")}
          </>
        ) : (
          <>
            {input("date", "Date", "date")}
            {r.kind === "event" ? (
              <>
                {input("time", "Heure", "time")}
                {input("duration", "Durée en minutes", "number")}
                {select("group", "Domaine", groups)}
              </>
            ) : (
              <>
                {input("amount", "Montant positif en €", "number")}
                {select("type", "Mouvement", ["Dépense", "Revenu"])}
                {select("cat", "Catégorie", categories)}
              </>
            )}
          </>
        )}
      </div>
      {r.kind !== "tx" && (
        <label>
          {r.kind === "job" ? "Texte conservé avec la candidature" : "Lieu et description"}
          <textarea
            rows={r.kind === "job" ? 6 : 2}
            value={r.offer ?? r.notes ?? ""}
            onChange={(e) => patch({ [r.kind === "job" ? "offer" : "notes"]: e.target.value })}
          />
        </label>
      )}
    </div>
  )
}

function Inspect({
  preview,
  set,
  finish,
  back,
}: {
  preview: Preview
  set: (v: Preview) => void
  finish: () => void
  back: () => void
}) {
  const { d, batch } = useApp()
  const [offset, page] = useState(0),
    [error, fail] = useState("")
  const items = useMemo(() => review(d, preview.drafts), [d, preview.drafts])
  const errors = items.filter((i) => i.include && i.issue).length
  const doubles = items.filter((i) => i.include && i.duplicate).length
  const ready = items.filter((i) => i.include && !i.duplicate && !i.issue).length
  const count = items.length,
    chunk = 6
  const sum = items.reduce(
    (total, x) =>
      total +
      (x.row.kind === "tx" && x.include && !x.duplicate && !x.issue
        ? (x.row.type === "Revenu" ? 1 : -1) * x.row.amount
        : 0),
    0,
  )
  function includeAll(keep: (index: number) => boolean) {
    set({ ...preview, drafts: preview.drafts.map((v, i) => ({ ...v, include: keep(i) })) })
  }
  function commit() {
    try {
      const { rows, delta } = importPlan(d, preview)
      batch(rows, plural(rows.length, "fiche") + " · import terminé", [], delta)
      finish()
    } catch (e) {
      fail(errorText(e))
    }
  }
  return (
    <Card
      title={"Vérifier · " + preview.source}
      action={
        <Btn kind="ghost small" onClick={back}>
          Revenir à la source
        </Btn>
      }
    >
      <div className="stack">
        {preview.warnings.length > 0 && (
          <details className="note" open={!count}>
            <summary>{plural(preview.warnings.length, "point")} à vérifier</summary>
            {preview.warnings.map((w, i) => (
              <p key={i}>{w}</p>
            ))}
          </details>
        )}
        {count === 0 ? (
          <p>Aucune fiche importable. Vérifie le format et les éventuelles exclusions.</p>
        ) : (
          <>
            <div className="row wrap" role="status">
              <Tag c="mint">{ready} à ajouter</Tag>
              {doubles > 0 && <Tag>{plural(doubles, "doublon")} à ignorer</Tag>}
              {errors > 0 && <Tag c="rose">{errors} à corriger</Tag>}
              {items[0].row.kind === "tx" && (
                <b>
                  {all(d, "account").find((x) => x.id === items[0].row.account)?.title} · {eur(sum)}
                </b>
              )}
            </div>
            {count > 1 && (
              <div className="row wrap">
                <Btn kind="small" onClick={() => includeAll(() => true)}>
                  Tout choisir
                </Btn>
                <Btn kind="small" onClick={() => includeAll(() => false)}>
                  Tout écarter
                </Btn>
                {!!errors && (
                  <>
                    <Btn
                      kind="small"
                      onClick={() =>
                        page(Math.floor(items.findIndex((i) => i.include && i.issue) / chunk) * chunk)
                      }
                    >
                      Voir la première erreur
                    </Btn>
                    <Btn
                      kind="small"
                      onClick={() => includeAll((i) => items[i].include && !items[i].issue)}
                    >
                      Écarter les erreurs
                    </Btn>
                  </>
                )}
              </div>
            )}
            {doubles > 0 && (
              <p>ATLAS ignore les doublons détectés. Une correction relance la vérification.</p>
            )}
            {items
              .slice(offset, offset + chunk)
              .map(({ row: r, issue, duplicate, include, detail }, pos) => {
                const index = offset + pos
                const update = (patch: Partial<Row>, checked = include) =>
                  set({
                    ...preview,
                    drafts: preview.drafts.map((x, i) =>
                      i === index ? { ...x, include: checked, row: { ...x.row, ...patch } } : x,
                    ),
                  })
                const date = r.date
                  ? fmt(r.date, { day: "numeric", month: "short", year: "numeric" })
                  : "Date à corriger"
                const desc =
                  r.kind === "job"
                    ? r.company
                    : r.kind === "event"
                      ? [date, r.time, r.duration + " min"].join(" · ")
                      : [date, r.type, eur(r.amount), r.cat].join(" · ")
                return (
                  <div key={r.id} className="block" style={{ overflowWrap: "anywhere" }}>
                    <div className="spread wrap">
                      <label
                        className="row"
                        style={{ flexDirection: "row", cursor: "pointer", fontWeight: 650 }}
                      >
                        <input
                          type="checkbox"
                          style={{ flexShrink: 0 }}
                          checked={include}
                          onChange={(e) => update({}, e.target.checked)}
                        />
                        {r.title || "Sans intitulé"}
                      </label>
                      {!include ? (
                        <Tag>Écartée</Tag>
                      ) : issue ? (
                        <Tag c="rose">À corriger</Tag>
                      ) : duplicate ? (
                        <Tag>Doublon</Tag>
                      ) : (
                        <Tag c="mint">Prête</Tag>
                      )}
                    </div>
                    <p>{desc}</p>
                    <small>{detail}</small>
                    {!!issue && include && <p className="error">{issue}</p>}
                    <details open={r.kind === "job" || !!issue || count === 1 || undefined}>
                      <summary style={{ cursor: "pointer", marginBottom: 10 }}>
                        Vérifier et corriger
                      </summary>
                      <Corrections r={preview.drafts[index].row} patch={update} />
                    </details>
                  </div>
                )
              })}
            {count > chunk && (
              <div className="spread wrap">
                <Btn disabled={!offset} onClick={() => page(offset - chunk)}>
                  Précédent
                </Btn>
                <span>
                  {offset + 1} à {Math.min(offset + chunk, count)} sur {count}
                </span>
                <Btn disabled={offset + chunk >= count} onClick={() => page(offset + chunk)}>
                  Suivant
                </Btn>
              </div>
            )}
            <small>
              En validant, tu confirmes les fiches sélectionnées sur toutes les pages. Tu pourras retirer
              les fiches intactes dans le journal.
            </small>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="row wrap">
              <Btn kind="primary" disabled={!ready || !!errors} onClick={commit}>
                <Check />
                Valider et importer ({ready})
              </Btn>
              <Btn kind="ghost" onClick={finish}>
                Abandonner
              </Btn>
            </div>
          </>
        )}
      </div>
    </Card>
  )
}

function Journal() {
  const { d, batch } = useApp()
  const logs = space(d).imports
  const [chosen, set] = useState("")
  const [limit, more] = useState(12)
  const byId = useMemo(() => new Map(d.rows.map((row) => [row.id, row])), [d.rows])
  const plan = useMemo(
    () => (logs.some((l) => l.id === chosen) ? undoPlan(d, chosen) : null),
    [chosen, d, logs],
  )
  const targets = useMemo(() => new Set(plan?.remove), [plan])
  return (
    <Card title="Journal des imports" icon={<History />}>
      {!logs.length ? (
        <p>Aucun import dans cet espace. Le journal indiquera la date et la source de chaque lot.</p>
      ) : (
        logs.map((l) => (
          <div
            className="block"
            style={{ paddingBlock: 10, borderBottom: "1px solid var(--line)" }}
            key={l.id}
          >
            <div className="spread wrap">
              <div style={{ overflowWrap: "anywhere" }}>
                <b>{l.source}</b>
                <p>
                  {fmt(l.date, { day: "numeric", month: "short", year: "numeric" })}
                  {l.items.length ? " · " + plural(l.items.length, "fiche") : ""}
                </p>
              </div>
              {!!l.items.length && chosen !== l.id && (
                <Btn
                  kind="small"
                  onClick={() => {
                    more(12)
                    set(l.id)
                  }}
                >
                  <Undo2 />
                  Annuler l’import
                </Btn>
              )}
            </div>
            {plan && chosen === l.id && (
              <div className="stack">
                <p>
                  {plan.remove.length} à retirer · {plan.protected} à conserver. ATLAS conserve les
                  fiches modifiées ou liées à d’autres données.
                </p>
                <div style={{ maxHeight: 260, overflowY: "auto" }}>
                  {l.items.slice(0, limit).map(({ id }) => {
                    const r = byId.get(id)
                    return (
                      <div
                        key={id}
                        className="spread wrap"
                        style={{ paddingBlock: 5, overflowWrap: "anywhere" }}
                      >
                        <small>
                          {r?.date && fmt(r.date) + " · "}
                          {r?.title || "Fiche absente"}
                          {r?.kind === "tx"
                            ? " · " + eur(r.amount)
                            : r?.kind === "job"
                              ? " · " + r.company
                              : ""}
                        </small>
                        <Tag c={targets.has(id) ? "rose" : "mint"}>
                          {targets.has(id) ? "Retirer" : "Conserver"}
                        </Tag>
                      </div>
                    )
                  })}
                  {limit < l.items.length && (
                    <Btn kind="small" onClick={() => more(limit + 50)}>
                      Afficher la suite
                    </Btn>
                  )}
                </div>
                <div className="row wrap">
                  {plan.remove.length > 0 && (
                    <Btn
                      onClick={() => {
                        const next = undoPlan(d, l.id)
                        if (next.remove.length)
                          batch([], "Annulation enregistrée", next.remove, next.delta)
                        set("")
                      }}
                    >
                      Confirmer le retrait ({plan.remove.length})
                    </Btn>
                  )}
                  <Btn kind="ghost" onClick={() => set("")}>
                    Fermer
                  </Btn>
                </div>
              </div>
            )}
          </div>
        ))
      )}
    </Card>
  )
}

async function decodeFile(file: File) {
  const bytes = await file.arrayBuffer()
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder("windows-1252").decode(bytes)
  }
}

async function pdfData(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(Error("Lecture du PDF impossible."))
    reader.onload = () => resolve(String(reader.result).split(",")[1])
    reader.readAsDataURL(file)
  })
}

function ImportSpace() {
  const { d, go, create, engine } = useApp()
  const accounts = all(d, "account")
  const [mode, choose] = useState<Mode>("Calendrier")
  const [text, change] = useState(""),
    [pdf, selectFile] = useState<File>()
  const [table, assign] = useState<ReturnType<typeof bankTable>>()
  const [selected, select] = useState("")
  const [error, fail] = useState(""),
    [busy, wait] = useState(false)
  const [preview, inspect] = useState<Preview>()
  const [seq, renew] = useState(0),
    [repeatEnd, setEnd] = useState("")
  const account = accounts.some((a) => a.id === selected) ? selected : accounts[0]?.id || ""
  function clearDraft() {
    inspect(undefined)
    change("")
    assign(undefined)
    selectFile(undefined)
    fail("")
  }
  function reset() {
    clearDraft()
    setEnd("")
    renew((i) => i + 1)
  }
  async function load(file?: File) {
    if (!file) return
    clearDraft()
    wait(true)
    try {
      if (file.size > 5 * 1024 * 1024) throw Error("Fichier supérieur à 5 Mo.")
      if (mode === "Offre" && /\.pdf$/i.test(file.name)) {
        selectFile(file)
        return
      }
      const content = await decodeFile(file)
      if (!content.trim() || content.includes("\u0000"))
        throw Error("Fichier vide ou format non reconnu.")
      if (mode === "Relevé") assign(bankTable(content))
      else change(content)
    } catch (e) {
      fail(errorText(e))
    } finally {
      wait(false)
    }
  }
  async function prepare() {
    wait(true)
    fail("")
    try {
      if (mode === "Calendrier") inspect(readCalendar(d, text, repeatEnd))
      if (mode === "Relevé" && table) inspect(readBank(d, table, account))
      if (mode === "Offre") {
        const source = pdf
          ? (await request<{ text: string }>(d.mode, "pdf", { data: await pdfData(pdf) })).text
          : text
        inspect(readOffer(d, source, !!pdf))
      }
    } catch (e) {
      fail(errorText(e))
    } finally {
      wait(false)
    }
  }
  const bank = mode === "Relevé",
    offer = mode === "Offre"
  const allowPDF = offer && engine.online
  const disabled = bank ? !table || !account : !text.trim() && (!pdf || !allowPDF)
  return (
    <>
      <Title
        text="Imports"
        hint="Vérifie les informations extraites avant de les ajouter à ton espace."
      />
      <div className="stack">
        {d.mode === "demo" && (
          <div className="note">Espace de démonstration · utilise uniquement des exemples fictifs.</div>
        )}
        {preview ? (
          <Inspect preview={preview} set={inspect} finish={reset} back={() => inspect(undefined)} />
        ) : (
          <div className="grid2">
            <Card title="Choisir une source" action={<Tag c="mint">Sur cet appareil</Tag>}>
              <div className="stack">
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,122px),1fr))",
                    gap: 8,
                  }}
                >
                  {modes.map(([m, Icon]) => (
                    <Btn
                      key={m}
                      disabled={busy}
                      kind={m === mode ? "primary" : "small"}
                      onClick={() => {
                        if (mode !== m) {
                          reset()
                          choose(m)
                        }
                      }}
                    >
                      <Icon />
                      {m}
                    </Btn>
                  ))}
                </div>
                {mode === "CV" ? (
                  <>
                    <p>
                      Extrais tes compétences et tes expériences depuis le texte de ton CV
                      {engine.online ? " ou un PDF avec couche texte" : ""}. Choisis les éléments à
                      conserver dans ton profil.
                    </p>
                    <div>
                      <Btn kind="primary" onClick={() => go("Carrière", "CV et preuves")}>
                        Ouvrir CV et preuves
                        <ArrowRight />
                      </Btn>
                    </div>
                  </>
                ) : (
                  <>
                    <p>
                      {bank
                        ? "Choisis un CSV avec en-têtes et un montant signé ou des colonnes débit et crédit."
                        : offer
                          ? "Le poste, l’entreprise, la rémunération et le lieu sont proposés quand ils sont repérés."
                          : "Les événements passent à l’heure de ce PC. ATLAS sépare les journées à minuit."}
                    </p>
                    <label>
                      {bank
                        ? "Relevé CSV"
                        : offer
                          ? allowPDF
                            ? "Offre TXT ou PDF avec texte · 20 pages maximum"
                            : "Offre TXT"
                          : "Calendrier ICS"}{" "}
                      · 5 Mo max.
                      <input
                        key={mode + seq}
                        type="file"
                        accept={bank ? ".csv" : offer ? (allowPDF ? ".txt,.pdf" : ".txt") : ".ics"}
                        disabled={busy}
                        onChange={(e) => load(e.target.files?.[0])}
                      />
                    </label>
                    {bank ? (
                      <>
                        {accounts.length ? (
                          <label>
                            Compte de destination
                            <select value={account} onChange={(e) => select(e.target.value)}>
                              {accounts.map((a) => (
                                <option value={a.id} key={a.id}>
                                  {a.title}
                                </option>
                              ))}
                            </select>
                          </label>
                        ) : (
                          <Btn onClick={() => create("account")}>Créer un compte</Btn>
                        )}
                        {table && (
                          <>
                            <p>{plural(table.rows.length, "ligne")} · Vérifie les colonnes détectées.</p>
                            <div className="grid2">
                              {bankLabels.map((label, i) => (
                                <label key={label}>
                                  {label}
                                  <select
                                    value={table.map[i]}
                                    onChange={(e) => {
                                      const map = [...table.map]
                                      map[i] = +e.target.value
                                      if (map[i] >= 0) {
                                        if (i === 2) map[3] = map[4] = -1
                                        if (i === 3 || i === 4) map[2] = -1
                                      }
                                      assign({ ...table, map })
                                    }}
                                  >
                                    <option value="-1">Non associé</option>
                                    {table.headers.map((h, n) => (
                                      <option key={n} value={n}>
                                        {h || "Colonne " + (n + 1)}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              ))}
                            </div>
                          </>
                        )}
                      </>
                    ) : pdf ? (
                      <p>
                        L’extraction du texte sera effectuée par le moteur local. Le PDF ne sera pas
                        conservé.
                      </p>
                    ) : (
                      <label>
                        {offer ? "Ou colle l’offre" : "Ou colle le contenu ICS"}
                        <textarea
                          rows={6}
                          disabled={busy}
                          value={text}
                          onChange={(e) => {
                            fail("")
                            change(e.target.value)
                          }}
                        />
                      </label>
                    )}
                    {mode === "Calendrier" && /RRULE:(?!.*(?:COUNT|UNTIL)=)/i.test(text) && (
                      <label>
                        Fin des répétitions sans limite · sinon, ces séries seront ignorées
                        <input
                          type="date"
                          min="1900-01-01"
                          max="2200-12-31"
                          value={repeatEnd}
                          onChange={(e) => setEnd(e.target.value)}
                        />
                      </label>
                    )}
                    {offer && !allowPDF && (
                      <small>
                        Pour les PDF, lance le moteur Python d’ATLAS. Les scans nécessitent une
                        transcription.
                      </small>
                    )}
                    {error && (
                      <p className="error" role="alert">
                        {error}
                      </p>
                    )}
                    <div className="row wrap">
                      <Btn kind="primary" disabled={busy || disabled} onClick={prepare}>
                        <Eye />
                        {busy ? "Lecture en cours…" : "Prévisualiser"}
                      </Btn>
                      {(table || text || pdf) && (
                        <Btn kind="ghost" disabled={busy} onClick={reset}>
                          Effacer
                        </Btn>
                      )}
                    </div>
                  </>
                )}
              </div>
            </Card>
            <div className="stack">
              <Journal />
              <Card title="Ce que tu partages">
                <p>
                  Les fichiers restent sur ce PC. Seuls les champs validés entrent dans ATLAS. Retire les
                  coordonnées ou les notes inutiles avant de confirmer.
                </p>
                <p>
                  {mode === "Calendrier"
                    ? "Pour Google Agenda, utilise un export ICS. Aucune synchronisation automatique n’est active."
                    : mode === "CV"
                      ? "Le CV se gère séparément dans ton profil. Son enregistrement ne crée pas de lot dans le journal."
                      : "Les fichiers originaux ne sont pas joints aux fiches."}
                </p>
              </Card>
            </div>
          </div>
        )}
      </div>
    </>
  )
}

export function Imports() {
  const { d } = useApp()
  return <ImportSpace key={d.mode} />
}
