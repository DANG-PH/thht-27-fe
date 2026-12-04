import Link from "next/link";
import {
  type Check,
  pubsubChecks,
  runInfo,
  type Verdict,
  workChecks,
} from "@/lib/checks";
import type { Scenario } from "@/lib/derive";
import { REPO } from "@/lib/scenarios";
import type { EvRecord } from "@/lib/types";

const MARK: Record<Verdict, string> = {
  pass: "✓",
  fail: "✗",
  pending: "…",
  untried: "○",
};
const LABEL: Record<Verdict, string> = {
  pass: "ĐẠT",
  fail: "CHƯA ĐẠT",
  pending: "đang chạy",
  untried: "chưa thử",
};

/** Tab "Kiểm tra": mỗi dòng một yêu cầu của đề, kèm kết luận và con số làm căn cứ. */
export function CheckList({
  records,
  scenario,
  workers,
  firstPublicationAt,
}: {
  records: EvRecord[];
  scenario: Scenario;
  workers: number;
  firstPublicationAt?: string;
}) {
  const info = runInfo(records, scenario);
  const checks: Check[] =
    scenario === "work" ? workChecks(records, workers) : pubsubChecks(records,firstPublicationAt);
  const page = scenario === "work" ? "/message-queue" : "/pub-sub";
  const pageName = scenario === "work" ? "Message Queue" : "Publish/Subscribe";

  return (
    <div className="ev">
      {info ? (
        <p className="run-info">
          Kết quả đang chọn: <b>{info.count} tin</b> lúc {info.at}{" "}
          <span className="muted">
            (mã <code>{info.firstId}</code>
            {info.count > 1 && (
              <>
                {" "}
                … <code>{info.lastId}</code>
              </>
            )}
            )
          </span>
        </p>
      ) : records.some(r => r.scenario === scenario && r.service === "academic" && (r.status === "queued" || r.status === "published")) ? (
        <p className="run-info">Lần gửi này chỉ có tin lỗi. Xem kết quả từ chối ở phần Yêu cầu chung: kiểm thử lỗi; các mục đăng ký thông thường cần một lần gửi khác. Ít nhất một ca lỗi/ngoại lệ phải được kiểm thử theo yêu cầu chung.</p>
      ) : (
        <p className="run-info empty-cta">
          Chưa có lần gửi nào ở {pageName}. Sang trang{" "}
          <Link href={page}>{pageName}</Link>, bấm gửi vài tin rồi quay lại đây.
        </p>
      )}
      {[
        {title: "Nội dung chính của đề", items: checks.filter(c => ["T1", "T4", "T6", "T10"].includes(c.code))},
        {title: "Yêu cầu chung: kiểm thử lỗi", items: checks.filter(c => !["T1", "T4", "T6", "T10"].includes(c.code))},
      ].filter(group => group.items.length).map(group => (
        <section className="check-group" key={group.title}>
          <h3>{group.title}</h3>
          {group.title.startsWith("Yêu cầu chung") && <p className="hint">Cần kiểm thử ít nhất một lỗi hoặc ngoại lệ. Không cần thực hiện mọi ca dưới đây trong cùng một lần gửi.</p>}
          <ol className="checks">{group.items.map(c => (
            <li key={c.title} className={`check ${c.verdict}`}>
              <span className="check-mark" aria-hidden="true">{MARK[c.verdict]}</span>
              <div className="check-body">
                <p className="check-title">{c.title} <span className="check-code">{c.code}</span></p>
                <p className="check-detail">{c.detail}</p>
              </div>
              <span className={`verdict v-${c.verdict}`}>{LABEL[c.verdict]}</span>
            </li>
          ))}</ol>
        </section>
      ))}
      <p className="check-foot">
        Mã T1, T2… là số thứ tự bài kiểm thử trong báo cáo (mục 5.2). Các dòng trên đối chiếu nhật ký của lần gửi đang chọn. CSDL hóa đơn được xác minh riêng ở khung kết quả; công cụ kiểm thử đầy đủ là{" "}
        <code>cmd/verify</code> của nhóm. <a href={`${REPO}/tree/main/docs/evidence/2026-12-04-audit`} target="_blank" rel="noreferrer">Xem bộ kiểm thử đã lưu ngày 04/12</a>.
      </p>
    </div>
  );
}
