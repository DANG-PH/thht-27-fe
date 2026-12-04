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
// Game không phải hệ thống có thật: câu đầu nói ngay nó có để làm gì (hai yêu cầu của đề), rồi mới tới bản đồ.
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
    job: "Nhận tin để lập hóa đơn học phí; nhận tin hủy thì hủy hóa đơn.",
  },
  {
    name: "Thông báo",
    code: "Notification",
    job: "Nhận tin để gửi thư báo cho sinh viên: đăng ký thành công, đã hủy.",
  },
  {
    name: "Thống kê",
    code: "Analytics",
    job: "Nhận mọi loại tin để đếm số sinh viên mỗi học phần và tổng học phí.",
  },
  {
    name: "Game",
    code: "hệ thống nhóm thêm sau",
    job: "Không phải phần mềm có thật của trường. Nhóm thêm vào sau, chỉ để kiểm tra hai yêu cầu của đề:",
    points: [
      "Thêm một bên nhận mới mà không phải sửa Phòng đào tạo.",
      "Mỗi bên chỉ nhận loại tin mình đăng ký: Game chỉ nhận tin “đăng ký”, nên khi bấm Hủy thì Game không nhận.",
    ],
    after: "Để dễ nhìn, mỗi tin Game nhận được hiện thành một nhân vật trên bản đồ trường.",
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
            Khi một sinh viên đăng ký học phần, nhiều bộ phận trong trường cần
            biết ngay. Dự án mô phỏng cách phần mềm của các bộ phận đó nhận được
            tin này thông qua <b>RabbitMQ</b> – một phần mềm trung gian chuyển
            tin, giống như bưu điện.
          </p>
          <p className="hero-note">
            Đây là trang mô phỏng để trình bày bài tập: dữ liệu sinh viên là dữ
            liệu mẫu, không cần đăng nhập. Bấm thử là các phần mềm chạy thật
            trên máy chủ và gửi tin cho nhau qua RabbitMQ.
          </p>
          <div className="hero-actions">
            <Link href="/message-queue" className="btn btn-primary btn-lg">
              Thử demo
            </Link>
            <a href="#cau-chuyen" className="btn btn-lg">
              Đọc giải thích
            </a>
          </div>
        </section>

        <section className="home-sec" id="cau-chuyen">
          <h2>
            <span className="sec-no">1</span>Khi sinh viên đăng ký học phần, ai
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
        </section>

        <section className="home-sec">
          <h2>
            <span className="sec-no">2</span>Vì sao cần RabbitMQ?
          </h2>
          <div className="compare">
            <figure>
              <FigDirect />
              <figcaption>
                <b>Phòng đào tạo gọi thẳng từng hệ thống.</b> Chỉ cần một hệ
                thống đang tắt là việc đăng ký bị lỗi; mỗi lần thêm hệ thống mới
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
        </section>

        <section className="home-sec">
          <h2>
            <span className="sec-no">3</span>Hai cách RabbitMQ chuyển tin
          </h2>
          <div className="compare">
            <figure>
              <FigQueue />
              <figcaption>
                <b>(i) Message Queue – chia việc.</b> Một hộp thư chung, ba nhân
                viên tài chính (worker) cùng lấy thư ra lập hóa đơn. Mỗi thư chỉ
                một người xử lý, nên đông người thì xử lý nhanh hơn.
                <Link href="/message-queue" className="fig-link">
                  Thử cách (i) →
                </Link>
              </figcaption>
            </figure>
            <figure>
              <FigPubSub />
              <figcaption>
                <b>(ii) Publish/Subscribe – gửi bản sao.</b> RabbitMQ sao tin
                cho mọi hệ thống đã đăng ký nhận. Mỗi hệ thống chỉ nhận loại tin
                mình đăng ký: Game nhận tin “đăng ký” nhưng không nhận tin
                “hủy”.
                <Link href="/pub-sub" className="fig-link">
                  Thử cách (ii) →
                </Link>
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="home-sec">
          <h2>
            <span className="sec-no">4</span>Tự thử
          </h2>
          <ol className="page-list">
            <li>
              <Link href="/message-queue">Message Queue</Link>
              <span>
                Bấm “Đăng ký”, xem ba worker chia nhau lấy tin và hóa đơn được
                lập ra sao.
              </span>
            </li>
            <li>
              <Link href="/pub-sub">Publish/Subscribe</Link>
              <span>
                Một lượt đăng ký tới bốn hệ thống: hóa đơn, thư báo, thống kê,
                bản đồ. Thử cả nút “Hủy”.
              </span>
            </li>
            <li>
              <Link href="/bang-chung">Bằng chứng</Link>
              <span>
                Phần dành cho người chấm: đối chiếu kết quả, cấu hình đọc từ
                RabbitMQ, nhật ký gốc.
              </span>
            </li>
          </ol>
        </section>
      </main>
      <SiteFoot />
    </>
  );
}
