"use client";

// Khung gửi tin của Phòng đào tạo (Academic, bên gửi).
// "Đăng ký" = Academic phát MỘT sự kiện student.enrolled; "Hủy" = student.dropped (chỉ ở Publish/Subscribe).
// Hai bước đánh số (chọn sinh viên → bấm Đăng ký) nằm ngay tại chỗ thao tác, không cần đoạn hướng dẫn riêng.

import { useEffect, useState } from "react";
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
}: {
  api: string;
  scenario: Scenario;
  catalog: Catalog | null;
  /** Gọi khi người xem bấm gửi lần nào đó (để ẩn dòng gợi ý trên sơ đồ). */
  onSent?: () => void;
}) {
  const [student, setStudent] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!student && catalog?.students.length)
      setStudent(catalog.students[0].id);
  }, [catalog, student]);

  async function send(key: string, body: Record<string, unknown>) {
    setBusy(key);
    setMsg(null);
    onSent?.();
    try {
      const res = await fetch(`${api}/api/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: scenario, ...body }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? `HTTP ${res.status}` });
      } else {
        const ids = (data as SendResult).event_ids;
        const label =
          ids.length === 1 ? `1 tin (mã ${ids[0]})` : `${ids.length} tin (mã ${ids[0]} … ${ids[ids.length - 1]})`;
        setMsg({ ok: true, text: `Đã gửi ${label}.` });
      }
    } catch (e) {
      setMsg({ ok: false, text: `Không gọi được máy chủ: ${String(e)}` });
    } finally {
      setBusy(null);
    }
  }

  const pubsub = scenario === "pubsub";
  const bulk = pubsub ? 6 : 12;
  return (
    <section className="portal" aria-label="Phòng đào tạo – nơi gửi tin">
      <header className="portal-head">
        <h2>Phòng đào tạo</h2>
        <span>Academic · bên gửi</span>
      </header>

      {!catalog ? (
        <p className="empty">Đang tải danh sách học phần…</p>
      ) : (
        <>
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

          <div className="portal-more">
            <p className="more-label">Hoặc gửi nhiều tin một lúc</p>
            <div className="row-actions">
              <button
                type="button"
                className="btn"
                disabled={busy !== null}
                title={`${bulk} lượt đăng ký của các sinh viên kế tiếp trong dữ liệu mẫu`}
                onClick={() => send("bulk", { n: bulk })}
              >
                {busy === "bulk" ? "Đang gửi…" : `Gửi ${bulk} lượt`}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={busy !== null}
                title="1 tin thiếu trường bắt buộc: bên nhận từ chối, tin chuyển vào hộp lỗi (dead-letter queue)"
                onClick={() => send("bad", { bad_only: true })}
              >
                {busy === "bad" ? "…" : "Gửi tin lỗi"}
              </button>
            </div>
          </div>

          {msg && (
            <p className={msg.ok ? "toast ok" : "toast bad"} role="status">
              {msg.text}
            </p>
          )}
        </>
      )}
    </section>
  );
}
