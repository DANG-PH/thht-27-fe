"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { API } from "./scenarios";
import { runOf, type Scenario } from "./derive";
import type { AcceptedRun, DiagramTotals, EvRecord, RunPayload } from "./types";
export function useRunSession(liveRecords: EvRecord[], scenario: Scenario) {
    const [run, setRun] = useState("");
    const [ready, setReady] = useState(false);
    const [payload, setPayload] = useState<RunPayload | null>(null);
    const [counterSnapshot, setCounterSnapshot] = useState<{scenario: Scenario; totals: DiagramTotals} | null>(null);
    const [error, setError] = useState<string>();
    const [accepted, setAccepted] = useState<AcceptedRun | null>(null);
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        let initial = (!params.get("scenario") || params.get("scenario") === scenario) ? params.get("run") ?? "" : "";
        try {
            initial ||= sessionStorage.getItem(`run-${scenario}`) ?? "";
        }
        catch { }
        setRun(initial);
        setReady(true);
    }, [scenario]);
    const choose = useCallback((id: string) => {
        setRun(id);
        setPayload(null);
        setAccepted(null);
        try {
            sessionStorage.setItem(`run-${scenario}`, id);
        }
        catch { }
        const url = new URL(window.location.href);
        url.searchParams.set("scenario", scenario);
        if (id)
            url.searchParams.set("run", id);
        else
            url.searchParams.delete("run");
        window.history.replaceState(null, "", url);
    }, [scenario]);
    const onAccepted = useCallback((result: AcceptedRun) => { choose(result.run); setAccepted(result); }, [choose]);
    useEffect(() => {
        if (!ready)
            return;
        let stopped = false, timer: ReturnType<typeof setTimeout>;
        const load = async () => {
            try {
                const res = await fetch(`${API}/api/runs?scenario=${scenario}${run ? `&run=${encodeURIComponent(run)}` : ""}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
                if (!res.ok)
                    throw new Error("Chưa lấy được dữ liệu đối chiếu từ CSDL.");
                const data = await res.json() as RunPayload;
                if (stopped)
                    return;
                setPayload(data);
                if (data.totals) setCounterSnapshot({scenario, totals: data.totals});
                setError(undefined);
                if (!run && data.run)
                    choose(data.run);
            }
            catch {
                if (!stopped)
                    setError("Chưa lấy được dữ liệu đối chiếu. Đang tự thử lại; chưa thể xác nhận kết quả cuối cùng.");
            }
            finally {
                if (!stopped)
                    timer = setTimeout(load, 2000);
            }
        };
        load();
        return () => { stopped = true; clearTimeout(timer); };
    }, [run, scenario, ready, choose]);
    const records = useMemo(() => {
        const saved = payload?.run === run ? payload.records : [];
        const combined = [...saved, ...liveRecords].filter(r => r.scenario === scenario && (r.status === "subscribed" || runOf(r.event_id) === run));
        const seen = new Set<string>();
        const out = combined.filter(r => { const k = `${r.ts}|${r.service}|${r.instance}|${r.event_id}|${r.status}`; if (seen.has(k))
            return false; seen.add(k); return true; });
        for (const e of payload?.run === run ? payload.events : []) {
            const base = { service: "academic", instance: "academic", scenario, event_id: e.event_id, event_type: e.event_type, student_id: e.student_id, course_id: e.course_id, note: e.malformed ? "malformed" : undefined };
            if (!out.some(r => r.event_id === e.event_id && r.status === "queued"))
                out.push({ ...base, status: "queued", ts: new Date(e.created_at).toISOString() });
            if (e.published_at !== null && !out.some(r => r.event_id === e.event_id && r.status === "published"))
                out.push({ ...base, status: "published", ts: new Date(e.published_at).toISOString() });
        }
        if (accepted?.run === run)
            for (const id of accepted.event_ids)
                if (!out.some(r => r.service === "academic" && r.event_id === id))
                    out.push({ service: "academic", instance: "academic", scenario, event_id: id, status: "queued", event_type: accepted.event_type, ts: new Date(accepted.created_at ?? Date.now()).toISOString(), note: id.endsWith("-bad") ? "malformed" : undefined });
        return out.sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts));
    }, [payload, liveRecords, scenario, run, accepted]);
    return { run, choose, onAccepted, records, totals: counterSnapshot?.scenario === scenario ? counterSnapshot.totals : null, payload: payload?.run === run ? payload : null, runs: payload?.runs ?? [], error };
}
