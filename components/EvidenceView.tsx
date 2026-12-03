"use client";

// Trang "Bằng chứng": đối chiếu lần gửi gần nhất (cùng quy tắc với cmd/verify), binding đọc từ RabbitMQ, nhật ký gốc.

import { useMemo, useState } from "react";
import { EventFeed } from "@/components/EventFeed";
import { PubSubBoard } from "@/components/PubSubBoard";
import { PageIntro } from "@/components/PageIntro";
import { ScenarioTabs } from "@/components/ScenarioTabs";
import { SiteFoot, SiteHeader } from "@/components/SiteHeader";
import { Topology } from "@/components/Topology";
import { WorkBoard } from "@/components/WorkBoard";
import { API, type Tab, TABS } from "@/lib/scenarios";
import { useEventStream } from "@/lib/useEventStream";
import { useScenario } from "@/lib/useScenario";

// Một câu giải thích cho từng tab, hiện ngay dưới thanh chọn tab.
const HELP: Record<Tab, string> = {
  check:
    "Kiểm tra từng tin của lần gửi gần nhất: (i) mỗi tin có đúng một worker xử lý xong; (ii) mỗi hệ thống có bản sao của đúng những loại tin nó đăng ký.",
  topology:
    "Đọc trực tiếp từ RabbitMQ: hàng đợi nào đăng ký (binding) nhận loại tin nào. Đây là lý do Game không nhận tin hủy.",
  log: "80 dòng ghi chép mới nhất của các phần mềm (mỗi phần mềm một file nhật ký). Sơ đồ, khung Vừa xảy ra và mọi con số đều tính từ các dòng này.",
};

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
        <PageIntro
          title="Bằng chứng"
          purpose={
            <>
              Chứng minh hệ thống chạy đúng yêu cầu của đề – phần dành cho người
              chấm. Trang kiểm tra lần gửi gần nhất theo cùng quy tắc với công
              cụ kiểm thử của nhóm (<code>cmd/verify</code>).
            </>
          }
          steps={[
            "Gửi một lượt ở trang Thử demo.",
            "Chọn đúng cách chuyển tin vừa dùng.",
            "Xem tab Đối chiếu: chữ ĐẠT nghĩa là kết quả đúng như đề yêu cầu.",
          ]}
          parts={[
            [
              "Đối chiếu",
              "(i) mỗi tin chỉ một worker xử lý · (ii) mỗi hệ thống nhận đúng loại tin đã đăng ký",
            ],
            [
              "Topology",
              "hàng đợi nào đăng ký nhận loại tin nào, đọc trực tiếp từ RabbitMQ",
            ],
            [
              "Nhật ký",
              "các dòng ghi chép gốc của từng phần mềm; mọi số liệu trên trang tính từ đây",
            ],
          ]}
        />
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
