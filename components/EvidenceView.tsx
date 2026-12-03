"use client";

// Trang "Bằng chứng": đối chiếu lần gửi gần nhất (cùng quy tắc với cmd/verify), binding đọc từ RabbitMQ, nhật ký gốc.

import { useMemo, useState } from "react";
import { EventFeed } from "@/components/EventFeed";
import { PubSubBoard } from "@/components/PubSubBoard";
import { ScenarioTabs } from "@/components/ScenarioTabs";
import { SiteFoot, SiteHeader } from "@/components/SiteHeader";
import { Topology } from "@/components/Topology";
import { WorkBoard } from "@/components/WorkBoard";
import { API, type Tab, TABS } from "@/lib/scenarios";
import { useEventStream } from "@/lib/useEventStream";
import { useScenario } from "@/lib/useScenario";

const TITLE: Record<Tab, string> = {
  check: "Đối chiếu",
  topology: "Topology",
  log: "Nhật ký",
};

export function EvidenceView() {
  const { conn, records, queues, bindings } = useEventStream(API);
  const [scenario, choose] = useScenario();
  const [tab, setTab] = useState<Tab>("check");
  const queueMap = useMemo(
    () => new Map(queues.map((q) => [q.name, q])),
    [queues],
  );

  return (
    <>
      <main className="page">
        <SiteHeader conn={conn} />
        <div className="page-head">
          <h1>Bằng chứng</h1>
          <p>
            Kiểm tra kết quả của lần gửi gần nhất theo cùng quy tắc với công cụ{" "}
            <code>cmd/verify</code>, xem binding đọc trực tiếp từ RabbitMQ và
            nhật ký gốc của các ứng dụng.
          </p>
        </div>
        <ScenarioTabs scenario={scenario} choose={choose} />

        <div className="section-head">
          <h2>{TITLE[tab]}</h2>
          <div
            className="segmented"
            role="tablist"
            aria-label="Chọn bằng chứng"
          >
            {TABS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={tab === key ? "on" : ""}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {tab === "check" &&
          (scenario === "work" ? (
            <WorkBoard records={records} />
          ) : (
            <PubSubBoard records={records} />
          ))}
        {tab === "topology" && (
          <Topology bindings={bindings} queues={queueMap} />
        )}
        {tab === "log" && <EventFeed records={records} />}
      </main>
      <SiteFoot />
    </>
  );
}
