import { useState } from "react";
import { allTrails, type Scenario } from "@/lib/derive";
import { pubsubChecks, workChecks } from "@/lib/checks";
import type { EvRecord, RunPayload } from "@/lib/types";
export function RunOutcome({ records, scenario, payload, error }: {
    records: EvRecord[];
    scenario: Scenario;
    payload: RunPayload | null;
    error?: string;
}) {
    const [selected, setSelected] = useState("");
    const trails = allTrails(records, scenario);
    const valid = trails.filter(t => !t.malformed);
    const pub = trails.filter(t => t.published).length;
    const checks = scenario === "work" ? workChecks(records, 0) : pubsubChecks(records);
    const main = checks.find(c => c.code === (valid.length===0&&trails.length>0?"T3":scenario === "work" ? "T1" : "T4"));
    const db = !!payload?.database_verified && !error;
    const bad = payload?.events.some(e => !e.malformed && (e.invoice_count ?? 0) > 1);
    const dbReady = db && payload!.events.filter(e => !e.malformed).every(e => e.invoice_count === 1);
    const pass = !!payload?.events.length && !error && main?.verdict === "pass" && (scenario !== "work" || valid.length===0 || dbReady);
    const fail = main?.verdict === "fail" || bad;
    const event = trails.find(t => t.id === selected);
    return <section className="run-outcome" aria-label="Kết quả lần thử"><div className="outcome-top"><div><p className="eyebrow">Đối chiếu lần thử đang chọn</p><h2>{!trails.length ? "Bắt đầu bằng một lượt đăng ký" : fail ? "Có kết quả cần kiểm tra" : pass ? "Đã đủ bằng chứng cho lần thử này" : "Đang chờ đủ bằng chứng"}</h2></div><span role="status" aria-live="polite" aria-atomic="true" className={`verdict ${fail ? "v-fail" : pass ? "v-pass" : "v-pending"}`}>{fail ? "CẦN KIỂM TRA" : pass ? "ĐẠT" : "CHỜ ĐỐI CHIẾU"}</span></div>
 <div className="run-metrics"><div><b>{trails.length}</b><span>Academic tiếp nhận</span></div><div><b>{pub}/{trails.length}</b><span>RabbitMQ xác nhận</span></div><div><b>{scenario === "work" ? valid.filter(t => t.steps.some(s => s.status === "processed" || s.status === "duplicate")).length : valid.reduce((n, t) => n + t.steps.filter(s => s.status === "processed").length, 0)}</b><span>{scenario === "work" ? "Sự kiện xử lý xong" : "Lượt xử lý ở các subscriber"}</span></div></div>
 <p>{main?.detail}</p>
 {scenario === "work" && <p className="db-proof"><b>CSDL Finance:</b> {db ? `${payload!.events.filter(e => !e.malformed && e.invoice_count === 1).length}/${valid.length} sự kiện có đúng một hóa đơn.` : "Chưa xác minh; chưa kết luận không trùng hóa đơn."} {bad && "Phát hiện sự kiện có nhiều hóa đơn."}</p>}
 {error && <p role="status" className="banner bad">{error}</p>}
 {trails.length > 0 && <details className="event-inspector"><summary>Xem đường đi của một event ID</summary><label htmlFor="event-picker">Sự kiện</label><select id="event-picker" value={selected} onChange={e => setSelected(e.target.value)}><option value="">Chọn event ID</option>{trails.map(t => <option key={t.id} value={t.id}>{t.id} · {t.eventType}</option>)}</select>
 {event && <><p><code>{event.id}</code> · {event.studentId} · {event.courseId} · {event.published ? "RabbitMQ đã xác nhận" : "Đang trong outbox"}</p><ol>{event.steps.map((s, i) => <li key={i}><code>{s.instance}</code>: {s.status}{s.redelivered ? " · giao lại" : ""}{s.note ? ` · ${s.note}` : ""}</li>)}</ol>{scenario === "work" && <p>Số hóa đơn thật: {payload?.events.find(e => e.event_id === event.id)?.invoice_count ?? "Chưa xác minh"}</p>}</>}
 </details>}
 </section>;
}
