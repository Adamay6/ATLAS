import { Database, Download, Plus, ShieldCheck } from "lucide-react"
import { useState } from "react"
import type { Data } from "./core"
import { add, all, asc, fmt, profile, remaining, reminders, today } from "./core"
import { csv, restore, saveFile } from "./io"
import { seed } from "./seeds"
import { sources, verified } from "./sources"
import { Add, Btn, Card, Checklist, Item, Link, List, Modal, Tag, Title, useApp } from "./ui"
export function Admin() {
  const { d, create } = useApp()
  const papers = all(d, "paper").sort(asc)
  return (
    <>
      <Title text="Administratif" hint="Documents, rappels et démarches en France.">
        <Add k="paper" />
      </Title>
      <div className="columns">
        <div className="stack">
          <Card title="Mes démarches">
            <List
              rows={papers}
              render={(r) => (
                <div className="paper">
                  <Item
                    r={r}
                    check
                    sub={
                      r.category +
                      " · " +
                      (r.date
                        ? fmt(r.date, { day: "numeric", month: "long", year: "numeric" })
                        : r.expiry
                          ? fmt(r.expiry + "-01", { month: "long", year: "numeric" }) +
                            " · jour à préciser"
                          : "Sans date")
                    }
                    side={
                      <Tag c={reminders(r).length ? "rose" : "iris"}>
                        {r.done ? "Terminé" : remaining(r.date)}
                      </Tag>
                    }
                  />
                  <Checklist r={r} />
                  {r.date && !!r.alerts?.length && (
                    <p>
                      Rappels · {r.alerts.map((x: string) => fmt(add(r.date, -Number(x)))).join(" · ")}
                    </p>
                  )}
                  <div className="row wrap">
                    <Link url={sources[r.category]}>Portail officiel</Link>
                    {r.url && <Link url={r.url}>Mon lien</Link>}
                    {r.doc && (
                      <a href={r.doc.src} download={r.doc.name}>
                        {r.doc.name}
                      </a>
                    )}
                  </div>
                </div>
              )}
            />
          </Card>
          <Card title="Rappels dans ATLAS">
            <p>
              Les alertes sont affichées à l’ouverture quand un seuil est franchi. Elles restent visibles
              jusqu’à la clôture ou la modification de la démarche. Les délais de rappel sont personnels
              et indépendants des délais administratifs.
            </p>
          </Card>
        </div>
        <Card title="Liens officiels">
          <p>
            Vérification du {verified}. Consulte le portail compétent pour les pièces et conditions à
            jour.
          </p>
          {Object.entries(sources).map(([category, url]) => (
            <div className="spread source" key={category}>
              <Link url={url}>{category}</Link>
              <Btn
                title={"Suivre · " + category}
                kind="icon"
                onClick={() =>
                  create("paper", {
                    title: category,
                    category,
                    todo: "Consulter les consignes officielles\nRéunir les pièces\nConserver le justificatif",
                  })
                }
              >
                <Plus />
              </Btn>
            </div>
          ))}
        </Card>
      </div>
    </>
  )
}
export function Settings() {
  const { d, reset, edit, swap } = useApp(),
    p = profile(d)
  const [file, set] = useState<Data | null>(null),
    [error, fail] = useState("")
  const demo = d.mode === "demo"
  return (
    <>
      <div className="grid2">
        <div className="stack">
          <Card title="Mon profil" action={<Btn onClick={() => edit(p)}>Modifier</Btn>}>
            <h3>{p.title}</h3>
            <p>{p.place}</p>
            <p>{p.studies}</p>
            <p>{p.job}</p>
            <p>{p.skills}</p>
            <p className="pre">{p.experience}</p>
            <p>{p.about}</p>
            <div className="note">
              Disponibilités · {p.open} – {p.close}
              <br />
              Budget alimentaire · {p.food} €/jour
            </div>
          </Card>
          <Card title="Espace actif" action={<Tag c="lime">{demo ? "Démonstration" : "Personnel"}</Tag>}>
            <p>
              Les deux espaces ont leurs propres enregistrements et sauvegardes. Ne saisis aucune donnée
              personnelle dans la démonstration.
            </p>
            <div className="row wrap">
              <Btn kind="primary" onClick={swap}>
                {demo ? "Passer en personnel" : "Passer en démonstration"}
              </Btn>
              <Btn kind="danger" onClick={() => set(seed(d.mode))}>
                {demo ? "Réinitialiser la démo" : "Effacer mon espace personnel"}
              </Btn>
            </div>
          </Card>
        </div>
        <div className="stack">
          <Card title="Sauvegarder et restaurer" icon={<Database />}>
            <p>
              {d.rows.length} fiches dans cet espace. Le fichier JSON inclut le profil, les séances
              terminées et les documents joints. Le CSV exclut les pièces jointes.
            </p>
            <div className="row wrap">
              <Btn
                kind="primary"
                onClick={() => saveFile("atlas-" + d.mode + "-" + today() + ".json", JSON.stringify(d))}
              >
                <Download />
                Sauvegarde JSON
              </Btn>
              <Btn onClick={() => saveFile("atlas-" + d.mode + ".csv", csv(d.rows), "text/csv")}>
                <Download />
                Exporter en CSV
              </Btn>
            </div>
            <label className="block divider">
              Restaurer une sauvegarde JSON
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  e.target.value = ""
                  try {
                    if (f.size > 64000000) throw Error("Fichier trop volumineux.")
                    set(restore(await f.text(), d.mode))
                    fail("")
                  } catch (e) {
                    fail(String(e))
                  }
                }}
              />
            </label>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
          </Card>
          <Card title="Confidentialité" icon={<ShieldCheck />}>
            <p>
              Les données sont enregistrées dans ce navigateur pour cette adresse. Le moteur facultatif
              calcule sur ce PC. Les sauvegardes peuvent inclure le texte du CV, les observations et les
              modèles. Les modèles financiers et comportementaux sont à recalculer après restauration. Le
              stockage IndexedDB et les exports ne sont pas chiffrés par ATLAS. Utilise un compte Windows
              privé et conserve une copie des sauvegardes dans un endroit sûr.
            </p>
            <p>
              Effacer les données du site ou utiliser la navigation privée peut entraîner une perte. Les
              liens officiels s’ouvrent uniquement à ta demande. Aucun compte externe requis.
            </p>
          </Card>
          <Card title="ATLAS · 3.0">
            <p>
              {location.protocol === "file:"
                ? "Version autonome. Garde ce fichier à la même adresse. Pour installer l’application, lance la version Windows locale."
                : "Pour installer ATLAS, utilise la commande d’installation de Chrome ou Edge depuis ce site local."}
            </p>
          </Card>
        </div>
      </div>
      {file && (
        <Modal close={() => set(null)} title="Remplacer les données de cet espace">
          <div className="stack pad">
            <p>
              Les {d.rows.length} fiches actuelles seront remplacées par les {file.rows.length} fiches
              sélectionnées. Exporte une sauvegarde avant de confirmer.
            </p>
            <Btn
              kind="danger"
              onClick={() => {
                reset(file)
                set(null)
              }}
            >
              Confirmer le remplacement
            </Btn>
          </div>
        </Modal>
      )}
    </>
  )
}
