import { useState } from "react";
import { allTrails, type Scenario } from "@/lib/derive";
import { pubsubChecks, workChecks } from "@/lib/checks";
import type { EvRecord, RunPayload, Status } from "@/lib/types";
const STATUS_TEXT: Record<Status, string> = { queued: "Đã lưu yêu cầu", published: "RabbitMQ xác nhận nhận tin", received: "Đã nhận tin, bắt đầu xử lý", processed: "Đã xử lý xong", rejected: "Từ chối tin sai định dạng", requeued: "Trả lại hàng đợi để thử lại", "dead-lettered": "Chuyển vào hộp lỗi", duplicate: "Đã xử lý trước đó, chặn trùng", subscribed: "Đã đăng ký nhận tin" };

export function RunOutcome({ run, records, scenario, payload, error, numbered = false, inspect = false, compact = false }: {
    run?: string;
    records: EvRecord[];
    scenario: Scenario;
    payload: RunPayload | null;
    error?: string;
    numbered?: boolean;
    inspect?: boolean;
    compact?: boolean;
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
    const pass = !!payload?.events.length && !error && main?.verdict === "pass" && trails.every(t => t.published) && (trails.every(t => !t.malformed) || checks.find(c => c.code === "T3")?.verdict === "pass") && (scenario !== "work" || valid.length===0 || dbReady);
    const fail = main?.verdict === "fail" || bad;
    const event = trails.find(t => t.id === selected) ?? trails[0];
    const malformedOnly = trails.length > 0 && valid.length === 0;
    return <section className="run-outcome" data-state={fail ? "fail" : pass ? "complete" : run ? "pending" : "idle"} aria-label="Kết quả xử lý"><div className="outcome-top"><div><p className="eyebrow">{numbered && <span className="flow-step">3</span>} Kết quả lần gửi đang chọn</p><h2>{!trails.length ? (run && payload ? "Không tìm thấy tin của lần gửi này" : run ? "Đang tải kết quả đã chọn" : "Bắt đầu bằng một lượt đăng ký") : fail ? "Có kết quả cần kiểm tra" : pass ? (malformedOnly ? "Tin lỗi đã bị từ chối" : "Đã xử lý đủ các tin đã gửi") : "Đang chờ xử lý và đối chiếu"}</h2></div><span key={`${run}-${fail}-${pass}`} role="status" aria-live="polite" aria-atomic="true" className={`verdict ${fail ? "v-fail" : pass ? "v-pass" : "v-pending"}`}>{fail ? "CẦN KIỂM TRA" : pass ? (malformedOnly ? "ĐÃ TỪ CHỐI" : "HOÀN TẤT") : "ĐANG THEO DÕI"}</span></div>
 {!compact && payload?.events[0] && <p className="outcome-context">Gửi lúc {new Date(payload.events[0].created_at).toLocaleString("vi-VN", {hour:"2-digit",minute:"2-digit",second:"2-digit",day:"2-digit",month:"2-digit",hour12:false})} · {payload.events.length} tin</p>}
 {!compact && trails.length > 0 && <div className="run-metrics"><div><b key={`${run}-${trails.length}`} className="value-update">{trails.length}</b><span>Tin đã tiếp nhận</span></div><div><b key={`${run}-${pub}`} className="value-update">{pub}/{trails.length}</b><span>RabbitMQ đã nhận</span></div><div><b>{malformedOnly ? trails.reduce((n,t) => n + t.steps.filter(s => s.status === "rejected" || s.status === "dead-lettered").length, 0) : scenario === "work" ? valid.filter(t => t.steps.some(s => s.status === "processed" || s.status === "duplicate")).length : valid.reduce((n, t) => n + t.steps.filter(s => s.status === "processed").length, 0)}</b><span>{malformedOnly ? "Lượt từ chối tin lỗi" : scenario === "work" ? "Tin đã xử lý" : "Lượt ứng dụng xử lý"}</span></div></div>}
 {(!compact || !trails.length) && <p>{trails.length ? main?.detail : run ? (payload ? "Chọn kết quả khác theo giờ gửi hoặc gửi một lượt mới." : "Đang lấy nhật ký và dữ liệu đối chiếu. Chưa kết luận kết quả xử lý.") : "Chọn sinh viên và học phần, hoặc bấm gửi lô để bắt đầu."}</p>}
 {scenario === "work" && valid.length > 0 && <p className="db-proof"><b>CSDL Finance:</b> {db ? `${payload!.events.filter(e => !e.malformed && e.invoice_count === 1).length}/${valid.length} sự kiện có đúng một hóa đơn.` : "Chưa xác minh; chưa kết luận không trùng hóa đơn."} {bad && "Phát hiện sự kiện có nhiều hóa đơn."}</p>}
 {error && <p role="status" className="banner bad">{error}</p>}
 {inspect && trails.length > 0 && <details className="event-inspector"><summary>Theo dõi một sự kiện (Event ID)</summary><label htmlFor="event-picker">Chọn sự kiện</label><select id="event-picker" value={event?.id ?? ""} onChange={e => setSelected(e.target.value)}>{trails.map(t => <option key={t.id} value={t.id}>{t.id} · {t.eventType}</option>)}</select>
 {event && <><p><code>{event.id}</code> · {event.studentId} · {event.courseId} · {event.published ? "RabbitMQ đã xác nhận" : "Đang trong outbox"}</p><ol>{event.steps.map((s, i) => <li key={i}><code>{s.instance}</code>: <span title={s.status}>{STATUS_TEXT[s.status]}</span>{s.redelivered ? " · giao lại" : ""}{s.note ? ` · ${s.note}` : ""}</li>)}</ol>{scenario === "work" && <p>Số hóa đơn thật: {payload?.events.find(e => e.event_id === event.id)?.invoice_count ?? "Chưa xác minh"}</p>}</>}
 </details>}
 </section>;
}
