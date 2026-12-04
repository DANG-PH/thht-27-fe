"use client";

// Kịch bản đang chọn, dùng chung giữa các trang: đọc từ #i / #ii trên địa chỉ, nếu không có thì lấy lựa chọn lần trước.

import { useEffect, useState } from "react";
import type { Scenario } from "./derive";

export function useScenario(): [Scenario, (s: Scenario) => void] {
  const [scenario, setScenario] = useState<Scenario>("work");
  useEffect(() => {
    const h = window.location.hash;
    const query = new URLSearchParams(window.location.search).get("scenario");
    let s: Scenario | null =
      h === "#ii" ? "pubsub" : h === "#i" ? "work" : query==="pubsub"?"pubsub":query==="work"?"work":null;
    if (!s) {
      try {
        const v = window.localStorage.getItem("scenario");
        if (v === "work" || v === "pubsub") s = v;
      } catch {
        // trình duyệt chặn lưu trữ: dùng mặc định
      }
    }
    if (s) setScenario(s);
  }, []);
  const choose = (s: Scenario) => {
    setScenario(s);
    try {
      window.localStorage.setItem("scenario", s);
    } catch {
      // bỏ qua
    }
    const url=new URL(window.location.href);url.hash=s==="pubsub"?"ii":"i";
    if(url.searchParams.get("scenario")!==s) url.searchParams.delete("run");
    url.searchParams.set("scenario",s);
    window.history.replaceState(null,"",url);
  };
  return [scenario, choose];
}
