"use client";

// Trang của một cách chuyển tin (/message-queue hoặc /pub-sub). Đọc từ trên xuống theo đúng thứ tự xảy ra:
//   1. khung Academic (bấm gửi)  →  2. sơ đồ tin chạy qua RabbitMQ + "Vừa xảy ra"  →  3. kết quả ở bên nhận.
// Không có khung hướng dẫn riêng: chỉ một dòng gợi ý trên sơ đồ, tự ẩn sau lần bấm đầu tiên.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AnalyticsApp, FinanceApp, NotificationApp } from "@/components/apps";
import { EnrollmentAudit } from "@/components/EnrollmentAudit";
import { FlowDiagram } from "@/components/FlowDiagram";
import { Narration } from "@/components/Narration";
import { RegistrationPortal } from "@/components/RegistrationPortal";
import { SiteFoot, SiteHeader } from "@/components/SiteHeader";
import { StatusBanner } from "@/components/StatusBanner";
import { useCatalog } from "@/lib/catalog";
import type { Scenario } from "@/lib/derive";
import { API, SCENARIOS } from "@/lib/scenarios";
import { useDemo } from "@/lib/useDemo";
import { RunToolbar } from "./RunToolbar";
import { RunOutcome } from "./RunOutcome";

export function ScenarioView({ scenario }: { scenario: Scenario }) {
  const demo = useDemo(scenario);
  const {conn,records,queues,bindings,outboxPending,queuesError,version}=demo;
  const {catalog,error:catalogError} = useCatalog(API);
  const router = useRouter();
  // Gợi ý "bấm Đăng ký" chỉ hiện tới khi người xem tự gửi lần đầu.
  const [sent, setSent] = useState(false);
  const queueMap = useMemo(
    () => new Map((queuesError || conn!=="open" ? [] : queues).map((q) => [q.name, q])),
    [queues,queuesError,conn],
  );
  const dlq = queuesError ? "?" : queueMap.get("academic.dead-letter")?.messages_ready ?? "–";
  const s = SCENARIOS[scenario];
  const pubsub = scenario === "pubsub";

  // Link cũ /demo#ii, /ung-dung#ii được chuyển về /message-queue#ii: đưa sang đúng trang.
  useEffect(() => {
    if (!pubsub && window.location.hash === "#ii") router.replace("/pub-sub");
  }, [pubsub, router]);

  return (
    <>
      <main className="page">
        <SiteHeader conn={conn} />

        <header className="sc-head">
          <p className="sc-kicker">{s.kicker}</p>
          <h1>{s.name}</h1>
          <p className="sc-lead">{s.lead}</p>
        </header>
        <StatusBanner conn={conn} queuesError={queuesError} />
        {catalogError&&<p className="banner bad" role="status">Chưa tải được danh sách từ Academic. Đang tự thử lại; kiểm tra Academic nếu tình trạng kéo dài.</p>}

        <section className="sc-stage">
          <RegistrationPortal
            api={API}
            scenario={scenario}
            catalog={catalog}
            onSent={result => {setSent(true);demo.onAccepted(result);}}
          />

          <div className="sc-right">
            <div className="flow-box" id="luong-thong-diep">
              <h2 className="flow-heading"><span className="flow-step">2</span> Theo dõi tin di chuyển</h2>
              <div className="flow-stage">
                {!sent && (
                  <p className="flow-hint" aria-hidden="true">
                    <span className="fh-wide">←</span>
                    <span className="fh-narrow">↑</span> Bấm <b>Đăng ký</b> để
                    gửi tin
                  </p>
                )}
                <p className="diagram-note">Sơ đồ trực tiếp · Số tổng cộng dồn. Kết quả của lần gửi nằm ngay bên dưới.</p>
                <p className="flow-scroll-hint">Vuốt ngang trong sơ đồ để xem đầy đủ bên nhận →</p>
                <div className="flow-wrap">
                  <FlowDiagram key={`${scenario}-${demo.paused}`}
                    scenario={scenario}
                    records={demo.diagramRecords}
                    totals={demo.totals}
                    version={version}
                    queues={queueMap}
                    bindings={bindings}
                    outboxPending={outboxPending}
                  />
                </div>
              </div>
              <details className="diagram-help"><summary>Cách đọc sơ đồ này</summary>
                <ul>
                  <li><b>Đã gửi / đã xử lý (tổng):</b> cộng dồn toàn hệ thống, không về 0 khi gửi lô mới hay chọn lịch sử. Số tổng được cập nhật khoảng mỗi 2 giây.</li>
                  <li><b>Chờ:</b> còn trong hàng đợi. <b>Đang xử lý:</b> đã giao cho bên nhận nhưng chưa báo xong. Hai số này giảm về 0 khi xử lý hết.</li>
                  <li><b>Kết quả bên dưới:</b> chỉ đối chiếu các tin của lần gửi đang chọn.</li>
                  {pubsub && <li><b>Đăng ký nhận tin (binding):</b> <code>student.*</code> nhận đăng ký và hủy; <code>#</code> nhận mọi loại tin; <code>student.enrolled</code> chỉ nhận đăng ký mới.</li>}
                </ul>
              <p className="legend" aria-label="Chú thích hình">
                <span>
                  <i className="g g-enrolled" />
                  tin đăng ký
                </span>
                {pubsub && (
                  <span>
                    <i className="g g-dropped" />
                    tin hủy
                  </span>
                )}
                <span>
                  <i className="g g-again" />
                  giao lại
                </span>
                <span>
                  <i className="g g-reject">✕</i>
                  bị từ chối, vào hộp lỗi ({dlq})
                </span>
                <span>
                  <i className="g g-ready" />
                  tin xếp hàng chờ
                </span>
                <span>
                  <i className="g g-unacked" />
                  tin đang được xử lý
                </span>
              </p>
              </details>
            </div>

            {typeof dlq === "number" && dlq > 0 && <details className="dlq-context"><summary>Hộp lỗi chung đang giữ {dlq} tin — xem nguyên nhân</summary><p className="dlq-note"><b>Hộp lỗi đang giữ {dlq} tin của toàn hệ thống.</b> Tin bị từ chối được giữ riêng, kể cả các ca “Gửi tin lỗi” trước đó; chúng không tăng số đã xử lý. <Link href={`/bang-chung?tab=dlq#${pubsub ? "ii" : "i"}`}>Xem tin và lý do →</Link></p></details>}
            <RunOutcome numbered run={demo.run} records={records} scenario={scenario} payload={demo.payload} error={demo.error} />
            <details className="history-tools"><summary>Xem lại lần gửi hoặc lưu bằng chứng</summary><RunToolbar {...demo} togglePaused={demo.togglePaused} /></details>
            <Link className="proof-link" href={pubsub ? "/bang-chung#ii" : "/bang-chung#i"}>Xem chi tiết theo yêu cầu đề →</Link>
            <details className="explanation"><summary>Giải thích đường đi của tin</summary><Narration
              records={records}
              scenario={scenario}
              queues={queueMap}
              outboxPending={outboxPending}
              catalog={catalog}
            /></details>
          </div>
        </section>

        <section className="sc-results"><details className="details-section"><summary>{pubsub ? "Xem hoạt động của từng ứng dụng" : "Xem hóa đơn và worker phụ trách"}</summary><div className="disclosure-body">
          <p className="source-note">Các bảng dưới đây hiển thị hoạt động của lần gửi đang chọn từ nhật ký. Số hóa đơn thật được xác minh riêng ở khung kết quả.</p>
          <h2>{s.resultsTitle}</h2>
          <p className="sc-sub">{s.resultsLead}</p>
          {pubsub ? (
            <div className="apps-grid">
              <FinanceApp
                records={records}
                scenario={scenario}
                catalog={catalog}
              />
              <NotificationApp
                records={records}
                catalog={catalog}
                queue={queueMap.get("notification.events")}
              />
              <AnalyticsApp records={records} catalog={catalog} />
              <EnrollmentAudit records={records} catalog={catalog} />
            </div>
          ) : (
            <FinanceApp
              records={records}
              scenario={scenario}
              catalog={catalog}
            />
          )}
        </div></details></section>

        <section className="sc-faults"><details className="details-section"><summary>Thử ít nhất một tình huống lỗi</summary><div className="disclosure-body">
          <h2>Thử tình huống lỗi</h2>
          <p className="sc-sub">
            Theo yêu cầu chung, cần thử ít nhất một lỗi hoặc ngoại lệ. Mỗi mục ghi cách thử và kết quả cần thấy. Lệnh chạy trên
            máy chủ do nhóm thực hiện khi trình bày.
          </p>
          <div className="faults">
            {s.faults.map((f) => (
              <details key={f.title} className="fault">
                <summary>{f.title}</summary>
                <div className="fault-body">
                  <p>{f.how}</p>
                  {f.vps && (
                    <p className="cmd">
                      <span>VPS</span>
                      <code>{f.vps}</code>
                    </p>
                  )}
                  {f.local && (
                    <p className="cmd">
                      <span>máy</span>
                      <code>{f.local}</code>
                    </p>
                  )}
                </div>
              </details>
            ))}
          </div>
        </div></details></section>

        <nav className="next-links" aria-label="Trang tiếp theo">
          {pubsub ? (
            <Link href="/message-queue" className="btn">
              ← Message Queue
            </Link>
          ) : (
            <span />
          )}
          <Link href={pubsub ? "/bang-chung#ii" : "/pub-sub"} className="btn">
            {pubsub ? "Xem bằng chứng →" : "Tiếp: Publish/Subscribe →"}
          </Link>
        </nav>
      </main>
      <SiteFoot />
    </>
  );
}
