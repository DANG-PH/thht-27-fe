// Hình minh họa đơn giản cho trang Giới thiệu (SVG tĩnh, đen trắng).

const APPS = ["Finance", "Notification", "Analytics", "Game"];
const appY = (i: number) => 14 + i * 48;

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
        {label}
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

/** Academic gọi thẳng 4 hệ thống; một hệ thống đang tắt làm lời gọi lỗi. */
export function FigDirect() {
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
    </svg>
  );
}

/** Academic gửi một lần vào RabbitMQ; RabbitMQ chuyển tới 4 hệ thống. */
export function FigBroker() {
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
    </svg>
  );
}

/** (i) Một hàng đợi chung, ba worker chia nhau. */
export function FigQueue() {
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
    </svg>
  );
}

/** (ii) RabbitMQ sao thông điệp cho các hệ thống đã đăng ký; Game chỉ nhận "đăng ký". */
export function FigPubSub() {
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
    </svg>
  );
}
