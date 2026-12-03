"use client";

// Dải 7 chỉ số của kịch bản đang chọn và băng báo lỗi kết nối – dùng ở trang Ứng dụng nhận.

import type { Kpis, Scenario } from "@/lib/derive";
import type { ConnState, QueueInfo } from "@/lib/types";

export function StatusBanner({
  conn,
  queuesError,
}: {
  conn: ConnState;
  queuesError?: string;
}) {
  if (!queuesError && conn !== "error") return null;
  return (
    <p className="banner bad stage-banner">
      {conn === "error"
        ? "Không nhận được dữ liệu từ Dashboard API. Trên VPS: pm2 ls, rồi pm2 restart thht27-dashboard."
        : `RabbitMQ không trả lời (broker đang ngừng?). Academic vẫn nhận đăng ký vào outbox và gửi bù khi broker chạy lại. Chi tiết: ${queuesError}`}
    </p>
  );
}

export function Ticker({
  k,
  scenario,
  queues,
  outboxPending,
}: {
  k: Kpis;
  scenario: Scenario;
  queues: QueueInfo[];
  outboxPending: number;
}) {
  const subQueues = queues.filter((q) => q.name.endsWith(".events"));
  const online = subQueues.filter((q) => q.consumers > 0).length;
  return (
    <dl className="ticker">
      <Stat
        label="đã gửi"
        hint="Số sự kiện Academic đã gửi lên RabbitMQ (published)"
        value={k.published}
      />
      <Stat
        label={scenario === "work" ? "đã xử lý xong" : "bản sao đã xử lý"}
        hint="Bên nhận xử lý xong và báo cho RabbitMQ (ack)"
        value={k.processed}
      />
      <Stat
        label="chờ trong hàng đợi"
        hint="Ready: thông điệp chưa giao cho bên nhận nào"
        value={k.ready}
      />
      <Stat
        label="đang xử lý dở"
        hint="Unacked: đã giao, bên nhận chưa báo xong"
        value={k.unacked}
      />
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
  );
}

function Stat({
  label,
  hint,
  value,
  warn,
}: {
  label: string;
  hint?: string;
  value: number | string;
  warn?: boolean;
}) {
  return (
    <div className={warn ? "warn" : undefined} title={hint}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
