import { curveMonotoneX, line } from "d3-shape"
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Inbox,
  Plus,
  X,
} from "lucide-react"
import React, { createContext, useContext, useLayoutEffect, useId, useRef, useState } from "react"
import type { Data, Row } from "./core"
import {
  add,
  by,
  cap,
  first,
  fmt,
  last,
  lines,
  monday,
  month,
  next,
  num,
  safeURL,
  series,
  today,
  toggleLine,
} from "./core"
import { names } from "./schema"
export type Node = React.ReactNode
import type { Lab, Engine } from "./ml/data"
import type { Space } from "./v3/state"
export type Actions = {
  configure: (delta: Partial<Space>, msg?: string) => void
  engine: Engine
  patchLab: (delta: Partial<Lab>, person?: Row) => void
  d: Data
  go: (page: string, tab?: string) => void
  page: string
  tab: string
  sub: (s: string) => void
  edit: (r: Row) => void
  create: (kind: string, p?: any) => void
  save: (r: Row) => void
  batch: (r: Row[], msg?: string, remove?: string[], delta?: Partial<Space>) => void
  toast: (s: string) => void
  show: (v: string) => void
  swap: () => void
  reset: (d: Data) => void
}
export const Context = createContext<Actions>(null!)
export const useApp = () => useContext(Context)
export const colors: Record<string, string> = {
  Université: "iris",
  Sport: "amber",
  Carrière: "blue",
  Finances: "lime",
  Administratif: "rose",
  Personnel: "mint",
  exam: "iris",
  task: "blue",
  session: "amber",
  job: "blue",
  paper: "rose",
  goal: "lime",
  event: "mint",
  block: "iris",
  project: "blue",
}
export function Btn({
  children,
  onClick,
  kind = "",
  title,
  disabled = false,
  type = "button",
}: {
  children: Node
  onClick?: () => void
  kind?: string
  title?: string
  disabled?: boolean
  type?: "submit" | "button"
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className={"btn " + kind}
    >
      {children}
    </button>
  )
}
export const IconBtn = ({
  children,
  onClick,
  title,
}: {
  children: Node
  onClick: () => void
  title: string
}) => (
  <Btn title={title} kind="icon" onClick={onClick}>
    {children}
  </Btn>
)
export function Add({
  k,
  p,
  label,
  kind = "primary",
}: {
  k: string
  p?: any
  label?: string
  kind?: string
}) {
  const { create } = useApp()
  return (
    <Btn kind={kind} onClick={() => create(k, p)}>
      <Plus />
      {label || names[k]}
    </Btn>
  )
}
export function Open({ to, tab, label }: { to: string; tab?: string; label?: string }) {
  const { go } = useApp()
  return (
    <Btn kind="ghost small" title={label || "Ouvrir"} onClick={() => go(to, tab)}>
      {label}
      {label ? <ArrowRight /> : <ArrowUpRight />}
    </Btn>
  )
}
export function Title({ text, hint, children }: { text: string; hint?: Node; children?: Node }) {
  return (
    <div className="spread wrap heading">
      <div>
        <h1>{text}</h1>
        {hint && <p>{hint}</p>}
      </div>
      <div className="row wrap">{children}</div>
    </div>
  )
}
export function Card({
  title,
  action,
  children,
  cls = "",
  icon,
}: {
  title?: Node
  action?: Node
  children: Node
  cls?: string
  icon?: Node
}) {
  return (
    <section className={"card " + cls}>
      {(title || action) && (
        <div className="spread cardhead">
          <h2>
            {icon}
            {title}
          </h2>
          <div className="row wrap">{action}</div>
        </div>
      )}
      {children}
    </section>
  )
}
export function Tabs({
  items,
  value,
  set,
}: {
  items: string[]
  value?: string
  set?: (s: string) => void
}) {
  const { tab, sub } = useApp()
  return (
    <div className={"tabs " + (set ? "seg" : "")}>
      {items.map((it) => (
        <button
          key={it}
          className={it === (value || tab || items[0]) ? "selected" : ""}
          onClick={() => (set ? set(it) : sub(it))}
        >
          {it}
        </button>
      ))}
    </div>
  )
}
export function Tag({ children, c = "" }: { children: Node; c?: string }) {
  return <span className={"tag " + c}>{children}</span>
}
export function Empty({ children = "Aucun élément pour le moment." }: { children?: Node }) {
  return (
    <div className="empty">
      <Inbox />
      {children}
    </div>
  )
}
export function Link({ url, children }: { url: string; children: Node }) {
  return safeURL(url) ? (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {children}
      <ExternalLink />
    </a>
  ) : null
}
export function Meter({ value, c = "lime" }: { value: number; c?: string }) {
  return (
    <div className={"meter " + c}>
      <i style={{ width: Math.min(100, Math.max(0, value)) + "%" }} />
    </div>
  )
}
export function Ring({ value, size = 64, c = "lime" }: { value: number; size?: number; c?: string }) {
  return (
    <div className={"ring " + c} style={{ width: size, height: size }}>
      <svg viewBox="0 0 42 42">
        <circle cx="21" cy="21" r="18" fill="none" stroke="var(--line)" strokeWidth="3" />
        <circle
          cx="21"
          cy="21"
          r="18"
          stroke="currentColor"
          fill="none"
          strokeWidth="3"
          pathLength="100"
          strokeDasharray={Math.min(100, value) + " 100"}
          strokeLinecap="round"
          transform="rotate(-90 21 21)"
        />
      </svg>
      <b>{num(value, 0)}%</b>
    </div>
  )
}
export function Stats({ items }: { items: [string, Node, Node?][] }) {
  return (
    <div className="stats">
      {items.map(([t, v, s]) => (
        <div key={t} className="stat">
          <span>{t}</span>
          <strong>{v}</strong>
          {s && <small>{s}</small>}
        </div>
      ))}
    </div>
  )
}
export function CheckBtn({
  value,
  click,
  label,
}: {
  value?: boolean
  click: () => void
  label: string
}) {
  return (
    <button
      type="button"
      className={"check " + (value ? "on" : "")}
      aria-label={label}
      aria-pressed={!!value}
      onClick={click}
    >
      {value && <Check />}
    </button>
  )
}
export function Checklist({ r }: { r: Row }) {
  const { save } = useApp()
  return (
    <>
      {lines(r.todo).map((s, i) => (
        <div className="row step" key={i}>
          <CheckBtn
            label={s}
            value={s.startsWith("[x] ")}
            click={() => save({ ...r, todo: toggleLine(r.todo, i) })}
          />
          {s.replace(/^\[x\] /, "")}
        </div>
      ))}
    </>
  )
}
export function Item({
  r,
  title,
  sub,
  side,
  leading,
  onClick,
  check = false,
  children,
}: {
  r?: Row
  title?: Node
  sub?: Node
  side?: Node
  leading?: Node
  onClick?: () => void
  check?: boolean
  children?: Node
}) {
  const { edit, save, d } = useApp()
  return (
    <div className="item">
      {check && r && (
        <CheckBtn
          label={"Terminer " + r.title}
          value={r.done}
          click={() => save({ ...r, done: !r.done })}
        />
      )}
      {leading}
      <button
        type="button"
        className="itembody"
        disabled={!onClick && !r}
        onClick={() => (onClick ? onClick() : r && edit(by(d, r.id) || r))}
      >
        <div className="grow">
          <b className={check && r?.done ? "strike" : ""}>{title || r?.title}</b>
          {sub && <small>{sub}</small>}
        </div>
        {side != null && <div className="side">{side}</div>}
      </button>
      {children}
    </div>
  )
}
export function List({
  rows,
  render,
  empty,
}: {
  rows: Row[]
  render: (r: Row, i: number) => Node
  empty?: Node
}) {
  return rows.length ? (
    <>
      {rows.map((r, i) => (
        <React.Fragment key={r.id + "-" + i}>{render(r, i)}</React.Fragment>
      ))}
    </>
  ) : (
    <Empty>{empty}</Empty>
  )
}
export function Choice({
  value,
  set,
  items,
  label,
}: {
  value: string
  set: (s: string) => void
  items: Row[]
  label: string
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
      <option value="">{label}</option>
      {items.map((r) => (
        <option key={r.id} value={r.id}>
          {r.title}
        </option>
      ))}
    </select>
  )
}
export function Range({
  label,
  min = 0,
  max,
  value,
  set,
  unit = "",
  step = 1,
}: {
  label: string
  min?: number
  max: number
  value: number
  set: (x: number) => void
  unit?: string
  step?: number
}) {
  return (
    <label className="slider">
      <span className="spread">
        {label}
        <b>
          {num(value, 2)} {unit}
        </b>
      </span>
      <input
        type="range"
        min={min}
        max={Math.max(value, max)}
        value={value}
        step={step}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  )
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: Node
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      className={wide ? "wide" : ""}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialogBody">
        <div className="spread dialogHeader">
          <h2>{title}</h2>
          <IconBtn title="Fermer" onClick={close}>
            <X />
          </IconBtn>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Chart({
  data,
  second,
  labels,
  unit = "",
  c = "lime",
  small = false,
  zero = false,
  legend = "Valeur",
  legend2 = "Comparaison",
}: {
  data: number[]
  second?: number[]
  labels?: string[]
  unit?: string
  c?: string
  small?: boolean
  zero?: boolean
  legend?: string
  legend2?: string
}) {
  const uid = useId(),
    [hover, set] = useState<number | null>(null)
  if (!data.length) return small ? null : <Empty>Ajoute des données pour voir la courbe.</Empty>
  const values = [...data, ...(second || [])],
    max = Math.max(...values),
    min = Math.min(...values, ...(zero ? [0] : [])),
    w = small ? 120 : 560,
    h = small ? 45 : 166
  const x = (i: number) => (data.length === 1 ? w / 2 : (i * w) / (data.length - 1))
  const y = (v: number) => (max === min ? h / 2 : 5 + ((max - v) * (h - 12)) / (max - min))
  const draw = (arr: number[]) =>
    line<number>()
      .x((_, i) => x(i))
      .y(y)
      .curve(curveMonotoneX)(arr) || ""
  const i = hover === null ? null : Math.min(hover, data.length - 1)
  return (
    <div
      className={"chart " + c + (small ? " spark" : "")}
      tabIndex={small ? undefined : 0}
      role="img"
      aria-label={legend + " de " + num(data[0]) + " à " + num(data.at(-1)!) + unit}
      onPointerMove={(e) => {
        const b = e.currentTarget.getBoundingClientRect()
        set(
          Math.min(
            data.length - 1,
            Math.max(0, Math.round(((e.clientX - b.left) / b.width) * (data.length - 1))),
          ),
        )
      }}
      onPointerLeave={() => set(null)}
      onBlur={() => set(null)}
      onKeyDown={(e) => {
        if (["ArrowRight", "ArrowLeft"].includes(e.key))
          set(Math.min(data.length - 1, Math.max(0, (i || 0) + (e.key === "ArrowRight" ? 1 : -1))))
      }}
    >
      <svg width="100%" height={h} viewBox={"0 0 " + w + " " + h} preserveAspectRatio="none">
        <defs>
          <linearGradient id={uid} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".23" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {!small &&
          series(4).map((j) => (
            <path
              key={j}
              stroke="var(--line)"
              strokeDasharray="4 5"
              d={"M0 " + (6 + (j * (h - 12)) / 3) + "H" + w}
            />
          ))}
        {data.length > 1 && (
          <path d={draw(data) + "L" + w + " " + h + "H0Z"} fill={"url(#" + uid + ")"} />
        )}
        {second && (
          <path
            d={draw(second)}
            stroke="var(--blue)"
            opacity=".85"
            strokeDasharray="5 4"
            strokeWidth="2"
            fill="none"
          />
        )}
        <path
          d={draw(data)}
          stroke="currentColor"
          strokeWidth={small ? 1.8 : 2.4}
          vectorEffect="non-scaling-stroke"
          fill="none"
        />
        {i !== null && (
          <path d={"M" + x(i) + " 0V" + h} stroke="currentColor" opacity=".6" strokeDasharray="3 3" />
        )}
        <circle
          cx={x(i ?? data.length - 1)}
          cy={y(data[i ?? data.length - 1])}
          r={small ? 2 : 4}
          fill="currentColor"
        />
      </svg>
      {!small && labels && (
        <div className="spread axis">
          {[...new Set([0, Math.floor(data.length / 2), data.length - 1])].map((j) => (
            <span key={j}>{labels[j]}</span>
          ))}
        </div>
      )}
      {i !== null && (
        <div
          className="tooltip"
          style={{
            left: (x(i) / w) * 100 + "%",
            transform:
              "translateX(" + (x(i) > w * 0.66 ? "-100%" : x(i) > w * 0.33 ? "-50%" : "0") + ")",
          }}
        >
          {labels?.[i]}
          <b>
            {legend} · {num(data[i], 2)} {unit}
          </b>
          {second && (
            <b>
              {legend2} · {num(second[i], 2)} {unit}
            </b>
          )}
        </div>
      )}
    </div>
  )
}
export function Calendar({
  rows,
  create,
  init = today(),
}: {
  rows: Row[]
  create?: (s: string) => void
  init?: string
}) {
  const [s, set] = useState(init),
    a = monday(first(s)),
    visible = rows.filter((r) => r.date === s)
  return (
    <Card
      title={
        <>
          <CalendarDays />
          {cap(fmt(s, { month: "long", year: "numeric" }))}
        </>
      }
      action={
        <>
          <IconBtn title="Mois précédent" onClick={() => set(next(s, -1))}>
            <ChevronLeft />
          </IconBtn>
          <Btn kind="small" onClick={() => set(today())}>
            Aujourd’hui
          </Btn>
          <IconBtn title="Mois suivant" onClick={() => set(next(s))}>
            <ChevronRight />
          </IconBtn>
        </>
      }
    >
      <div className="calendar">
        {"LMMJVSD".split("").map((x, i) => (
          <small key={i}>{x}</small>
        ))}
        {series(last(s) > add(a, 34) ? 42 : 35).map((j) => {
          const q = add(a, j)
          return (
            <button
              key={q}
              aria-label={q}
              onClick={() => set(q)}
              className={
                (q === s ? "active " : q === today() ? "now " : "") +
                (month(q) !== month(s) ? "muted" : "")
              }
            >
              {Number(q.slice(-2))}
              <div>
                {rows
                  .filter((r) => r.date === q)
                  .slice(0, 4)
                  .map((r, i) => (
                    <i key={i} className={"dot " + colors[r.group || r.kind]} />
                  ))}
              </div>
            </button>
          )
        })}
      </div>
      <div className="spread divider">
        <b>{cap(fmt(s, { weekday: "long", day: "numeric", month: "long" }))}</b>
        {create && (
          <IconBtn title="Ajouter à cette date" onClick={() => create(s)}>
            <Plus />
          </IconBtn>
        )}
      </div>
      <List
        rows={visible}
        render={(r) => <Item r={r} title={r.title} sub={names[r.kind]} side={r.time} />}
        empty="Journée libre."
      />
    </Card>
  )
}
