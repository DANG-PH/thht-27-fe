import type { EvRecord } from "./types";

/** Keep current global stream and subscription metadata; chosen historical events
 * must not replace live diagram state. Counters come from durable API totals. */
export function diagramRecords(live: EvRecord[], subscriptions: EvRecord[]): EvRecord[] {
  const seen = new Set<string>();
  return [...subscriptions.filter(r => r.status === "subscribed"), ...live].filter(r => {
    const key = `${r.ts}|${r.service}|${r.instance}|${r.event_id}|${r.status}`;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  }).sort((a,b) => Date.parse(a.ts)-Date.parse(b.ts));
}
