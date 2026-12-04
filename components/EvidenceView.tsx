"use client";

// Trang "Bằng chứng": gửi tin ở trang Message Queue / Publish/Subscribe trước, rồi xem ở đây.
//   Kiểm tra yêu cầu – mỗi yêu cầu của đề một dòng, kèm kết luận (cùng quy tắc với cmd/verify)
//   Cấu hình RabbitMQ – queue, bên đọc, binding đọc thẳng từ broker
//   Hộp lỗi – các tin đang nằm trong academic.dead-letter
//   Nhật ký – dòng log gốc, căn cứ của mọi con số trên web

import { useEffect, useMemo, useRef, useState } from "react";
import { CheckList } from "@/components/CheckList";
import { DeadLetterBox } from "@/components/DeadLetterBox";
import { EventFeed } from "@/components/EventFeed";
import { PubSubBoard } from "@/components/PubSubBoard";
import { SiteFoot, SiteHeader } from "@/components/SiteHeader";
import { StatusBanner } from "@/components/StatusBanner";
import { Topology } from "@/components/Topology";
import { WorkBoard } from "@/components/WorkBoard";
import { API, SCENARIOS, type Tab, TABS } from "@/lib/scenarios";
import { useDemo } from "@/lib/useDemo";
import { RunToolbar } from "./RunToolbar";
import { RunOutcome } from "./RunOutcome";
import { useScenario } from "@/lib/useScenario";

// Một câu cho từng tab, ngay dưới hàng tab (đúng chỗ đang xem, không gom thành khung hướng dẫn).
const HELP: Record<Tab, string> = {
  check:
    'Đọc các yêu cầu chính trước. “Chưa thử” nghĩa là lần gửi đang chọn chưa có minh chứng; chọn lần khác hoặc làm theo hướng dẫn của mục đó.',
  topology:
    "Đọc trực tiếp từ RabbitMQ lúc này: có những queue nào, bao nhiêu chương trình đang đọc mỗi queue, loại tin nào vào queue nào.",
  dlq: "Tin bị bên nhận từ chối không bị xóa mà nằm lại trong hộp lỗi academic.dead-letter (dùng chung cho cả hai cách chuyển tin). Trang đọc rồi trả lại ngay, tin vẫn còn nguyên trong hộp.",
  log: "Tối đa 80 dòng khớp bộ lọc của lần gửi đang chọn. Kết quả tổng hợp dùng nhật ký đầy đủ; số hóa đơn được đối chiếu riêng với CSDL Finance.",
};

export function EvidenceView() {
  const [scenario, choose] = useScenario();
  const demo=useDemo(scenario);
  const {conn,records,queues,bindings,queuesError}=demo;
  const tabRefs=useRef<(HTMLButtonElement|null)[]>([]);
  const [tab, setTab] = useState<Tab>("check");
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("tab");
    if (TABS.some(([key]) => key === requested)) setTab(requested as Tab);
  }, []);
  const queueMap = useMemo(
    () => new Map((queuesError || conn!=="open" ? [] : queues).map((q) => [q.name, q])),
    [queues,queuesError,conn],
  );
  const dlq = queueMap.get("academic.dead-letter")?.messages_ready ?? 0;
  const workers = queueMap.get("finance.work")?.consumers ?? 0;

  return (
    <>
      <main className="page">
        <SiteHeader conn={conn} />
        <header className="sc-head">
          <h1>Bằng chứng</h1>
          <p className="sc-lead">
            Trang này dùng để chứng minh demo đáp ứng đề bài. Chọn mô hình, đọc kết luận; mở các tab khác khi cần kiểm tra nguyên nhân hoặc dữ liệu gốc.
          </p>
        </header>
        <StatusBanner conn={conn} queuesError={queuesError} />
        <div className="ev-pick">
          <span className="ev-pick-label">Cách chuyển tin</span>
          <div
            className="segmented seg-lg"
            role="radiogroup"
            aria-label="Chọn cách chuyển tin"
          >
            {(["work", "pubsub"] as const).map((key) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={scenario === key}
                className={scenario === key ? "on" : ""}
                onClick={() => choose(key)}
              >
                {SCENARIOS[key].name}
              </button>
            ))}
          </div>
        </div>

        <RunToolbar {...demo} />
        <RunOutcome run={demo.run} records={records} scenario={scenario} payload={demo.payload} error={demo.error} />

        <nav className="ev-tabs" role="tablist" aria-label="Loại bằng chứng">
          {TABS.map(([key, label],index) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`tab-${key}`}
              aria-controls={`panel-${key}`}
              tabIndex={tab===key?0:-1}
              ref={node=>{tabRefs.current[index]=node;}}
              onKeyDown={e=>{
                const next=e.key==="ArrowRight"?(index+1)%TABS.length:e.key==="ArrowLeft"?(index+TABS.length-1)%TABS.length:e.key==="Home"?0:e.key==="End"?TABS.length-1:-1;
                if(next>=0){e.preventDefault();setTab(TABS[next][0]);tabRefs.current[next]?.focus();}
              }}
              aria-selected={tab === key}
              className={tab === key ? "on" : ""}
              onClick={() => setTab(key)}
            >
              {label}
              {key === "dlq" && dlq > 0 && (
                <span className="tab-count">{dlq}</span>
              )}
            </button>
          ))}
        </nav>
        <p className="tab-help">{HELP[tab]}</p>

        <section key={`${scenario}-${tab}`} className="evidence-panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={0}>
        {tab === "check" && (demo.run && !demo.payload ? <p role="status" className="hint">Đang lấy bằng chứng cho kết quả đã chọn…</p> : (
          <>
            <CheckList
              records={records}
              scenario={scenario}
              workers={workers}
              firstPublicationAt={demo.payload?.first_publication_at}
            />
            <details className="event-matrix"><summary>Xem từng tin do bên nào xử lý</summary><div className="disclosure-body">
            {scenario === "work" ? (
              <WorkBoard records={records} />
            ) : (
              <PubSubBoard records={records} />
            )}</div></details>
          </>
        ))}
        {tab === "topology" && (
          <Topology scenario={scenario} bindings={bindings} queues={queueMap} />
        )}
        {tab === "dlq" && <DeadLetterBox records={records} />}
        {tab === "log" && <EventFeed records={records} scenario={scenario} />}
        </section>
      </main>
      <SiteFoot />
    </>
  );
}
