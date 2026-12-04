import { latestRun, seqOf, trailsOfRun } from "@/lib/derive";
import type { EvRecord } from "@/lib/types";

type ChipState =
  "done" | "working" | "moved" | "rejected" | "retry" | "dlq" | "dup";

interface Chip {
  id: string;
  state: ChipState;
  redelivered: boolean;
  label: string;
  title: string;
}

const STATE_TEXT: Record<ChipState, string> = {
  done: "xử lý xong, đã ack",
  working: "đang xử lý, chưa ack",
  moved: "nhận nhưng không ack được (tiến trình chết?) → giao cho worker khác",
  rejected: "sai hợp đồng → dead-letter queue",
  retry: "lỗi xử lý → trả lại queue",
  dlq: "lỗi lặp lại → dead-letter queue",
  dup: "nhận lại sự kiện đã lập hóa đơn → nhận ra theo event_id, bỏ qua (idempotent)",
};

/** Kịch bản (i): một queue finance.work, nhiều Finance Worker. Mỗi worker là một làn. */
export function WorkBoard({ records }: { records: EvRecord[] }) {
  const run = latestRun(records, "work");
  const trails = run ? trailsOfRun(records, "work", run) : [];

  const lanes = new Map<string, Chip[]>();

  for (const t of trails) {
    const processed = t.steps.filter((s) => s.status === "processed");
    const skipped = t.steps.some((s) => s.status === "duplicate");
    const doneBy = processed.map((s) => s.instance);
    for (const inst of [...new Set(t.steps.map((s) => s.instance))]) {
      const mine = t.steps.filter((s) => s.instance === inst);
      const last = mine[mine.length - 1];
      let state: ChipState;
      if (mine.some((s) => s.status === "processed")) state = "done";
      else if (mine.some((s) => s.status === "duplicate")) state = "dup";
      else if (last.status === "rejected") state = "rejected";
      else if (last.status === "dead-lettered") state = "dlq";
      else if (last.status === "requeued") state = "retry";
      else if (doneBy.length > 0 || skipped) state = "moved";
      else state = "working";

      const seq = seqOf(t.id);
      const chip: Chip = {
        id: t.id,
        state,
        redelivered: mine.some((s) => s.redelivered),
        label: seq,
        title: `${t.id}${t.studentId ? ` · ${t.studentId} · ${t.courseId}` : ""}\n${inst}: ${STATE_TEXT[state]}${
          state === "moved" ? ` (${doneBy.join(", ")})` : ""
        }`,
      };
      if (!lanes.has(inst)) lanes.set(inst, []);
      lanes.get(inst)!.push(chip);
    }
  }
  const laneNames = [...lanes.keys()].sort();
  if (!run) return null;

  return (
    <div className="ev ev-detail">
      <header>
        <h4>Chi tiết: tin nào do worker nào xử lý</h4>
        <p className="hint">
          Mỗi hàng là một worker, mỗi ô là một tin của lần gửi đang chọn (số cuối
          trong mã tin). Một tin chỉ được <b>xong</b> ở một hàng; lần nhận trước
          chưa ack thì ô bị gạch, tin đó hiện lại ở hàng khác với dấu ↻. Rê
          chuột lên ô để xem sinh viên, học phần.
        </p>
      </header>
      <div className="lanes">
        {laneNames.map((name) => {
          const chips = lanes.get(name)!;
          return (
            <div className="lane" key={name}>
              <div className="lane-name">
                {name}{" "}
                <span className="muted">
                  {chips.filter((c) => c.state === "done").length}
                </span>
              </div>
              <div className="chips">
                {chips.map((c) => (
                  <span
                    key={c.id}
                    className={`chip ${c.state}`}
                    title={c.title}
                  >
                    {c.redelivered && "↻ "}
                    {c.label}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="legend-chips">
        <span className="lc-label">Cách đọc ô:</span>
        <span className="chip done">xong</span>
        <span className="chip working">đang xử lý</span>
        <span className="chip moved">lần nhận trước chưa ack</span>
        <span className="chip dup">≡ trùng, bị chặn</span>
        <span className="chip rejected">sai hợp đồng → DLQ</span>
      </div>
    </div>
  );
}
