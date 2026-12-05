// Dữ liệu dùng chung cho các trang: địa chỉ API, mô tả hai kịch bản, các tab bằng chứng.

import type { Scenario } from "./derive";

export const API = process.env.NEXT_PUBLIC_API_URL ?? "";
export const REPO = "https://github.com/DANG-PH/thht-27";

export const CONN_TEXT = {
  connecting: "đang kết nối máy chủ",
  open: "đã kết nối máy chủ",
  error: "mất kết nối, đang thử lại",
} as const;

export const SCENARIOS: Record<
  Scenario,
  {
    path: string;
    kicker: string;
    name: string;
    lead: string;
    resultsTitle: string;
    resultsLead: string;
  }
> = {
  work: {
    path: "/message-queue",
    kicker: "Cách (i) · chia việc",
    name: "Message Queue",
    lead: "Ba tiến trình xử lý (worker) chia nhau một hàng đợi. Bấm Gửi 12 lượt để xem chúng chia việc và lập hóa đơn.",
    resultsTitle: "Hóa đơn của lần gửi đang chọn",
    resultsLead: "Mỗi lượt đăng ký thành một hóa đơn. Cột Worker cho biết worker nào đã lấy tin đó.",
  },
  pubsub: {
    path: "/pub-sub",
    kicker: "Cách (ii) · gửi bản sao",
    name: "Publish/Subscribe",
    lead: "Một sự kiện được gửi tới nhiều ứng dụng. Gửi lô mẫu, rồi thử hủy một học phần: Nhật ký đăng ký mới sẽ không nhận tin hủy.",
    resultsTitle: "Các ứng dụng xử lý lần gửi này ra sao?",
    resultsLead: "Finance, Notification và Analytics nhận bản sao theo đăng ký. Nhật ký đăng ký mới xuất hiện sau khi subscriber mới tham gia.",
  },
};

// Các tab của trang Bằng chứng.
export type Tab = "tests" | "check" | "topology" | "dlq" | "log";
export const TABS: [Tab, string][] = [
  ["tests", "Bộ kiểm thử"],
  ["check", "Kết quả lần gửi"],
  ["topology", "Cấu hình RabbitMQ"],
  ["dlq", "Hộp lỗi"],
  ["log", "Nhật ký"],
];
