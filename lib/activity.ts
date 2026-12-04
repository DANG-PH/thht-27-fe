import type { EvRecord } from "./types";
import type { Scenario } from "./derive";

/** One successful handling per event, preserving source order. */
export function processedBy(records: EvRecord[], scenario: Scenario, match: (r: EvRecord) => boolean): EvRecord[] {
  const seen = new Set<string>();
  return records.filter((r) => {
    if (r.scenario !== scenario || r.status !== "processed" || !match(r) || seen.has(r.event_id)) return false;
    seen.add(r.event_id);
    return true;
  });
}

/** Activity in the selected run; a cancellation does not need an earlier enrollment in that run. */
export function enrollmentChanges(records: EvRecord[]) {
  let enrolled = 0, dropped = 0;
  const courses = new Map<string, { enrolled: number; dropped: number }>();
  for (const r of records) {
    if (!r.course_id || !["student.enrolled", "student.dropped"].includes(r.event_type ?? "")) continue;
    const change = courses.get(r.course_id) ?? { enrolled: 0, dropped: 0 };
    if (r.event_type === "student.dropped") { change.dropped++; dropped++; }
    else { change.enrolled++; enrolled++; }
    courses.set(r.course_id, change);
  }
  return { enrolled, dropped, courses };
}
