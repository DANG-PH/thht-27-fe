"use client";

import { useEffect, useMemo, useState } from "react";
import { AnalyticsApp, FinanceApp, NotificationApp } from "@/components/apps";
import { CampusMap } from "@/components/CampusMap";
import { EventFeed } from "@/components/EventFeed";
import { FlowDiagram } from "@/components/FlowDiagram";
import { Narration } from "@/components/Narration";
import { PubSubBoard } from "@/components/PubSubBoard";
import { RegistrationPortal } from "@/components/RegistrationPortal";
import { Topology } from "@/components/Topology";
import { WorkBoard } from "@/components/WorkBoard";
import { useCatalog } from "@/lib/catalog";
import { kpis, type Scenario } from "@/lib/derive";
import { useEventStream } from "@/lib/useEventStream";

// Mặc định gọi /api/... trên chính trang web; khác máy với Dashboard thì đặt NEXT_PUBLIC_API_URL.
const API = process.env.NEXT_PUBLIC_API_URL ?? "";
const REPO = "https://github.com/DANG-PH/thht-27";

const CONN_TEXT = {
  connecting: "đang kết nối",
  open: "trực tiếp",
  error: "mất kết nối, đang thử lại",
} as const;

interface Fault {
  title: string;
  how: string;
  vps?: string;
  local?: string;
}

const SCENARIOS: Record<
  Scenario,
  { no: string; name: string; rule: string; lead: string; observe: string[]; faults: Fault[] }
> = {
  work: {
    no: "(i)",
    name: "Hàng đợi chia việc",
    rule: "mỗi thông điệp → đúng một worker",
    lead: "Academic gửi vào một queue finance.work; ba Finance Worker cùng đọc và chia nhau lập hóa đơn.",
    observe: [
      "Mỗi hình chạy ra từ finance.work chỉ tới một worker; cột “Lập bởi” trong bảng hóa đơn cho biết worker nào làm.",
      "Mỗi worker chỉ nhận việc mới khi đã làm xong việc cũ (prefetch = 1), nên “đang xử lý dở” không vượt quá 3.",
      "Worker dừng giữa chừng (chưa báo xong) thì thông điệp quay lại hàng đợi và được giao cho worker khác (hình vuông ■). Nếu nó đã kịp lập hóa đơn, Finance nhận ra mã sự kiện và không lập trùng.",
    ],
    faults: [
      {
        title: "Worker chết khi đang xử lý",
        how: "Bấm “Gửi 12 lượt”, rồi ngay lập tức tắt đột ngột W1. Thông điệp W1 đang làm được giao cho worker khác; số “được giao lại” tăng.",
        vps: "pm2 sendSignal SIGKILL thht27-W1",
        local: "scripts/stop.sh -9 W1",
      },
      {
        title: "Chưa có worker nào",
        how: "Tắt cả ba worker rồi gửi: số “chờ” của finance.work tăng dần, thông điệp không mất. Bật lại: worker xử lý hết phần tồn.",
        vps: "pm2 stop thht27-W1 thht27-W2 thht27-W3",
        local: "scripts/stop.sh W1 W2 W3",
      },
      {
        title: "RabbitMQ ngừng hẳn",
        how: "Dừng RabbitMQ rồi bấm Đăng ký: Academic vẫn nhận (ghi CSDL + outbox), số “chờ gửi bù” tăng. Bật lại: Academic gửi bù, worker tự kết nối lại.",
        vps: "docker stop nmtht-rabbitmq · docker start nmtht-rabbitmq",
        local: "docker compose stop rabbitmq · docker compose start rabbitmq",
      },
      {
        title: "Thông điệp sai hợp đồng",
        how: "Bấm “Gửi thông điệp lỗi”: worker từ chối, thông điệp vào hộp lỗi academic.dead-letter (hình ✕), không thử lại vô ích.",
      },
    ],
  },
  pubsub: {
    no: "(ii)",
    name: "Phát cho người đăng ký",
    rule: "mỗi subscriber đăng ký → một bản sao",
    lead: "Academic gửi lên exchange topic academic.events; mỗi ứng dụng có queue riêng và chỉ nhận loại sự kiện mình đã đăng ký.",
    observe: [
      "Một sự kiện được chép vào hộp (queue) của mọi hệ thống có đăng ký khớp; mỗi hệ thống xử lý bản sao của mình.",
      "Bấm “Hủy”: sự kiện hủy (hình tròn rỗng ○) tới Finance, Notification, Analytics nhưng không tới Game, vì Game chỉ đăng ký nhận student.enrolled.",
      "Academic không biết có bao nhiêu bên nhận: Game được thêm sau mà không sửa một dòng nào của Academic.",
    ],
    faults: [
      {
        title: "Subscriber tạm tắt",
        how: "Tắt Notification rồi đăng ký vài lượt: ô Notification chuyển “đang tắt”, số “chờ” của notification.events tăng. Bật lại: hộp thư nhận đủ.",
        vps: "pm2 stop thht27-notification",
        local: "scripts/stop.sh notification",
      },
      {
        title: "Lọc theo đăng ký",
        how: "Chọn sinh viên, bấm “Hủy” một học phần, rồi mở tab Topology ở phần Phụ lục: chỉ queue có binding khớp student.dropped mới nhận.",
      },
      {
        title: "Thông điệp sai hợp đồng",
        how: "Bấm “Gửi thông điệp lỗi”: mỗi bên nhận từ chối bản sao của mình, hộp lỗi tăng theo số hệ thống nhận.",
      },
    ],
  },
};

type Tab = "check" | "topology" | "log";
const TABS: [Tab, string][] = [
  ["check", "đối chiếu"],
  ["topology", "topology"],
  ["log", "nhật ký"],
];

export default function Dashboard() {
  const { conn, records, queues, bindings, outboxPending, queuesError, version } = useEventStream(API);
  const catalog = useCatalog(API);
  const [scenario, setScenario] = useState<Scenario>("work");
  const [tab, setTab] = useState<Tab>("check");
  const [present, setPresent] = useState(false);
  const [guide, setGuide] = useState(true);
  useEffect(() => {
    if (window.location.hash === "#ii") setScenario("pubsub");
    try {
      setPresent(window.localStorage.getItem("present") === "1");
      setGuide(window.localStorage.getItem("guide") !== "0");
    } catch {
      // trình duyệt chặn lưu trữ: dùng mặc định
    }
  }, []);
  const toggleGuide = () =>
    setGuide((g) => {
      try {
        window.localStorage.setItem("guide", g ? "0" : "1");
      } catch {
        // bỏ qua
      }
      return !g;
    });
  // Chế độ trình chiếu: phóng to cả trang để đọc được trên máy chiếu.
  useEffect(() => {
    document.documentElement.classList.toggle("present", present);
    try {
      window.localStorage.setItem("present", present ? "1" : "0");
    } catch {
      // bỏ qua
    }
  }, [present]);
  const choose = (s: Scenario) => {
    setScenario(s);
    window.history.replaceState(null, "", s === "pubsub" ? "#ii" : "#i");
  };

  const queueMap = useMemo(() => new Map(queues.map((q) => [q.name, q])), [queues]);
  const k = useMemo(() => kpis(records, scenario, queueMap), [records, scenario, queueMap]);
  const dlq = queueMap.get("academic.dead-letter")?.messages_ready ?? 0;
  const s = SCENARIOS[scenario];
  const subQueues = queues.filter((q) => q.name.endsWith(".events"));
  const online = subQueues.filter((q) => q.consumers > 0).length;

  return (
    <>
      <main className="page">
        <header className="masthead">
          <div className="mh-top">
            <span>Nhập môn Tích hợp hệ thống · Chủ đề 07 · Message Queue &amp; Publish/Subscribe</span>
            <nav className="mh-nav" aria-label="Liên kết">
              <span className={`live live-${conn}`}>
                <i />
                {CONN_TEXT[conn]}
              </span>
              <button type="button" aria-pressed={guide} title="Ẩn / hiện hướng dẫn 3 bước" onClick={toggleGuide}>
                hướng dẫn
              </button>
              <button type="button" aria-pressed={present} title="Phóng to cả trang 125% cho máy chiếu" onClick={() => setPresent((p) => !p)}>
                trình chiếu
              </button>
              <a href={REPO} target="_blank" rel="noreferrer">
                mã nguồn
              </a>
              <a href={`${REPO}/blob/main/docs/bao-cao.md`} target="_blank" rel="noreferrer">
                báo cáo
              </a>
            </nav>
          </div>
          <h1>Một lượt đăng ký, bốn hệ thống cùng biết</h1>
          <p className="dek">
            Mô phỏng tích hợp hệ thống bằng RabbitMQ. Khi sinh viên đăng ký học phần, Academic không gọi thẳng từng hệ thống mà gửi
            một <b>thông điệp</b>; Finance (học phí), Notification (thông báo), Analytics (thống kê) và Game tự nhận rồi cập nhật.
          </p>
          {guide && (
          <ol className="guide" aria-label="Cách dùng trang này">
            <li>
              <b>Chọn cách gửi</b>
              <span>(i) Hàng đợi: mỗi việc chỉ một worker làm. (ii) Phát cho người đăng ký: mỗi hệ thống nhận một bản sao.</span>
            </li>
            <li>
              <b>Bấm gửi ở khung Academic</b>
              <span>Đăng ký hoặc hủy một học phần, hoặc gửi nhiều lượt một lúc.</span>
            </li>
            <li>
              <b>Xem kết quả</b>
              <span>Hình chạy trên sơ đồ là thông điệp đang đi. Khung “Vừa xảy ra” kể lại từng bước bằng lời.</span>
            </li>
          </ol>
          )}
        </header>

        <nav className="scenario-tabs" role="tablist" aria-label="Chọn kịch bản">
          {(["work", "pubsub"] as const).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={scenario === key}
              className={scenario === key ? "on" : ""}
              onClick={() => choose(key)}
            >
              <span className="st-name">
                {SCENARIOS[key].no} {SCENARIOS[key].name}
              </span>
              <span className="st-desc">{SCENARIOS[key].rule}</span>
            </button>
          ))}
        </nav>

        {(queuesError || conn === "error") && (
          <p className="banner bad stage-banner">
            {conn === "error"
              ? "Không nhận được dữ liệu từ Dashboard API. Trên VPS: pm2 ls, rồi pm2 restart thht27-dashboard."
              : `RabbitMQ không trả lời (broker đang ngừng?). Academic vẫn nhận đăng ký vào outbox và gửi bù khi broker chạy lại. Chi tiết: ${queuesError}`}
          </p>
        )}

        <section className="stage">
          <div className="stage-producer">
            <RegistrationPortal api={API} scenario={scenario} catalog={catalog} />
          </div>
          <div className="stage-diagram">
            <div className="stage-head">
              <h2>{s.lead}</h2>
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
                  <i className="g g-ready" />
                  ô chờ
                </span>
                <span>
                  <i className="g g-unacked" />
                  ô đang xử lý
                </span>
              </span>
              <span className="muted">Mỗi hình chạy là một thông điệp thật (một dòng nhật ký); số trong hàng đợi đọc từ RabbitMQ mỗi giây.</span>
            </div>
          </div>
        </section>

        <Narration records={records} scenario={scenario} queues={queueMap} outboxPending={outboxPending} catalog={catalog} />

        <dl className="ticker">
          <Stat label="đã gửi" hint="Số sự kiện Academic đã gửi lên RabbitMQ (published)" value={k.published} />
          <Stat
            label={scenario === "work" ? "đã xử lý xong" : "bản sao đã xử lý"}
            hint="Bên nhận xử lý xong và báo cho RabbitMQ (ack)"
            value={k.processed}
          />
          <Stat label="chờ trong hàng đợi" hint="Ready: thông điệp chưa giao cho bên nhận nào" value={k.ready} />
          <Stat label="đang xử lý dở" hint="Unacked: đã giao, bên nhận chưa báo xong" value={k.unacked} />
          <Stat
            label="được giao lại"
            hint="Bên nhận trước dừng khi chưa báo xong, RabbitMQ giao cho bên khác (redelivered)"
            value={k.redelivered}
            warn={k.redelivered > 0}
          />
          {scenario === "work" ? (
            <Stat
              label="trùng bị chặn"
              hint="Nhận lại thông điệp đã xử lý; Finance nhận ra theo mã sự kiện, không lập hóa đơn lần hai"
              value={k.duplicates}
            />
          ) : (
            <Stat
              label="bên nhận đang bật"
              hint="Số hàng đợi *.events đang có bên nhận kết nối"
              value={`${online}/${subQueues.length}`}
              warn={online < subQueues.length}
            />
          )}
          <Stat
            label="chờ gửi bù (outbox)"
            hint="Đăng ký Academic đã lưu nhưng chưa gửi được lên RabbitMQ"
            value={outboxPending < 0 ? "–" : outboxPending}
            warn={outboxPending > 0}
          />
        </dl>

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

        <div className="section-head">
          <h2>Phía nhận</h2>
          <p>Mỗi ứng dụng dựng lại dữ liệu từ nhật ký của chính nó – không đọc CSDL của nhau.</p>
        </div>
        <div className={scenario === "work" ? "apps" : "apps pubsub"}>
          <FinanceApp records={records} scenario={scenario} catalog={catalog} />
          {scenario === "pubsub" && (
            <>
              <NotificationApp records={records} catalog={catalog} queue={queueMap.get("notification.events")} />
              <AnalyticsApp records={records} catalog={catalog} />
              <CampusMap records={records} />
            </>
          )}
        </div>

        <div className="section-head">
          <h2>Phụ lục: bằng chứng</h2>
          <div className="segmented" role="tablist" aria-label="Chọn bằng chứng">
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
        {tab === "check" && (scenario === "work" ? <WorkBoard records={records} /> : <PubSubBoard records={records} />)}
        {tab === "topology" && <Topology bindings={bindings} queues={queueMap} />}
        {tab === "log" && <EventFeed records={records} />}
      </main>

      <footer className="foot">
        Dữ liệu giả lập. Trình duyệt không kết nối RabbitMQ: mọi dữ liệu đi qua Dashboard API (Go, chỉ đọc), vốn đọc nhật ký
        logs/*.jsonl và RabbitMQ Management API. Đối chiếu cùng quy tắc với công cụ cmd/verify.
      </footer>
    </>
  );
}

function Stat({ label, hint, value, warn }: { label: string; hint?: string; value: number | string; warn?: boolean }) {
  return (
    <div className={warn ? "warn" : undefined} title={hint}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
