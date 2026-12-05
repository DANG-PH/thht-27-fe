import { type Check, pubsubChecks, runInfo, type Verdict, workChecks } from "@/lib/checks";
import type { Scenario } from "@/lib/derive";
import { REPO } from "@/lib/scenarios";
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
  const added = checks.find(c => c.code === "T6");
  const onlyBad = !info && records.some(r => r.scenario === scenario && r.service === "academic" && r.note === "malformed");
  const shown = onlyBad && bad ? [bad] : current;
  const page = scenario === "work" ? "/message-queue" : "/pub-sub";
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
    <details className="test-guide" id="cac-phep-thu">
      <summary>{scenario === "pubsub" ? "Thử lỗi T3 và thêm ứng dụng T6 ở đâu?" : "Thử tình huống lỗi T3 ở đâu?"}</summary>
      <div className="test-guide-body">
        <p className="hint">Đây là những phép thử riêng. Một lần gửi bình thường không cần có đủ mọi loại minh chứng.</p>
        <article>
          <p className="test-location">Thử trực tiếp trên web</p>
          <h4>T3 · Gửi một tin sai</h4>
          <p>Mở phép thử, bấm Gửi tin lỗi. Kết quả đúng: tin bị từ chối, không tạo hóa đơn và được giữ trong Hộp lỗi.</p>
          <a className="check-action" href={`${page}#thu-tin-loi`}>Mở phép thử T3 →</a>
        </article>
        {scenario === "pubsub" && <article>
          <p className="test-location">Nhóm chạy trên máy chủ hoặc máy local riêng</p>
          <h4>T6 · Thêm ứng dụng mà không sửa bên gửi</h4>
          <p>Cho ba ứng dụng gốc chạy và gửi tin trước. Sau đó thêm Audit với queue mới rồi gửi đăng ký khác: Audit nhận tin mới, Academic giữ nguyên.</p>
          {added?.verdict === "pass" && <p className="test-observed">✓ Nhật ký đang chọn ghi nhận queue mới và Audit nhận sự kiện sau khi tham gia.</p>}
          <p className="hint">Audit hiện đã chạy trên demo. Gửi thêm hoặc bật lại queue cũ không tự chứng minh được T6.</p>
          <a className="check-action" href={`${REPO}/blob/main/README.md#thu-t6`} target="_blank" rel="noreferrer">Cách chạy T6 và minh chứng đã lưu →</a>
        </article>}
      </div>
    </details>
    <p className="check-foot">T1, T3, T6… là mã phép thử trong báo cáo. <a href={`${REPO}/tree/main/docs/evidence/2026-12-04-audit`} target="_blank" rel="noreferrer">Các phép thử khác và nhật ký đã lưu</a>.</p>
  </div>;
}
