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
    if (!payload) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...payload, exported_at: new Date().toISOString(), source: "Academic outbox, Finance invoices (work), service logs" }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `bang-chung-${payload.scenario}-${run}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <section className="run-toolbar" aria-label="Kết quả đang xem">
      <div>
        <label htmlFor="run-picker">Kết quả đang xem</label>
        <select id="run-picker" value={run} onChange={e => choose(e.target.value)}>
          {!run && <option value="">Chưa gửi tin nào</option>}
          {run && !runs.some(r => r.run === run) && <option value={run}>Đang lấy thông tin lần gửi…</option>}
          {runs.map(r => <option key={r.run} value={r.run}>{r.count} tin · {new Date(r.created_at).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, ...(runs.some(other => other.run !== r.run && other.count === r.count && Math.floor(other.created_at / 1000) === Math.floor(r.created_at / 1000)) ? { fractionalSecondDigits: 3 as const } : {}) })}</option>)}
        </select>
      </div>
      <div className="run-actions">
        <button className="btn" aria-pressed={paused} onClick={togglePaused}>{paused ? "Tiếp tục cập nhật" : "Tạm dừng để đọc"}</button>
        <button className="btn" disabled={!payload?.events.length} onClick={download}>Lưu bằng chứng</button>
      </div>
      <p className="run-help">{paused ? "Đã dừng cập nhật màn hình; các ứng dụng vẫn xử lý tin." : "Chọn theo giờ gửi để xem lại. Kết quả không đổi khi người khác gửi tin."}</p>
      {run && <details className="run-technical"><summary>Chi tiết đối chiếu</summary>
        <p>Mã lần gửi: <code>{run}</code>. Mã này dùng để đối chiếu nhật ký và được giữ trong file bằng chứng JSON.</p>
        {payload && <p>Cập nhật lúc {new Date(payload.checked_at).toLocaleTimeString("vi-VN", { hour12: false })}.</p>}
      </details>}
    </section>
  );
}
