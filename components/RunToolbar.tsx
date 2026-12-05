"use client";
import type { RunSummary } from "@/lib/types";

/** History belongs on the evidence page; it never pauses processing or polling. */
function describeRun(r: RunSummary) {
  const parts = [[r.enrolled, "đăng ký"], [r.dropped, "hủy"], [r.malformed, "tin lỗi"]] as const;
  return parts.filter(([n]) => !!n).map(([n, label]) => `${n} ${label}`).join(" + ") || `${r.count} tin`;
}

export function RunToolbar({ run, runs, choose }: {
  run: string;
  runs: RunSummary[];
  choose: (s: string) => void;
}) {
  return <section className="run-toolbar" aria-label="Chọn lần gửi để kiểm tra">
    <div>
      <label htmlFor="run-picker">Lần gửi muốn kiểm tra</label>
      <select id="run-picker" value={run} onChange={e => choose(e.target.value)}>
        {!run && <option value="">Chưa gửi tin nào</option>}
        {run && !runs.some(r => r.run === run) && <option value={run}>Đang lấy thông tin lần gửi…</option>}
        {runs.map(r => <option key={r.run} value={r.run}>{describeRun(r)} · {new Date(r.created_at).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, ...(runs.some(other => other.run !== r.run && other.count === r.count && Math.floor(other.created_at / 1000) === Math.floor(r.created_at / 1000)) ? { fractionalSecondDigits: 3 as const } : {}) })}</option>)}
      </select>
    </div>
    <p className="run-help">Chọn theo giờ gửi để xem kết quả và nhật ký của lần đó.</p>
  </section>;
}
