"use client";

// Trang của một cách chuyển tin (/message-queue hoặc /pub-sub). Đọc từ trên xuống theo đúng thứ tự xảy ra:
//   1. khung Academic (bấm gửi)  →  2. sơ đồ tin chạy qua RabbitMQ + "Vừa xảy ra"  →  3. kết quả ở bên nhận.
// Không có khung hướng dẫn riêng: chỉ một dòng gợi ý trên sơ đồ, tự ẩn sau lần bấm đầu tiên.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AnalyticsApp, FinanceApp, NotificationApp } from "@/components/apps";
import { CampusMap } from "@/components/CampusMap";
import { FlowDiagram } from "@/components/FlowDiagram";
import { Narration } from "@/components/Narration";
import { RegistrationPortal } from "@/components/RegistrationPortal";
import { SiteFoot, SiteHeader } from "@/components/SiteHeader";
import { StatusBanner } from "@/components/StatusBanner";
import { useCatalog } from "@/lib/catalog";
import type { Scenario } from "@/lib/derive";
import { API, SCENARIOS } from "@/lib/scenarios";
import { useEventStream } from "@/lib/useEventStream";

export function ScenarioView({ scenario }: { scenario: Scenario }) {
  const {
    conn,
    records,
    queues,
    bindings,
    outboxPending,
    queuesError,
    version,
  } = useEventStream(API);
  const catalog = useCatalog(API);
  const router = useRouter();
  // Gợi ý "bấm Đăng ký" chỉ hiện tới khi người xem tự gửi lần đầu.
  const [sent, setSent] = useState(false);
  const queueMap = useMemo(
    () => new Map(queues.map((q) => [q.name, q])),
    [queues],
  );
  const dlq = queueMap.get("academic.dead-letter")?.messages_ready ?? 0;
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

        <section className="sc-stage">
          <RegistrationPortal
            api={API}
            scenario={scenario}
            catalog={catalog}
            onSent={() => setSent(true)}
          />

          <div className="sc-right">
            <div className="flow-box">
              <div className="flow-stage">
                {!sent && (
                  <p className="flow-hint" aria-hidden="true">
                    <span className="fh-wide">←</span>
                    <span className="fh-narrow">↑</span> Bấm <b>Đăng ký</b> để
                    gửi tin
                  </p>
                )}
                <div className="flow-wrap">
                  <FlowDiagram
                    scenario={scenario}
                    records={records}
                    version={version}
                    queues={queueMap}
                    bindings={bindings}
                    outboxPending={outboxPending}
                  />
                </div>
              </div>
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
            </div>

            <Narration
              records={records}
              scenario={scenario}
              queues={queueMap}
              outboxPending={outboxPending}
              catalog={catalog}
            />
          </div>
        </section>

        <section className="sc-results">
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
              <CampusMap records={records} />
            </div>
          ) : (
            <FinanceApp
              records={records}
              scenario={scenario}
              catalog={catalog}
            />
          )}
        </section>

        <section className="sc-faults">
          <h2>Thử tình huống lỗi</h2>
          <p className="sc-sub">
            Mỗi mục ghi cách gây lỗi và điều sẽ thấy trên hình. Lệnh chạy trên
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
        </section>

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
