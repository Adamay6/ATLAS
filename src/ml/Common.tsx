import { useState } from "react"
import { Btn, Card, Tag, useApp } from "../ui"
import { request } from "./data"
import { num } from "../core"
export const pct = (x: number | null | undefined) => (x == null ? "—" : num(x * 100) + " %")
export function useCompute() {
  const { d } = useApp()
  const [busy, wait] = useState(false),
    [error, fail] = useState("")
  async function run<T>(op: string, payload: unknown, accept: (v: T) => void) {
    wait(true)
    fail("")
    try {
      accept(await request<T>(d.mode, op, payload))
    } catch (e) {
      fail(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Calcul local indisponible. Relance le lanceur Windows.",
      )
    } finally {
      wait(false)
    }
  }
  return {
    busy,
    run,
    fail,
    notice: busy ? (
      <p role="status" className="lab-running">
        Calcul en cours sur cet appareil…
      </p>
    ) : error ? (
      <p role="alert" className="error">
        {error}
      </p>
    ) : null,
  }
}
export function Offline() {
  return (
    <Card title="Moteur local" action={<Tag>Standard</Tag>}>
      <p>
        Ouvre « Installer intelligence.cmd » une fois, puis relance ATLAS. Si le moteur est déjà
        installé, utilise le lanceur Windows. Les fonctions standard restent disponibles.
      </p>
    </Card>
  )
}
export function Value({
  label,
  value,
  set,
  max = 1440,
  min = 0,
  step = 1,
}: {
  label: string
  value: number
  set: (v: number) => void
  max?: number
  min?: number
  step?: number
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) =>
          set(
            Math.max(
              min,
              Math.min(max, step >= 1 ? Math.round(Number(e.target.value)) : Number(e.target.value)),
            ),
          )
        }
      />
    </label>
  )
}
export function Scale({ rows }: { rows: [string, number, string][] }) {
  const max = Math.max(...rows.map(([, v]) => Math.abs(v)), 0.0001)
  return (
    <div className="lab-scale">
      {rows.map(([name, value, label]) => (
        <div key={name} title={name + " · " + label}>
          <span>{name}</span>
          <div>
            <i
              style={{
                width: (Math.abs(value) / max) * 100 + "%",
                background: value < 0 ? "var(--rose)" : undefined,
              }}
            />
          </div>
          <b>{label}</b>
        </div>
      ))}
    </div>
  )
}
export type Dot = {
  name: string
  value: number
  actual?: number
  lo?: number | null
  hi?: number | null
  extra?: string
}
export function Plot({
  dots,
  unit = "€",
  zero = false,
  legend = "Prévision",
  real = "Observé",
}: {
  dots: Dot[]
  unit?: string
  zero?: boolean
  legend?: string
  real?: string
}) {
  const [hover, point] = useState(-1)
  if (!dots.length) return <p>Pas encore de données à tracer.</p>
  const selected = hover < 0 || hover >= dots.length ? dots.length - 1 : hover
  const target = dots[selected]
  const values = dots.flatMap((p) => [p.value, p.actual ?? p.value, p.lo ?? p.value, p.hi ?? p.value])
  const bottom = Math.min(...values, ...(zero ? [0] : [])),
    top = Math.max(...values, ...(zero ? [0] : []))
  const x = (i: number) => 66 + 590 * (i / Math.max(1, dots.length - 1)),
    y = (a: number) => 190 - (155 * (a - bottom)) / (top - bottom || 1)
  const seq = dots.map((p, i) => ({ ...p, i }))
  const band = seq.filter((p) => p.lo != null && p.hi != null)
  const actual = seq.filter((p) => p.actual != null)
  return (
    <div className="lab-plot">
      <div className="row wrap">
        <Tag c="lime">{legend}</Tag>
        {actual.length > 0 && <Tag c="blue">{real}</Tag>}
        {band.length > 0 && <Tag c="iris">Intervalle</Tag>}
      </div>
      <svg
        viewBox="0 0 680 226"
        aria-label={legend}
        role="img"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          point(
            Math.max(
              0,
              Math.min(
                dots.length - 1,
                Math.round(
                  ((((e.clientX - box.left) / box.width) * 680 - 66) * (dots.length - 1)) / 590,
                ),
              ),
            ),
          )
        }}
        onPointerLeave={() => point(-1)}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((i) => {
          const v = bottom + (top - bottom) * i
          return (
            <g key={i}>
              <line x1="66" x2="656" y1={y(v)} y2={y(v)} stroke="var(--line)" />
              <text x="55" y={y(v) + 4} textAnchor="end">
                {num(v, top - bottom < 5 ? 2 : 0)}
              </text>
            </g>
          )
        })}
        {band.length > 0 && (
          <polygon
            fill="var(--iris)"
            opacity=".21"
            points={[
              ...band.map((p) => x(p.i) + "," + y(p.hi!)),
              ...band
                .slice()
                .reverse()
                .map((p) => x(p.i) + "," + y(p.lo!)),
            ].join(" ")}
          />
        )}
        {zero && (
          <line x1="66" y1={y(0)} x2="656" y2={y(0)} stroke="var(--rose)" strokeDasharray="6 5" />
        )}
        <polyline
          fill="none"
          stroke="var(--blue)"
          strokeWidth="2.7"
          points={actual.map((p) => x(p.i) + "," + y(p.actual!)).join(" ")}
        />
        <polyline
          fill="none"
          stroke="var(--lime)"
          strokeWidth="2.7"
          points={seq.map((p) => x(p.i) + "," + y(p.value)).join(" ")}
        />
        <line
          x1={x(selected)}
          x2={x(selected)}
          y1="24"
          y2="196"
          stroke="var(--dim)"
          strokeDasharray="3 4"
        />
        {seq.map((p, i) => (
          <g key={i}>
            {(i === 0 ||
              i === dots.length - 1 ||
              (i % Math.ceil(dots.length / 5) === 0 &&
                dots.length - i > Math.ceil(dots.length / 8))) && (
              <text x={x(i)} y="216" textAnchor={i === dots.length - 1 ? "end" : "middle"}>
                {p.name}
              </text>
            )}
            <circle
              r={i === selected ? 5 : dots.length > 16 ? 1 : 3.6}
              cx={x(i)}
              cy={y(p.value)}
              fill="var(--lime)"
            />
          </g>
        ))}
      </svg>
      <div className="lab-tooltip" aria-live="polite">
        <b>
          {target.name} · {num(target.value)} {unit}
        </b>
        {target.actual != null && " · " + real + " " + num(target.actual) + " " + unit}
        {target.lo != null && " · [" + num(target.lo) + " – " + num(target.hi!) + "]"} {target.extra}
      </div>
    </div>
  )
}
export function Histogram({ edges, counts }: { edges: number[]; counts: number[] }) {
  const [i, set] = useState(0)
  return (
    <div>
      <div className="lab-bars">
        {counts.map((v, j) => (
          <button
            key={j}
            aria-label={num(edges[j]) + " à " + num(edges[j + 1]) + " euros, " + v}
            className={j === i ? "picked" : ""}
            onMouseEnter={() => set(j)}
            onFocus={() => set(j)}
            onClick={() => set(j)}
            style={{ height: Math.max(3, (120 * v) / Math.max(1, ...counts)) }}
          />
        ))}
      </div>
      <p>
        {num(edges[i])} à {num(edges[i + 1])} € · {counts[i]} résultats
      </p>
    </div>
  )
}
export function Expert() {
  const { d, patchLab } = useApp()
  return (
    <Btn onClick={() => patchLab({ expert: !d.lab?.expert })}>
      {d.lab?.expert ? "Vue simplifiée" : "Mode expert"}
    </Btn>
  )
}
