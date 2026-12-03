import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Bản build tự chứa (server.js + node_modules tối thiểu): chép sang VPS là chạy, không cần npm install ở đó.
  output: "standalone",
  // Tắt nén: nén gzip làm luồng Server-Sent Events bị dồn lại, trình duyệt nhận chậm.
  compress: false,
  // Đường dẫn cũ (trước khi chia trang theo hai cách chuyển tin) vẫn mở được: báo cáo, slide cũ có thể còn ghi.
  // Phần #ii sau địa chỉ được trình duyệt giữ lại; trang Message Queue tự chuyển sang /pub-sub nếu gặp #ii.
  async redirects() {
    return [
      { source: "/demo", destination: "/message-queue", permanent: false },
      { source: "/ung-dung", destination: "/message-queue", permanent: false },
    ];
  },
};

export default nextConfig;
