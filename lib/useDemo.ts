"use client";
import { useEffect, useMemo, useState } from "react";
import { API } from "./scenarios";
import { useEventStream } from "./useEventStream";
import { diagramRecords } from "./diagram";
import { useRunSession } from "./useRunSession";
import type { Scenario } from "./derive";
import type { AcceptedRun } from "./types";
export function useDemo(scenario: Scenario) {
    const stream = useEventStream(API);
    const session = useRunSession(stream.records, scenario);
    const globalRecords = useMemo(() => diagramRecords(stream.records, session.records), [stream.records, session.records]);
    const live = { ...session, diagramRecords: globalRecords, queues: stream.queues, bindings: stream.bindings, outboxPending: stream.outboxPending, queuesError: stream.queuesError, version: stream.version };
    const [frozen, setFrozen] = useState<typeof live | null>(null);
    useEffect(() => setFrozen(null), [scenario]);
    const choose = (run: string) => { setFrozen(null); session.choose(run); };
    const onAccepted = (result: AcceptedRun) => { setFrozen(null); session.onAccepted(result); };
    return { ...(frozen ?? live), conn: stream.conn, paused: !!frozen, togglePaused: () => setFrozen(frozen ? null : live), choose, onAccepted };
}
