import { useLayoutEffect, useRef } from "react"
import { renderer, type Pose } from "./novaGeometry"

export type NovaState =
  | "idle"
  | "listening"
  | "thinking"
  | "speaking"
  | "happy"
  | "curious"
  | "sleeping"
  | "celebrating"
  | "uncertain"
  | "error"

export interface NovaProps {
  state?: NovaState
  color?: string
  quality?: "auto" | "light" | "high"
  reduced?: boolean
  eyes?: "oval" | "round"
  active?: boolean
  className?: string
}

const { sin, cos, exp, min, max, PI } = Math
const neutral: Pose = {
  yaw: 0,
  nod: 0,
  tilt: 0,
  float: 0,
  size: 1,
  stretch: 1,
  lift: 0,
  wave: 0,
  sway: 0,
  open: 1,
  wide: 1,
  smile: 1,
  brow: 0,
  jaw: 0,
  spark: 0,
  time: 0,
}

type Signal = { x: number; y: number; over: boolean; touch: number; beat: number; blink: number }

// Les intentions de chaque état vivent ici. Le ressort conserve vitesses et
// positions d'une intention à l'autre, y compris lors d'une interruption vocale.
function target(state: NovaState, t: number, age: number, s: Signal): Pose {
  const phase = 2 * PI * t
  const rest = state === "sleeping"
  const pulse = sin(phase / (rest ? 6.6 : 3.85))
  const attention = rest ? 0 : s.over ? 1 : 0.8
  const tap = exp(-5 * s.touch) * sin(s.touch * 12)
  const p: Pose = {
    ...neutral,
    time: t,
    yaw: attention * (s.x * 0.165 + 0.026 * sin(phase / 6.81)),
    nod: attention * (s.y * 0.123 + 0.018 * sin(phase / 5.33)),
    tilt: 0.022 * sin(phase / 5.8) + attention * s.x * 0.035,
    stretch: 1 + 0.018 * pulse + 0.075 * tap,
    float: 0.029 * cos(phase / (rest ? 6.6 : 3.85)) - 0.134 * tap,
    size: s.over ? 1.041 : 1,
    lift: 0.108 * sin(phase / 3.85) - 0.3 * tap,
    wave: 0.062 * sin(phase / 5.51),
    sway: 0.055 * sin(phase / 4.27) + 0.2 * tap,
    open: 1 - s.blink,
  }
  switch (state) {
    case "listening":
      p.size = 1.078
      p.wide = 1.104
      p.tilt -= 0.098
      p.nod -= 0.044
      p.lift += 0.31
      p.smile = 0.68
      break
    case "thinking":
      p.yaw = -0.176 + 0.072 * sin(phase / 3.16)
      p.nod = -0.173
      p.tilt = 0.105 * cos(phase / 3.91)
      p.stretch += 0.023 * sin(phase / 1.26)
      p.lift += 0.27
      p.wave -= 0.31
      p.smile = 0.25
      break
    case "speaking":
      p.nod += 0.046 * sin(phase / 1.3)
      p.jaw = 0.43 + 0.19 * sin(phase * 3.32) + 0.17 * sin(phase * 5.2) + 0.32 * exp(-9 * s.beat)
      p.lift += 0.23
      p.wave += 0.18 * sin(phase / 1.76)
      break
    case "happy":
      p.float -= 0.071 * exp(-1.3 * age) * (1 - cos(age * 12))
      p.smile = 1.31
      p.open = 0
      p.jaw = 0.66
      p.lift += 0.94
      break
    case "curious":
      p.tilt -= 0.218
      p.yaw += 0.056
      p.nod -= 0.035
      p.wide = 1.09
      p.wave += 0.36
      break
    case "sleeping":
      p.tilt += 0.112
      p.nod += 0.1
      p.open = 0
      p.smile = 0.25
      p.float += 0.081
      p.lift -= 0.34
      break
    case "celebrating":
      p.size = 0.965
      p.float -= 0.059 * (0.49 + sin(phase / 1.1))
      p.tilt += 0.157 * sin(phase / 1.56)
      p.wave += 0.235 * sin(phase / 0.68)
      p.lift += 1.36
      p.smile = 1.28
      p.jaw = 0.85
      p.spark = 1
      break
    case "uncertain":
      p.tilt += 0.156
      p.brow = 1
      p.smile = -0.189
      p.jaw = 0.31
      p.wave -= 0.37
      break
    case "error":
      p.yaw += 0.128 * sin(13 * age) * exp(-1.92 * age)
      p.nod += 0.05
      p.brow = 0.76
      p.smile = -0.67
      p.wide = 0.94
      p.lift -= 0.3
      break
    case "idle":
      p.wave += attention * 0.19 * sin(phase / 1.63) * Math.pow(max(0, cos(phase / 13)), 12)
      break
  }
  return p
}

const joints = Object.keys(neutral) as (keyof Pose)[]
function move(p: Pose, v: Pose, goal: Pose, dt: number) {
  for (const key of joints) {
    if (key === "time" || key === "open") {
      p[key] = goal[key]
      continue
    }
    const frequency = key === "jaw" ? 52 : key === "sway" || key === "stretch" ? 23 : 14
    const offset = p[key] - goal[key]
    const b = v[key] + frequency * offset
    const damp = exp(-frequency * dt)
    p[key] = goal[key] + (offset + b * dt) * damp
    v[key] = (v[key] - frequency * b * dt) * damp
  }
}

export function Nova({
  state = "idle",
  eyes = "oval",
  active = true,
  quality = "auto",
  color = "#aca0ec",
  reduced = false,
  className,
}: NovaProps) {
  const element = useRef<HTMLCanvasElement>(null)
  const current = useRef(state)
  const refresh = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    current.current = state
    refresh.current()
  }, [state])
  useLayoutEffect(() => {
    if (!active) return
    const canvas = element.current!
    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    if (!ctx) return
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const input: Signal = { x: 0, y: 0, over: false, beat: 10, touch: 10, blink: 0 }
    const nowStatic = () => reduced || media.matches
    const position = { ...neutral },
      velocity = { ...neutral }
    for (const k of joints) velocity[k] = 0
    let visible = true,
      last = 0,
      frame = 0,
      elapsed = 0,
      stateTime = 0,
      nextBlink = 3.12
    let paint: ReturnType<typeof renderer> | undefined
    let side = 0
    let interaction = performance.now()
    function wake() {
      interaction = performance.now()
    }
    const fps = quality === "light" ? 20 : quality === "high" ? 60 : 30
    function schedule() {
      if (visible && !document.hidden && !frame && !nowStatic()) frame = requestAnimationFrame(tick)
    }
    function tick(now: number, force = false) {
      frame = 0
      if (!visible || document.hidden || !paint) return
      const still = nowStatic()
      const asleep = !still && current.current === "idle" && now - interaction > 120_000
      const mood = asleep ? "sleeping" : current.current
      if (!force && now - last < 1000 / (mood === "sleeping" ? 12 : fps) - 0.75) {
        schedule()
        return
      }
      const step = last ? min((now - last) * 0.001, 0.12) : 0
      elapsed += step
      stateTime += step
      input.touch += step
      input.beat += step
      if (canvas.dataset.state !== mood) canvas.dataset.state = mood
      if (elapsed > nextBlink + 0.197) nextBlink = elapsed + 2.85 + Math.random() * 3.2
      input.blink = still ? 0 : Math.pow(max(0, 1 - Math.abs(elapsed - nextBlink - 0.084) / 0.102), 0.59)
      const goal = target(mood, still ? 0 : elapsed, still ? 3 : stateTime, input)
      if (!last || still) Object.assign(position, goal)
      else move(position, velocity, goal, step)
      paint(ctx!, position, eyes === "round")
      last = now
      schedule()
    }
    function reset() {
      cancelAnimationFrame(frame)
      frame = 0
      last = 0
      tick(performance.now(), true)
    }
    function resize() {
      const width = canvas.clientWidth
      if (!width) return
      const next = min(
        quality === "high" ? 616 : quality === "light" ? 268 : 432,
        Math.ceil(width * max(quality === "light" ? 1 : 1.55, devicePixelRatio)),
      )
      if (side === next) return
      side = next
      canvas.width = canvas.height = side
      paint = renderer(side, color)
      reset()
    }
    function pointer(e: PointerEvent) {
      if (nowStatic() || !visible) return
      wake()
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const x = (e.clientX - rect.x) / rect.width - 0.5
      const y = (e.clientY - rect.y) / rect.height - 0.5
      input.x = Math.tanh(1.37 * x)
      input.y = Math.tanh(1.37 * y)
      input.over = x * x + y * y < 0.206
      if (e.type === "pointerdown" && input.over) input.touch = 0
    }
    function clear() {
      input.over = false
      input.x = input.y = 0
    }
    function onMedia() {
      clear()
      input.touch = 10
      reset()
    }
    function beat() {
      input.beat = 0
    }
    refresh.current = () => {
      wake()
      stateTime = 0
      if (nowStatic()) reset()
      else schedule()
    }
    resize()
    const sizeObserver = new ResizeObserver(resize)
    sizeObserver.observe(canvas)
    canvas.addEventListener("contextrestored", reset)
    const visibility = new IntersectionObserver(([entry]) => {
      if (visible === entry.isIntersecting) return
      visible = entry.isIntersecting
      reset()
    })
    visibility.observe(canvas)
    media.addEventListener("change", onMedia)
    window.addEventListener("atlas:voicebeat", beat)
    window.addEventListener("keydown", wake)
    window.addEventListener("scroll", wake, { passive: true })
    window.addEventListener("pointermove", pointer, { passive: true })
    window.addEventListener("pointerdown", pointer, { passive: true })
    document.documentElement.addEventListener("pointerleave", clear)
    window.addEventListener("blur", clear)
    document.addEventListener("visibilitychange", reset)
    return () => {
      refresh.current = () => {}
      cancelAnimationFrame(frame)
      canvas.removeEventListener("contextrestored", reset)
      sizeObserver.disconnect()
      visibility.disconnect()
      media.removeEventListener("change", onMedia)
      window.removeEventListener("atlas:voicebeat", beat)
      window.removeEventListener("keydown", wake)
      window.removeEventListener("scroll", wake)
      window.removeEventListener("pointermove", pointer)
      window.removeEventListener("pointerdown", pointer)
      document.documentElement.removeEventListener("pointerleave", clear)
      window.removeEventListener("blur", clear)
      document.removeEventListener("visibilitychange", reset)
    }
  }, [active, quality, color, eyes, reduced])

  return active ? (
    <canvas
      aria-hidden="true"
      ref={element}
      className={className}
      style={{ display: "block", width: "100%", height: "100%", pointerEvents: "none" }}
    />
  ) : null
}
