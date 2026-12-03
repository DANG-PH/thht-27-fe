// Trang "Giới thiệu": trang này mô phỏng gì, vì sao cần RabbitMQ, hai cách chuyển thông điệp, các trang khác.

import Link from "next/link";
import {
  FigBroker,
  FigDirect,
  FigPubSub,
  FigQueue,
} from "@/components/Figures";
import { SiteFoot, SiteHeader } from "@/components/SiteHeader";

export function Home() {
  return (
    <>
      <main className="page home">
        <SiteHeader />

        <section className="hero">
          <h1>Đăng ký học phần qua RabbitMQ</h1>
          <p className="hero-text">
            Khi sinh viên đăng ký học phần ở hệ thống <b>Academic</b>, bốn hệ
            thống khác cần cập nhật: <b>Finance</b> lập hóa đơn học phí,{" "}
            <b>Notification</b> gửi thông báo, <b>Analytics</b> làm thống kê,{" "}
            <b>Game</b> cập nhật bản đồ trường. Trang này mô phỏng cách các hệ
            thống đó trao đổi với nhau qua <b>RabbitMQ</b>.
          </p>
          <div className="hero-actions">
            <Link href="/demo" className="btn btn-primary btn-lg">
              Thử demo
            </Link>
          </div>
        </section>

        <section className="home-sec">
          <h2>Vì sao cần RabbitMQ</h2>
          <div className="compare">
            <figure>
              <FigDirect />
              <figcaption>
                <b>Gọi thẳng từng hệ thống.</b> Một hệ thống đang tắt là việc
                đăng ký bị lỗi; thêm một hệ thống mới thì phải sửa Academic.
              </figcaption>
            </figure>
            <figure>
              <FigBroker />
              <figcaption>
                <b>Gửi qua RabbitMQ.</b> Academic gửi một lần. RabbitMQ giữ
                thông điệp và chuyển tới từng hệ thống; hệ thống nào đang tắt
                thì nhận khi bật lại.
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="home-sec">
          <h2>Hai cách RabbitMQ chuyển thông điệp</h2>
          <div className="compare">
            <figure>
              <FigQueue />
              <figcaption>
                <b>(i) Message Queue.</b> Một hộp thư chung, ba worker Finance
                cùng lấy thư ra xử lý. Mỗi thư chỉ một worker xử lý, nên thêm
                worker thì xử lý nhanh hơn.
                <Link href="/demo#i" className="fig-link">
                  Thử kịch bản (i) →
                </Link>
              </figcaption>
            </figure>
            <figure>
              <FigPubSub />
              <figcaption>
                <b>(ii) Publish/Subscribe.</b> RabbitMQ sao thông điệp cho mọi
                hệ thống đã đăng ký nhận. Mỗi hệ thống chỉ nhận loại mình đăng
                ký: Game nhận thông điệp “đăng ký” nhưng không nhận “hủy”.
                <Link href="/demo#ii" className="fig-link">
                  Thử kịch bản (ii) →
                </Link>
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="home-sec">
          <h2>Các trang</h2>
          <ol className="page-list">
            <li>
              <Link href="/demo">Thử demo</Link>
              <span>
                Bấm gửi và xem thông điệp đi qua RabbitMQ, kèm các bước xử lý
                của lần gửi gần nhất.
              </span>
            </li>
            <li>
              <Link href="/ung-dung">Ứng dụng nhận</Link>
              <span>
                Hóa đơn, thông báo, thống kê, bản đồ của từng hệ thống; cách thử
                các tình huống lỗi.
              </span>
            </li>
            <li>
              <Link href="/bang-chung">Bằng chứng</Link>
              <span>
                Đối chiếu kết quả theo quy tắc của cmd/verify, binding đọc từ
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
