import { memo, useEffect, useRef } from "react"
// Relief procédural. Les crêtes superposées sont échantillonnées de l’arrière vers l’avant.
export const Terrain = memo(function Terrain() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!
    const w = 2160,
      h = 480
    let seed = 8077
    const rand = () => {
      seed = (1664525 * seed + 1013904223) >>> 0
      return seed / 4294967296
    }
    const a = Array.from({ length: 65536 }, () => rand() - 0.5)
    function noise(x: number, y: number) {
      const i = Math.floor(x),
        j = Math.floor(y),
        u = x - i,
        v = y - j
      const f = (i: number, j: number) => a[(i + j * 263) & 65535]
      return (
        (f(i, j) * (1 - u) + f(i + 1, j) * u) * (1 - v) +
        (f(i, j + 1) * (1 - u) + f(i + 1, j + 1) * u) * v
      )
    }
    const fb = (x: number, y: number) =>
      noise(x, y) * 0.43 +
      noise(2.1 * x, 2.1 * y) * 0.27 +
      noise(4 * x, 4 * y) * 0.16 +
      noise(9 * x, 9 * y) * 0.09 +
      noise(21 * x, 21 * y) * 0.05
    const glow = ctx.createRadialGradient(1590, 185, 20, 1590, 185, 730)
    glow.addColorStop(0, "#677943")
    glow.addColorStop(0.24, "#35442b")
    glow.addColorStop(0.56, "#1c2921")
    glow.addColorStop(1, "#111715")
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 800; i++) {
      ctx.fillStyle = "rgba(240,255,194," + rand() * 0.65 + ")"
      ctx.fillRect(rand() * w, rand() * h, rand() * 3, 2)
    }
    for (const rad of [151, 232, 355, 522]) {
      ctx.strokeStyle = "#d3f78e36"
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(1590, 185, rad, 0, Math.PI * 2)
      ctx.stroke()
    }
    for (const [x, y] of [
      [1440, 60],
      [2010, 87],
      [1180, 133],
      [1327, 84],
      [1815, 129],
    ]) {
      ctx.fillStyle = "#f0ffc1bb"
      ctx.fillRect(x - 6, y, 14, 2)
      ctx.fillRect(x, y - 6, 2, 14)
    }
    const sun = ctx.createLinearGradient(0, 81, 0, 268)
    sun.addColorStop(0, "#e1ff9d")
    sun.addColorStop(1, "#8eaf48")
    ctx.fillStyle = sun
    ctx.beginPath()
    ctx.arc(1590, 185, 98, 0, Math.PI * 2)
    ctx.fill()
    for (let j = 0; j < 3; j++) {
      ctx.beginPath()
      ctx.moveTo(0, h)
      for (let x = 0; x <= w; x += 2)
        ctx.lineTo(x, 231 + 38 * j + 54 * Math.sin(x / 135 + j * 5) + fb(x / 130, 15 + j) * 150)
      ctx.lineTo(w, h)
      ctx.fillStyle = ["#536540", "#35472f", "#253526"][j]
      ctx.fill()
    }
    const peak = (x: number, c: number, b: number) => Math.exp(-((x - c) ** 2) / (b * b))
    for (let i = 0; i < 112; i++) {
      const z = i / 111
      ctx.beginPath()
      ctx.moveTo(0, h)
      for (let x = 0; x <= w; x += 4) {
        const u = x + z * 227
        const ridge =
          215 * peak(u, 1315, 167) +
          120 * peak(u, 1120, 180) +
          225 * peak(u, 2020, 232) +
          80 * peak(u, 1835, 80)
        const y =
          347 +
          z * 217 -
          ridge * (1 - z * 0.64) +
          fb(u / 123, z * 2.7 + 6) * (158 - 60 * z) +
          38 * Math.sin(x / 160 + z * 6)
        ctx.lineTo(x, y)
      }
      ctx.lineTo(w, h)
      ctx.closePath()
      ctx.fillStyle = "rgb(" + (15 - 6 * z) + "," + (27 - 12 * z) + "," + (22 - 9 * z) + ")"
      ctx.fill()
      ctx.strokeStyle = "rgba(181,239,111," + (0.22 + 0.39 * (1 - z) + (i % 6 === 0 ? 0.19 : 0)) + ")"
      ctx.lineWidth = i % 6 === 0 ? 1.65 : 1.04
      ctx.stroke()
    }
    const image = ctx.getImageData(0, 0, w, h),
      v = image.data
    for (let i = 0; i < v.length; i += 4) {
      const x = (rand() - 0.5) * 16
      v[i] += x
      v[i + 1] += x
      v[i + 2] += x
    }
    ctx.putImageData(image, 0, 0)
  }, [])
  return <canvas aria-hidden ref={ref} width={2160} height={480} />
})
