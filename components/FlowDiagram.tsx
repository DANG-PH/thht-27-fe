"use client";

// Sơ đồ luồng thông điệp theo thời gian thực: mỗi bản ghi MỚI trong nhật ký sinh ra một "gói tin"
// chạy trên đường tương ứng (Academic → broker, broker → consumer, queue → dead-letter).
// Trang chỉ dùng đen trắng, nên loại gói tin phân biệt bằng HÌNH: ● đăng ký, ○ hủy, ■ giao lại, ✕ bị từ chối.
// Số liệu trên các ô lấy từ nhật ký (đã xử lý) và từ RabbitMQ Management API (chờ / đang xử lý / kết nối).

import { useEffect, useMemo, useRef, useState } from "react";
import { type Scenario, seqOf } from "@/lib/derive";
import type { BindingInfo, DiagramTotals, EvRecord, QueueInfo } from "@/lib/types";

type Pt = readonly [number, number];
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const L = (b: Box): Pt => [b.x, b.y + b.h / 2];
const R = (b: Box): Pt => [b.x + b.w, b.y + b.h / 2];
const T = (b: Box): Pt => [b.x + b.w / 2, b.y];
const B = (b: Box): Pt => [b.x + b.w / 2, b.y + b.h];
const line = (a: Pt, b: Pt) => `M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`;
const curve = (a: Pt, b: Pt) => {
  const dx = (b[0] - a[0]) / 2;
  return `M ${a[0]} ${a[1]} C ${a[0] + dx} ${a[1]}, ${b[0] - dx} ${b[1]}, ${b[0]} ${b[1]}`;
};

const DEFAULT_WORKERS = ["W1", "W2", "W3"];
const DEFAULT_SUBS = ["finance", "notification", "analytics"];
export const SUB_LABEL: Record<string, string> = {
  finance: "Finance",
  notification: "Notification",
  analytics: "Analytics",
  audit: "Enrollment Audit",
};
const SUB_ROLE: Record<string, string> = {
  finance: "hóa đơn học phí",
  notification: "hộp thư sinh viên",
  analytics: "thống kê",
  audit: "hệ thống ghi đăng ký mới",
};

type PacketKind = "enrolled" | "dropped" | "again" | "reject";
interface Packet {
  id: number;
  path: string;
  kind: PacketKind;
}

interface Layout {
  W: number;
  H: number;
  academic: Box;
  broker: Box; // queue finance.work hoặc exchange academic.events
  dlq: Box;
  consumers: { name: string; queue?: Box; box: Box }[];
  zone: Box; // khung bao phần nằm trong RabbitMQ
}

// Hàng trên cùng dành cho nhãn 3 cột: Bên gửi · RabbitMQ · Bên nhận.
const HEAD = 34;
const down = (b: Box): Box => ({ ...b, y: b.y + HEAD });
function withHead(l: Omit<Layout, "zone">, zoneX: number, zoneW: number): Layout {
  return {
    ...l,
    H: l.H + HEAD,
    academic: down(l.academic),
    broker: down(l.broker),
    dlq: down(l.dlq),
    consumers: l.consumers.map((c) => ({ ...c, box: down(c.box), queue: c.queue && down(c.queue) })),
    zone: { x: zoneX, y: HEAD - 8, w: zoneW, h: l.H + 2 },
  };
}

function layoutWork(workers: string[]): Layout {
  const rowH = 100;
  const H = Math.max(360, workers.length * rowH + 40);
  const mid = H / 2 - 20;
  return withHead(
    {
      W: 1000,
      H,
      academic: { x: 20, y: mid - 54, w: 200, h: 108 },
      broker: { x: 320, y: mid - 68, w: 270, h: 136 },
      dlq: { x: 340, y: H - 70, w: 230, h: 54 },
      consumers: workers.map((name, i) => ({
        name,
        box: { x: 756, y: 20 + i * rowH + (H - 40 - workers.length * rowH) / 2, w: 224, h: 84 },
      })),
    },
    296,
    318,
  );
}

function layoutPubSub(subs: string[]): Layout {
  const rowH = 100;
  const H = Math.max(440, subs.length * rowH + 110);
  const top = 16;
  const mid = top + (subs.length * rowH) / 2 - 8;
  return withHead(
    {
      W: 1000,
      H,
      academic: { x: 20, y: mid - 54, w: 186, h: 108 },
      broker: { x: 246, y: mid - 50, w: 176, h: 100 },
      dlq: { x: 236, y: H - 68, w: 196, h: 52 },
      consumers: subs.map((name, i) => ({
        name,
        queue: { x: 458, y: top + i * rowH, w: 284, h: 86 },
        box: { x: 768, y: top + i * rowH, w: 212, h: 86 },
      })),
    },
    226,
    528,
  );
}

function kindOf(r: EvRecord): PacketKind {
  return r.event_type === "student.dropped" ? "dropped" : "enrolled";
}

/** Đường đi của gói tin cho một bản ghi, hoặc null nếu bản ghi không cần vẽ. */
function pathFor(r: EvRecord, scenario: Scenario, lay: Layout): { path: string; kind: PacketKind } | null {
  if (r.scenario !== scenario) return null;
  if (r.service === "academic") {
    if (r.status !== "published") return null;
    return { path: line(R(lay.academic), L(lay.broker)), kind: r.note === "malformed" ? "reject" : kindOf(r) };
  }
  const key = scenario === "work" ? r.instance : r.service;
  const c = lay.consumers.find((x) => x.name === key);
  if (!c) return null;
  if (r.status === "received") {
    const kind = r.redelivered ? "again" : kindOf(r);
    if (scenario === "work") return { path: curve(R(lay.broker), L(c.box)), kind };
    const q = c.queue!;
    return { path: `${curve(R(lay.broker), L(q))} L ${R(q)[0]} ${R(q)[1]} L ${L(c.box)[0]} ${L(c.box)[1]}`, kind };
  }
  if (r.status === "rejected" || r.status === "dead-lettered") {
    const from = scenario === "work" ? B(lay.broker) : L(c.queue!);
    return { path: line(from, T(lay.dlq)), kind: "reject" };
  }
  return null;
}

let packetSeq = 0;

export function FlowDiagram({
  scenario,
  records,
  version,
  queues,
  bindings,
  outboxPending,
  totals,
}: {
  scenario: Scenario;
  records: EvRecord[];
  version: number;
  queues: Map<string, QueueInfo>;
  bindings: BindingInfo[];
  outboxPending: number;
  totals: DiagramTotals | null;
}) {
  // Các consumer có trên sơ đồ: mặc định + những cái đã xuất hiện trong nhật ký.
  const names = useMemo(() => {
    const seen = new Set(scenario === "work" ? DEFAULT_WORKERS : DEFAULT_SUBS);
    for (const r of records) {
      if (r.scenario !== scenario || (r.service === "academic" || r.service === "game")) continue;
      if (scenario === "work" && r.service === "finance-worker") seen.add(r.instance);
      if (scenario === "pubsub") seen.add(r.service);
    }
    const order = scenario === "work" ? DEFAULT_WORKERS : DEFAULT_SUBS;
    return [...seen].sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
    });
  }, [records, scenario]);
  const lay = useMemo(() => (scenario === "work" ? layoutWork(names) : layoutPubSub(names)), [scenario, names]);

  // ---- Số liệu hiển thị trên các ô ----
  const stats = useMemo(() => {
    const last = new Map<string, EvRecord>();
    const doneBy = new Map<string, string>(); // event_id → consumer đã xử lý xong (kịch bản i)
    for (const r of records) {
      if (r.scenario !== scenario) continue;
      if (r.service === "academic") continue;
      const key = scenario === "work" ? r.instance : r.service;
      last.set(key, r);
      if (r.status === "processed" || r.status === "duplicate") doneBy.set(r.event_id, key);
    }
    return { published: totals?.published, done: new Map(Object.entries(totals?.processed ?? {})), dups: new Map(Object.entries(totals?.duplicates ?? {})), last, doneBy };
  }, [records, scenario, totals]);

  // ---- Gói tin: chỉ cho bản ghi mới tới sau khi đã có lịch sử ----
  const [packets, setPackets] = useState<Packet[]>([]);
  const recordKey=(r:EvRecord)=>`${r.ts}|${r.service}|${r.instance}|${r.event_id}|${r.status}`;
  const seen = useRef<{ key: string; last?: string }>({ key: "" });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    const key = `${version}-${scenario}`;
    if (seen.current.key !== key) {
      seen.current = { key, last: records.length ? recordKey(records[records.length - 1]) : undefined };
      setPackets([]);
      return;
    }
    const idx = seen.current.last ? records.findIndex(r=>recordKey(r)===seen.current.last) : -1;
    const fresh = records.slice(idx + 1).slice(-48);
    seen.current.last = records.length ? recordKey(records[records.length - 1]) : undefined;
    fresh.forEach((r, i) => {
      const p = pathFor(r, scenario, lay);
      if (!p) return;
      const packet: Packet = { id: ++packetSeq, ...p };
      // Rải các gói tin cách nhau một chút để nhìn ra từng thông điệp.
      timers.current.push(setTimeout(() => setPackets((ps) => [...ps, packet].slice(-90)), i * 70));
      timers.current.push(setTimeout(() => setPackets((ps) => ps.filter((x) => x.id !== packet.id)), i * 70 + 1150));
    });
  }, [records, version, scenario, lay]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const brokerQueue = queues.get("finance.work");
  const dlq = queues.get("academic.dead-letter");
  const keysOf = (queue: string) => bindings.filter((b) => b.queue === queue).map((b) => b.key);

  return (
    <div className="flow-canvas">
      <svg className="flow" viewBox={`0 0 ${lay.W} ${lay.H}`} role="img" aria-label="Sơ đồ luồng thông điệp">
        <defs>
          <pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" className="grid-dot" />
          </pattern>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M 0 0 L 10 5 L 0 10 z" className="arrow-head" />
          </marker>

        </defs>
        <rect width={lay.W} height={lay.H} fill="url(#dots)" />

        {/* ---- Ba cột: Bên gửi · RabbitMQ · Bên nhận; khung bao phần nằm trong RabbitMQ ---- */}
        <rect x={lay.zone.x} y={lay.zone.y} width={lay.zone.w} height={lay.zone.h} rx={12} className="mq-zone">
          <title>Phần nằm trong RabbitMQ: hàng đợi, exchange và hàng đợi lỗi. Các ứng dụng ở hai bên chỉ nói chuyện với RabbitMQ.</title>
        </rect>
        <text x={lay.academic.x + lay.academic.w / 2} y={18} textAnchor="middle" className="col-head">
          1 · Bên gửi
        </text>
        <text x={lay.zone.x + lay.zone.w / 2} y={18} textAnchor="middle" className="col-head">
          2 · RabbitMQ (trung gian)
        </text>
        {lay.consumers[0] && (
          <text x={lay.consumers[0].box.x + lay.consumers[0].box.w / 2} y={18} textAnchor="middle" className="col-head">
            3 · Bên nhận
          </text>
        )}

        {/* ---- Đường nối ---- */}
        <path d={line(R(lay.academic), L(lay.broker))} className="edge" markerEnd="url(#arrow)" />
        {lay.consumers.map((c) =>
          scenario === "work" ? (
            <path key={c.name} d={curve(R(lay.broker), L(c.box))} className="edge" markerEnd="url(#arrow)" />
          ) : (
            <g key={c.name}>
              <path d={curve(R(lay.broker), L(c.queue!))} className="edge" markerEnd="url(#arrow)" />
              <path d={line(R(c.queue!), L(c.box))} className="edge" markerEnd="url(#arrow)" />
            </g>
          ),
        )}
        {scenario === "work" ? (
          <path d={line(B(lay.broker), T(lay.dlq))} className="edge edge-dlq" />
        ) : (
          <path d={`M ${lay.dlq.x + lay.dlq.w / 2} ${lay.dlq.y} L ${lay.dlq.x + lay.dlq.w / 2} ${lay.broker.y + lay.broker.h + 26}`} className="edge edge-dlq" />
        )}

        {/* ---- Academic ---- */}
        <NodeBox box={lay.academic} kind="producer" title="Academic" tag="bên gửi"
          state={outboxPending > 0 ? "busy" : undefined} warn={outboxPending > 0}
          sub={outboxPending > 0 ? `outbox: ${outboxPending} chờ gửi bù` : "nơi sinh viên đăng ký"}>
          <tspan key={stats.published} className="node-big value-update">{stats.published ?? "–"}</tspan>
          <tspan className="node-dim"> đã gửi (tổng)</tspan>
        </NodeBox>

        {/* ---- Broker ---- */}
        {scenario === "work" ? (
          <QueueBox box={lay.broker} name="finance.work" sub={`hàng đợi chung của ${names.length} worker`} q={brokerQueue} big />
        ) : (
          <ExchangeShape box={lay.broker} />
        )}

        {/* ---- Consumers ---- */}
        {lay.consumers.map((c) => {
          const lastRec = stats.last.get(c.name);
          const holding = lastRec?.status === "received" ? lastRec.event_id : undefined;
          // Sự kiện tiến trình này đang giữ đã được consumer KHÁC xử lý xong → tiến trình này đã chết trước khi ack.
          const takenBy = holding ? stats.doneBy.get(holding) : undefined;
          const lost = takenBy !== undefined && takenBy !== c.name;
          const busy = holding !== undefined && !lost;
          const dupN = stats.dups.get(c.name) ?? 0;
          if (scenario === "work") {
            const seq = holding ? seqOf(holding) : "";
            return (
              <NodeBox key={c.name} box={c.box} kind="consumer" title={`Worker ${c.name}`}
                tag={lost ? "chưa ack" : busy ? "đang làm" : "bên nhận"} warn={lost || busy}
                sub={lost ? `#${seq} đã chuyển cho ${takenBy}` : busy ? `đang làm #${seq}, chưa báo xong` : "lập hóa đơn học phí"}
                state={lost ? "off" : busy ? "busy" : undefined}>
                <tspan key={stats.done.get(c.name)} className="node-big value-update">{stats.done.get(c.name) ?? (totals ? 0 : "–")}</tspan>
                <tspan className="node-dim"> đã xử lý (tổng)</tspan>
                {dupN > 0 && <tspan className="node-dup">{`  ≡ ${dupN} trùng bị chặn`}</tspan>}
              </NodeBox>
            );
          }
          const queueName = [...records].reverse().find(r=>r.service===c.name&&r.status==="subscribed")?.queue ?? `${c.name}.events`;
          const q = queues.get(queueName);
          const off = q ? q.consumers === 0 : false;
          return (
            <g key={c.name}>
              <QueueBox box={c.queue!} name={queueName} q={q} keys={keysOf(queueName)} />
              <NodeBox box={c.box} kind="consumer" title={SUB_LABEL[c.name] ?? c.name}
                tag={off ? "đang tắt" : "bên nhận"} warn={off} sub={SUB_ROLE[c.name] ?? c.name}
                state={off ? "off" : busy ? "busy" : undefined}>
                <tspan key={stats.done.get(c.name)} className="node-big value-update">{stats.done.get(c.name) ?? (totals ? 0 : "–")}</tspan>
                <tspan className="node-dim"> đã xử lý (tổng)</tspan>
              </NodeBox>
            </g>
          );
        })}

        {/* ---- Dead-letter ---- */}
        <NodeBox box={lay.dlq} kind="dlq" title="academic.dead-letter" compact>
          <tspan className="node-dim">hộp lỗi · đang giữ: </tspan>
          <tspan className="node-strong">{dlq?.messages_ready ?? "–"}</tspan>
        </NodeBox>

        {/* ---- Gói tin đang chạy ---- */}
        {packets.map((p) => (
          <g key={p.id} className={`packet packet-${p.kind}`}>
            <PacketShape kind={p.kind} />
            <animateMotion
              dur="0.95s"
              fill="freeze"
              path={p.path}
              begin="indefinite"
              ref={(el) => {
                // Bắt đầu chạy đúng lúc gói tin xuất hiện (một lần duy nhất).
                if (el && !el.dataset.started) {
                  el.dataset.started = "1";
                  (el as unknown as SVGAnimationElement).beginElement();
                }
              }}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

/** Hình của gói tin, tâm ở (0, 0): ● đăng ký, ○ hủy, ■ giao lại, ✕ bị từ chối. */
function PacketShape({ kind }: { kind: PacketKind }) {
  switch (kind) {
    case "dropped":
      return <circle r={5} className="pk-hollow" />;
    case "again":
      return <rect x={-5} y={-5} width={10} height={10} className="pk-fill" />;
    case "reject":
      return <path d="M -5 -5 L 5 5 M 5 -5 L -5 5" className="pk-x" />;
    default:
      return <circle r={5} className="pk-fill" />;
  }
}

function NodeBox({
  box,
  kind,
  title,
  tag,
  sub,
  state,
  warn,
  compact,
  children,
}: {
  box: Box;
  kind: "producer" | "consumer" | "dlq";
  title: string;
  tag?: string;
  warn?: boolean;
  sub?: string;
  state?: "busy" | "off";
  compact?: boolean;
  children?: React.ReactNode;
}) {
  const ty = compact ? 21 : 26;
  return (
    <g transform={`translate(${box.x} ${box.y})`} className={`node node-${kind}${state ? ` is-${state}` : ""}`}>
      <rect width={box.w} height={box.h} rx={8} className="node-bg" />
      <rect x={14} y={ty - 9} width={8} height={8} rx={2} className={`marker-${kind}`} />
      <text x={30} y={ty} className={compact ? "node-title mono-title" : "node-title"}>
        {title}
      </text>
      {tag && (
        <text x={box.w - 12} y={ty - 1} textAnchor="end" className={warn ? "node-tag warn" : "node-tag"}>
          {tag}
        </text>
      )}
      {sub && (
        <text x={14} y={46} className="node-sub">
          {sub}
        </text>
      )}
      <text x={14} y={compact ? 40 : box.h - 13} className="node-line">
        {children}
      </text>
    </g>
  );
}

/** Ô queue: số Ready (ô đặc) và Unacked (ô viền) vẽ thành các khe như một hàng đợi; kèm binding key. */
function QueueBox({
  box,
  name,
  sub,
  q,
  big,
  keys,
}: {
  box: Box;
  name: string;
  sub?: string;
  q?: QueueInfo;
  big?: boolean;
  keys?: string[];
}) {
  const ready = q?.messages_ready ?? 0;
  const unacked = q?.messages_unacknowledged ?? 0;
  const slots = big ? 12 : 10;
  const slotW = (box.w - 28 - (slots - 1) * 4) / slots;
  const cells = Array.from({ length: slots }, (_, i) => (i < unacked ? "unacked" : i < unacked + ready ? "ready" : "empty"));
  const label = keys && keys.length > 0 ? keys.join(" | ") : undefined;
  const pillW = label ? Math.min(150, label.length * 6.6 + 18) : 0;
  return (
    <g transform={`translate(${box.x} ${box.y})`} className="node node-broker">
      <title>{`Hàng đợi ${name}: “chờ” = thông điệp chưa giao cho ai (Ready); “đang xử lý” = đã giao, bên nhận chưa báo xong (Unacked); “kết nối” = số tiến trình đang đọc hàng đợi (Consumer).`}</title>
      <rect width={box.w} height={box.h} rx={8} className="node-bg" />
      <rect x={14} y={(big ? 26 : 23) - 9} width={8} height={8} rx={2} className="marker-broker" />
      <text x={30} y={big ? 26 : 23} className="node-title mono-title">
        {name}
      </text>
      {big && (
        <text x={box.w - 12} y={25} textAnchor="end" className="node-tag">
          hàng đợi
        </text>
      )}
      {label && (
        <g transform={`translate(${box.w - 10 - pillW} 10)`}>
          <title>{`binding: ${label} – queue này nhận các routing key khớp mẫu`}</title>
          <rect width={pillW} height={19} rx={4} className="binding-pill" />
          <text x={pillW / 2} y={13.5} textAnchor="middle" className="binding-text">
            {label}
          </text>
        </g>
      )}
      {sub && (
        <text x={14} y={46} className="node-sub">
          {sub}
        </text>
      )}
      {cells.map((c, i) => (
        <rect key={i} x={14 + i * (slotW + 4)} y={big ? 62 : 38} width={slotW} height={big ? 22 : 13} rx={2} className={`slot slot-${c}`} />
      ))}
      <text x={14} y={box.h - (big ? 16 : 13)} className="node-line">
        <tspan className="node-dim">chờ </tspan>
        <tspan className="node-strong">{q ? ready : "–"}</tspan>
        <tspan className="node-dim"> · đang xử lý </tspan>
        <tspan className="node-strong">{q ? unacked : "–"}</tspan>
        <tspan className="node-dim"> · kết nối </tspan>
        <tspan className={q && q.consumers === 0 ? "node-warn" : "node-strong"}>{q?.consumers ?? "–"}</tspan>
      </text>
    </g>
  );
}

function ExchangeShape({ box }: { box: Box }) {
  const { x, y, w, h } = box;
  const k = 24;
  const pts = `${x + k},${y} ${x + w - k},${y} ${x + w},${y + h / 2} ${x + w - k},${y + h} ${x + k},${y + h} ${x},${y + h / 2}`;
  return (
    <g className="node node-broker node-exchange">
      <polygon points={pts} className="node-bg" />
      <title>Exchange kiểu topic: nhận sự kiện từ Academic rồi chép một bản sao vào mọi hàng đợi có đăng ký (binding) khớp loại sự kiện.</title>
      <text x={x + w / 2} y={y + h / 2 - 8} textAnchor="middle" className="node-tag">
        bộ phân phối
      </text>
      <text x={x + w / 2} y={y + h / 2 + 14} textAnchor="middle" className="node-title mono-title">
        academic.events
      </text>
      <text x={x + w / 2} y={y + h + 20} textAnchor="middle" className="node-sub">
        chép theo binding
      </text>
    </g>
  );
}
