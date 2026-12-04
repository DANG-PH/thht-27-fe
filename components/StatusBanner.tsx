"use client";
import type { ConnState } from "@/lib/types";
export function StatusBanner({ conn, queuesError }: {
    conn: ConnState;
    queuesError?: string;
}) {
    if (!queuesError && conn !== "error")
        return null;
    return <div className="banner bad stage-banner" role="status"><b>{conn === "error" ? "Đang kết nối lại dữ liệu trực tiếp." : "Chưa lấy được số liệu quản trị RabbitMQ."}</b><p>Không dùng dữ liệu thiếu để kết luận hệ thống đã dừng hay queue đang trống. Kết quả lưu trong CSDL được đối chiếu riêng theo từng lần gửi.</p><details><summary>Chi tiết cho người trình bày</summary><p>{queuesError ?? "Kiểm tra Dashboard API, kết nối mạng và tiến trình đọc nhật ký."}</p></details></div>;
}
