"use client";
import {useState} from "react";
import { clock, type Scenario } from "@/lib/derive";
import { TYPE_LABEL } from "@/lib/topic";
import type { EvRecord, Status } from "@/lib/types";

/** Nghĩa của từng trạng thái trong nhật ký (tên gốc giữ nguyên vì đó là chữ thật trong file log). */
const STATUS_TEXT: Record<Status, string> = {
  queued: "lưu vào outbox",
  published: "đã gửi, RabbitMQ xác nhận",
  received: "nhận tin",
  processed: "xử lý xong, đã ack",
  rejected: "từ chối → hộp lỗi",
  requeued: "lỗi, trả lại queue",
  "dead-lettered": "lỗi lặp lại → hộp lỗi",
  duplicate: "tin trùng, bỏ qua",
  subscribed: "bắt đầu đọc queue",
};

/** Nhật ký gần nhất từ logs/*.jsonl – cùng nguồn dữ liệu với cmd/verify. Chỉ hiện dòng của cách chuyển tin đang chọn. */
export function EventFeed({
  records,
  scenario,
}: {
  records: EvRecord[];
  scenario: Scenario;
}) {
  const [query,setQuery]=useState("");
  const [status,setStatus]=useState("");
  const recent = records
    .filter((r) => r.scenario === scenario && (!status||r.status===status) && `${r.event_id} ${r.service} ${r.instance} ${r.note??""}`.toLowerCase().includes(query.toLowerCase()))
    .slice(-80)
    .reverse();
  return (
    <div className="ev"><div className="log-filters"><label>Tìm event ID hoặc tiến trình<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Ví dụ: W1, audit, mã sự kiện" /></label><label>Trạng thái<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">Tất cả trạng thái</option>{Object.entries(STATUS_TEXT).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div>
      {recent.length === 0 ? (
        <p className="empty">{query || status ? "Không có dòng nào khớp bộ lọc. Thử xóa bớt điều kiện tìm kiếm." : "Chưa có bản ghi nào cho lần gửi đang chọn."}</p>
      ) : (
        <div className="table-wrap feed">
          <table>
            <thead>
              <tr>
                <th>Giờ</th>
                <th>Tiến trình</th>
                <th>Trạng thái</th>
                <th>Event ID</th>
                <th>Loại</th>
                <th>SV · học phần / ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((r, i) => (
                <tr
                  key={`${r.ts}-${r.instance}-${r.event_id}-${r.status}-${i}`}
                >
                  <td className="mono">{clock(r.ts)}</td>
                  <td className="mono">
                    {r.service === r.instance
                      ? r.service
                      : `${r.service} ${r.instance}`}
                  </td>
                  <td className={`status-cell st-${r.status}`}>
                    {r.status}
                    <span className="st-text">
                      {STATUS_TEXT[r.status] ?? ""}
                      {r.redelivered && " · giao lại"}
                    </span>
                  </td>
                  <td className="mono">
                    {r.event_id || <span className="muted">–</span>}
                  </td>
                  <td className="muted">
                    {r.event_type
                      ? (TYPE_LABEL[r.event_type] ?? r.event_type)
                      : ""}
                  </td>
                  <td className="muted">
                    {r.status === "subscribed"
                      ? `${r.queue}${r.binding ? ` ← ${r.binding}` : ""}${r.new_queue ? " (queue mới)" : ""}`
                      : r.student_id
                        ? `${r.student_id} · ${r.course_id}${r.note ? ` – ${r.note}` : ""}`
                        : (r.note ?? "")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
