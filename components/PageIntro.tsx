// Đầu trang ②③④: tiêu đề và khung "Trang này để làm gì" – mục đích, cách xem, trên trang có gì.
// Viết cho người chưa biết gì về dự án: lời thường trước, thuật ngữ trong ngoặc sau.

import type { ReactNode } from "react";

export function PageIntro({
  title,
  purpose,
  steps,
  parts,
}: {
  title: string;
  purpose: ReactNode;
  steps: ReactNode[];
  parts: [string, ReactNode][];
}) {
  return (
    <div className="page-head">
      <h1>{title}</h1>
      <div className="intro-box">
        <div>
          <p className="ib-label">Trang này để làm gì</p>
          <p className="ib-purpose">{purpose}</p>
        </div>
        <div>
          <p className="ib-label">Cách xem</p>
          <ol className="ib-steps">
            {steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </div>
        <div>
          <p className="ib-label">Trên trang có</p>
          <dl className="ib-parts">
            {parts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
