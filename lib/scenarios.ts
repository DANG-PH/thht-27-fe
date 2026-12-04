// Dữ liệu dùng chung cho các trang: địa chỉ API, mô tả hai kịch bản, các tab bằng chứng.

import type { Scenario } from "./derive";

export const API = process.env.NEXT_PUBLIC_API_URL ?? "";
export const REPO = "https://github.com/DANG-PH/thht-27";

export const CONN_TEXT = {
  connecting: "đang kết nối Dashboard",
  open: "đã kết nối Dashboard",
  error: "mất kết nối Dashboard, đang thử lại",
} as const;

export interface Fault {
  title: string;
  how: string;
  vps?: string;
  local?: string;
}

export const SCENARIOS: Record<
  Scenario,
  {
    path: string;
    kicker: string;
    name: string;
    lead: string;
    resultsTitle: string;
    resultsLead: string;
    faults: Fault[];
  }
> = {
  work: {
    path: "/message-queue",
    kicker: "Cách (i) · chia việc",
    name: "Message Queue",
    lead: "Phòng đào tạo gửi tin vào một hàng đợi chung tên finance.work. Ba worker của phòng tài chính cùng lấy tin từ hàng đợi này; mỗi lần giao chỉ một worker nhận. Khi xử lý thành công, mỗi sự kiện tạo một hóa đơn; giao lại được chống trùng.",
    resultsTitle: "Hóa đơn của lần gửi đang chọn",
    resultsLead: "Mỗi lượt đăng ký thành một hóa đơn. Cột Worker cho biết worker nào đã lấy tin đó.",
    faults: [
      {
        title: "Worker chết khi đang xử lý",
        how: "Bấm “Gửi 12 lượt” rồi tắt W1 ngay. Tin W1 đang giữ quay lại hàng đợi và được giao cho worker khác (hình ■); hóa đơn vẫn đủ 12, không trùng.",
        vps: "pm2 sendSignal SIGKILL thht27-W1",
        local: "scripts/stop.sh -9 W1",
      },
      {
        title: "Chưa có worker nào",
        how: "Tắt cả ba worker rồi gửi: các ô của finance.work trên hình đầy dần. Bật lại: worker lấy hết tin đang chờ.",
        vps: "pm2 stop thht27-W1 thht27-W2 thht27-W3",
        local: "scripts/stop.sh W1 W2 W3",
      },
      {
        title: "RabbitMQ ngừng hẳn",
        how: "Dừng RabbitMQ rồi bấm Đăng ký: phòng đào tạo vẫn lưu đăng ký, ô Academic hiện “outbox: N chờ gửi bù”. Bật lại: tin được gửi bù, worker tự kết nối lại.",
        vps: "docker stop nmtht-rabbitmq · docker start nmtht-rabbitmq",
        local: "docker compose stop rabbitmq · docker compose start rabbitmq",
      },
      {
        title: "Tin sai định dạng",
        how: "Bấm “Gửi tin lỗi”: worker từ chối, tin chuyển vào hộp lỗi academic.dead-letter (hình ✕) và không được gửi lại.",
      },
    ],
  },
  pubsub: {
    path: "/pub-sub",
    kicker: "Cách (ii) · gửi bản sao",
    name: "Publish/Subscribe",
    lead: "Phòng đào tạo gửi tin lên RabbitMQ một lần. RabbitMQ chép tin vào hàng đợi riêng của từng hệ thống đã đăng ký nhận loại tin đó. Nhật ký đăng ký mới chỉ đăng ký tin “đăng ký” nên không nhận tin “hủy”.",
    resultsTitle: "Các ứng dụng xử lý lần gửi này ra sao?",
    resultsLead: "Finance, Notification và Analytics nhận bản sao theo đăng ký. Nhật ký đăng ký mới xuất hiện sau khi subscriber mới tham gia.",
    faults: [
      {
        title: "Một hệ thống tạm tắt",
        how: "Tắt Notification rồi đăng ký vài lượt: ô Notification hiện “đang tắt”, tin xếp hàng chờ trong notification.events. Bật lại: Notification nhận đủ, các hệ thống khác không bị ảnh hưởng.",
        vps: "pm2 stop thht27-notification",
        local: "scripts/stop.sh notification",
      },
      {
        title: "Mỗi hệ thống chỉ nhận loại tin đã đăng ký",
        how: "Bấm “Hủy” ở một học phần: tin hủy (hình ○) tới Finance, Notification, Analytics nhưng không tới Nhật ký đăng ký mới. Trang Bằng chứng → Cấu hình RabbitMQ cho thấy đăng ký của từng hàng đợi.",
      },
      {
        title: "Tin sai định dạng",
        how: "Bấm “Gửi tin lỗi”: mỗi hệ thống từ chối bản sao của mình, hộp lỗi academic.dead-letter tăng theo số hệ thống nhận.",
      },
    ],
  },
};

// Các tab của trang Bằng chứng.
export type Tab = "check" | "topology" | "dlq" | "log";
export const TABS: [Tab, string][] = [
  ["check", "Kiểm tra yêu cầu"],
  ["topology", "Cấu hình RabbitMQ"],
  ["dlq", "Hộp lỗi"],
  ["log", "Nhật ký"],
];
