"use client";

// Trang "Bằng chứng" (dành cho người chấm): đối chiếu lần gửi gần nhất (cùng quy tắc với cmd/verify),
// binding đọc từ RabbitMQ, nhật ký gốc. Một hàng điều khiển: chọn cách chuyển tin + chọn loại bằng chứng.

import { useMemo, useState } from "react";
import { EventFeed } from "@/components/EventFeed";
import { PubSubBoard } from "@/components/PubSubBoard";
import { SiteFoot, SiteHeader } from "@/components/SiteHeader";
import { Topology } from "@/components/Topology";
import { WorkBoard } from "@/components/WorkBoard";
import { API, SCENARIOS, type Tab, TABS } from "@/lib/scenarios";
import { useEventStream } from "@/lib/useEventStream";
import { useScenario } from "@/lib/useScenario";

// Một câu giải thích cho từng tab, hiện ngay dưới hàng điều khiển (đúng chỗ đang xem, không gom thành khung hướng dẫn).
const HELP: Record<Tab, string> = {
  check:
    "Kiểm tra từng tin của lần gửi gần nhất: (i) mỗi tin có đúng một worker xử lý xong; (ii) mỗi hệ thống có bản sao của đúng những loại tin nó đăng ký.",
  topology:
    "Đọc trực tiếp từ RabbitMQ: hàng đợi nào đăng ký (binding) nhận loại tin nào. Đây là lý do Game không nhận tin hủy.",
  log: "80 dòng ghi chép mới nhất của các phần mềm (mỗi phần mềm một file nhật ký). Sơ đồ, khung Vừa xảy ra và mọi con số đều tính từ các dòng này.",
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
        <header className="sc-head">
          <h1>Bằng chứng</h1>
          <p className="sc-lead">
            Kiểm tra lần gửi gần nhất bằng cùng quy tắc với công cụ kiểm thử <code>cmd/verify</code> của nhóm.
            Nhãn <b>ĐẠT</b> nghĩa là kết quả đúng như đề yêu cầu.
          </p>
        </header>

        <div className="ev-controls">
          <div className="segmented seg-lg" role="tablist" aria-label="Chọn cách chuyển tin">
            {(["work", "pubsub"] as const).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={scenario === key}
                className={scenario === key ? "on" : ""}
                onClick={() => choose(key)}
              >
                {SCENARIOS[key].name}
              </button>
            ))}
          </div>
          <div className="segmented" role="tablist" aria-label="Chọn loại bằng chứng">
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
        <p className="tab-help">{HELP[tab]}</p>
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
