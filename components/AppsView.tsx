"use client";

// Trang "Ứng dụng nhận": số liệu tổng, dữ liệu của từng hệ thống nhận, cách thử các tình huống lỗi.

import Link from "next/link";
import { useMemo } from "react";
import { AnalyticsApp, FinanceApp, NotificationApp } from "@/components/apps";
import { CampusMap } from "@/components/CampusMap";
import { ScenarioTabs } from "@/components/ScenarioTabs";
import { SiteFoot, SiteHeader } from "@/components/SiteHeader";
import { StatusBanner, Ticker } from "@/components/Ticker";
import { useCatalog } from "@/lib/catalog";
import { kpis } from "@/lib/derive";
import { API, SCENARIOS } from "@/lib/scenarios";
import { useEventStream } from "@/lib/useEventStream";
import { useScenario } from "@/lib/useScenario";

export function AppsView() {
  const { conn, records, queues, outboxPending, queuesError } =
    useEventStream(API);
  const catalog = useCatalog(API);
  const [scenario, choose] = useScenario();
  const queueMap = useMemo(
    () => new Map(queues.map((q) => [q.name, q])),
    [queues],
  );
  const k = useMemo(
    () => kpis(records, scenario, queueMap),
    [records, scenario, queueMap],
  );
  const s = SCENARIOS[scenario];

  return (
    <>
      <main className="page">
        <SiteHeader conn={conn} />
        <div className="page-head">
          <h1>Ứng dụng nhận</h1>
          <p>
            Dữ liệu của từng hệ thống nhận, lấy từ nhật ký của chính hệ thống
            đó. Gửi thử ở trang <Link href="/demo">Thử demo</Link> rồi quay lại
            đây.
          </p>
        </div>
        <ScenarioTabs scenario={scenario} choose={choose} />
        <StatusBanner conn={conn} queuesError={queuesError} />

        <Ticker
          k={k}
          scenario={scenario}
          queues={queues}
          outboxPending={outboxPending}
        />

        <div className={scenario === "work" ? "apps" : "apps pubsub"}>
          <FinanceApp records={records} scenario={scenario} catalog={catalog} />
          {scenario === "pubsub" && (
            <>
              <NotificationApp
                records={records}
                catalog={catalog}
                queue={queueMap.get("notification.events")}
              />
              <AnalyticsApp records={records} catalog={catalog} />
              <CampusMap records={records} />
            </>
          )}
        </div>

        <section className="notes">
          <div>
            <h2>Cần quan sát</h2>
            <ol className="steps">
              {s.observe.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ol>
          </div>
          <div>
            <h2>Thử tình huống lỗi</h2>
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

        <div className="next-links">
          <Link
            href={`/bang-chung${scenario === "pubsub" ? "#ii" : "#i"}`}
            className="btn"
          >
            Tiếp theo: bằng chứng và đối chiếu →
          </Link>
        </div>
      </main>
      <SiteFoot />
    </>
  );
}
