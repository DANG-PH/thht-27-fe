import Link from "next/link";
import {
  type Check,
  pubsubChecks,
  runInfo,
  type Verdict,
  workChecks,
} from "@/lib/checks";
import type { Scenario } from "@/lib/derive";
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
}: {
  records: EvRecord[];
  scenario: Scenario;
  workers: number;
}) {
  const info = runInfo(records, scenario);
  const checks: Check[] =
    scenario === "work" ? workChecks(records, workers) : pubsubChecks(records);
  const page = scenario === "work" ? "/message-queue" : "/pub-sub";
  const pageName = scenario === "work" ? "Message Queue" : "Publish/Subscribe";

  return (
    <div className="ev">
      {info ? (
        <p className="run-info">
          Lần gửi gần nhất: <b>{info.count} tin</b> lúc {info.at}{" "}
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
      ) : (
        <p className="run-info empty-cta">
          Chưa có lần gửi nào ở {pageName}. Sang trang{" "}
          <Link href={page}>{pageName}</Link>, bấm gửi vài tin rồi quay lại đây.
        </p>
      )}
      <ol className="checks">
        {checks.map((c) => (
          <li key={c.title} className={`check ${c.verdict}`}>
            <span className="check-mark" aria-hidden="true">
              {MARK[c.verdict]}
            </span>
            <div className="check-body">
              <p className="check-title">
                {c.title} <span className="check-code">{c.code}</span>
              </p>
              <p className="check-detail">{c.detail}</p>
            </div>
            <span className={`verdict v-${c.verdict}`}>{LABEL[c.verdict]}</span>
          </li>
        ))}
      </ol>
      <p className="check-foot">
        Mã T1, T2… là số thứ tự bài kiểm thử trong báo cáo (mục 5.2). Trang tính
        kết luận từ nhật ký theo cùng quy tắc với công cụ kiểm thử tự động{" "}
        <code>cmd/verify</code> của nhóm.
      </p>
    </div>
  );
}
