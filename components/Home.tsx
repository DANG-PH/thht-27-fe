// Trang "Giới thiệu" – viết cho người chưa biết gì, đọc từ trên xuống như một câu chuyện:
//   1. Dự án làm gì (một câu đời thường).
//   2. Khi sinh viên đăng ký học phần, những hệ thống nào cần biết (tên dễ hiểu trước, tên trong code sau).
//   3. Vì sao cần RabbitMQ (hình so sánh gọi thẳng / gửi qua RabbitMQ).
//   4. Hai cách RabbitMQ chuyển tin (hình (i) / (ii)).
//   5. Tự thử: dẫn sang 3 trang còn lại.
// Trang tĩnh, không cần dữ liệu từ máy chủ.

import Link from "next/link";
import {
  FigBroker,
  FigDirect,
  FigPubSub,
  FigQueue,
} from "@/components/Figures";
import { SiteFoot, SiteHeader } from "@/components/SiteHeader";

// Các hệ thống trong mô phỏng: tên dễ hiểu, tên trong code, việc làm khi nhận tin.
// Nhật ký đăng ký mới không phải hệ thống có thật: câu đầu nói ngay nó có để làm gì (hai yêu cầu của đề), rồi mới tới nhật ký đăng ký mới.
const SYSTEMS: {
  name: string;
  code: string;
  job: string;
  points?: string[];
  after?: string;
}[] = [
  {
    name: "Phòng đào tạo",
    code: "Academic",
    job: "Nơi sinh viên đăng ký hoặc hủy học phần. Đây là bên gửi tin.",
  },
  {
    name: "Phòng tài chính",
    code: "Finance",
    job: "Ở Message Queue: lập hóa đơn thật trong CSDL. Ở Pub/Sub: ghi nhận đăng ký hoặc hủy nghĩa vụ học phí qua nhật ký.",
  },
  {
    name: "Thông báo",
    code: "Notification",
    job: "Nhận tin và ghi thông báo mẫu cho sinh viên: đăng ký thành công hoặc đã hủy.",
  },
  {
    name: "Thống kê",
    code: "Analytics",
    job: "Nhận mọi loại tin để thống kê lượt đăng ký, lượt hủy và biến động theo học phần trong lần gửi.",
  },
  {
    name: "Nhật ký đăng ký mới",
    code: "Enrollment Audit · thêm sau",
    job: "Ứng dụng được bổ sung sau để ghi nhận các lượt đăng ký mới mà không sửa Academic.",
    points: ["Tự tạo queue audit.events và đăng ký student.enrolled.", "Mỗi tin nhận được tạo một dòng nhật ký; tin hủy không thuộc phạm vi này."],
    after: "Đây là nhật ký lượt đăng ký mới, không phải danh sách sinh viên đang học.",
  },
];

export function Home() {
  return (
    <>
      <main className="page home">
        <SiteHeader />

        <section className="hero">
          <p className="hero-kicker">
            Bài tập lớn · Nhập môn Tích hợp hệ thống · Chủ đề 07
          </p>
          <h1>Đăng ký học phần qua RabbitMQ</h1>
          <p className="hero-text">
            Khi sinh viên đăng ký học phần, phòng tài chính, thông báo và thống kê cần biết.
            Dự án mô phỏng cách <b>RabbitMQ</b> chuyển tin giữa các phần mềm — giống một bưu điện.
          </p>
          <div className="hero-actions">
            <Link href="/message-queue" className="btn btn-primary btn-lg">
              Thử demo
            </Link>
            <a href="#cau-chuyen" className="btn btn-lg">
              Đọc giải thích
            </a>
          </div>
          <p className="hero-note">
            Không cần đăng nhập. Dùng dữ liệu mẫu; các phần mềm và RabbitMQ chạy thật trên máy chủ.
          </p>
          <p className="hero-team">Phạm Hải Đăng <span>·</span> Nguyễn Việt Hùng <span>·</span> Phạm Minh Đức</p>

        </section>

        <section className="home-sec" id="cau-chuyen">
          <h2>
            Hai cách chuyển tin — khác nhau ở đâu?
          </h2>
          <p className="hint motion-caption">Minh họa tự chạy để giải thích nguyên lý, không phải số liệu trực tiếp. Có thể tắt hiệu ứng ở đầu trang.</p><div className="compare">
            <figure>
              <FigQueue />
              <figcaption>
                <b>(i) Message Queue – chia việc.</b> Ba worker chia nhau một hàng đợi. Mỗi tin được một worker xử lý để lập hóa đơn.
                <Link href="/message-queue" className="fig-link">
                  Thử cách (i) →
                </Link>
              </figcaption>
            </figure>
            <figure>
              <FigPubSub />
              <figcaption>
                <b>(ii) Publish/Subscribe – gửi bản sao.</b> Một tin được gửi tới nhiều ứng dụng. Nhật ký đăng ký mới chỉ nhận tin đăng ký; ba ứng dụng còn lại nhận cả đăng ký và hủy.
                <Link href="/pub-sub" className="fig-link">
                  Thử cách (ii) →
                </Link>
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="home-sec demo-route">
          <h2>Demo theo thứ tự này</h2>
          <ol className="page-list">
            <li><Link href="/message-queue">1. Xem cách chia việc</Link><span>Bấm Gửi 12 lượt, quan sát ba worker rồi kiểm tra đủ 12 hóa đơn.</span></li>
            <li><Link href="/pub-sub">2. Xem cách gửi bản sao</Link><span>Gửi 6 lượt, sau đó thử hủy để thấy ứng dụng nào nhận tin.</span></li>
            <li><Link href="/bang-chung">3. Kiểm chứng kết quả</Link><span>Đối chiếu yêu cầu đề, xem nhật ký và thử ít nhất một tình huống lỗi.</span></li>
          </ol>
        </section>
        <details className="learn-more"><summary>Các phần mềm tham gia làm gì?</summary><div className="disclosure-body">
          <h2>
            Khi sinh viên đăng ký học phần, ai
            cần biết?
          </h2>
          <div className="systems">
            {SYSTEMS.map((s, i) => (
              <div
                key={s.code}
                className={
                  i === 0 ? "sys sys-sender" : s.points ? "sys sys-wide" : "sys"
                }
              >
                <p className="sys-name">
                  {s.name} <span>· {s.code}</span>
                </p>
                <p className="sys-job">{s.job}</p>
                {s.points && (
                  <ol className="sys-note sys-points">
                    {s.points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ol>
                )}
                {s.after && <p className="sys-after">{s.after}</p>}
              </div>
            ))}
          </div>
        </div></details>

        <details className="learn-more"><summary>Vì sao cần RabbitMQ thay vì gọi trực tiếp?</summary><div className="disclosure-body">
          <h2>
            Vì sao cần RabbitMQ?
          </h2>
          <div className="compare">
            <figure>
              <FigDirect />
              <figcaption>
                <b>Phòng đào tạo gọi thẳng từng hệ thống.</b> Chỉ cần một hệ
                thống đang tắt có thể khiến luồng đăng ký phải chờ hoặc báo lỗi; mỗi lần thêm hệ thống mới
                lại phải sửa phần mềm của phòng đào tạo.
              </figcaption>
            </figure>
            <figure>
              <FigBroker />
              <figcaption>
                <b>Gửi qua RabbitMQ.</b> Phòng đào tạo chỉ gửi tin một lần.
                RabbitMQ giữ tin và chuyển tới từng hệ thống; hệ thống nào đang
                tắt thì nhận khi bật lại.
              </figcaption>
            </figure>
          </div>
        </div></details>

      </main>
      <SiteFoot />
    </>
  );
}
