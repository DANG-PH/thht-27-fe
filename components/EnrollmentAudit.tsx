import { type Catalog, studentName } from "@/lib/catalog";
import { clock } from "@/lib/derive";
import type { EvRecord } from "@/lib/types";
export function EnrollmentAudit({ records, catalog }: {
    records: EvRecord[];
    catalog: Catalog | null;
}) {
    const entries = records.filter(r => r.service === "audit" && r.status === "processed");
    return <section className="audit-panel">
    <h3>Nhật ký đăng ký mới <span className="source-tag">Subscriber thêm sau</span></h3>
    <p>Chỉ ghi nhận lượt đăng ký mới, không quản lý trạng thái hiện tại. Binding <code>student.enrolled</code>; tin hủy không tạo dòng mới.</p>
    {entries.length === 0 ? <p className="empty">Chưa có lượt đăng ký được ghi nhận trong lần gửi này.</p> :
            <div className="table-wrap"><table><thead><tr><th>Event ID</th><th>Sinh viên</th><th>Học phần</th><th>Đã ghi lúc</th></tr></thead><tbody>
    {entries.map((e, i) => <tr key={`${e.event_id}-${i}`}><td><code>{e.event_id}</code></td><td>{studentName(catalog, e.student_id)}</td><td>{e.course_id}</td><td>{clock(e.ts)}</td></tr>)}
    </tbody></table></div>}
    <details className="subscriber-proof">
      <summary>Vì sao thêm ứng dụng này không phải sửa Academic?</summary>
      <p>Academic chỉ gửi sự kiện vào exchange. Audit tự tạo queue riêng và đăng ký <code>student.enrolled</code>, nên không cần thêm lời gọi Audit trong Academic.</p>
      <ol><li>Cho ba ứng dụng gốc chạy trước, gửi một lượt đăng ký.</li><li>Khởi động Audit với queue mới, rồi gửi lượt đăng ký khác.</li><li>Audit nhận tin mới; queue vừa tạo không có bản sao của tin đã gửi trước đó.</li></ol>
      <p><a href="https://github.com/DANG-PH/thht-27/commit/90720a8" target="_blank" rel="noreferrer">Commit chỉ thêm subscriber</a> · <a href="https://github.com/DANG-PH/thht-27/blob/main/docs/evidence/2026-12-04-audit/T6-them-subscriber.txt" target="_blank" rel="noreferrer">Minh chứng trước và sau khi thêm</a></p>
      <p className="hint">Thực hiện ở môi trường demo riêng. Bật lại queue cũ là nhận bù, khác với thêm subscription mới.</p>
    </details>
    <p className="hint">Nguồn: nhật ký xử lý của audit-sub. Mỗi dòng là một lần xử lý thực tế; dòng lặp được giữ để đối chiếu.</p>
  </section>;
}
