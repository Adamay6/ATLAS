import type { Data, Row } from "./core.ts"
import { add, all, by, dow, hm, make, minutes, priorities, profile, series, sum, today } from "./core.ts"
export function dependencies(d: Data, r: Row): string[] {
  return [
    ...new Set([
      ...(r.deps || []),
      ...all(d, "task")
        .filter((q) => q.parent === r.id)
        .map((q) => q.id),
    ]),
  ] as string[]
}
export function cyclic(d: Data, r: Row, seen: string[] = []): boolean {
  if (seen.includes(r.id)) return true
  return dependencies(d, r).some((id) => {
    const q = by(d, id)
    return !!q && cyclic(d, q, [...seen, r.id])
  })
}
export function availability(
  d: Data,
  t = today(),
  now = new Date().getHours() * 60 + new Date().getMinutes(),
  extra: Row[] = [],
) {
  const p = profile(d),
    dates = series(7).map((i) => add(t, i))
  const busy = [...d.rows, ...extra].filter(
    (r) => ["event", "exam", "session", "block"].includes(r.kind) && dates.includes(r.date),
  )
  const free = dates.map((day, i) => {
    const start = Math.max(minutes(p.open), i ? 0 : Math.ceil(now / 5) * 5),
      end = minutes(p.close)
    let slots: number[][] = p.days.includes(String(dow(day))) && start < end ? [[start, end]] : []
    const cut = (a: number, b: number) => {
      slots = slots.flatMap(([l, h]) =>
        a >= h || b <= l
          ? [[l, h]]
          : [
              [l, Math.min(h, a)],
              [Math.max(l, b), h],
            ].filter(([x, y]) => y > x),
      )
    }
    for (const r of busy.filter((r) => r.date === day)) {
      const z = minutes(r.time),
        v = r.travel || 0
      cut(z - v - p.pause, z + (r.duration || 60) + v + p.pause)
    }
    if (p.rest > 0) cut(minutes(p.breakAt), minutes(p.breakAt) + p.rest)
    return slots
  })
  return { free, dates, busy, p }
}
export function plan(
  d: Data,
  t = today(),
  now = new Date().getHours() * 60 + new Date().getMinutes(),
  extra: Row[] = [],
) {
  const { free, dates, busy, p } = availability(d, t, now, extra)
  const capacity = sum(free, (s) => sum(s, ([a, b]) => b - a))
  const done = new Map<string, number>(),
    blocks: Row[] = [],
    unplaced: { task: Row; why: string; left: number }[] = []
  const todo = priorities(d, t)
  for (const r of all(d, "task").filter((r) => r.done)) done.set(r.id, 0)
  const ordered: Row[] = []
  function insert(r: Row) {
    if (ordered.includes(r) || done.has(r.id)) return
    for (const id of dependencies(d, r)) {
      const q = by(d, id)
      if (q) insert(q)
    }
    ordered.push(r)
  }
  todo.forEach(insert)
  for (const task of ordered) {
    const existing = busy.filter((b) => b.kind === "block" && b.task === task.id)
    let left = task.duration - sum(existing, (r) => r.duration)
    const deps = dependencies(d, task)
    if (deps.some((id) => !done.has(id))) {
      unplaced.push({ task, why: "Prérequis incomplet", left: Math.max(left, 0) })
      continue
    }
    const after = Math.max(0, ...deps.map((id) => done.get(id)!))
    let finish = Math.max(
      after,
      ...existing.map((b) => 1440 * dates.indexOf(b.date) + minutes(b.time) + b.duration + p.pause),
    )
    for (let i = 0; i < 7 && left > 0; i++) {
      if (task.date && task.date >= t && dates[i] > task.date) break
      const dayLimit = task.time && task.date === dates[i] ? minutes(task.time) : 1440
      for (const slot of free[i]) {
        while (left > 0) {
          const start = Math.max(slot[0], after - 1440 * i)
          const length = Math.min(p.chunk, Math.min(dayLimit, slot[1]) - start, left)
          if (length < Math.min(15, left)) break
          blocks.push(
            make("block", task.title, {
              task: task.id,
              date: dates[i],
              time: hm(start),
              duration: length,
              travel: 0,
              group: task.group,
            }),
          )
          slot[0] = start + length + p.pause
          left -= length
          finish = Math.max(finish, i * 1440 + slot[0])
        }
      }
    }
    if (left > 0) unplaced.push({ task, why: "Créneaux insuffisants", left })
    else done.set(task.id, finish)
  }
  return {
    blocks,
    unplaced,
    capacity,
    scheduled: sum(blocks, (r) => r.duration),
    study: sum(
      blocks.filter((r) => r.group === "Université"),
      (r) => r.duration,
    ),
  }
}
