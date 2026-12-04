"use client";

// Tab "Hộp lỗi": các tin đang nằm trong academic.dead-letter, đọc qua Dashboard API (→ Management API,
// đọc rồi trả lại nên tin vẫn còn nguyên). Lý do chi tiết lấy từ nhật ký của bên đã từ chối.

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { API } from "@/lib/scenarios";
import type { DeadLettersPayload, EvRecord } from "@/lib/types";

const REASON: Record<string, string> = {
  rejected: "bên nhận từ chối",
  expired: "hết hạn trong queue",
  maxlen: "queue đầy",
};

/** Body JSON xuống dòng theo từng trường cho dễ đọc; không phải JSON thì để nguyên. */
function pretty(body: string): string {
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
}

function friendlyReason(reason: string): string {
  return reason.replaceAll("student_id", "mã sinh viên").replaceAll("course_id", "mã học phần").replaceAll("credits", "số tín chỉ");
}

function clockOf(sec: number): string {
  if (!sec) return "–";
  return new Date(sec * 1000).toLocaleTimeString("vi-VN", { hour12: false });
}

export function DeadLetterBox({ records }: { records: EvRecord[] }) {
  const [data, setData] = useState<DeadLettersPayload | null>(null);
  const [netError, setNetError] = useState<string | null>(null);

  // Hỏi lại mỗi 3 giây khi tab đang mở (Dashboard giữ kết quả 2 giây nên RabbitMQ không bị hỏi dồn).
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try {
        const res = await fetch(`${API}/api/dead-letters`, {
          cache: "no-store",
        });
        const d = (await res.json()) as DeadLettersPayload;
        if (!stop) {
          setData(d);
          setNetError(null);
        }
      } catch (e) {
        if (!stop) setNetError(String(e));
      } finally {
        if (!stop) timer = setTimeout(load, 3000);
      }
    };
    load();
    return () => {
      stop = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  // Lý do chi tiết (vd "thiếu student_id") do bên nhận ghi vào nhật ký lúc từ chối.
  const notes = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of records)
      if ((r.status === "rejected" || r.status === "dead-lettered") && r.note)
        m.set(`${r.event_id}|${r.queue}`, r.note.split("\n").join("; "));
    return m;
  }, [records]);

  const error = netError ?? data?.error;
  const msgs = data?.messages ?? [];
  const total = data?.total ?? 0;

  return (
    <div className="ev">
      {error && <p className="banner bad">Không đọc được hộp lỗi: {error}</p>}
      {data && (
        <p className="run-info">
          <code>academic.dead-letter</code> đang giữ <b>{total} tin</b>
          {total > msgs.length && (
            <span className="muted"> (hiện {msgs.length} tin mới nhất)</span>
          )}
          .
        </p>
      )}
      {data && total === 0 && !error && (
        <p className="run-info empty-cta">
          Hộp lỗi đang trống. Bấm <b>Gửi tin lỗi</b> ở trang{" "}
          <Link href="/message-queue">Message Queue</Link> hoặc{" "}
          <Link href="/pub-sub">Publish/Subscribe</Link> rồi quay lại đây.
        </p>
      )}
      <p className="hint">Đây là hộp lỗi chung, gồm cả tin thử từ các lần gửi trước. Tin bị từ chối được giữ để xem nguyên nhân; không có nghĩa lô đăng ký đang chọn bị lỗi.</p>
      {msgs.length > 0 && (
        <div className="table-wrap">
          <table className="dlq">
            <thead>
              <tr>
                <th>Lúc vào hộp</th>
                <th>Mã tin</th>
                <th>Bị từ chối ở queue</th>
                <th>Lý do</th>
                <th>Nội dung tin (giữ nguyên như lúc gửi)</th>
              </tr>
            </thead>
            <tbody>
              {msgs.map((m, i) => (
                <tr key={`${m.message_id}-${m.queue}-${i}`}>
                  <td className="mono">{clockOf(m.time)}</td>
                  <td><span className="mono">{m.message_id || "–"}</span>{m.test_message && <span className="test-message">Tin chủ động thử lỗi</span>}</td>
                  <td>
                    <code>{m.queue || "–"}</code>
                    {m.count > 1 && (
                      <span className="muted"> · {m.count} lần</span>
                    )}
                  </td>
                  <td>
                    {friendlyReason(m.detail ?? notes.get(`${m.message_id}|${m.queue}`) ??
                      REASON[m.reason] ??
                      m.reason)}
                  </td>
                  <td>
                    <details className="raw-message"><summary>Xem nội dung gốc</summary><code className="dlq-body">{pretty(m.body)}</code></details>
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
