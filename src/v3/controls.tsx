import {
  BriefcaseBusiness,
  CalendarDays,
  Check,
  Dumbbell,
  Files,
  GraduationCap,
  ListChecks,
  Orbit,
  Sparkles,
  Target,
  Wallet,
  Waypoints,
  ArrowRight,
  FlaskConical,
  Settings2,
} from "lucide-react"
import { useState } from "react"
import { profile } from "../core"
import { Btn, Card, Modal, useApp } from "../ui"
import { Nova } from "./Nova"
import { domains, space, type Domain } from "./state"
import type { useVoice } from "./voice"
export const marks = {
  Finances: [Wallet, "Finances", "#96debd", "#206647", "Money"],
  Calendrier: [CalendarDays, "Agenda", "#92cafa", "#215886", "Calendar"],
  Carrière: [BriefcaseBusiness, "Carrière", "#f7bc9d", "#984623", "Career"],
  Objectifs: [Target, "Objectifs", "#ffadbb", "#953d58", "Goals"],
  Productivité: [ListChecks, "Projets", "#f2d587", "#795321", "Projects"],
  Université: [GraduationCap, "Études", "#c4b5ef", "#5c468d", "Study"],
  "Sport & nutrition": [Dumbbell, "Forme", "#83d7cf", "#18645a", "Fitness"],
  Administratif: [Files, "Papiers", "#aac5e6", "#2b5584", "Documents"],
  Futurs: [Orbit, "Futurs", "#96debd", "#206647", "Futures"],
  Mémoire: [Waypoints, "Mémoire", "#aac5e6", "#2b5584", "Memory"],
  Intelligence: [Sparkles, "Analyses", "#f2d587", "#795321", "Insights"],
} as const
export function Spheres({ value, set }: { value: Domain[]; set: (s: Domain[]) => void }) {
  return (
    <>
      <div className="picks">
        {domains.map((id) => {
          const [Icon, label] = marks[id],
            on = value.includes(id)
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              disabled={!on && value.length === 6}
              onClick={() => set(on ? value.filter((k) => k !== id) : [...value, id])}
            >
              <Icon />
              {label}
              {on && <Check />}
            </button>
          )
        })}
      </div>
      <p>
        {value.length} / 6 sphères · Retire une sphère pour en choisir une autre. Tous les espaces
        restent accessibles depuis le menu.
      </p>
    </>
  )
}
export function Welcome({ close }: { close: () => void }) {
  const { d, batch } = useApp(),
    a = space(d),
    p = profile(d)
  const [step, advance] = useState(0),
    [spheres, select] = useState(a.spheres),
    [name, type] = useState(p.title === "Mon profil" ? "" : p.title),
    [level, set] = useState(a.proactive)
  function finish(skip = false) {
    batch(
      skip ? [] : [{ ...p, title: name.trim() || p.title }],
      "Bienvenue dans ATLAS",
      [],
      skip ? { ready: true } : { ready: true, spheres, proactive: level },
    )
    close()
  }
  return (
    <Modal title={"Premiers pas · " + (step + 1) + " sur 3"} close={() => finish(true)} wide>
      <div className="welcome stack">
        {a.companion && (
          <div className="welN">
            <Nova state={step === 2 ? "happy" : "curious"} {...avatar(d)} />
          </div>
        )}
        <h1>
          {step === 0
            ? a.companion
              ? "Bonjour, moi c’est " + a.name + "."
              : "Bienvenue dans ATLAS."
            : step === 1
              ? "Qu’est-ce qui compte pour toi ?"
              : "À ton rythme."}
        </h1>
        {step === 0 ? (
          <>
            <p>
              Organise ta semaine et compare tes choix avant de t’engager. Tes données restent sur ce PC.{" "}
              {d.mode === "demo"
                ? "Tu découvres un profil fictif. N’utilise pas tes propres informations ici."
                : "Tu peux aussi restaurer ta sauvegarde V2 dans les réglages."}
            </p>
            <label>
              Comment t’appeler ?
              <input
                maxLength={60}
                value={name}
                onChange={(e) => type(e.target.value)}
                placeholder="Prénom ou pseudo, facultatif"
              />
            </label>
          </>
        ) : step === 1 ? (
          <Spheres value={spheres} set={select} />
        ) : (
          <>
            <p>
              Choisis les suggestions à afficher. Le micro et la conservation des conversations sont
              désactivés au départ.
            </p>
            <Level value={level} set={set} />
          </>
        )}
        <div className="spread">
          <Btn kind="ghost" onClick={() => (step === 0 ? finish(true) : advance(step - 1))}>
            {step === 0 ? "Passer" : "Retour"}
          </Btn>
          <Btn kind="primary" onClick={() => (step === 2 ? finish() : advance(step + 1))}>
            {step === 2 ? "Entrer dans ATLAS" : "Continuer"}
            <ArrowRight />
          </Btn>
        </div>
      </div>
    </Modal>
  )
}
export function avatar(d: Parameters<typeof space>[0]) {
  const a = space(d)
  return { color: a.color, eyes: a.eyes, quality: a.quality, reduced: a.reduce, active: a.companion }
}
type Level = ReturnType<typeof space>["proactive"]
function Level({ value, set }: { value: Level; set: (v: Level) => void }) {
  return (
    <select value={value} aria-label="Suggestions" onChange={(e) => set(e.target.value as Level)}>
      <option value="quiet">Aucune suggestion spontanée</option>
      <option value="normal">Un point essentiel</option>
      <option value="detailed">Jusqu’à trois suggestions</option>
    </select>
  )
}
export function Preferences({ v, tour }: { v: ReturnType<typeof useVoice>; tour: () => void }) {
  const { d, configure, go, engine } = useApp(),
    a = space(d)
  return (
    <>
      <div className="spread wrap">
        <div>
          <h1>Réglages</h1>
          <p>Façonne ton espace et choisis ce que {a.name} peut retenir.</p>
        </div>
        <div className="row wrap">
          <Btn onClick={tour}>Revoir l’accueil guidé</Btn>
          <Btn kind="primary" onClick={() => go("ML Lab")}>
            <FlaskConical />
            ML Lab
          </Btn>
        </div>
      </div>
      <div className="grid2">
        <Card
          title="Ton compagnon"
          action={
            <button
              className="switchV"
              role="switch"
              aria-label="Activer le compagnon"
              aria-checked={a.companion}
              onClick={() => configure({ companion: !a.companion })}
            >
              {a.companion ? "Activé" : "Désactivé"}
            </button>
          }
        >
          <div className="personality">
            <div className="sampleN">
              {a.companion ? <Nova state="happy" {...avatar(d)} /> : <Orbit />}
            </div>
            <div className="stack">
              <label>
                Nom du compagnon
                <input
                  value={a.name}
                  maxLength={30}
                  onChange={(e) => configure({ name: e.target.value })}
                  onBlur={() => {
                    if (!a.name.trim()) configure({ name: "Nova" })
                  }}
                />
              </label>
              <div className="row swatches">
                {["#aca0ec", "#94cfef", "#64c7b1", "#ffbe82", "#f693ab"].map((color, i) => (
                  <button
                    key={color}
                    aria-pressed={a.color === color}
                    aria-label={["Perle", "Glacier", "Jade", "Pêche", "Rose"][i]}
                    style={{ background: color }}
                    onClick={() => configure({ color })}
                  >
                    {a.color === color && <Check />}
                  </button>
                ))}
              </div>
              <select
                aria-label="Yeux"
                value={a.eyes}
                onChange={(e) => configure({ eyes: e.target.value as "round" | "oval" })}
              >
                <option value="oval">Yeux ovales</option>
                <option value="round">Yeux ronds</option>
              </select>
            </div>
          </div>
          <div className="stack">
            <label>
              Voix locale · session en cours
              <div className="row">
                <select
                  value={v.voice}
                  disabled={!v.canSpeak}
                  onChange={(e) => {
                    v.stop()
                    v.setVoice(e.target.value)
                  }}
                >
                  {!v.canSpeak && <option>Aucune voix française</option>}
                  {v.voices.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
                <Btn
                  disabled={!v.canSpeak}
                  onClick={() =>
                    v.speaking || v.preparing
                      ? v.stop()
                      : v.speak("Bonjour, je suis " + a.name + ". Quel futur souhaites-tu explorer ?")
                  }
                >
                  {v.speaking || v.preparing ? "Arrêter" : "Écouter"}
                </Btn>
              </div>
            </label>
            <Level value={a.proactive} set={(proactive) => configure({ proactive })} />
            <label className="row">
              <input
                type="checkbox"
                checked={a.keep}
                onChange={(e) => configure({ keep: e.target.checked, history: [] })}
              />
              Conserver les 30 derniers échanges sur cet appareil
            </label>
            <p>
              Désactiver cette option efface le journal.{" "}
              {v.available
                ? "La dictée s’active uniquement au clic sur le micro."
                : "Dictée indisponible. Vérifie le module vocal local."}{" "}
              Les autorisations se gèrent dans le navigateur.
            </p>
          </div>
        </Card>
        <Card title="Univers et mouvement" icon={<Settings2 />}>
          <div className="stack">
            <Spheres value={a.spheres} set={(spheres) => configure({ spheres })} />
            <label>
              Rendu graphique
              <select
                value={a.quality}
                onChange={(e) => configure({ quality: e.target.value as typeof a.quality })}
              >
                <option value="auto">Automatique</option>
                <option value="light">Léger · économie d’énergie</option>
                <option value="high">Haute qualité</option>
              </select>
            </label>
            <label className="row">
              <input
                type="checkbox"
                checked={a.reduce}
                onChange={(e) => configure({ reduce: e.target.checked })}
              />
              Réduire les mouvements
            </label>
            <label>
              Langue de l’accueil et de la navigation
              <select
                value={a.language}
                onChange={(e) => configure({ language: e.target.value as "fr" | "en" })}
              >
                <option value="fr">Français</option>
                <option value="en">English · preview</option>
              </select>
            </label>
            <small>Les analyses, la conversation et les outils restent en français.</small>
            <div className="note">
              {engine.online
                ? "Moteur Python disponible sur ce PC."
                : "Moteur Python indisponible. Les simulations restent accessibles."}
            </div>
          </div>
        </Card>
      </div>
    </>
  )
}
