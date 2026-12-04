"use client";

// "Vừa xảy ra": kể lại bằng lời lần gửi gần nhất, từng bước, cho người lần đầu xem trang.
// Mọi câu đều suy ra từ nhật ký thật (cùng nguồn với sơ đồ và cmd/verify) và số liệu RabbitMQ;
// không có câu nào viết sẵn kết quả.

import { useMemo } from "react";
import type { Catalog } from "@/lib/catalog";
import { clock, expects, runOf, seqOf, type Scenario, subscribers, subscriptionAt } from "@/lib/derive";
import type { EvRecord, QueueInfo } from "@/lib/types";

const APP_NAME: Record<string, string> = {
  finance: "Finance (học phí)",
  notification: "Notification (thông báo)",
  analytics: "Analytics (thống kê)",
  audit: "Nhật ký đăng ký mới (thêm sau)",
};
const APP_ORDER = ["finance", "notification", "analytics", "audit"];

type Mark = "done" | "wait" | "warn" | "skip";
const MARK: Record<Mark, string> = { done: "✓", wait: "…", warn: "!", skip: "–" };
const MARK_TITLE: Record<Mark, string> = { done: "xong", wait: "đang diễn ra", warn: "cần chú ý", skip: "không áp dụng" };

interface Step {
  mark: Mark;
  text: React.ReactNode;
  sub?: { mark: Mark; name: string; text: string }[];
}

interface Ev {
  id: string;
  ts: string;
  type: string;
  student?: string;
  course?: string;
  malformed: boolean;
}

/** Lần gửi gần nhất của kịch bản, kể cả lần chỉ có thông điệp lỗi. */
function lastRun(records: EvRecord[], scenario: Scenario): string | null {
  for (let i = records.length - 1; i >= 0; i--) {
    const r = records[i];
    if (r.service === "academic" && r.scenario === scenario && (r.status === "queued" || r.status === "published")) {
      return runOf(r.event_id) || null;
    }
  }
  return null;
}

const time = (ts: string) => clock(ts).slice(0, 8);
const no = (id: string) => `#${seqOf(id)}`;

export function Narration({
  records,
  scenario,
  queues,
  outboxPending,
  catalog,
}: {
  records: EvRecord[];
  scenario: Scenario;
  queues: Map<string, QueueInfo>;
  outboxPending: number;
  catalog: Catalog | null;
}) {
  const story = useMemo(() => {
    const run = lastRun(records, scenario);
    if (!run) return null;

    // ---- Gom bản ghi của lần gửi ----
    const evs = new Map<string, Ev>();
    const queued = new Set<string>();
    const published = new Set<string>();
    // Lúc RabbitMQ xác nhận đã nhận tin: so với lúc worker lấy tin để biết tin có phải xếp hàng không.
    const publishedAt = new Map<string, number>();
    const steps: EvRecord[] = [];
    for (const r of records) {
      if (r.scenario !== scenario || runOf(r.event_id) !== run) continue;
      if (r.service === "academic") {
        if (r.status !== "queued" && r.status !== "published") continue;
        if (!evs.has(r.event_id)) {
          evs.set(r.event_id, {
            id: r.event_id,
            ts: r.ts,
            type: r.event_type || "student.enrolled",
            student: r.student_id,
            course: r.course_id,
            malformed: r.note === "malformed",
          });
        }
        (r.status === "queued" ? queued : published).add(r.event_id);
        if (r.status === "published") publishedAt.set(r.event_id, Date.parse(r.ts));
      } else {
        steps.push(r);
      }
    }
    const all = [...evs.values()];
    if (all.length === 0) return null;
    const valid = all.filter((e) => !e.malformed);
    const bad = all.filter((e) => e.malformed);
    const dropped = valid[0]?.type === "student.dropped";

    // ---- Câu mô tả lần gửi ----
    const studentName = (id?: string) => catalog?.students.find((s) => s.id === id)?.name;
    const courseName = (id?: string) => catalog?.courses.find((c) => c.id === id)?.name;
    let what: string;
    if (valid.length === 1) {
      const e = valid[0];
      const sv = studentName(e.student) ? `${studentName(e.student)} (${e.student})` : e.student;
      const hp = courseName(e.course) ? `${courseName(e.course)} (${e.course})` : e.course;
      what = `${sv} ${dropped ? "hủy đăng ký" : "đăng ký"} ${hp}`;
    } else if (valid.length > 1) {
      what = `${valid.length} lượt đăng ký liên tiếp (dữ liệu mẫu)`;
    } else {
      what = "1 thông điệp lỗi (cố ý thiếu thông tin bắt buộc)";
    }
    if (valid.length > 0 && bad.length > 0) what += " + 1 thông điệp lỗi";

    const out: Step[] = [];
    const target = scenario === "work" ? "hàng đợi finance.work" : "bộ phân phối academic.events";

    // 1. Academic lưu
    out.push({
      mark: "done",
      text: (
        <>
          Academic lưu {all.length === 1 ? "sự kiện" : `${all.length} sự kiện`} vào bảng <i>outbox</i> trong CSDL Academic và trả lời
          trình duyệt (HTTP 202).
        </>
      ),
    });

    // 2. Gửi lên RabbitMQ
    const nPub = all.filter((e) => published.has(e.id)).length;
    if (nPub === all.length) {
      out.push({
        mark: "done",
        text: (
          <>
            Academic gửi {all.length === 1 ? "sự kiện" : `${all.length} sự kiện`} vào <b>{target}</b>; RabbitMQ xác nhận đã nhận
            (<i>publisher confirm</i>).
          </>
        ),
      });
    } else if (outboxPending > 0) {
      out.push({
        mark: "warn",
        text: (
          <>
            Đang chờ publish: <b>{all.length - nPub}</b> thông điệp còn trong outbox của Academic, relay sẽ tiếp tục thử gửi.
          </>
        ),
      });
    } else {
      out.push({ mark: "wait", text: <>Đang gửi lên RabbitMQ: {nPub}/{all.length}.</> });
    }

    // Bản ghi phía nhận theo từng sự kiện
    const byEv = new Map<string, EvRecord[]>();
    for (const r of steps) byEv.set(r.event_id, [...(byEv.get(r.event_id) ?? []), r]);
    const finished = (r: EvRecord) => r.status === "processed" || r.status === "duplicate";

    let ending: string | null = null;

    if (scenario === "work") {
      // 3a. Tin có phải xếp hàng trong finance.work không: worker lấy tin muộn hơn lúc RabbitMQ nhận tin
      //     quá 0,4 giây nghĩa là lúc đó không worker nào rảnh. Kèm thời gian một worker cần cho một tin.
      if (valid.length > 0) {
        let waited = 0;
        let maxWait = 0;
        let workMs = 0;
        let nWork = 0;
        let taken = 0;
        for (const e of valid) {
          const rs = byEv.get(e.id) ?? [];
          const firstGet = rs.find((r) => r.status === "received");
          const pub = publishedAt.get(e.id);
          if (firstGet) taken++;
          if (firstGet && pub !== undefined) {
            const w = Date.parse(firstGet.ts) - pub;
            if (w > 400) {
              waited++;
              maxWait = Math.max(maxWait, w);
            }
          }
          const done = rs.find((r) => r.status === "processed");
          const got = done && rs.filter((r) => r.status === "received" && r.instance === done.instance).pop();
          if (done && got) {
            workMs += Date.parse(done.ts) - Date.parse(got.ts);
            nWork++;
          }
        }
        const sec = (ms: number) => (ms / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 1 });
        const workers = queues.get("finance.work")?.consumers;
        if (taken > 0) {
          out.push({
            mark: "done",
            text:
              waited === 0 ? (
                <>
                  Lúc tin tới đang có worker rảnh nên RabbitMQ giao ngay, tin <b>không phải xếp hàng</b> trong finance.work.
                  Hàng đợi chỉ dài ra khi tin tới nhanh hơn các worker xử lý kịp
                  {nWork > 0 ? <> (mỗi worker cần khoảng {sec(workMs / nWork)} giây cho một tin)</> : null}.
                </>
              ) : (
                <>
                  <b>{waited === 1 ? "1 tin" : `${waited} tin`} phải xếp hàng</b> trong finance.work (lâu nhất {sec(maxWait)} giây) vì lúc
                  đó {workers ? `cả ${workers}` : "các"} worker đều đang bận; worker nào xong tin trước thì lấy tin kế tiếp.
                </>
              ),
          });
        }
      }

      // 3b. Chia việc
      if (valid.length > 0) {
        const perWorker = new Map<string, number>();
        let done = 0;
        let twice = 0;
        for (const e of valid) {
          const rs = byEv.get(e.id) ?? [];
          const processed = rs.filter((r) => r.status === "processed");
          for (const r of processed) perWorker.set(r.instance, (perWorker.get(r.instance) ?? 0) + 1);
          if (rs.some(finished)) done++;
          if (processed.length > 1) twice++;
        }
        const split = [...perWorker.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([w, n]) => `${w} xử lý ${n}`)
          .join(", ");
        out.push({
          mark: done === valid.length ? "done" : "wait",
          text: (
            <>
              RabbitMQ chia thông điệp cho các worker, <b>mỗi thông điệp một worker</b>
              {split ? <>: {split}</> : null}
              {done < valid.length ? ` – đã xong ${done}/${valid.length}` : null}.
            </>
          ),
        });

        // 4. Giao lại
        const again = valid.filter((e) => (byEv.get(e.id) ?? []).some((r) => r.status === "received" && r.redelivered));
        if (again.length > 0) {
          const e = again[0];
          const rs = byEv.get(e.id) ?? [];
          const first = rs.find((r) => r.status === "received" && !r.redelivered)?.instance;
          const last = rs.filter(finished).pop()?.instance;
          out.push({
            mark: "warn",
            text: (
              <>
                Thông điệp {again.map((x) => no(x.id)).join(", ")} được <b>giao lại</b>
                {first ? `: ${first} chưa có xác nhận xử lý thành công` : ""}, RabbitMQ chuyển cho {last ?? "worker khác"}.
              </>
            ),
          });
        }

        // 5. Trùng bị chặn
        const dup = valid.filter((e) => (byEv.get(e.id) ?? []).some((r) => r.status === "duplicate"));
        if (dup.length > 0) {
          out.push({
            mark: "done",
            text: (
              <>
                {dup.map((x) => no(x.id)).join(", ")}: worker nhận lại thông điệp đã có hóa đơn (kiểm tra theo mã sự kiện) nên{" "}
                <b>không lập hóa đơn lần hai</b>.
              </>
            ),
          });
        }
        if (twice > 0) {
          out.push({ mark: "warn", text: <>{twice} sự kiện bị xử lý hai lần, hóa đơn bị lập trùng.</> });
        }
        if (done === valid.length && twice === 0) {
          ending = `Kết quả: ${valid.length}/${valid.length} sự kiện đã xử lý, nhật ký không có xử lý thành công lặp; xem kết quả CSDL để xác minh hóa đơn.`;
        }
      }
    } else if (valid.length > 0) {
      // 3. Phát bản sao theo đăng ký
      const rank = (s: string) => (APP_ORDER.includes(s) ? APP_ORDER.indexOf(s) : APP_ORDER.length);
      const subs = subscribers(records).sort((a, b) => rank(a.service) - rank(b.service) || a.service.localeCompare(b.service));
      const rows: NonNullable<Step["sub"]> = [];
      let allDone = subs.length >= 3;
      const skippedByBinding: string[] = [];
      for (const s of subs) {
        const at = subscriptionAt(s, valid[0].ts);
        const name = APP_NAME[s.service] ?? s.service;
        if (!at.joined) {
          rows.push({ mark: "skip", name, text: "bật sau lần gửi này nên không có bản sao" });
          continue;
        }
        const want = valid.filter((e) => expects(s, { ts: e.ts, eventType: e.type }));
        if (want.length === 0) {
          rows.push({ mark: "skip", name, text: `không nhận, vì chỉ đăng ký “${at.binding}”` });
          skippedByBinding.push(APP_NAME[s.service]?.split(" ")[0] ?? s.service);
          continue;
        }
        const got = want.filter((e) => (byEv.get(e.id) ?? []).some((r) => r.service === s.service && finished(r))).length;
        const q = queues.get(s.queue);
        const off = q ? q.consumers === 0 : false;
        if (got === want.length) {
          rows.push({ mark: "done", name, text: `đã xử lý ${got === 1 ? "bản sao" : `${got}/${want.length} bản sao`} (binding “${at.binding}”)` });
        } else if (off) {
          allDone = false;
          rows.push({
            mark: "warn",
            name,
            text: `đang tắt, ${want.length - got} bản sao đang chờ trong ${s.queue}`,
          });
        } else {
          allDone = false;
          rows.push({ mark: "wait", name, text: `đang xử lý ${got}/${want.length}` });
        }
      }
      out.push({
        mark: allDone ? "done" : "wait",
        text: (
          <>
            academic.events <b>chép</b> sự kiện “{dropped ? "student.dropped" : "student.enrolled"}” vào hàng đợi của các hệ thống có
            binding khớp:
          </>
        ),
        sub: rows,
      });
      if (allDone) {
        ending =
          "Kết quả: các hệ thống nhật ký ghi nhận đủ bản sao theo binding" +
          (skippedByBinding.length > 0
            ? `; ${skippedByBinding.join(", ")} không nhận vì không đăng ký ${dropped ? "student.dropped" : "loại sự kiện này"}.`
            : ".");
      }
    }

    // Thông điệp lỗi
    if (bad.length > 0) {
      const rs = steps.filter((r) => r.event_id === bad[0].id && (r.status === "rejected" || r.status === "dead-lettered"));
      const who = [...new Set(rs.map((r) => (scenario === "work" ? r.instance : APP_NAME[r.service]?.split(" ")[0] ?? r.service)))];
      out.push(
        rs.length > 0
          ? {
              mark: "done",
              text: (
                <>
                  Thông điệp lỗi bị {who.join(", ")} <b>từ chối</b> (thiếu thông tin bắt buộc) và chuyển vào{" "}
                  <b>academic.dead-letter</b> chờ kiểm tra.
                </>
              ),
            }
          : { mark: "wait", text: <>Thông điệp lỗi đang chờ bên nhận kiểm tra.</> },
      );
    }

    return { when: time(all[0].ts), what, steps: out, ending };
  }, [records, scenario, queues, outboxPending, catalog]);

  if (!story) {
    return (
      <section className="narr narr-empty" aria-live="polite">
        <div className="narr-head">
          <h2>Vừa xảy ra</h2>
        </div>
        <div className="narr-body">
          <p>
            Chưa có lần gửi nào. Sau khi bấm <b>Đăng ký</b>, từng bước tin đi qua RabbitMQ sẽ được kể lại ở đây.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="narr" aria-live="polite">
      <div className="narr-head">
        <h2>Vừa xảy ra</h2>
        <p className="narr-time">lần gửi lúc {story.when}</p>
      </div>
      <div className="narr-body">
      <p className="narr-what">{story.what}</p>
      <ol className="narr-steps">
        {story.steps.map((s, i) => (
          <li key={i} className={`m-${s.mark}`}>
            <span className="mk" title={MARK_TITLE[s.mark]} aria-label={MARK_TITLE[s.mark]}>
              {MARK[s.mark]}
            </span>
            <div>
              {s.text}
              {s.sub && s.sub.length > 0 && (
                <ul className="narr-sub">
                  {s.sub.map((x) => (
                    <li key={x.name} className={`m-${x.mark}`}>
                      <span className="mk" title={MARK_TITLE[x.mark]} aria-label={MARK_TITLE[x.mark]}>
                        {MARK[x.mark]}
                      </span>
                      <span>
                        <b>{x.name}</b> – {x.text}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ol>
      {story.ending && <p className="narr-end">{story.ending}</p>}
      </div>
    </section>
  );
}
