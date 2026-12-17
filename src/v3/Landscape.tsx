import { useEffect, useRef } from "react"
import { random } from "../ml/synthetic"
/** A procedural gouache panorama, rendered only on resize or palette change. */
export function paint(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  day: boolean,
  light: boolean,
) {
  const rng = random(838),
    sin = Math.sin,
    PI = Math.PI
  const color = (l: string, n: string) => (day ? l : n)
  function gradient(y: number, end: number, colors: string[]) {
    const g = ctx.createLinearGradient(0, y, 0, end)
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
    return g
  }
  function oval(x: number, y: number, rx: number, ry: number, c: string | CanvasGradient) {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, 2 * PI)
    ctx.fill()
  }
  const horizon = h * 0.715
  ctx.fillStyle = gradient(
    0,
    horizon,
    day
      ? ["#c8dff3", "#d8e9f4", "#eef1ef", "#fff0d9", "#f9d8bd"]
      : ["#102342", "#1c3761", "#3d5581", "#837598", "#d59e99"],
  )
  ctx.fillRect(0, 0, w, h)
  function glow(x: number, y: number, r: number, c: string) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, c)
    g.addColorStop(1, c.slice(0, 7) + "00")
    oval(x, y, r, r, g)
  }
  glow(w * 0.54, h * 0.43, w * 0.47, color("#fffffff2", "#75a7df44"))
  const sx = w * 0.886,
    sy = h * 0.246,
    sr = Math.min(w, h) * 0.034
  glow(sx, sy, sr * 6, color("#fffadbff", "#f2dfff4f"))
  oval(sx, sy, sr, sr, color("#fffef3", "#fff6eb"))
  if (!day)
    for (let j = 0; j < 175; j++)
      oval(w * rng(), h * rng() * 0.52, 0.35 + rng(), 0.4 + rng(), "#fff9e992")
  // Thin edges of illuminated cloud banks
  for (const [a, b, size] of [
    [0.06, 0.27, 0.11],
    [0.96, 0.34, 0.1],
    [0.18, 0.48, 0.1],
    [0.81, 0.49, 0.06],
    [0.01, 0.38, 0.07],
    [0.96, 0.14, 0.05],
  ]) {
    const k = size * Math.max(w, h * 0.85)
    for (let j = 0; j < 100; j++) {
      const u = rng() * 2 - 1,
        y = b * h + 0.025 * h * (sin(5 * u) + rng() - 0.3) * Math.max(0, 1 - u * u)
      oval(
        a * w + u * k,
        y,
        (0.04 + rng() * 0.4) * k,
        (0.002 + rng() * 0.018) * h,
        color("#fffdfa15", "#ffe5ef09"),
      )
    }
  }
  for (const [a, b, k] of [
    [0.125, 0.36, 9],
    [0.16, 0.33, 6],
    [0.14, 0.32, 4],
    [0.88, 0.47, 7],
    [0.9, 0.45, 4],
  ]) {
    const x = w * a,
      y = h * b
    ctx.beginPath()
    ctx.moveTo(x - k, y - 2)
    ctx.quadraticCurveTo(x - 3, y - 2, x, y + 2)
    ctx.quadraticCurveTo(x + 2, y - 2, x + k, y - 4)
    ctx.lineWidth = 1.35
    ctx.lineCap = "round"
    ctx.strokeStyle = color("#5d7584bc", "#e3e3edcc")
    ctx.stroke()
  }
  // Hand-shaped valley silhouettes, subdivided with a bounded fractal detail.
  const ridge = (j: number, x: number) => {
    const n = x / w,
      side = Math.abs(2 * n - 1)
    const profile = 0.69 + j * 0.014 - (0.21 - j * 0.003) * side ** 1.25
    const detail =
      0.043 * sin(n * 14 + j * 3) +
      0.02 * sin(n * 27 + j * 7) +
      0.008 * sin(n * 80 + j * 2) +
      0.004 * sin(n * 210 + j * 4) +
      0.002 * sin(n * 573 + j * 9)
    return h * (profile + detail * (0.4 + side * 0.6))
  }
  const palette = day
    ? [
        ["#c2bbd4", "#f8dbcb"],
        ["#9aaec8", "#f4e3d8"],
        ["#8faebc", "#cedad7"],
        ["#689b9e", "#b9ceca"],
        ["#548783", "#95bab1"],
      ]
    : [
        ["#645e88", "#c89899"],
        ["#46567d", "#ad879c"],
        ["#374a71", "#806f91"],
        ["#2a4362", "#536084"],
        ["#193b50", "#395673"],
      ]
  function pine(x: number, y: number, z: number) {
    ctx.beginPath()
    ctx.moveTo(x, y - z)
    const slope = 0.11 + rng() * 0.1
    for (const s of [-1, 1]) {
      for (let l = 0; l < 13; l++) {
        const n = (l + 1) / 13,
          f = n * s * slope * z * (0.6 + rng() * 0.5)
        ctx.lineTo(x + f, y - z + z * n)
        ctx.lineTo(x + 0.34 * f, y - z + z * n * 0.92)
      }
      ctx.lineTo(x, y)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(x, y - z)
    }
  }
  for (let j = 0; j < 5; j++) {
    const [top, base] = palette[j],
      g = gradient(h * (0.405 + j * 0.028), horizon, [top, base])
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(0, horizon)
    for (let x = 0; x <= w; x += 1) ctx.lineTo(x, Math.min(horizon, ridge(j, x)))
    ctx.lineTo(w, horizon)
    ctx.fill()
    if (j > 1)
      for (let x = 0; x < w; x += 0.5 + rng() * 1.8) {
        const y = ridge(j, x)
        if (y < horizon) pine(x, y + 2, h * (0.003 + rng() * 0.005 * (j - 1)))
      }
  }
  ctx.fillStyle = gradient(
    horizon,
    h,
    day ? ["#fae3ce", "#c4d9d9", "#9ebfc7", "#8daeb5"] : ["#c68f95", "#68698a", "#324e6a", "#1c3e53"],
  )
  ctx.fillRect(0, horizon, w, h - horizon)
  for (let i = 0; i < 2600; i++) {
    const y = rng() ** 2
    ctx.fillStyle = i % 3 ? "#fff5d939" : "#294a6020"
    ctx.fillRect(rng() * w, horizon + y * (h - horizon), (0.003 + 0.042 * rng()) * w, 0.24 + y * 0.9)
  }
  for (let s = 0; s < 2; s++) {
    ctx.save()
    if (s) {
      ctx.translate(w, 0)
      ctx.scale(-1, 1)
    }
    for (let j = 0; j < 3; j++) {
      const k = w * (0.36 - j * 0.055 + 0.04 * s),
        floor = h * (0.77 + 0.13 * j + 0.016 * s)
      const ground = (x: number) =>
        floor - h * (1 - x / k) * (0.158 + 0.02 * j + 0.035 * sin((x / k) * 8 + 3 * s + j))
      ctx.fillStyle = gradient(
        floor - h * 0.25,
        floor,
        day
          ? [
              ["#51877f", "#87ada1"],
              ["#3b786f", "#74a293"],
              ["#255a5d", "#568379"],
            ][j]
          : [
              ["#183851", "#2b495e"],
              ["#102c42", "#1a394b"],
              ["#0b2132", "#102e3e"],
            ][j],
      )
      ctx.beginPath()
      ctx.moveTo(0, floor)
      for (let x = 0; x <= k; x++) ctx.lineTo(x, ground(x))
      ctx.lineTo(k, floor)
      ctx.fill()
      for (let x = 0; x < k; x += 1 + rng() * (1 + j * 1.6)) {
        const f = 1 - x / k
        pine(x, ground(x) + h * 0.009 * f, f ** 1.6 * h * (0.012 + rng() * (0.04 + j * 0.04)))
      }
      for (let n = 0; n < 120; n++) {
        const x = k * rng()
        ctx.globalAlpha = 0.35 * rng()
        ctx.fillRect(x, floor + (1 - x / k) * h * 0.06 * rng(), (k - x) * rng() * 0.7, 0.4 + rng() * 1.5)
      }
      ctx.globalAlpha = 1
    }
    ctx.restore()
  }
  if (!light) {
    const img = ctx.getImageData(0, 0, w, h),
      a = img.data
    for (let i = 0; i < a.length; i += 4) {
      const grain = (rng() - 0.5) * 8
      a[i] += grain
      a[i + 1] += grain
      a[i + 2] += grain
    }
    ctx.putImageData(img, 0, 0)
  }
}
export function Landscape({ day, light }: { day: boolean; light: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!
    let pending = 0
    const draw = () => {
      const ratio = Math.min(
        devicePixelRatio,
        light ? 1 : 1.55,
        2100 / c.clientWidth,
        1600 / c.clientHeight,
      )
      const w = (c.width = Math.round(c.clientWidth * ratio)),
        h = (c.height = Math.round(c.clientHeight * ratio))
      const ctx = c.getContext("2d", { alpha: false, willReadFrequently: true })
      if (ctx && w && h) paint(ctx, w, h, day, light)
    }
    draw()
    let width = c.clientWidth,
      height = c.clientHeight
    const observer = new ResizeObserver(() => {
      if (c.clientWidth === width && c.clientHeight === height) return
      width = c.clientWidth
      height = c.clientHeight
      clearTimeout(pending)
      pending = window.setTimeout(draw, 160)
    })
    observer.observe(c)
    c.addEventListener("contextrestored", draw)
    return () => {
      c.removeEventListener("contextrestored", draw)
      observer.disconnect()
      clearTimeout(pending)
    }
  }, [day, light])
  return <canvas aria-hidden className="landscape" ref={ref} />
}
