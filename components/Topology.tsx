import type { Scenario } from "@/lib/derive";
import { topicMatch } from "@/lib/topic";
import type { BindingInfo, QueueInfo } from "@/lib/types";

const TYPES = ["student.enrolled", "student.dropped", "payment.completed"];

/** Số bên đang đọc một queue (consumer), đọc từ RabbitMQ; 0 thì nhấn mạnh. */
function Consumers({ q }: { q?: QueueInfo }) {
  if (!q) return <span className="muted">–</span>;
  return <span className={q.consumers === 0 ? "zero" : ""}>{q.consumers}</span>;
}

/** Hộp lỗi: dòng chung cho cả hai cách chuyển tin. */
function DeadLetterRow({ queues }: { queues: Map<string, QueueInfo> }) {
  const q = queues.get("academic.dead-letter");
  return (
    <tr>
      <td className="mono">academic.dead-letter</td>
      <td>
        từ exchange <code>academic.dlx</code>: nhận mọi tin bị bên nhận từ chối
      </td>
      <td>
        {q?.consumers ?? "–"}{" "}
        <span className="muted">
          – không ai đọc, giữ lại để người vận hành xem (tab Hộp lỗi)
        </span>
      </td>
      <td className="num">{q?.messages_ready ?? "–"}</td>
    </tr>
  );
}

/**
 * Cấu hình RabbitMQ của từng cách chuyển tin, đọc THẲNG từ broker (Management API): queue nào, ai đang đọc,
 * và ở Publish/Subscribe thì mỗi queue đăng ký (binding) loại tin nào.
 * payment.completed là loại tin giả định – để thấy mẫu # nhận cả loại tin chưa tồn tại.
 */
export function Topology({
  scenario,
  bindings,
  queues,
}: {
  scenario: Scenario;
  bindings: BindingInfo[];
  queues: Map<string, QueueInfo>;
}) {
  if (scenario === "work") {
    const q = queues.get("finance.work");
    return (
      <div className="ev">
        <p className="run-info">
          Ở Message Queue, Phòng đào tạo gửi thẳng vào <b>một queue chung</b>{" "}
          <code>finance.work</code>. Ba worker của Finance cùng đọc queue này,
          nên cột Bên đọc là 3; mỗi tin RabbitMQ chỉ giao cho một worker.
        </p>
        <div className="table-wrap">
          <table className="matrix topo">
            <thead>
              <tr>
                <th>Queue</th>
                <th>Tin vào bằng cách</th>
                <th>Bên đọc (consumer)</th>
                <th className="num">Đang chờ</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="mono">finance.work</td>
                <td>
                  gửi thẳng theo tên queue (exchange mặc định); tin bị từ chối
                  chuyển sang <code>academic.dlx</code>
                </td>
                <td>
                  <Consumers q={q} />{" "}
                  <span className="muted">
                    – W1, W2, W3; mỗi worker giữ tối đa 1 tin chưa xong
                    (prefetch 1)
                  </span>
                </td>
                <td className="num">{q?.messages_ready ?? "–"}</td>
              </tr>
              <DeadLetterRow queues={queues} />
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const byQueue = new Map<string, string[]>();
  for (const b of bindings)
    byQueue.set(b.queue, [...(byQueue.get(b.queue) ?? []), b.key]);
  const rows = [...byQueue.entries()].sort(([a], [b]) => a.localeCompare(b));
  return (
    <div className="ev">
      <p className="run-info">
        Ở Publish/Subscribe, Phòng đào tạo gửi vào exchange{" "}
        <code>academic.events</code>. Mỗi hệ thống có <b>queue riêng</b> và tự
        đăng ký (binding) loại tin mình cần; exchange chép tin vào mọi queue có
        đăng ký khớp. Mỗi hệ thống chạy một chương trình đọc queue của mình, nên
        Bên đọc là 1 (khác Message Queue: 3 worker cùng đọc{" "}
        <code>finance.work</code>).
      </p>
      {rows.length === 0 ? (
        <p className="empty">
          Chưa có binding nào – các hệ thống nhận chưa chạy.
        </p>
      ) : (
        <div className="table-wrap">
          <table className="matrix topo">
            <thead>
              <tr>
                <th>Queue</th>
                <th>Đăng ký (binding key)</th>
                <th>Bên đọc</th>
                {TYPES.map((t) => (
                  <th key={t} className="mono">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([queue, keys]) => (
                <tr key={queue}>
                  <td className="mono">{queue}</td>
                  <td>
                    {keys.map((k) => (
                      <code key={k} className="bind-key">
                        {k}
                      </code>
                    ))}
                  </td>
                  <td>
                    <Consumers q={queues.get(queue)} />
                  </td>
                  {TYPES.map((t) => {
                    const hit = keys.some((k) => topicMatch(k, t));
                    return (
                      <td key={t} className={hit ? "ok" : "skip"}>
                        {hit ? "nhận" : "–"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="check-foot">
        Mẫu đăng ký: <code>*</code> khớp đúng một từ, <code>#</code> khớp không
        hoặc nhiều từ. Vì vậy <code>student.*</code> nhận cả đăng ký lẫn hủy,{" "}
        <code>#</code> nhận mọi loại tin (kể cả loại giả định{" "}
        <code>payment.completed</code>), còn Game chỉ đăng ký{" "}
        <code>student.enrolled</code> nên không nhận tin hủy. Tin bị từ chối ở
        các queue này cũng chuyển vào <code>academic.dead-letter</code>.
      </p>
    </div>
  );
}
