import type { Data } from "../core.ts"
import { gap, minutes, priorities, sum, today } from "../core.ts"
import { availability, dependencies } from "../planning.ts"
export const styles = [
  "Équilibre personnel",
  "Priorité aux études",
  "Priorité aux revenus",
  "Préparation intensive d’examens",
  "Personnalisée",
]
export function week(
  d: Data,
  t = today(),
  now = new Date().getHours() * 60 + new Date().getMinutes(),
  hard: string[] = [],
  style = 0,
  study = 2,
  work = 2,
  preferred = 10,
) {
  const { free, p, busy } = availability(d, t, now)
  const slots = free.flatMap((s, i) => s.map(([a, b]) => [a + i * 1440, b + i * 1440]))
  const todo = priorities(d, t)
  const tasks = todo.map((r) => {
    const existing = busy.filter((b) => b.kind === "block" && b.task === r.id)
    const last = existing.map((b) => 1440 * gap(t, b.date) + minutes(b.time) + b.duration)
    const academic = r.group === "Université",
      job = ["Carrière", "Finances"].includes(r.group)
    const factor = (academic ? [1, 3, 1, 5, study] : job ? [1, 1, 3, 1, work] : [1, 1, 1, 1, 1])[style]
    return {
      id: r.id,
      duration: Math.max(0, r.duration - sum(existing, (b) => b.duration)),
      priority: (4 - Number(r.priority)) * factor,
      due: r.date
        ? Math.max(-10080, Math.min(10080, gap(t, r.date) * 1440 + (r.time ? minutes(r.time) : 1440)))
        : 10080,
      parents: dependencies(d, r).filter((id) => todo.some((x) => x.id === id)),
      hard: hard.includes(r.id),
      locked: Math.max(0, ...last),
      first: Math.min(10080, ...existing.map((b) => 1440 * gap(t, b.date) + minutes(b.time))),
    }
  })
  return { slots, tasks, chunk: p.chunk as number, pause: p.pause as number, preferred: preferred * 60 }
}
