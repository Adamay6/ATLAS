import { Check, Download, Trash2 } from "lucide-react"
import { useState } from "react"
import type { Row } from "./core"
import { all, by, desc, fmt } from "./core"
import { fingerprint } from "./io"
import { match } from "./jobs"
import { flows } from "./money"
import { days, fields, linked, names, prepare, validate, visible } from "./schema"
import { sources } from "./sources"
import { Btn, Link, Modal, useApp } from "./ui"
export function Editor({ initial, close }: { initial: Row; close: () => void }) {
  const { d, batch } = useApp(),
    [r, set] = useState(initial),
    [err, error] = useState(""),
    [deleting, del] = useState(false),
    [busy, wait] = useState(false),
    [dup, duplicate] = useState(false)
  const k = r.kind,
    old = by(d, r.id)
  function change(key: string, v: any) {
    error("")
    duplicate(false)
    del(false)
    set((x) => ({ ...x, [key]: v }))
  }
  function submit() {
    const row = prepare(r, old)
    const issue = validate(d, row)
    if (issue) return error(issue)
    if (
      k === "tx" &&
      !dup &&
      flows(d, row.date).some((x) => x.id !== row.id && fingerprint(x) === fingerprint(row))
    ) {
      duplicate(true)
      error("Une opération identique existe déjà. Confirme pour conserver les deux.")
      return
    }
    batch([row], old ? "Modifications enregistrées" : "Ajout enregistré")
    close()
  }
  function remove() {
    const q = linked(d, r)
    if (q)
      return error(
        "Cette fiche est utilisée par « " + q.title + " ». Modifie ou retire d’abord cette référence.",
      )
    if (!deleting) {
      del(true)
      return
    }
    batch([], "Fiche supprimée", [r.id])
    close()
  }
  const skill = k === "job" ? match(r.offer || r.title, all(d, "profile")[0]) : null
  return (
    <Modal
      title={k === "profile" ? names[k] : (old ? "Modifier · " : "Ajouter · ") + names[k]}
      close={close}
      wide
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div className="scrollForm">
          {k === "account" && (
            <p>
              Société Générale, TF Bank, BoursoBank ou espèces. Utilise le solde de départ avant la
              première opération saisie.
            </p>
          )}
          {k === "repeat" && (
            <p>
              Chaque échéance est comptée automatiquement dès la date choisie. Une modification recalcule
              tout l’historique de cette série.
            </p>
          )}
          {k === "sim" && <p>Hypothèses modifiables. Aucune somme n’est ajoutée aux comptes.</p>}
          {k === "profile" && (
            <p>Paramètres locaux. Le poids estimé reste séparé des pesées du journal.</p>
          )}
          {k === "sem" && <p>Règles de simulation à vérifier dans les modalités de ta formation.</p>}
          {k === "paper" && (
            <p>
              Les rappels apparaissent dans ATLAS avec une date exacte. La date complète prime sur le
              mois.
            </p>
          )}
          <div className="formgrid">
            {fields[k]
              .filter((q) => visible(r, q))
              .map((q) => {
                const { key, type, required, label } = q,
                  v = r[key],
                  list = q.ref
                    ? all(d, q.ref)
                        .filter((x) => x.id !== r.id)
                        .sort(desc)
                    : []
                const opts = q.ref
                  ? list.map((x) => [x.id, x.title + (x.date ? " · " + fmt(x.date) : "")])
                  : q.options?.map((x) => [
                      x,
                      key === "days" || key === "weekday"
                        ? days[+x]
                        : key === "priority"
                          ? ["", "Haute", "Normale", "Basse"][+x]
                          : x,
                    ]) || []
                const ctrl = {
                  id: "f-" + key,
                  required,
                  value: v ?? "",
                  onChange: (e: any) =>
                    change(
                      key,
                      type === "number" && e.target.value !== ""
                        ? Number(e.target.value)
                        : e.target.value,
                    ),
                }
                return (
                  <div
                    key={key}
                    className={"field " + (q.full ? "span " : "") + (type === "checkbox" ? "bool" : "")}
                  >
                    {type !== "checkbox" && (
                      <label htmlFor={ctrl.id}>
                        {label}
                        {required ? " *" : ""}
                      </label>
                    )}
                    {type === "select" ? (
                      <select {...ctrl}>
                        {(q.ref || !required) && (
                          <option value="">{required ? "Sélectionner…" : "Aucun"}</option>
                        )}
                        {opts.map(([id, text]) => (
                          <option key={id} value={id}>
                            {text}
                          </option>
                        ))}
                      </select>
                    ) : type === "multi" ? (
                      <div className="row wrap options">
                        {opts.length ? (
                          opts.map(([id, text]) => (
                            <label key={id}>
                              <input
                                type="checkbox"
                                checked={v?.includes(id) || false}
                                onChange={() =>
                                  change(
                                    key,
                                    v?.includes(id)
                                      ? v.filter((x: string) => x !== id)
                                      : [...(v || []), id],
                                  )
                                }
                              />
                              {text}
                            </label>
                          ))
                        ) : (
                          <small>Aucun élément disponible</small>
                        )}
                      </div>
                    ) : type === "checkbox" ? (
                      <label>
                        <input
                          id={ctrl.id}
                          type="checkbox"
                          checked={!!v}
                          onChange={(e) => change(key, e.target.checked)}
                        />
                        {label}
                      </label>
                    ) : type === "file" ? (
                      <>
                        {v && (
                          <div className="spread">
                            <a download={v.name} href={v.src}>
                              <Download />
                              {v.name}
                            </a>
                            <Btn kind="small" onClick={() => change(key, undefined)}>
                              Retirer
                            </Btn>
                          </div>
                        )}
                        <input
                          type="file"
                          id={ctrl.id}
                          accept=".png,.jpg,.jpeg,.webp,.pdf"
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (!file) return
                            if (
                              file.size > 5 * 1024 * 1024 ||
                              !["application/pdf", "image/jpeg", "image/webp", "image/png"].includes(
                                file.type,
                              )
                            )
                              return error("PDF ou image de 5 Mo maximum.")
                            const reader = new FileReader()
                            wait(true)
                            reader.onerror = () => {
                              wait(false)
                              error("Lecture impossible.")
                            }
                            reader.onload = () => {
                              wait(false)
                              change(key, { name: file.name, src: reader.result })
                            }
                            reader.readAsDataURL(file)
                          }}
                        />
                      </>
                    ) : type === "textarea" ? (
                      <textarea {...ctrl} rows={3} />
                    ) : (
                      <input
                        {...ctrl}
                        type={type}
                        step={q.step}
                        min={type === "date" ? "1900-01-01" : q.min}
                        max={type === "date" ? "2200-12-31" : q.max}
                        maxLength={500}
                      />
                    )}
                    {q.ref && required && !list.length && (
                      <small>Crée d’abord une fiche « {names[q.ref]} ».</small>
                    )}
                  </div>
                )
              })}
          </div>
          {k === "paper" && <Link url={sources[r.category]}>Consulter le portail officiel</Link>}
          {r.url && (
            <div>
              <Link url={r.url}>Ouvrir le lien enregistré</Link>
            </div>
          )}
          {skill && (
            <div className="note">
              <b>Compatibilité · {skill.score === null ? "indéterminée" : skill.score + " %"}</b>
              <p>
                {skill.have.length} compétences du profil sur {skill.found.length} détectées. À vérifier
                ou à développer · {skill.lack.join(", ") || "—"}
              </p>
              <b>Historique</b>
              {r.history?.map((h: any, i: number) => (
                <p key={i}>
                  {fmt(h.date)} · {h.status}
                </p>
              ))}
            </div>
          )}
        </div>
        {err && (
          <div role="alert" className="error">
            {err}
          </div>
        )}
        <div className="dialogFoot spread">
          {old && k !== "profile" ? (
            <Btn kind="danger" onClick={remove}>
              <Trash2 />
              {deleting ? "Confirmer la suppression" : "Supprimer"}
            </Btn>
          ) : (
            <span />
          )}
          <div className="row">
            <Btn kind="ghost" onClick={close}>
              Annuler
            </Btn>
            <Btn type="submit" kind="primary" disabled={busy}>
              <Check />
              {dup ? "Garder le doublon" : "Enregistrer"}
            </Btn>
          </div>
        </div>
      </form>
    </Modal>
  )
}
