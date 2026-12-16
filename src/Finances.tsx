import { Forecasts } from "./ml/Lab"
import { AlertTriangle, ArrowLeftRight, FileDown, Upload, Wallet } from "lucide-react"
import { useState } from "react"
import type { Row } from "./core"
import { add, all, by, desc, eur, first, fmt, gap, month, profile, series, sum, today } from "./core"
import { GoalRow } from "./Home"
import { Simulator } from "./Intelligence"
import { csv, importBank, parseCSV, saveFile } from "./io"
import { account, anomaly, finances, sign } from "./money"
import {
  Add,
  Btn,
  Card,
  Chart,
  Choice,
  Item,
  List,
  Meter,
  Modal,
  Open,
  Stats,
  Tabs,
  Title,
  useApp,
} from "./ui"
function BankImport({ close }: { close: () => void }) {
  const { d, batch } = useApp(),
    accounts = all(d, "account")
  const [account, set] = useState(accounts[0].id),
    [data, parsed] = useState<string[][]>([]),
    [map, bind] = useState<number[]>([]),
    [error, fail] = useState("")
  const res = data.length ? importBank(d, data.slice(1), map, account) : null
  return (
    <Modal title="Importer un relevé CSV" close={close} wide>
      <div className="scrollForm stack">
        <p>
          UTF-8, en-têtes en première ligne. Les montants signés négatifs sont des dépenses. Les
          virements se saisissent à part.
        </p>
        <Choice label="Compte" items={accounts} value={account} set={set} />
        <input
          aria-label="Relevé"
          type="file"
          accept=".csv,.txt"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            try {
              if (f.size > 4000000) throw Error("Découpe le relevé en fichiers de 4 Mo maximum.")
              const a = parseCSV(await f.text())
              if (a.length > 10001) throw Error("10 000 lignes maximum par fichier.")
              parsed(a)
              bind(
                [
                  /date|jour/i,
                  /libell|title|nom|description/i,
                  /montant|amount|valeur/i,
                  /d.bit/i,
                  /cr.dit/i,
                  /^type$/i,
                  /cat/i,
                ].map((re) => a[0].findIndex((x) => re.test(x))),
              )
              fail("")
            } catch (e) {
              parsed([])
              fail(String(e))
            }
          }}
        />
        {error && <div role="alert">{error}</div>}
        {res && (
          <>
            <div className="formgrid">
              {[
                "Date",
                "Libellé",
                "Montant signé",
                "Débit si pas de montant",
                "Crédit si pas de montant",
                "Type facultatif",
                "Catégorie facultative",
              ].map((l, i) => (
                <label key={l}>
                  {l}
                  <select
                    value={map[i]}
                    onChange={(e) => bind(map.map((x, j) => (j === i ? +e.target.value : x)))}
                  >
                    <option value="-1">Ignorer</option>
                    {data[0].map((x, j) => (
                      <option value={j} key={j}>
                        {x}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p>
              {res.good.length} à importer · {res.duplicates.length} doublons exclus · {res.bad.length}{" "}
              lignes invalides {res.bad.length ? "(" + res.bad.slice(0, 10).join(", ") + ")" : ""}
            </p>
            {res.good.slice(0, 5).map((r) => (
              <div className="spread" key={r.id}>
                {r.title} · {r.date} · {r.cat}
                <b>{eur(sign(r))}</b>
              </div>
            ))}
            <Btn
              kind="primary"
              disabled={!account || !res.good.length}
              onClick={() => {
                batch(res.good, "Relevé importé")
                close()
              }}
            >
              Importer {res.good.length} opération{res.good.length > 1 ? "s" : ""}
            </Btn>
          </>
        )}
      </div>
    </Modal>
  )
}
export function Finance() {
  const { d, tab, create, edit } = useApp(),
    p = profile(d),
    t = today(),
    f = finances(d),
    has = !!f.accounts.length
  const [upload, show] = useState(false),
    [search, query] = useState(""),
    [acc, choose] = useState(""),
    [m, set] = useState(""),
    [limit, more] = useState(40)
  const view = tab || "Synthèse"
  const list = [
    ...f.tx,
    ...f.future.filter((r) => r.kind === "tx"),
    ...all(d, "tx").filter((r) => r.date > add(t, 90)),
  ]
    .filter(
      (r) =>
        (!m || month(r.date) === m) &&
        (!acc || r.account === acc || r.to === acc) &&
        (r.title + " " + r.cat).toLowerCase().includes(search.toLowerCase()),
    )
    .sort(desc)
  const cats = [...new Set(f.out.map((r) => r.cat))]
    .map((c) => ({
      c,
      v: sum(
        f.out.filter((r) => r.cat === c),
        (r) => r.amount,
      ),
    }))
    .sort((a, b) => b.v - a.v)
  const a = series(gap(first(t), t) + 1).map((i) => add(first(t), i)),
    days = series(91)
  const row = (r: Row) => (
    <Item
      r={r}
      title={r.title}
      sub={[
        fmt(r.date),
        by(d, r.account)?.title,
        r.type === "Virement" ? "vers " + by(d, r.to)?.title : r.cat,
        r.kind === "repeat" ? "Récurrent" : r.fixed ? "Fixe" : r.type === "Dépense" ? "Variable" : "",
      ]
        .filter(Boolean)
        .join(" · ")}
      side={
        <span className={sign(r) > 0 ? "lime" : ""}>
          {anomaly(r, f.tx) && <AlertTriangle className="amber" />}{" "}
          {eur(r.type === "Virement" ? r.amount : sign(r))}
        </span>
      }
    />
  )
  return (
    <>
      <Title text="Finances" hint="Soldes, dépenses et scénarios en euros.">
        {has ? (
          <>
            <Btn onClick={() => show(true)}>
              <Upload />
              Importer
            </Btn>
            <Add k="tx" />
          </>
        ) : (
          <Add k="account" />
        )}
      </Title>
      <Tabs items={["Synthèse", "Comptes", "Transactions", "Récurrences", "Prévisions", "Simulateur"]} />
      {view === "Simulateur" ? (
        <Simulator />
      ) : !has ? (
        <Card title="Ton premier compte">
          <p>
            Ajoute un compte ou tes espèces avec un solde de départ. Tu pourras ensuite saisir ou
            importer tes opérations.
          </p>
          <Add k="account" />
        </Card>
      ) : (
        <>
          <Stats
            items={[
              ["Solde total", eur(f.bal)],
              ["Dépenses du mois", eur(f.spent)],
              ["Reste à vivre", eur(f.available)],
              ["Par jour", eur(f.perDay), f.days + " jours restants"],
            ]}
          />
          {view === "Synthèse" && (
            <div className="grid2">
              <div className="stack">
                <Card title="Dépenses cumulées" action={<Open to="Finances" tab="Transactions" />}>
                  <Chart
                    data={a.map((s) =>
                      sum(
                        f.out.filter((r) => r.date <= s),
                        (r) => r.amount,
                      ),
                    )}
                    zero
                    labels={a.map((s) => fmt(s))}
                    unit="€"
                    legend="Dépenses"
                  />
                  <div className="facts">
                    {cats.map(({ c, v }) => (
                      <div key={c}>
                        <div className="spread">
                          {c}
                          <b>{eur(v)}</b>
                        </div>
                        <Meter value={(100 * v) / f.spent} />
                      </div>
                    ))}
                  </div>
                </Card>
                <Card
                  title="Épargne"
                  action={<Add k="goal" kind="small" p={{ group: "Finances", unit: "€" }} />}
                >
                  <List
                    rows={all(d, "goal").filter((r) => r.group === "Finances")}
                    render={(r) => <GoalRow r={r} />}
                  />
                </Card>
              </div>
              <div className="stack">
                <Card
                  title="Budget alimentaire"
                  action={
                    <Btn kind="small" onClick={() => edit(p)}>
                      Ajuster
                    </Btn>
                  }
                >
                  <strong className="big">{eur(f.eaten / a.length)} / jour</strong>
                  <p>
                    {eur(f.eaten)} dépensés pour une cible cumulée de {eur(p.food * a.length)}.
                  </p>
                  <Meter
                    value={p.food ? (100 * f.eaten) / a.length / p.food : 0}
                    c={f.eaten > p.food * a.length ? "amber" : "lime"}
                  />
                </Card>
                <Card title="Reste à vivre">
                  <p>
                    {eur(f.bal)} de solde + {eur(f.fixed)} de flux prévus − {eur(f.reserve)} d’épargne
                    réservée. Division par {f.days} jours, aujourd’hui compris.
                  </p>
                  <p>
                    Dépenses fixes ·{" "}
                    {eur(
                      sum(
                        f.out.filter((r) => r.fixed || r.kind === "repeat"),
                        (r) => r.amount,
                      ),
                    )}{" "}
                    · Variables ·{" "}
                    {eur(
                      sum(
                        f.out.filter((r) => !r.fixed && r.kind !== "repeat"),
                        (r) => r.amount,
                      ),
                    )}
                  </p>
                </Card>
                <Card title="Derniers mouvements" action={<Open to="Finances" tab="Transactions" />}>
                  <List rows={f.tx.sort(desc).slice(0, 5)} render={row} />
                </Card>
              </div>
            </div>
          )}
          {view === "Comptes" && (
            <Card
              title="Mes comptes"
              action={
                <>
                  <Add k="account" kind="small" />
                  {f.accounts.length > 1 && (
                    <Btn onClick={() => create("tx", { type: "Virement", to: f.accounts[1].id })}>
                      <ArrowLeftRight />
                      Virement
                    </Btn>
                  )}
                </>
              }
            >
              <List
                rows={f.accounts}
                render={(a) => (
                  <Item
                    r={a}
                    leading={<Wallet />}
                    sub={"Départ · " + eur(a.balance)}
                    side={eur(account(a, f.tx))}
                  />
                )}
              />
            </Card>
          )}
          {view === "Transactions" && (
            <Card
              title="Journal"
              action={
                <Btn
                  disabled={!list.length}
                  onClick={() => saveFile("atlas-operations.csv", csv(list), "text/csv")}
                >
                  <FileDown />
                  CSV
                </Btn>
              }
            >
              <div className="filters">
                <input
                  type="search"
                  placeholder="Libellé, catégorie…"
                  aria-label="Rechercher une opération"
                  value={search}
                  onChange={(e) => query(e.target.value)}
                />
                <input aria-label="Mois" type="month" value={m} onChange={(e) => set(e.target.value)} />
                <Choice value={acc} set={choose} items={f.accounts} label="Tous les comptes" />
              </div>
              <p>
                Un triangle indique un montant inhabituel. Modifier une opération récurrente modifie la
                série.
              </p>
              <List rows={list.slice(0, limit)} render={row} />
              {limit < list.length && <Btn onClick={() => more(limit + 40)}>Afficher plus</Btn>}
            </Card>
          )}
          {view === "Récurrences" && (
            <Card
              title="Revenus, abonnements et prélèvements"
              action={<Add k="repeat" p={{ fixed: true }} />}
            >
              <List
                rows={all(d, "repeat")}
                render={(r) => (
                  <Item
                    r={r}
                    sub={r.freq + " · dès le " + fmt(r.date) + (r.end ? " au " + fmt(r.end) : "")}
                    side={eur(sign(r))}
                  />
                )}
              />
              <p>
                Chaque occurrence compte au jour prévu. Lors d’un import, vérifie les libellés pour
                éviter un double comptage.
              </p>
            </Card>
          )}
          {view === "Prévisions" && (
            <>
              <Forecasts />
              <Card title="Solde estimé">
                <Stats items={[7, 30, 90].map((i) => ["Dans " + i + " jours", eur(f.predict(i))])} />
                <Chart
                  data={days.map(f.predict)}
                  labels={days.map((i) => fmt(add(t, i)))}
                  legend="Solde estimé"
                  unit="€"
                />
                <p>
                  Mouvements prévus, {eur(p.food)} par jour de nourriture, déduction faite des repas déjà
                  planifiés, et {eur(f.daily)} par jour de dépenses variables hors repas.
                </p>
                <p>
                  {f.daily
                    ? "Estimation sur " + f.n + " débits couvrant " + f.span + " jours."
                    : "Historique insuffisant pour extrapoler les dépenses variables hors repas (6 achats sur au moins 14 jours). Projection partielle."}{" "}
                  Hors revenus hypothétiques.
                </p>
              </Card>
              <Card title="Montants inhabituels">
                <List
                  rows={f.tx
                    .filter((r) => !d.lab?.normal?.includes(r.id) && anomaly(r, f.tx))
                    .sort(desc)}
                  render={(r) => (
                    <Item
                      r={r}
                      sub={"Seuil de sa catégorie · " + eur(anomaly(r, f.tx)!.limit)}
                      side={eur(r.amount)}
                    />
                  )}
                  empty="Aucun signal détecté. Six achats antérieurs par catégorie sont nécessaires."
                />
              </Card>
            </>
          )}
        </>
      )}
      {upload && <BankImport close={() => show(false)} />}
    </>
  )
}
