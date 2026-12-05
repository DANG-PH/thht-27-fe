"use client";

// Khung gửi tin của Phòng đào tạo (Academic, bên gửi).
// "Đăng ký" = Academic phát MỘT sự kiện student.enrolled; "Hủy" = student.dropped (chỉ ở Publish/Subscribe).
// Hai bước đánh số (chọn sinh viên → bấm Đăng ký) nằm ngay tại chỗ thao tác, không cần đoạn hướng dẫn riêng.

import { useEffect, useState } from "react";
import type { AcceptedRun } from "@/lib/types";
import { type Catalog, money } from "@/lib/catalog";
import type { Scenario } from "@/lib/derive";

interface SendResult {
  run: string;
  target: string;
  event_ids: string[];
}

export function RegistrationPortal({
  api,
  scenario,
  catalog,
  onSent,
  faultMode = false,
}: {
  api: string;
  scenario: Scenario;
  catalog: Catalog | null;
  /** Gọi khi người xem bấm gửi lần nào đó (để ẩn dòng gợi ý trên sơ đồ). */
  onSent?: (result: AcceptedRun) => void;
  faultMode?: boolean;
}) {
  const [student, setStudent] = useState("");
  const [customOpen, setCustomOpen] = useState(false);
  useEffect(() => {
    setCustomOpen(window.location.hash === "#chon-hoc-phan");
  }, []);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!student && catalog?.students.length)
      setStudent(catalog.students[0].id);
  }, [catalog, student]);

  async function send(key: string, body: Record<string, unknown>) {
    setBusy(key);
    setMsg(null);
    try {
      const res = await fetch(`${api}/api/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: scenario, ...body }),
        signal: AbortSignal.timeout(15000),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? `HTTP ${res.status}` });
      } else {
        const ids = (data as SendResult).event_ids;
        setMsg({ ok: true, text: body.bad_only
          ? "Đã tiếp nhận 1 tin lỗi để kiểm tra. Xem kết quả từ chối và lý do trong Hộp lỗi."
          : `Đã tiếp nhận ${ids.length} tin. Theo dõi đường đi và kết quả xử lý ở khung minh họa.` });
        onSent?.({...data,event_type:body.type==="dropped"?"student.dropped":"student.enrolled",created_at:Date.now()} as AcceptedRun);
      }
    } catch (e) {
      setMsg({ ok: false, text: "Chưa xác nhận được kết quả gửi. Kiểm tra danh sách lần thử trước khi gửi lại; yêu cầu có thể đã được Academic tiếp nhận." });
    } finally {
      setBusy(null);
    }
  }

  const pubsub = scenario === "pubsub";
  const bulk = pubsub ? 6 : 12;
  return (
    <section className="portal" aria-label="Phòng đào tạo – nơi gửi tin" aria-busy={busy !== null}>
      <header className="portal-head">
        <h2><span className="flow-step">1</span> {faultMode ? "Chạy phép thử" : "Gửi thử"}</h2>
        <span>Phòng đào tạo · Academic</span>
      </header>

      {!catalog ? (
        <p className="empty">Đang tải danh sách học phần…</p>
      ) : (
        <>
          {faultMode ? <div className="fault-test" id="thu-tin-loi">
            <p>Gửi một tin cố ý thiếu dữ liệu để kiểm tra bên nhận có từ chối hay không.</p>
            <button type="button" className="btn btn-danger" disabled={busy !== null} onClick={() => send("bad", {bad_only:true})}>{busy === "bad" ? "Đang gửi…" : "Gửi tin lỗi"}</button>
            <p className="hint">Cần thấy: bị từ chối → vào Hộp lỗi; không tạo hóa đơn.</p>
            <a href={pubsub ? "/pub-sub" : "/message-queue"}>Trở về gửi đăng ký bình thường</a>
          </div> : <>
          <div className="demo-start">
            <div><b>Bắt đầu demo</b><p>{pubsub ? "Gửi lô mẫu của cả 3 sinh viên để xem các ứng dụng nhận bản sao." : "Gửi 12 lượt đăng ký mẫu của 3 sinh viên để thấy 3 worker chia việc."}</p></div>
            <button type="button" className={`btn btn-primary${busy === "bulk" ? " is-sending" : ""}`} disabled={busy !== null}
              onClick={() => send("bulk", { n: bulk })}>
              {busy === "bulk" ? "Đang gửi…" : `Gửi ${bulk} lượt`}
            </button>
            <p className="hint">Dữ liệu mẫu có sẵn, bạn không cần nhập gì.</p>
          </div>
          <details className="custom-registration" id="chon-hoc-phan" open={customOpen}><summary>{pubsub ? "Thử đăng ký / hủy một học phần" : "Tự chọn sinh viên và học phần"}</summary><div className="disclosure-body">
          <div className="portal-step">
            <label className="step-label" htmlFor="portal-student">
              <span className="step-no">1</span>
              Chọn sinh viên
            </label>
            <select
              id="portal-student"
              className="select"
              value={student}
              onChange={(e) => setStudent(e.target.value)}
            >
              {catalog.students.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.id} · {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="portal-step">
            <p className="step-label">
              <span className="step-no">2</span>
              {pubsub ? "Đăng ký hoặc hủy một học phần" : "Đăng ký một học phần"}
            </p>
            <ul className="course-list">
              {catalog.courses.map((c) => (
                <li key={c.id}>
                  <div className="course-text">
                    <span className="course-name">{c.name}</span>
                    <span className="course-meta">
                      {c.credits} tín chỉ · {money(c.fee)}
                    </span>
                  </div>
                  <div className="row-actions">
                    {pubsub && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={busy !== null}
                        title="Hủy học phần này: gửi tin student.dropped"
                        onClick={() =>
                          send(`d-${c.id}`, { type: "dropped", student_id: student, course_id: c.id })
                        }
                      >
                        {busy === `d-${c.id}` ? "…" : "Hủy"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      disabled={busy !== null}
                      title="Gửi tin student.enrolled"
                      onClick={() => send(c.id, { student_id: student, course_id: c.id })}
                    >
                      {busy === c.id ? "…" : "Đăng ký"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          </div></details>
          </>}

          {msg && (
            <p className={msg.ok ? "toast ok" : "toast bad"} role="status">
              {msg.text} <a href="#luong-thong-diep">Xem đường đi của tin ↓</a>
            </p>
          )}
        </>
      )}
    </section>
  );
}
