"use client";

// Thanh đầu trang dùng chung: tên đề tài, 4 trang, trạng thái kết nối, chế độ trình chiếu, link mã nguồn / báo cáo.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CONN_TEXT, REPO } from "@/lib/scenarios";
import type { ConnState } from "@/lib/types";

const PAGES: [string, string][] = [
  ["/", "Giới thiệu"],
  ["/demo", "Thử demo"],
  ["/ung-dung", "Ứng dụng nhận"],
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
          Nhập môn Tích hợp hệ thống · Chủ đề 07
        </Link>
        <nav className="mh-nav" aria-label="Liên kết">
          {conn && (
            <span className={`live live-${conn}`}>
              <i />
              {CONN_TEXT[conn]}
            </span>
          )}
          <button
            type="button"
            aria-pressed={present}
            title="Phóng to cả trang 125% cho máy chiếu"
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
            href={href}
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
      Sinh viên và học phần là dữ liệu giả lập. Trình duyệt không kết nối
      RabbitMQ: trang lấy dữ liệu từ Dashboard API (Go, chỉ đọc nhật ký
      logs/*.jsonl và RabbitMQ Management API). Bảng đối chiếu dùng cùng quy tắc
      với công cụ cmd/verify.
    </footer>
  );
}
