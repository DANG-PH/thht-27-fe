"use client";
import type { RunPayload, RunSummary } from "@/lib/types";
export function RunToolbar({ run, runs, choose, paused, togglePaused, payload }: {
    run: string;
    runs: RunSummary[];
    choose: (s: string) => void;
    paused: boolean;
    togglePaused: () => void;
    payload: RunPayload | null;
}) {
    function download() {
        if (!payload)
            return;
        const url = URL.createObjectURL(new Blob([JSON.stringify({ ...payload, exported_at: new Date().toISOString(), source: "Academic outbox, Finance invoices (work), service logs" }, null, 2)], { type: "application/json" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = `bang-chung-${payload.scenario}-${run}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }
    return <section className="run-toolbar" aria-label="Lần thử đang xem"><div><label htmlFor="run-picker">Lần thử đang xem</label><select id="run-picker" value={run} onChange={e => choose(e.target.value)}>
 {!run && <option value="">Chưa có lần thử</option>}{run && !runs.some(r => r.run === run) && <option value={run}>{run} · đang đối chiếu</option>}
 {runs.map(r => <option key={r.run} value={r.run}>{r.run} · {r.count} tin · {new Date(r.created_at).toLocaleTimeString("vi-VN", { hour12: false })}</option>)}</select></div>
 <div className="run-actions"><button className="btn" aria-pressed={paused} onClick={togglePaused}>{paused ? "Tiếp tục trực tiếp" : "Tạm dừng để đọc"}</button><button className="btn" disabled={!payload?.events.length} onClick={download}>Tải bằng chứng JSON</button></div>
 <p>{paused ? "Đã tạm dừng hiển thị. Backend vẫn chạy; tiếp tục sẽ lấy dữ liệu mới nhất." : "Kết quả được giữ theo lần thử bạn chọn, kể cả khi người khác gửi tin."}{payload && <> Đối chiếu lúc {new Date(payload.checked_at).toLocaleTimeString("vi-VN", { hour12: false })}.</>}</p></section>;
}
