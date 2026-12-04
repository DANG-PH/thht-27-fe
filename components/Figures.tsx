// Hình minh họa cho trang Giới thiệu: SVG màu theo vai trò, có tin (chấm) chạy lặp lại để thấy tin đi thế nào.
//
// CÁCH CHẠY CHUYỂN ĐỘNG:
//   - Mỗi hình có một chu kỳ T giây, lặp mãi. Mọi chấm trong hình dùng chung chu kỳ đó nên luôn khớp nhịp.
//   - Một chấm (Dot) chỉ hiện trong khoảng [from, to] của chu kỳ (tính bằng phần của T, từ 0 tới 1),
//     chạy dọc một đoạn thẳng rồi biến mất. "hold" giữ chấm đứng ở cuối đường thêm một lúc (tin đang chờ).
//   - Dùng SMIL (<animateMotion>, <animate>) có sẵn trong trình duyệt, không cần thư viện, không cần JavaScript.
//   - Máy bật "giảm chuyển động" thì CSS ẩn các chấm (.fig-dot), hình vẫn đọc được như hình tĩnh.
// Ký hiệu giống trang Thử demo: ● tin đăng ký, ○ tin hủy.

const APPS = ["Finance", "Notification", "Analytics", "Nhật ký đăng ký mới"];
const appY = (i: number) => 14 + i * 48;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

function Arrow({ id }: { id: string }) {
  return (
    <defs>
      <marker
        id={id}
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerWidth="7"
        markerHeight="7"
        orient="auto"
      >
        <path d="M 0 0 L 10 5 L 0 10 z" className="fig-head" />
      </marker>
    </defs>
  );
}

function Box({
  x,
  y,
  w,
  h,
  label,
  sub,
  off,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sub?: string;
  off?: boolean;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={6}
        className={off ? "fig-box off" : "fig-box"}
      />
      <text
        x={x + w / 2}
        y={sub ? y + h / 2 - 2 : y + h / 2 + 4.5}
        textAnchor="middle"
        className="fig-label"
      >
        {label === "Nhật ký đăng ký mới" ? <><tspan x={x + w / 2} dy={-6}>Nhật ký</tspan><tspan x={x + w / 2} dy={14}>đăng ký mới</tspan></> : label}
      </text>
      {sub && (
        <text
          x={x + w / 2}
          y={y + h / 2 + 13}
          textAnchor="middle"
          className="fig-small"
        >
          {sub}
        </text>
      )}
    </g>
  );
}

/** Một tin chạy từ (x1, y1) tới (x2, y2) trong khoảng [from, to] của chu kỳ T giây; hold: đứng ở cuối đường tới lúc hold. */
function Dot({
  x1,
  y1,
  x2,
  y2,
  from,
  to,
  hold,
  T,
  hollow,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  from: number;
  to: number;
  hold?: number;
  T: number;
  hollow?: boolean;
}) {
  const end = hold ?? to;
  return (
    <g className="fig-dot" opacity={0}>
      <circle r={7} className={hollow ? "pk-hollow" : "pk-fill"} />
      {/* Đứng ở đầu đường tới lúc from, chạy tới cuối đường lúc to, rồi đứng yên. */}
      <animateMotion
        dur={`${T}s`}
        repeatCount="indefinite"
        path={`M ${x1} ${y1} L ${x2} ${y2}`}
        calcMode="linear"
        keyPoints="0;0;1;1"
        keyTimes={`0;${r3(from)};${r3(to)};1`}
      />
      {/* Chỉ hiện trong khoảng [from, end). */}
      <animate
        attributeName="opacity"
        dur={`${T}s`}
        repeatCount="indefinite"
        calcMode="discrete"
        values="0;1;0"
        keyTimes={`0;${r3(from)};${r3(end)}`}
      />
    </g>
  );
}

/** Academic gọi thẳng 4 hệ thống, lần lượt từng cái; lời gọi tới hệ thống đang tắt dừng ở dấu ✕. */
export function FigDirect() {
  const T = 5;
  return (
    <svg
      viewBox="0 0 360 210"
      className="fig"
      role="img"
      aria-label="Academic gọi thẳng bốn hệ thống, một hệ thống tắt thì lời gọi lỗi"
    >
      <Arrow id="a-direct" />
      <Box x={10} y={85} w={92} h={40} label="Academic" />
      {APPS.map((name, i) => (
        <g key={name}>
          <line
            x1={102}
            y1={105}
            x2={228}
            y2={appY(i) + 17}
            className="fig-edge"
            markerEnd="url(#a-direct)"
          />
          <Box
            x={230}
            y={appY(i)}
            w={120}
            h={34}
            label={name}
            sub={i === 1 ? "đang tắt" : undefined}
            off={i === 1}
          />
        </g>
      ))}
      <text x={196} y={appY(1) + 26} textAnchor="middle" className="fig-x">
        ✕
      </text>
      {APPS.map((name, i) =>
        i === 1 ? (
          // Notification đang tắt: lời gọi dừng ở dấu ✕, đứng đó một lúc rồi mất.
          <Dot
            key={name}
            T={T}
            x1={102}
            y1={105}
            x2={190}
            y2={87}
            from={0.05 + i * 0.2}
            to={0.17 + i * 0.2}
            hold={0.32 + i * 0.2}
          />
        ) : (
          <Dot
            key={name}
            T={T}
            x1={102}
            y1={105}
            x2={224}
            y2={appY(i) + 17}
            from={0.05 + i * 0.2}
            to={0.2 + i * 0.2}
          />
        ),
      )}
    </svg>
  );
}

/** Academic gửi một lần vào RabbitMQ; RabbitMQ chuyển bản sao tới 4 hệ thống; bản cho hệ thống đang tắt nằm chờ. */
export function FigBroker() {
  const T = 5;
  return (
    <svg
      viewBox="0 0 360 210"
      className="fig"
      role="img"
      aria-label="Academic gửi một lần vào RabbitMQ, RabbitMQ chuyển tới bốn hệ thống"
    >
      <Arrow id="a-broker" />
      <Box x={6} y={85} w={84} h={40} label="Academic" />
      <line
        x1={90}
        y1={105}
        x2={120}
        y2={105}
        className="fig-edge"
        markerEnd="url(#a-broker)"
      />
      <rect x={122} y={70} width={100} height={70} rx={8} className="fig-mq" />
      <text x={172} y={101} textAnchor="middle" className="fig-label">
        RabbitMQ
      </text>
      <text x={172} y={118} textAnchor="middle" className="fig-small">
        giữ và chuyển thư
      </text>
      {APPS.map((name, i) => (
        <g key={name}>
          <line
            x1={222}
            y1={105}
            x2={250}
            y2={appY(i) + 17}
            className="fig-edge"
            markerEnd="url(#a-broker)"
          />
          <Box
            x={252}
            y={appY(i)}
            w={102}
            h={34}
            label={name}
            sub={i === 1 ? "tắt: thư chờ" : undefined}
            off={i === 1}
          />
        </g>
      ))}
      {/* Gửi một lần vào RabbitMQ. */}
      <Dot T={T} x1={90} y1={105} x2={120} y2={105} from={0.04} to={0.16} />
      {APPS.map((name, i) =>
        i === 1 ? (
          // Bản cho Notification (đang tắt) nằm chờ trong RabbitMQ.
          <Dot
            key={name}
            T={T}
            x1={208}
            y1={130}
            x2={208}
            y2={130}
            from={0.22}
            to={0.23}
            hold={0.95}
          />
        ) : (
          <Dot
            key={name}
            T={T}
            x1={222}
            y1={105}
            x2={248}
            y2={appY(i) + 17}
            from={0.22}
            to={0.42}
          />
        ),
      )}
    </svg>
  );
}

/** (i) Một hàng đợi chung, ba worker chia nhau: ba tin lần lượt, mỗi tin tới một worker khác. */
export function FigQueue() {
  const T = 8;
  const workers = ["Worker W1", "Worker W2", "Worker W3"];
  return (
    <svg
      viewBox="0 0 360 210"
      className="fig"
      role="img"
      aria-label="Một hàng đợi chung, ba worker cùng lấy thư ra xử lý"
    >
      <Arrow id="a-queue" />
      <Box x={6} y={85} w={84} h={40} label="Academic" />
      <line
        x1={90}
        y1={105}
        x2={118}
        y2={105}
        className="fig-edge"
        markerEnd="url(#a-queue)"
      />
      <rect x={120} y={74} width={118} height={62} rx={8} className="fig-mq" />
      <text x={179} y={92} textAnchor="middle" className="fig-small">
        hàng đợi chung
      </text>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          x={132 + i * 19}
          y={102}
          width={14}
          height={22}
          rx={2}
          className={i < 3 ? "fig-slot full" : "fig-slot"}
        />
      ))}
      {workers.map((name, i) => (
        <g key={name}>
          <line
            x1={238}
            y1={105}
            x2={262}
            y2={34 + i * 58 + 17}
            className="fig-edge"
            markerEnd="url(#a-queue)"
          />
          <Box x={264} y={34 + i * 58} w={90} h={34} label={name} />
        </g>
      ))}
      {workers.map((name, k) => {
        const start = 0.04 + k * 0.22;
        return (
          <g key={name}>
            {/* Tin thứ k vào hàng đợi … */}
            <Dot
              T={T}
              x1={90}
              y1={105}
              x2={118}
              y2={105}
              from={start}
              to={start + 0.07}
            />
            {/* … rồi chỉ một worker (worker thứ k) lấy ra xử lý. */}
            <Dot
              T={T}
              x1={238}
              y1={105}
              x2={260}
              y2={34 + k * 58 + 17}
              from={start + 0.1}
              to={start + 0.2}
            />
          </g>
        );
      })}
    </svg>
  );
}

/** (ii) RabbitMQ sao tin cho các hệ thống đã đăng ký: tin "đăng ký" ● tới cả 4; tin "hủy" ○ không tới Nhật ký đăng ký mới. */
export function FigPubSub() {
  const T = 9;
  const cx = 168;
  const cy = 105;
  const hex = `${cx - 30},${cy - 26} ${cx + 30},${cy - 26} ${cx + 46},${cy} ${cx + 30},${cy + 26} ${cx - 30},${cy + 26} ${cx - 46},${cy}`;
  return (
    <svg
      viewBox="0 0 360 214"
      className="fig"
      role="img"
      aria-label="RabbitMQ sao thông điệp cho bốn hệ thống đã đăng ký"
    >
      <Arrow id="a-pub" />
      <Box x={6} y={85} w={84} h={40} label="Academic" />
      <line
        x1={90}
        y1={105}
        x2={120}
        y2={105}
        className="fig-edge"
        markerEnd="url(#a-pub)"
      />
      <polygon points={hex} className="fig-mq" />
      <text x={cx} y={cy - 2} textAnchor="middle" className="fig-label">
        RabbitMQ
      </text>
      <text x={cx} y={cy + 14} textAnchor="middle" className="fig-small">
        sao thư
      </text>
      {APPS.map((name, i) => (
        <g key={name}>
          <line
            x1={cx + 46}
            y1={cy}
            x2={250}
            y2={appY(i) + 17}
            className="fig-edge"
            markerEnd="url(#a-pub)"
          />
          <Box x={252} y={appY(i)} w={102} h={34} label={name} />
        </g>
      ))}
      <text x={303} y={appY(3) + 48} textAnchor="middle" className="fig-small">
        chỉ nhận thư “đăng ký”
      </text>
      <text x={8} y={appY(3) + 48} className="fig-small">
        ● tin đăng ký · ○ tin hủy
      </text>
      {/* Tin "đăng ký": sao thành 4 bản. */}
      <Dot T={T} x1={90} y1={105} x2={120} y2={105} from={0.04} to={0.14} />
      {APPS.map((name, i) => (
        <Dot
          key={`e-${name}`}
          T={T}
          x1={cx + 46}
          y1={cy}
          x2={248}
          y2={appY(i) + 17}
          from={0.18}
          to={0.36}
        />
      ))}
      {/* Tin "hủy": chỉ 3 bản, Nhật ký đăng ký mới không đăng ký loại tin này. */}
      <Dot
        T={T}
        x1={90}
        y1={105}
        x2={120}
        y2={105}
        from={0.52}
        to={0.62}
        hollow
      />
      {APPS.slice(0, 3).map((name, i) => (
        <Dot
          key={`d-${name}`}
          T={T}
          x1={cx + 46}
          y1={cy}
          x2={248}
          y2={appY(i) + 17}
          from={0.66}
          to={0.84}
          hollow
        />
      ))}
    </svg>
  );
}
