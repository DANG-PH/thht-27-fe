"use client";
import { useMemo } from "react";
import { API } from "./scenarios";
import { useEventStream } from "./useEventStream";
import { diagramRecords } from "./diagram";
import { useRunSession } from "./useRunSession";
import type { Scenario } from "./derive";

export function useDemo(scenario: Scenario) {
  const stream = useEventStream(API);
  const session = useRunSession(stream.records, scenario);
  const globalRecords = useMemo(() => diagramRecords(stream.records, session.records), [stream.records, session.records]);
  return { ...session, diagramRecords: globalRecords, conn: stream.conn, queues: stream.queues,
    bindings: stream.bindings, outboxPending: stream.outboxPending, queuesError: stream.queuesError, version: stream.version };
}
