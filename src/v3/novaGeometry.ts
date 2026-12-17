// Rendu orthographique CPU. Y vers le bas, Z vers l'observateur.
const { sqrt, cos, sin, exp, max, min, PI } = Math
const clamp = (x: number) => min(1, max(0, x))
const gauss = (x: number, y: number) => exp(-x * x - y * y)
const LOOKUP = 257
let cached: { color: string; pixels: Uint8ClampedArray } | undefined

// Éclairage de studio sur la demi-sphère des normales. La projection
// stéréographique garde une résolution suffisante à incidence rasante.
function enamel(color: string) {
  if (cached?.color === color) return cached.pixels
  const c = document.createElement("canvas").getContext("2d")!
  c.fillStyle = "#aaa0ec"
  c.fillStyle = color
  c.fillRect(0, 0, 1, 1)
  const dye = c.getImageData(0, 0, 1, 1).data
  const pixels = new Uint8ClampedArray(LOOKUP * LOOKUP * 4)
  for (let i = 0; i < LOOKUP * LOOKUP; i++) {
    const u = ((i % LOOKUP) * 2) / (LOOKUP - 1) - 1
    const v = (Math.floor(i / LOOKUP) * 2) / (LOOKUP - 1) - 1
    const s = 2 / (1 + u * u + v * v)
    const x = u * s,
      y = v * s,
      z = max(0, s - 1)
    const key = -0.37 * x - 0.69 * y + 0.62 * z
    const shade = clamp((1.05 - key) / 1.54)
    const frost = shade * shade * (3 - 2 * shade)
    const edge = (1 - z) ** 3.6
    const rim = gauss((z - 0.207) / 0.083, 0)
    const opal = (1 - z) ** 0.89
    const peach = gauss((x + 0.73) / 0.44, (y - 0.35) / 0.48)
    const mint = gauss((x - 0.918) / 0.299, (y + 0.22) / 0.56)
    const bounce = gauss((x - 0.31) / 0.61, (y - 0.925) / 0.19)
    // Reflets de deux diffuseurs et d'un point lumineux suspendu.
    const soft = gauss((x + 0.46) / 0.28, (y + 0.68) / 0.19)
    const ribbon = gauss(
      (x + 0.57) / 0.129,
      (y + 0.64 + 0.7 * (x + 0.57) - 0.54 * (x + 0.57) ** 2) / 0.048,
    )
    const glint = gauss(
      (x - 0.704 - 0.64 * (y + 0.5) + 0.69 * (y + 0.5) ** 2) / 0.059,
      (y + 0.5) / 0.197,
    )
    const pearl = 6 * soft + 40 * ribbon + 30 * glint + 35 * edge + 17 * rim
    const pigment = 0.38 * frost + 0.41 * opal
    const off = i * 4
    pixels[off] =
      256 -
      74 * frost -
      59 * opal +
      pearl +
      43 * peach -
      15 * mint +
      24 * bounce +
      (dye[0] - 172) * pigment
    pixels[off + 1] =
      251 -
      72 * frost -
      60 * opal +
      pearl +
      17 * peach +
      54 * mint +
      12 * bounce +
      (dye[1] - 160) * pigment
    pixels[off + 2] =
      248 - 11 * frost - 31 * opal + pearl + 24 * mint - 24 * peach + (dye[2] - 236) * pigment
    pixels[off + 3] = 254 - 40 * edge
  }
  cached = { color, pixels }
  return pixels
}

export type Pose = {
  yaw: number
  nod: number
  tilt: number
  float: number
  size: number
  stretch: number
  lift: number
  wave: number
  sway: number
  open: number
  wide: number
  smile: number
  brow: number
  jaw: number
  spark: number
  time: number
}

export function renderer(side: number, color: string) {
  const paint = enamel(color)
  const out = new ImageData(side, side),
    rgba = out.data
  const depth = new Float32Array(side * side)
  const r = side * 0.5
  const hlookup = (LOOKUP - 1) * 0.5

  // Rayon parallèle à Z contre une surface de révolution de profil
  // a(v)=sqrt(1-v²)·(1+t·v+p·v²). Intersection et normale analytiques.
  function lobe(
    cx: number,
    cy: number,
    cz: number,
    width: number,
    height: number,
    angle: number,
    t: number,
    p: number,
    gain = 1,
    arm = false,
  ) {
    const ca = cos(angle),
      sa = sin(angle)
    const dx = width * (1 + Math.abs(t) + Math.abs(p))
    const ox = (cx + 1) * r - 0.5,
      oy = (cy + 1) * r - 0.5
    const ax = Math.ceil(r * (Math.abs(ca) * dx + Math.abs(sa) * height)) + 1
    const ay = Math.ceil(r * (Math.abs(sa) * dx + Math.abs(ca) * height)) + 1
    const x0 = max(0, Math.floor(ox - ax)),
      x1 = min(side, Math.ceil(ox + ax))
    const y0 = max(0, Math.floor(oy - ay)),
      y1 = min(side, Math.ceil(oy + ay))
    const dw = ca / (r * width),
      dh = -sa / (r * height)
    for (let y = y0; y < y1; ++y) {
      let u = (ca * (x0 - ox) + sa * (y - oy)) / (r * width)
      let v = (-sa * (x0 - ox) + ca * (y - oy)) / (r * height)
      for (let x = x0; x < x1; ++x, u += dw, v += dh) {
        const q = 1 - v * v,
          b = 1 + v * (t + v * p)
        const radial = q * b * b,
          dz = radial - u * u
        if (dz < 0) continue
        const nz = sqrt(dz)
        const z = cz + width * nz
        const i = y * side + x
        const delta = z - depth[i]
        if (delta < (arm ? -0.11 : 0)) continue
        depth[i] = max(depth[i], z)
        const ny = ((v * b * b - q * b * (t + 2 * p * v)) * width) / height
        const len = sqrt(radial + ny * ny)
        const scale = hlookup / (len + nz)
        const sx = (hlookup + 0.5 + (u * ca - ny * sa) * scale) | 0
        const sy = (hlookup + 0.5 + (u * sa + ny * ca) * scale) | 0
        const k = (sy * LOOKUP + sx) * 4,
          dst = i * 4
        const coverage = clamp(0.5 + (r * width * dz) / (2 * len))
        if (arm && delta < 0.11) {
          const m = clamp(0.5 + delta / 0.22)
          const light = 1 - 0.236 * m * (1 - m)
          for (let k0 = 0; k0 < 3; k0++)
            rgba[dst + k0] = ((1 - m) * rgba[dst + k0] + m * paint[k + k0] * gain) * light
        } else {
          rgba[dst] = paint[k] * gain
          rgba[dst + 1] = paint[k + 1] * gain
          rgba[dst + 2] = paint[k + 2] * gain
          rgba[dst + 3] = max(rgba[dst + 3], paint[k + 3] * coverage)
        }
      }
    }
  }

  return function render(ctx: CanvasRenderingContext2D, a: Pose, round: boolean) {
    rgba.fill(0)
    depth.fill(-2)
    const { size, tilt, stretch, yaw, nod } = a
    const ca = cos(tilt),
      sa = sin(tilt),
      cy = cos(yaw),
      sy = sin(yaw),
      cp = cos(nod),
      sp = sin(nod)
    const w = (0.702 * size) / Math.sqrt(stretch),
      h = 0.59 * size * stretch
    const center = 0.025 + a.float
    const taper = 0.125
    const bulge = 0.077
    const joint = (x: number, y: number, z: number) => {
      const px = cy * x + sy * z
      const pz = cy * z - sy * x
      const py = cp * y + sp * pz
      return [
        (px * ca - py * sa) * size,
        (px * sa + py * ca) * size + center,
        (pz * cp - sp * y) * size,
      ] as const
    }
    // Deux lobes souples forment un plumet asymétrique.
    lobe(
      ...joint(-0.08, -0.59 * stretch, -0.045),
      0.092 * size,
      0.161 * size,
      tilt - 0.68 + a.sway,
      0.07,
      0,
      0.965,
    )
    lobe(
      ...joint(0.072, -0.63 * stretch, -0.05),
      0.109 * size,
      0.215 * size,
      tilt + 0.55 + a.sway,
      0.095,
      0,
    )
    lobe(0, center, 0, w, h, tilt, taper, bulge)
    for (const dir of [-1, 1]) {
      const up = a.lift + dir * a.wave
      const beta = 0.55 + up
      lobe(
        ...joint(dir * (0.573 + 0.136 * sin(beta)), 0.103 + 0.14 * cos(beta), 0.296),
        0.119 * size,
        0.206 * size,
        tilt - dir * beta,
        -0.06,
        0.04,
        1.006,
        true,
      )
    }
    ctx.putImageData(out, 0, 0)
    ctx.save()
    ctx.setTransform(r, 0, 0, r, r, r)
    ctx.globalCompositeOperation = "destination-over"
    ctx.save()
    ctx.translate(0, 0.808)
    ctx.scale(0.63 + a.float, 0.087)
    const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    pool.addColorStop(0, "#65539546")
    pool.addColorStop(0.58, "#7d74b520")
    pool.addColorStop(1, "#7d74b500")
    ctx.fillStyle = pool
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
    ctx.globalCompositeOperation = "source-over"
    ctx.translate(0, center)
    ctx.rotate(tilt)
    // Rotation des points d'ancrage dans le repère du corps puis
    // projection sur le profil déformé par la respiration.
    function face(x: number, y: number) {
      const z = sqrt(max(0, 1 - x * x - y * y))
      const u = x * cy + z * sy
      const v = y * cp + sp * (z * cy - x * sy)
      const b = 1 + v * (taper + bulge * v)
      return [u * b * w, v * h] as const
    }
    ctx.lineJoin = ctx.lineCap = "round"
    for (const dir of [-1, 1]) {
      const [x, y] = face(dir * 0.355, 0.011)
      const ex = face(dir * 0.355 + 0.01, 0.011)[0]
      const dx = ((ex - x) * 100) / 0.702
      ctx.save()
      ctx.translate(...face(dir * 0.538, 0.175))
      ctx.scale(0.165 * dx, 0.09 * size)
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
      glow.addColorStop(0, "#ff8b927e")
      glow.addColorStop(0.5, "#ff9b9d47")
      glow.addColorStop(1, "#ff9b9d00")
      ctx.fillStyle = glow
      ctx.fillRect(-1, -1, 2, 2)
      ctx.restore()
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(dx, size)
      eye(ctx, a, round, dir)
      ctx.restore()
    }
    ctx.save()
    ctx.translate(...face(0, 0.136))
    ctx.scale(size, size)
    mouth(ctx, a)
    ctx.restore()
    ctx.restore()
    if (a.spark > 0.01) stardust(ctx, a, r)
  }
}

function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
  angle = 0,
) {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, angle, 0, PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
}

function eye(ctx: CanvasRenderingContext2D, p: Pose, round: boolean, dir: number) {
  const k = p.open * clamp(1 + 0.18 * p.brow * dir)
  if (k < 0.16) {
    ctx.lineWidth = 0.025
    ctx.strokeStyle = "#303051"
    ctx.beginPath()
    ctx.moveTo(-0.067, 0.02)
    ctx.quadraticCurveTo(0, 0.076 - 0.14 * p.smile, 0.066, 0.02)
    ctx.stroke()
    return
  }
  if (p.brow > 0.02) {
    ctx.globalAlpha = p.brow
    ctx.strokeStyle = "#635590"
    ctx.lineWidth = 0.016
    ctx.beginPath()
    ctx.moveTo(-dir * 0.06, -0.148 - dir * 0.046)
    ctx.quadraticCurveTo(-dir * 0.014, -0.19 - dir * 0.032, dir * 0.055, -0.143)
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  ctx.scale((round ? 0.09 : 0.075) * p.wide, (round ? 0.093 : 0.111) * p.wide * k)
  const bevel = ctx.createLinearGradient(0, -1, 0, 1)
  bevel.addColorStop(0, "#958fbd99")
  bevel.addColorStop(0.7, "#fffeffad")
  bevel.addColorStop(1, "#ffffff")
  ellipse(ctx, 0, 0, 1.05, 1.058, bevel)
  const iris = ctx.createRadialGradient(0.1, 0.34, 0.18, 0, 0, 1)
  iris.addColorStop(0, "#141636")
  iris.addColorStop(0.45, "#302e59")
  iris.addColorStop(0.77, "#383664")
  iris.addColorStop(0.96, "#1b1b42")
  iris.addColorStop(1, "#181737")
  ellipse(ctx, 0, 0, 1, 1, iris)
  const lake = ctx.createRadialGradient(0.09, 0.81, 0, 0.1, 0.76, 0.72)
  lake.addColorStop(0, "#99e3feaf")
  lake.addColorStop(0.44, "#9086ff90")
  lake.addColorStop(1, "#677cff00")
  ctx.save()
  ctx.clip()
  ellipse(ctx, 0.1, 0.73, 0.92, 0.59, lake)
  ctx.restore()
  ellipse(ctx, -0.04, -0.11, 0.7, 0.704, "#111328")
  const light = ctx.createLinearGradient(0, -0.965, 0, -0.08)
  light.addColorStop(0, "#fffdfd9a")
  light.addColorStop(1, "#fffdfd00")
  ellipse(ctx, -0.06, -0.49, 0.79, 0.446, light, -0.041)
  ellipse(ctx, -0.34, -0.42, 0.258, 0.187, "#fffdfb", -0.425)
  ellipse(ctx, 0.38, -0.24, 0.099, 0.071, "#fefaff")
  ellipse(ctx, 0.454, 0.54, 0.097, 0.068, "#dcfffcea")
}

function mouth(ctx: CanvasRenderingContext2D, p: Pose) {
  const w = 0.071 + 0.011 * p.smile - 0.017 * p.jaw
  const y = 0.058 * p.smile
  ctx.lineWidth = 0.018
  ctx.strokeStyle = "#322747"
  ctx.fillStyle = "#482949"
  ctx.beginPath()
  ctx.moveTo(-w, 0)
  ctx.quadraticCurveTo(0, y - 0.044 * p.jaw, w, 0)
  if (p.jaw > 0.05) {
    ctx.bezierCurveTo(0.83 * w, 0.127 * p.jaw + y * 0.47, -0.83 * w, 0.127 * p.jaw + y * 0.47, -w, 0)
    ctx.fill()
    ctx.save()
    ctx.clip()
    ctx.stroke()
    ellipse(ctx, 0.002, 0.078 * p.jaw + y * 0.35, 0.044, 0.035 * p.jaw, "#ff9da7")
    ctx.restore()
  } else ctx.stroke()
}

function stardust(ctx: CanvasRenderingContext2D, a: Pose, r: number) {
  ctx.save()
  ctx.setTransform(r, 0, 0, r, r, r)
  for (let i = 0; i < 11; i++) {
    const angle = i * 2.399 + 0.13 * a.time
    const radius = 0.885 + 0.036 * sin(a.time * 3 + i)
    const s = a.spark * (0.032 + 0.019 * sin(i * 1.52 + 4 * a.time))
    ctx.save()
    ctx.translate(cos(angle) * radius, sin(angle) * radius * 0.95)
    ctx.rotate(0.3 * sin(a.time + i))
    ctx.scale(s, s * 1.35)
    ctx.fillStyle = ["#efbb53", "#ffabb7", "#80d7d9", "#b1a3ff"][i % 4]
    ctx.beginPath()
    ctx.moveTo(0, -1)
    ctx.quadraticCurveTo(0.14, -0.12, 1, 0)
    ctx.quadraticCurveTo(0.14, 0.12, 0, 1)
    ctx.quadraticCurveTo(-0.14, 0.12, -1, 0)
    ctx.quadraticCurveTo(-0.14, -0.12, 0, -1)
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}
