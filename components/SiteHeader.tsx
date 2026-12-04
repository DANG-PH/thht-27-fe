"use client";

// Thanh đầu trang dùng chung: tên đề tài, 4 trang, trạng thái kết nối, chế độ trình chiếu, link mã nguồn / báo cáo.
// Trang 2 và 3 là hai cách chuyển tin mà đề yêu cầu, đặt tên đúng như trong đề.

import Link from "next/link";
import { MotionControl } from "./MotionControl";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CONN_TEXT, REPO } from "@/lib/scenarios";
import type { ConnState } from "@/lib/types";

const PAGES: [string, string][] = [
  ["/", "Giới thiệu"],
  ["/message-queue", "Message Queue"],
  ["/pub-sub", "Publish/Subscribe"],
  ["/bang-chung", "Bằng chứng"],
];

export function SiteHeader({ conn }: { conn?: ConnState }) {
  const pathname = usePathname();
  const [present, setPresent] = useState(false);
  useEffect(() => {
    try {
      setPresent(window.localStorage.getItem("present") === "1");
    } catch {
      // trình duyệt chặn lưu trữ: dùng mặc định
    }
  }, []);
  // Chế độ trình chiếu: phóng to cả trang để đọc được trên máy chiếu.
  useEffect(() => {
    document.documentElement.classList.toggle("present", present);
    try {
      window.localStorage.setItem("present", present ? "1" : "0");
    } catch {
      // bỏ qua
    }
  }, [present]);

  return (
    <header className="site-head">
      <div className="mh-top">
        <Link href="/" className="brand">
          <b>Đăng ký học phần qua RabbitMQ</b>
          <span>Nhập môn Tích hợp hệ thống · Chủ đề 07</span>
        </Link>
        <nav className="mh-nav" aria-label="Liên kết">
          <MotionControl />
          {conn && (
            <span className={`live live-${conn}`}>
              <i />
              {CONN_TEXT[conn]}
            </span>
          )}
          <button
            type="button"
            aria-pressed={present}
            title="Bố cục và chữ phù hợp khi trình chiếu"
            onClick={() => setPresent((p) => !p)}
          >
            trình chiếu
          </button>
          <a href={REPO} target="_blank" rel="noreferrer">
            mã nguồn
          </a>
          <a
            href={`${REPO}/blob/main/docs/bao-cao.md`}
            target="_blank"
            rel="noreferrer"
          >
            báo cáo
          </a>
        </nav>
      </div>
      <nav className="pages" aria-label="Các trang">
        {PAGES.map(([href, label], i) => (
          <Link
            key={href}
            href={href==="/bang-chung" && pathname==="/pub-sub"?"/bang-chung#ii":href==="/bang-chung"&&pathname==="/message-queue"?"/bang-chung#i":href}
            className={pathname === href ? "on" : undefined}
            aria-current={pathname === href ? "page" : undefined}
          >
            <span className="pages-no">{i + 1}</span>
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function SiteFoot() {
  return (
    <footer className="foot">
      <span>Tên sinh viên là ba thành viên nhóm; mã SV, đăng ký và học phí dùng cho demo.</span>
      <span>
        Các phần mềm chạy thật trên máy chủ và gửi tin cho nhau qua RabbitMQ; trang này chỉ hiển thị lại
        nhật ký của chúng.
      </span>
      <nav className="foot-links" aria-label="Tài liệu dự án">
        <a href={REPO} target="_blank" rel="noreferrer">Mã nguồn</a>
        <a href={`${REPO}/blob/main/docs/bao-cao.pdf`} target="_blank" rel="noreferrer">Báo cáo PDF</a>
      </nav>
    </footer>
  );
}
