"use client";

// Băng báo lỗi kết nối, hiện ngay dưới tiêu đề trang khi mất dữ liệu từ máy chủ hoặc RabbitMQ không trả lời.

import type { ConnState } from "@/lib/types";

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
