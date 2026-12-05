import { type Check, pubsubChecks, runInfo, type Verdict, workChecks } from "@/lib/checks";
import type { Scenario } from "@/lib/derive";
import type { EvRecord } from "@/lib/types";

const MARK: Record<Verdict, string> = { pass: "✓", fail: "✗", pending: "…", untried: "○" };
const LABEL: Record<Verdict, string> = { pass: "ĐẠT", fail: "CẦN KIỂM TRA", pending: "đang xử lý", untried: "chưa có dữ liệu" };

export function CheckList({ records, scenario, workers, firstPublicationAt }: {
  records: EvRecord[]; scenario: Scenario; workers: number; firstPublicationAt?: string;
}) {
  const info = runInfo(records, scenario);
  const checks: Check[] = scenario === "work" ? workChecks(records, workers) : pubsubChecks(records, firstPublicationAt);
  const current = checks.filter(c => ["T1", "T4", "T10"].includes(c.code));
  const bad = checks.find(c => c.code === "T3");
  const onlyBad = !info && records.some(r => r.scenario === scenario && r.service === "academic" && r.note === "malformed");
  const shown = onlyBad && bad ? [bad] : current;
  return <div className="ev">
    {info && <p className="run-info">Đang kiểm tra <b>{info.count} tin</b> gửi lúc {info.at}.</p>}
    <section className="check-group">
      <h3>Kết quả của lần gửi này</h3>
      <ol className="checks">{shown.map(c => <li key={c.title} className={`check ${c.verdict}`}>
        <span className="check-mark" aria-hidden="true">{MARK[c.verdict]}</span>
        <div className="check-body">
          <p className="check-title">{c.title} <span className="check-code">{c.code}</span></p>
          <p className="check-detail">{c.detail}</p>
          {c.code === "T10" && c.verdict === "untried" && <a className="check-action" href="/pub-sub#chon-hoc-phan">Mở chỗ thử hủy học phần →</a>}
        </div>
        <span className={`verdict v-${c.verdict}`}>{c.code === "T10" && c.verdict === "untried" ? "Chưa có tin hủy" : LABEL[c.verdict]}</span>
      </li>)}</ol>
    </section>

  </div>;
}
