"use client";

// Hai tab chọn kịch bản, dùng ở trang Thử demo, Ứng dụng nhận, Bằng chứng.

import type { Scenario } from "@/lib/derive";
import { SCENARIOS } from "@/lib/scenarios";

export function ScenarioTabs({
  scenario,
  choose,
}: {
  scenario: Scenario;
  choose: (s: Scenario) => void;
}) {
  return (
    <nav className="scenario-tabs" role="tablist" aria-label="Chọn kịch bản">
      {(["work", "pubsub"] as const).map((key) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={scenario === key}
          className={scenario === key ? "on" : ""}
          onClick={() => choose(key)}
        >
          <span className="st-name">
            {SCENARIOS[key].no} {SCENARIOS[key].name}
          </span>
          <span className="st-desc">{SCENARIOS[key].rule}</span>
        </button>
      ))}
    </nav>
  );
}
