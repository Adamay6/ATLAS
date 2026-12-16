import type { Data, Row } from "./core.ts"
import { add, dow, hm, make, minutes, profile, today } from "./core.ts"
import { plan } from "./planning.ts"

// Test d'un service hebdomadaire continu. Le tutorat reste une enveloppe flexible.
export function checkShift(
  d: Data,
  r: Row,
  t = today(),
  now = new Date().getHours() * 60 + new Date().getMinutes(),
) {
  const start = minutes(r.time || "09:00"),
    end = start + Math.round(r.hours * 60),
    travel = Math.round(r.commute * 30)
  if (!r.hours || end + travel > 1440 || start < travel) return null
  const date = add(t, (Number(r.weekday ?? 6) + 7 - dow(t)) % 7)
  if (date === t && start - travel < now) return null
  const slot = make("event", "Emploi hypothétique", {
    date,
    time: hm(start),
    duration: end - start,
    travel,
  })
  const before = plan(d, t, now),
    after = plan(d, t, now, [slot])
  const conflicts = d.rows.filter((x) => {
    if (!["session", "block", "event", "exam"].includes(x.kind) || x.date !== date) return false
    const a = minutes(x.time),
      b = a + x.duration
    return start - travel < b + (x.travel || 0) && end + travel > a - (x.travel || 0)
  })
  const p = profile(d)
  const rest =
    p.rest > 0 && start - travel < minutes(p.breakAt) + p.rest && end + travel > minutes(p.breakAt)
  return {
    date,
    conflicts,
    rest,
    before,
    after,
    slot,
    lost: before.capacity - after.capacity,
    studyChange: after.study - before.study,
  }
}
