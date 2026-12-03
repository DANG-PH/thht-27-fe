// Dữ liệu dùng chung cho các trang: địa chỉ API, mô tả hai kịch bản, các tab bằng chứng.

import type { Scenario } from "./derive";

export const API = process.env.NEXT_PUBLIC_API_URL ?? "";
export const REPO = "https://github.com/DANG-PH/thht-27";

export const CONN_TEXT = {
  connecting: "đang kết nối",
  open: "trực tiếp",
  error: "mất kết nối, đang thử lại",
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
    no: string;
    name: string;
    rule: string;
    lead: string;
    observe: string[];
    faults: Fault[];
  }
> = {
  work: {
    no: "(i)",
    name: "Message Queue",
    rule: "một hộp thư chung, 3 worker chia nhau xử lý",
    lead: "Academic gửi vào hàng đợi finance.work. Ba Finance Worker cùng đọc hàng đợi này và lập hóa đơn.",
    observe: [
      "Mỗi thông điệp từ finance.work chỉ đi tới một worker. Cột “Lập bởi” trong bảng hóa đơn ghi worker đã xử lý.",
      "Prefetch = 1: worker chỉ nhận thông điệp mới sau khi xử lý xong thông điệp trước, nên “đang xử lý dở” tối đa là 3.",
      "Worker dừng khi chưa ack thì thông điệp quay lại hàng đợi và được giao cho worker khác (hình ■). Nếu hóa đơn đã được lập, Finance nhận ra mã sự kiện và không lập lần hai.",
    ],
    faults: [
      {
        title: "Worker chết khi đang xử lý",
        how: "Bấm “Gửi 12 lượt” rồi tắt W1 ngay. Thông điệp W1 đang xử lý được giao cho worker khác, số “được giao lại” tăng.",
        vps: "pm2 sendSignal SIGKILL thht27-W1",
        local: "scripts/stop.sh -9 W1",
      },
      {
        title: "Chưa có worker nào",
        how: "Tắt cả ba worker rồi gửi: số “chờ” của finance.work tăng. Bật lại: worker xử lý hết các thông điệp đang chờ.",
        vps: "pm2 stop thht27-W1 thht27-W2 thht27-W3",
        local: "scripts/stop.sh W1 W2 W3",
      },
      {
        title: "RabbitMQ ngừng hẳn",
        how: "Dừng RabbitMQ rồi bấm Đăng ký: Academic vẫn lưu đăng ký vào outbox, số “chờ gửi bù” tăng. Bật lại: Academic gửi các thông điệp còn trong outbox, worker tự kết nối lại.",
        vps: "docker stop nmtht-rabbitmq · docker start nmtht-rabbitmq",
        local: "docker compose stop rabbitmq · docker compose start rabbitmq",
      },
      {
        title: "Thông điệp sai hợp đồng",
        how: "Bấm “Gửi thông điệp lỗi”: worker từ chối, thông điệp chuyển vào academic.dead-letter (hình ✕) và không được gửi lại.",
      },
    ],
  },
  pubsub: {
    no: "(ii)",
    name: "Publish/Subscribe",
    rule: "mỗi hệ thống đã đăng ký nhận một bản sao",
    lead: "Academic gửi lên exchange academic.events. Mỗi hệ thống có hàng đợi riêng và chỉ nhận loại sự kiện đã đăng ký (binding).",
    observe: [
      "Một sự kiện được chép vào hàng đợi của mọi hệ thống có binding khớp; mỗi hệ thống xử lý bản sao của mình.",
      "Bấm “Hủy”: sự kiện student.dropped (hình ○) tới Finance, Notification, Analytics, không tới Game vì Game chỉ đăng ký student.enrolled.",
      "Game được thêm sau mà không sửa code Academic: Academic chỉ gửi lên exchange, không giữ danh sách bên nhận.",
    ],
    faults: [
      {
        title: "Subscriber tạm tắt",
        how: "Tắt Notification rồi đăng ký vài lượt: ô Notification hiện “đang tắt”, số “chờ” của notification.events tăng. Bật lại: Notification xử lý hết.",
        vps: "pm2 stop thht27-notification",
        local: "scripts/stop.sh notification",
      },
      {
        title: "Lọc theo đăng ký",
        how: "Chọn sinh viên, bấm “Hủy” một học phần, rồi mở trang Bằng chứng → topology: chỉ hàng đợi có binding khớp student.dropped mới nhận.",
      },
      {
        title: "Thông điệp sai hợp đồng",
        how: "Bấm “Gửi thông điệp lỗi”: mỗi hệ thống từ chối bản sao của mình, academic.dead-letter tăng theo số hệ thống nhận.",
      },
    ],
  },
};

export type Tab = "check" | "topology" | "log";
export const TABS: [Tab, string][] = [
  ["check", "đối chiếu"],
  ["topology", "topology"],
  ["log", "nhật ký"],
];
