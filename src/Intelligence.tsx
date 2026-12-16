import { Simulations } from "./ml/Sim"
import { Plus, Save, SlidersHorizontal, Sparkles } from "lucide-react"
import { useState } from "react"
import type { Row } from "./core"
import { all, by, duration, eur, fmt, make, num, profile, series } from "./core"
import { insights } from "./insights"
import { finances, scenario } from "./money"
import { plan } from "./planning"
import { days } from "./schema"
import { simDefaults } from "./seeds"
import { checkShift } from "./shift"
import { Add, Btn, Card, Chart, Choice, Item, List, Open, Range, Tabs, Tag, Title, useApp } from "./ui"
export function Simulator() {
  const { d, create, save } = useApp(),
    p = profile(d),
    scenarios = all(d, "sim")
  const initial =
    scenarios[0] ||
    make("sim", "Simulation libre", { ...simDefaults, hours: 0, commute: 0, meals: p.food })
  const [r, set] = useState<Row>(initial),
    s = scenario(r, p.food),
    f = finances(d),
    schedule = plan(d)
  const service = checkShift(d, r)
  const available = schedule.capacity / 60,
    spare = Math.max(0, available - schedule.scheduled / 60),
    study = schedule.study / 60
  const over = Math.max(0, s.load - spare),
    loss = Math.min(study, over)
  function slider(k: string, label: string, max: number, unit: string, step = 0.5) {
    return (
      <Range
        label={label}
        value={r[k]}
        max={max}
        unit={unit}
        step={step}
        set={(v) => set({ ...r, [k]: v })}
      />
    )
  }
  return (
    <>
      <div className="grid2 simgrid">
        <Card title="Hypothèses" icon={<SlidersHorizontal />} action={<Tag c="amber">Non engagé</Tag>}>
          <Choice
            value={scenarios.some((x) => x.id === r.id) ? r.id : ""}
            items={scenarios}
            label="Simulation libre"
            set={(v) =>
              set(
                by(d, v) ||
                  make("sim", "Simulation libre", {
                    ...simDefaults,
                    meals: p.food,
                    hours: 0,
                    commute: 0,
                  }),
              )
            }
          />
          <div className="formgrid">
            <label>
              Jour du service
              <select value={r.weekday || "6"} onChange={(e) => set({ ...r, weekday: e.target.value })}>
                {days.map((s, i) => (
                  <option key={s} value={String(i)}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Début supposé
              <input
                type="time"
                required
                value={r.time || "09:00"}
                onChange={(e) => set({ ...r, time: e.target.value || "09:00" })}
              />
            </label>
          </div>
          {slider("hours", "Emploi par semaine", 35, "h")}
          {slider("rate", "Brut horaire", 35, "€", 0.01)}
          {slider("tutor", "Tutorat par semaine", 20, "h")}
          {slider("tRate", "Tutorat brut par heure", 40, "€", 0.25)}
          {slider("ratio", "Part nette estimée", 100, "%", 1)}
          {slider("meals", "Alimentation par jour", 25, "€")}
          {slider("commute", "Transport par semaine", 15, "h")}
          {slider("travelCost", "Frais en plus par semaine", 60, "€", 1)}
          {slider("save", "Épargne en plus sur 30 jours", 1500, "€", 10)}
          <div className="row wrap divider">
            {by(d, r.id) && (
              <Btn kind="primary" onClick={() => save(r)}>
                <Save />
                Mettre à jour
              </Btn>
            )}
            <Btn
              onClick={() => {
                const { id, ...copy } = r
                create("sim", { ...copy, title: r.title + " · variante" })
              }}
            >
              <Plus />
              Nouvelle variante
            </Btn>
          </div>
        </Card>
        <div className="stack">
          <Card title="Impact financier à 90 jours" icon={<Sparkles />}>
            <strong className={"giant " + (s.delta < 0 ? "rose" : "lime")}>
              {s.delta > 0 ? "+" : ""}
              {eur(s.curve[90])}
            </strong>
            <p>
              Écart cumulé par rapport à ton budget de {eur(p.food)} par jour sans ce travail
              supplémentaire.
            </p>
            <Chart
              data={s.curve}
              labels={series(91).map((i) => "J+" + i)}
              legend="Écart"
              unit="€"
              zero
            />
            <div className="facts">
              {[
                ["Brut hebdomadaire", eur(s.gross)],
                ["Net estimé sur 30 jours", eur((s.net * 30) / 7)],
                ["Effet des repas sur 90 jours", eur((p.food - r.meals) * 90)],
                [
                  "Solde simulé à 90 jours",
                  f.accounts.length ? eur(f.predict(90) + s.curve[90]) : "Compte requis",
                ],
              ].map(([l, x]) => (
                <div key={l} className="spread">
                  <span>{l}</span>
                  <b>{x}</b>
                </div>
              ))}
            </div>
          </Card>
          <Card title="Temps et études" action={<Open to="Productivité" tab="Planning" />}>
            <p>
              L’emploi, le tutorat et les trajets mobilisent <b>{num(s.load)} h</b> sur les sept
              prochains jours.
            </p>
            <div className="facts">
              <div className="spread">
                Marge avant / après
                <b>
                  {num(spare)} h / {num(Math.max(0, spare - s.load))} h
                </b>
              </div>
              <div className="spread">
                Révisions à déplacer au maximum
                <b>
                  {num(loss)} h sur {num(study)} h
                </b>
              </div>
            </div>
            <p>
              {over > 0
                ? "Il manque " + num(over) + " h si tout le travail empiète sur la plage disponible."
                : "Le volume tient dans la marge théorique."}{" "}
              Le calcul utilise les plages du profil après les activités fixes et les tâches proposées.
              Les horaires du contrat restent à confirmer.
            </p>
          </Card>
          {r.hours > 0 && (
            <Card title="Tester le service dans l’agenda" action={<Open to="Calendrier" />}>
              {service ? (
                <>
                  <p>
                    Le {fmt(service.date)} à {service.slot.time}, pendant{" "}
                    {duration(service.slot.duration)}. Les trajets sont répartis à parts égales avant et
                    après le service.
                  </p>
                  <div className="facts">
                    <div className="spread">
                      Disponibilité consommée<b>{duration(service.lost)}</b>
                    </div>
                    <div className="spread">
                      Études proposées avant / après
                      <b>
                        {duration(service.before.study)} / {duration(service.after.study)}
                      </b>
                    </div>
                  </div>
                  {service.conflicts.length ? (
                    <p className="rose">
                      Chevauchement avec {service.conflicts.map((x) => x.title).join(", ")}.
                    </p>
                  ) : (
                    <p>Aucun conflit avec les événements fixes saisis.</p>
                  )}
                  {service.rest && <p className="amber">Le service empiète sur le repos habituel.</p>}
                  <p>
                    Le planificateur recalcule les tâches sur sept jours, en réservant le service et les
                    trajets. Les créneaux déjà validés restent fixes. Le tutorat sans horaire est exclu
                    de ce test. Une journée indisponible dans le profil est déjà hors planning.
                  </p>
                </>
              ) : (
                <p>
                  Le service doit tenir dans une seule journée à venir, trajets inclus. Pour plusieurs
                  services, utilise l’estimation globale de temps ci-dessus.
                </p>
              )}
            </Card>
          )}
          <Card title="Objectif d’épargne">
            <h3>
              {s.need === null
                ? "Renseigne un taux net positif"
                : num(Math.ceil(s.need * 10) / 10) + " h d’emploi par semaine"}
            </h3>
            <p>
              Pour dégager {eur(r.save)} supplémentaires en 30 jours, tutorat inclus.{" "}
              {s.need !== null && s.need + r.tutor + r.commute > spare
                ? "Cela dépasse la marge disponible."
                : ""}
            </p>
            <details>
              <summary>Calcul et limites</summary>
              <p>
                Besoin hebdomadaire = objectif × 7/30 + frais + 7 × écart alimentaire − tutorat net.
                Division par le taux horaire net, arrondi au dixième supérieur, minimum zéro.
              </p>
              <p>
                Le net est une hypothèse de {r.ratio} % du brut. Les montants sont lissés sur 7 jours
                sans impôt, congés ni calendrier de paie. Les frais saisis restent actifs même à zéro
                heure. Le solde simulé applique l’écart à la prévision des finances. Aucune opération
                n’est créée.
              </p>
            </details>
          </Card>
        </div>
      </div>
      <Card title="Comparer les scénarios enregistrés" action={<Add k="sim" />}>
        <List
          rows={scenarios}
          render={(q) => {
            const x = scenario(q, p.food)
            return (
              <Item
                r={q}
                sub={
                  num(x.load) +
                  " h/semaine avec trajet · " +
                  eur((x.net * 30) / 7) +
                  " net estimé sur 30 j"
                }
                side={<Tag c={x.delta < 0 ? "rose" : "lime"}>{eur(x.curve[90])} sur 90 j</Tag>}
              />
            )
          }}
        />
      </Card>
    </>
  )
}
export function Intelligence() {
  const { d, tab, sub } = useApp(),
    items = insights(d)
  return (
    <>
      <Title text="Atlas Intelligence" hint="Les décisions à examiner à partir de tes données locales.">
        {tab !== "Et si…" && (
          <Btn kind="primary" onClick={() => sub("Et si…")}>
            <SlidersHorizontal />
            Simuler un changement
          </Btn>
        )}
      </Title>
      <Tabs items={["Recommandations", "Et si…", "Monte-Carlo", "Explorer mes compromis"]} />
      {tab === "Monte-Carlo" || tab === "Explorer mes compromis" ? (
        <Simulations key={tab} pareto={tab !== "Monte-Carlo"} />
      ) : tab === "Et si…" ? (
        <Simulator />
      ) : (
        <div className="grid2">
          {items.map((r, i) => (
            <Card key={i} title={<Tag c="lime">{r.page}</Tag>} action={<Open to={r.page} tab={r.tab} />}>
              <h3>{r.heading}</h3>
              <p>{r.result}</p>
              <details open={i === 0}>
                <summary>Voir le calcul</summary>
                {[
                  ["Données", r.data],
                  ["Calcul", r.math],
                  ["Hypothèse", r.assume],
                  ["Limite", r.limit],
                ].map(([k, v]) => (
                  <p key={k}>
                    <b>{k}</b> · {v}
                  </p>
                ))}
              </details>
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
