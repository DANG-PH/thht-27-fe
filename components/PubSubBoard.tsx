import { APP_NAME } from "@/lib/checks";
import {
  currentBinding,
  expects,
  latestRun,
  subscribers,
  subscriptionAt,
  trailsOfRun,
} from "@/lib/derive";
import { TYPE_LABEL } from "@/lib/topic";
import type { EvRecord } from "@/lib/types";

/**
 * Kịch bản (ii): ma trận sự kiện × subscriber của lần gửi đang chọn – cùng quy tắc với cmd/verify:
 * subscriber chỉ phải có bản sao của những sự kiện khớp binding của nó.
 */
export function PubSubBoard({ records }: { records: EvRecord[] }) {
  const run = latestRun(records, "pubsub");
  const subs = subscribers(records);
  const trails = run ? trailsOfRun(records, "pubsub", run) : [];
  const normal = trails.filter((t) => !t.malformed);
  const malformed = trails.filter((t) => t.malformed);

  const got = new Map<string, number>();
  const want = new Map<string, number>();
  const rows = normal.map((t) => (
    <tr key={t.id}>
      <td className="mono">{t.id}</td>
      <td>
        <span
          className={t.eventType === "student.dropped" ? "state drop" : "state"}
        >
          <i
            className={
              t.eventType === "student.dropped"
                ? "dot dot-dropped"
                : "dot dot-enrolled"
            }
          />
          {TYPE_LABEL[t.eventType] ?? t.eventType}
        </span>
      </td>
      {subs.map((s) => {
        const mine = t.steps.filter((x) => x.service === s.service);
        const processed=mine.filter(x=>x.status==="processed").length;
        const done=processed || (mine.some(x=>x.status==="duplicate")?1:0);
        if (!expects(s, t)) {
          if (mine.length > 0) {
            return (
              <td
                key={s.service}
                className="miss"
                title="Nhận sự kiện không đăng ký – lỗi định tuyến"
              >
                !
              </td>
            );
          }
          const joined = subscriptionAt(s, t.ts).joined;
          return (
            <td
              key={s.service}
              className="skip"
              title={
                joined
                  ? "Không đăng ký loại sự kiện này – exchange không chép vào queue"
                  : "Tham gia sau lần gửi này"
              }
            >
              {joined ? "–" : "·"}
            </td>
          );
        }
        want.set(s.service, (want.get(s.service) ?? 0) + 1);
        if (done > 0) {
          got.set(s.service, (got.get(s.service) ?? 0) + 1);
          return (
            <td key={s.service} className={done > 1 ? "miss" : "ok"}>
              {done > 1 ? `Lặp ×${done}` : "✓"}
            </td>
          );
        }
        if (mine.length > 0)
          return (
            <td key={s.service} className="pending">
              …
            </td>
          );
        return (
          <td key={s.service} className="miss">
            ✗
          </td>
        );
      })}
    </tr>
  ));
  if (!run) return null;

  return (
    <div className="ev ev-detail">
      <header>
        <h4>Chi tiết: tin nào tới hệ thống nào</h4>
        <p className="hint">
          Mỗi hàng là một tin của lần gửi đang chọn. ✓ đã xử lý · … đang xử lý ·
          ✗ chưa nhận (hệ thống đang tắt, tin chờ trong queue của nó) · – không
          đăng ký loại tin này nên không có bản sao · · hệ thống bật sau lần
          gửi.
        </p>
      </header>
      <div className="table-wrap">
        <table className="matrix">
          <thead>
            <tr>
              <th>Event ID</th>
              <th>Loại</th>
              {subs.map((s) => (
                <th key={s.service}>
                  {APP_NAME[s.service] ?? s.service}
                  <span className="th-binding">
                    {currentBinding(s) ?? "chưa có log đăng ký"}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{rows}</tbody>
          <tfoot>
            <tr>
              <td colSpan={2}>Đã xử lý / phải nhận</td>
              {subs.map((s) => (
                <td key={s.service}>
                  {got.get(s.service) ?? 0}/{want.get(s.service) ?? 0}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      {malformed.map((t) => (
        <p key={t.id} className="muted small">
          <code>{t.id}</code> (sai hợp đồng):{" "}
          {t.steps.map((s) => `${s.service}: ${s.status}`).join(", ") ||
            "chưa có subscriber nào xử lý"}
        </p>
      ))}
    </div>
  );
}
