"use client";

// Trang "Thử demo": chọn kịch bản, bấm gửi ở khung Academic, xem sơ đồ và khung "Vừa xảy ra". Không có gì khác.

import Link from "next/link";
import { useMemo } from "react";
import { FlowDiagram } from "@/components/FlowDiagram";
import { Narration } from "@/components/Narration";
import { RegistrationPortal } from "@/components/RegistrationPortal";
import { PageIntro } from "@/components/PageIntro";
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
        <PageIntro
          title="Thử demo"
          purpose="Tự tay gửi tin và nhìn tin đi qua RabbitMQ tới các hệ thống. Có hai cách chuyển tin để chọn: (i) chia việc cho nhiều worker, (ii) gửi bản sao cho từng hệ thống."
          steps={[
            "Chọn cách chuyển tin ở hai tab bên dưới.",
            "Ở khung Phòng đào tạo (Academic) bên trái, chọn sinh viên rồi bấm “Đăng ký”.",
            "Xem tin chạy trên sơ đồ từ trái sang phải, rồi đọc khung “Vừa xảy ra” dưới sơ đồ.",
          ]}
          parts={[
            ["Khung Academic", "nơi bấm gửi tin (bên trái)"],
            [
              "Sơ đồ",
              "tin đi từ bên gửi, qua RabbitMQ (khung nét đứt), tới các bên nhận",
            ],
            ["Vừa xảy ra", "các bước của lần gửi gần nhất, viết bằng lời"],
          ]}
        />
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
