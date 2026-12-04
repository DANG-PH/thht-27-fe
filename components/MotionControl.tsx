"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/** Motion is optional; turning it off never stops messages, counters or polling. */
export function MotionControl() {
  const pathname = usePathname();
  const [preference, setPreference] = useState<boolean | null>(null);
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    try { const saved = localStorage.getItem("demo-motion"); if (saved === "on" || saved === "off") setPreference(saved === "on"); } catch {}
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  const enabled = preference ?? !reduced;

  useEffect(() => {
    const active = enabled;
    document.documentElement.classList.toggle("motion-off", !active);
    document.documentElement.classList.toggle("motion-on", active);
    const figures = [...document.querySelectorAll<SVGSVGElement>("svg.fig")];
    const visible = new Map(figures.map(svg => {
      const rect = svg.getBoundingClientRect();
      return [svg, rect.bottom > 0 && rect.top < innerHeight];
    }));
    const apply = () => figures.forEach(svg => {
      if (active && visible.get(svg) && !document.hidden) svg.unpauseAnimations();
      else svg.pauseAnimations();
    });
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => visible.set(entry.target as SVGSVGElement, entry.isIntersecting));
      apply();
    });
    figures.forEach(svg => observer.observe(svg));
    document.addEventListener("visibilitychange", apply);
    apply();
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", apply); };
  }, [enabled, reduced, pathname]);

  function toggle() {
    const next = !enabled;
    setPreference(next);
    try { localStorage.setItem("demo-motion", next ? "on" : "off"); } catch {}
  }
  return <button type="button" className="motion-control" aria-pressed={enabled}
    onClick={toggle}
    title="Bật hoặc tắt chuyển động; số liệu vẫn cập nhật bình thường. Mặc định theo tùy chọn giảm chuyển động của thiết bị.">
    Hiệu ứng: {enabled ? "bật" : "tắt"}
  </button>;
}
