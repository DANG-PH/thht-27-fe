// Các "ứng dụng" phía nhận, dựng lại từ nhật ký của chính chúng (logs/*.jsonl):
// Finance → hóa đơn học phí, Notification → hộp thư sinh viên, Analytics → thống kê.

import { type Catalog, courseOf, feeOf, initials, money, studentName } from "@/lib/catalog";
import { clock, type Scenario } from "@/lib/derive";
import type { EvRecord, QueueInfo } from "@/lib/types";
import { Panel } from "./Panel";
import { processedBy, enrollmentChanges } from "@/lib/activity";

const isDrop = (r: EvRecord) => r.event_type === "student.dropped";

export function invoiceNo(eventId: string): string {
  const [, run, seq] = eventId.split("-");
  return `HĐ-${(run ?? "").toUpperCase()}-${seq}`;
}

interface InvoiceRow {
  r: EvRecord;
  by: string;
  cancelled: boolean;
  redelivered: boolean;
  dupBlocked: boolean;
}

/**
 * Hóa đơn của Finance.
 * Kịch bản (i): mỗi sự kiện xử lý xong (hoặc bị nhận ra là đã xử lý – idempotent) là một hóa đơn.
 * Kịch bản (ii): student.enrolled → hóa đơn; student.dropped sau đó → hóa đơn bị hủy.
 */
function invoices(records: EvRecord[], scenario: Scenario): InvoiceRow[] {
  const rows = new Map<string, InvoiceRow>();
  const order: string[] = [];
  for (const r of records) {
    if (r.scenario !== scenario) continue;
    const mine = scenario === "work" ? r.service === "finance-worker" : r.service === "finance";
    if (!mine) continue;
    if (scenario === "work") {
      if (r.status === "processed" && !rows.has(r.event_id)) {
        rows.set(r.event_id, { r, by: r.instance, cancelled: false, redelivered: !!r.redelivered, dupBlocked: false });
        order.push(r.event_id);
      }
      if (r.status === "duplicate") {
        // W đầu tiên đã lập hóa đơn rồi chết trước khi ack; W sau nhận lại và bị chặn trùng.
        const by = /được (\S+) lập/.exec(r.note ?? "")?.[1] ?? "?";
        const row = rows.get(r.event_id);
        if (row) row.dupBlocked = true;
        else {
          rows.set(r.event_id, { r, by, cancelled: false, redelivered: true, dupBlocked: true });
          order.push(r.event_id);
        }
      }
      continue;
    }
    if (r.status !== "processed") continue;
    if (!isDrop(r)) {
      if (!rows.has(r.event_id)) {
        rows.set(r.event_id, { r, by: "finance", cancelled: false, redelivered: !!r.redelivered, dupBlocked: false });
        order.push(r.event_id);
      }
    } else {
      // Hủy hóa đơn còn hiệu lực gần nhất của cùng sinh viên + học phần.
      for (let i = order.length - 1; i >= 0; i--) {
        const row = rows.get(order[i])!;
        if (!row.cancelled && row.r.student_id === r.student_id && row.r.course_id === r.course_id) {
          row.cancelled = true;
          break;
        }
      }
    }
  }
  return order.map((id) => rows.get(id)!).reverse();
}

export function FinanceApp({ records, scenario, catalog }: { records: EvRecord[]; scenario: Scenario; catalog: Catalog | null }) {
  if (scenario === "pubsub") return <FinanceActivity records={records} catalog={catalog} />;
  const rows = invoices(records, scenario);
  const active = rows.filter((x) => !x.cancelled);
  const total = active.reduce((s, x) => s + feeOf(catalog, x.r.course_id), 0);
  const blocked = rows.filter((x) => x.dupBlocked).length;
  const work = scenario === "work";
  return (
    <Panel
      title="Phòng tài chính"
      role="Finance"
      meta={
        work ? (
          <span>3 worker cùng lấy tin từ finance.work</span>
        ) : (
          <span>
            nhận <code>student.*</code>
          </span>
        )
      }
      flush
    >
      <div className="pad">
        <div className="summary">
          <span>
            Hóa đơn <b>{active.length}</b>
          </span>
          <span>
            Phải thu <b>{money(total)}</b>
          </span>
          {work ? (
            <span title="Thông điệp bị giao lại sau khi hóa đơn đã lập: nhận ra theo event_id, không lập thêm">
              Trùng bị chặn <b>{blocked}</b>
            </span>
          ) : (
            <span>
              Đã hủy <b>{rows.length - active.length}</b>
            </span>
          )}
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="empty">
          Chưa có hóa đơn. Mỗi lượt đăng ký sẽ thành một hóa đơn ở đây{work ? ", kèm tên worker đã lập" : ""}.
        </p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Hóa đơn</th>
                <th>Sinh viên · học phần</th>
                <th className="right">Số tiền</th>
                {work && <th>Worker</th>}
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 8).map((x) => {
                const course = courseOf(catalog, x.r.course_id);
                return (
                  <tr key={x.r.event_id}>
                    <td className="mono">{invoiceNo(x.r.event_id)}</td>
                    <td className={x.cancelled ? "struck" : ""}>
                      {studentName(catalog, x.r.student_id)} · {course?.id ?? x.r.course_id}
                    </td>
                    <td className={x.cancelled ? "right num struck" : "right num"}>{money(feeOf(catalog, x.r.course_id))}</td>
                    {work && (
                      <td>
                        <span className="tag">{x.by}</span>
                      </td>
                    )}
                    <td>
                      {x.cancelled ? (
                        <span className="state drop">
                          <i className="dot dot-dropped" />
                          Đã hủy
                        </span>
                      ) : x.dupBlocked ? (
                        <span className="state drop" title="Lần giao lại bị nhận ra theo event_id, không lập thêm">
                          <i className="dot dot-dropped" />
                          Chặn trùng
                        </span>
                      ) : x.redelivered ? (
                        <span className="state warn" title="RabbitMQ giao lại vì worker trước chết khi chưa ack">
                          <i className="dot dot-again" />
                          Giao lại
                        </span>
                      ) : (
                        <span className="state">
                          <i className="dot dot-muted" />
                          Chờ thanh toán
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length > 8 && <p className="hint">Đang hiển thị 8/{rows.length} hóa đơn trong lần gửi. Xem toàn bộ event ID ở khung kết quả hoặc tải bằng chứng JSON.</p>}
        </div>
      )}
    </Panel>
  );
}

/** Pub/Sub handlers log activity; they do not persist an invoice ledger. */
function FinanceActivity({ records, catalog }: { records: EvRecord[]; catalog: Catalog | null }) {
  const rows = processedBy(records, "pubsub", (r) => r.service === "finance").reverse();
  const { enrolled, dropped } = enrollmentChanges(rows);
  return (
    <Panel title="Phòng tài chính" role="Finance" meta={<span>nhận <code>student.*</code></span>} flush>
      <div className="pad">
        <div className="summary">
          <span>Ghi nhận đăng ký <b>{enrolled}</b></span>
          <span>Ghi nhận hủy <b>{dropped}</b></span>
        </div>
        <p className="hint">Hoạt động của lần gửi đang chọn từ log Finance; số tiền là học phí tham chiếu, không phải sổ hóa đơn hay giao dịch hoàn tiền.</p>
      </div>
      {rows.length === 0 ? <p className="empty">Chưa có sự kiện được Finance xử lý trong lần gửi này.</p> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Sự kiện</th><th>Sinh viên · học phần</th><th className="right">Học phí tham chiếu</th><th>Ghi nhận</th></tr></thead>
          <tbody>{rows.slice(0, 8).map((r) => (
            <tr key={r.event_id}>
              <td className="mono">{r.event_id}</td>
              <td>{studentName(catalog, r.student_id)} · {r.course_id}</td>
              <td className="right num">{money(feeOf(catalog, r.course_id))}</td>
              <td><span className={isDrop(r) ? "state drop" : "state"}>{isDrop(r) ? "Hủy nghĩa vụ học phí" : "Đăng ký học phí"}</span></td>
            </tr>
          ))}</tbody>
        </table>{rows.length > 8 && <p className="hint">Đang hiển thị 8/{rows.length} hoạt động trong lần gửi. Xem đầy đủ ở Nhật ký hoặc bằng chứng JSON.</p>}</div>
      )}
    </Panel>
  );
}

export function NotificationApp({
  records,
  catalog,
  queue,
}: {
  records: EvRecord[];
  catalog: Catalog | null;
  queue?: QueueInfo;
}) {
  const rows = processedBy(records, "pubsub", (r) => r.service === "notification").reverse();
  const off = queue ? queue.consumers === 0 : false;
  return (
    <Panel
      title="Thông báo"
      role="Notification"
      meta={
        <span>
          nhận <code>student.*</code>
        </span>
      }
      flush
    >
      {off && (
        <div className="pad">
          <p className="banner warn">
            Đang tắt: <b>{queue?.messages_ready ?? 0}</b> thông báo chờ trong <code>notification.events</code>.
          </p>
        </div>
      )}
      {rows.length === 0 ? (
        <p className="empty">Chưa có thư nào. Mỗi lượt đăng ký hoặc hủy sẽ thành một thư gửi sinh viên.</p>
      ) : (
        <ul className="inbox">
          {rows.slice(0, 6).map((r) => {
            const name = studentName(catalog, r.student_id);
            const course = courseOf(catalog, r.course_id);
            const drop = isDrop(r);
            return (
              <li key={r.event_id} className="mail">
                <span className="avatar">{initials(name)}</span>
                <div>
                  <div className="mail-top">
                    <b>{name}</b>
                    <span className={drop ? "state drop" : "state ok"}>{drop ? "hủy" : "đăng ký"}</span>
                    <span className="time">{clock(r.ts).slice(0, 8)}</span>
                  </div>
                  <p>
                    {drop
                      ? `Ghi nhận hủy ${course?.name ?? r.course_id}; học phí tham chiếu ${money(feeOf(catalog, r.course_id))}.`
                      : `Đăng ký ${course?.name ?? r.course_id} thành công, học phí ${money(feeOf(catalog, r.course_id))}.`}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

export function AnalyticsApp({ records, catalog }: { records: EvRecord[]; catalog: Catalog | null }) {
  const rows = processedBy(records, "pubsub", (r) => r.service === "analytics");
  const { enrolled, dropped, courses: changes } = enrollmentChanges(rows);
  const courses = catalog?.courses.map((c) => c.id) ?? [...changes.keys()].sort();
  const max = Math.max(1, ...[...changes.values()].map((x) => x.enrolled + x.dropped));
  return (
    <Panel
      title="Thống kê"
      role="Analytics"
      meta={
        <span>
          nhận mọi tin <code>#</code>
        </span>
      }
    >
      <div className="summary">
        <span>
          Lượt đăng ký <b>{enrolled}</b>
        </span>
        <span>
          Lượt hủy <b>{dropped}</b>
        </span>
        <span>
          Biến động đăng ký <b>{enrolled - dropped > 0 ? "+" : ""}{enrolled - dropped}</b>
        </span>
      </div>
      <div className="bars">
        {courses.map((id) => {
          const n = changes.get(id)?.enrolled ?? 0;
          const d = changes.get(id)?.dropped ?? 0;
          return (
            <div key={id} className="bar-row">
              <span className="bar-label">
                <code style={{ justifySelf: "start" }}>{id}</code>
                <span>{courseOf(catalog, id)?.name}</span>
              </span>
              <div className="bar">
                <div className="bar-fill" style={{ width: `${((n + d) / max) * 100}%` }} />
              </div>
              <span className="bar-value">
                +{n} / −{d}
              </span>
            </div>
          );
        })}
      </div>
      <p className="hint">Chỉ đếm hoạt động của lần gửi đang chọn: +đăng ký / −hủy. Biến động có thể âm; đây không phải tổng sinh viên đang học. Analytics nhận mọi loại tin (#).</p>
    </Panel>
  );
}
