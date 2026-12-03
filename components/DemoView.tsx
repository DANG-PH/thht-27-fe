"use client";

// Trang "Thử demo": chọn kịch bản, bấm gửi ở khung Academic, xem sơ đồ và khung "Vừa xảy ra". Không có gì khác.

import Link from "next/link";
import { useMemo } from "react";
import { FlowDiagram } from "@/components/FlowDiagram";
import { Narration } from "@/components/Narration";
import { RegistrationPortal } from "@/components/RegistrationPortal";
import { ScenarioTabs } from "@/components/ScenarioTabs";
import { SiteFoot, SiteHeader } from "@/components/SiteHeader";
import { StatusBanner } from "@/components/Ticker";
import { useCatalog } from "@/lib/catalog";
import { API, SCENARIOS } from "@/lib/scenarios";
import { useEventStream } from "@/lib/useEventStream";
import { useScenario } from "@/lib/useScenario";

export function DemoView() {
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
  const [scenario, choose] = useScenario();
  const queueMap = useMemo(
    () => new Map(queues.map((q) => [q.name, q])),
    [queues],
  );
  const dlq = queueMap.get("academic.dead-letter")?.messages_ready ?? 0;
  const s = SCENARIOS[scenario];

  return (
    <>
      <main className="page">
        <SiteHeader conn={conn} />
        <div className="page-head">
          <h1>Thử demo</h1>
          <p>
            Chọn cách gửi, bấm “Đăng ký” và xem thông điệp đi qua RabbitMQ tới
            các hệ thống nhận.
          </p>
        </div>
        <ScenarioTabs scenario={scenario} choose={choose} />
        <StatusBanner conn={conn} queuesError={queuesError} />

        <section className="stage">
          <div className="stage-producer">
            <RegistrationPortal
              api={API}
              scenario={scenario}
              catalog={catalog}
            />
          </div>
          <div className="stage-diagram">
            <div className="stage-head">
              <h2>
                Bấm “Đăng ký” ở khung Academic, rồi xem thông điệp chạy từ trái
                sang phải.
              </h2>
              <p className="stage-lead">{s.lead}</p>
            </div>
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
            <div className="stage-note">
              <span className="legend" aria-label="Chú thích">
                <span>
                  <i className="g g-enrolled" />
                  đăng ký
                </span>
                {scenario === "pubsub" && (
                  <span>
                    <i className="g g-dropped" />
                    hủy
                  </span>
                )}
                <span>
                  <i className="g g-again" />
                  được giao lại
                </span>
                <span>
                  <i className="g g-reject">✕</i>
                  bị từ chối → hộp lỗi ({dlq})
                </span>
                <span>
                  <i className="g g-ready" />ô chờ
                </span>
                <span>
                  <i className="g g-unacked" />ô đang xử lý
                </span>
              </span>
            </div>
          </div>
        </section>

        <Narration
          records={records}
          scenario={scenario}
          queues={queueMap}
          outboxPending={outboxPending}
          catalog={catalog}
        />

        <div className="next-links">
          <Link
            href={`/ung-dung${scenario === "pubsub" ? "#ii" : "#i"}`}
            className="btn"
          >
            Tiếp theo: xem dữ liệu ở các hệ thống nhận →
          </Link>
        </div>
      </main>
      <SiteFoot />
    </>
  );
}
