import { clock } from "@/lib/derive";
import type { EvRecord } from "@/lib/types";
export function EnrollmentAudit({ records }: {
    records: EvRecord[];
}) {
    const entries = records.filter(r => r.service === "audit" && r.status === "processed");
    return <section className="audit-panel">
    <h3>Nhật ký đăng ký mới <span className="source-tag">Subscriber thêm sau</span></h3>
    <p>Chỉ ghi nhận lượt đăng ký mới, không quản lý trạng thái hiện tại. Binding <code>student.enrolled</code>; tin hủy không tạo dòng mới.</p>
    {entries.length === 0 ? <p className="empty">Chưa có lượt đăng ký được ghi nhận trong lần thử này.</p> :
            <div className="table-wrap"><table><thead><tr><th>Event ID</th><th>Sinh viên</th><th>Học phần</th><th>Đã ghi lúc</th></tr></thead><tbody>
    {entries.map((e, i) => <tr key={`${e.event_id}-${i}`}><td><code>{e.event_id}</code></td><td>{e.student_id}</td><td>{e.course_id}</td><td>{clock(e.ts)}</td></tr>)}
    </tbody></table></div>}
    <p className="hint">Nguồn: nhật ký xử lý của audit-sub. Mỗi dòng là một lần xử lý thực tế; dòng lặp được giữ để đối chiếu.</p>
  </section>;
}
