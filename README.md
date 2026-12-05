# thht-27-fe – Giao diện demo Chủ đề 07 (Message Queue & Pub/Sub)

Trang web trình diễn trực quan cho bài tập lớn **Nhập môn Tích hợp hệ thống – Chủ đề 07**: Academic phát sự kiện
`student.enrolled` / `student.dropped` qua RabbitMQ tới Finance, Notification, Analytics, Enrollment Audit.

- Bản chạy trên VPS: <https://thht27.dangpham.id.vn>
- Backend (Go, RabbitMQ), báo cáo, kiểm thử: <https://github.com/DANG-PH/thht-27> – repo riêng, **không** chứa mã giao diện
- Tài liệu học cho người làm FE: `hoc-tap/duc.pdf` trong repo private của nhóm `thht-27-noibo` (cần được thêm làm collaborator)

Next.js 16 · React 19 · TypeScript. Chữ: Newsreader (tiêu đề, con số), IBM Plex Sans (nội dung), IBM Plex Mono (tên queue, event ID) – đều có dấu tiếng Việt. Không có thư viện giao diện ngoài: sơ đồ vẽ bằng SVG, CSS viết tay theo kiểu bài viết kỹ thuật, **nền sáng, màu theo vai trò** (xanh dương: gửi, hổ phách: RabbitMQ, xanh ngọc: nhận, đỏ: lỗi), đồng thời giữ hình và chữ cho trạng thái (● đăng ký, ○ hủy, ■ giao lại, ✕ từ chối). Cho người lần đầu xem: bấm Gửi thử, xem sơ đồ rồi đọc Kết quả xử lý. Trang Bằng chứng tập trung chọn lịch sử và truy nhật ký theo Event ID. Có nút Chữ lớn và bản điện thoại.

**Repo này là nơi duy nhất chứa mã giao diện.** Giao diện được deploy ở hai nơi:

- **Vercel (tùy chọn):** nếu đã kết nối repo, có thể tự deploy mỗi lần push lên `main` (mục "Deploy lên Vercel").
- **VPS** (<https://thht27.dangpham.id.vn>): lệnh `make deploy` của repo backend tự tải nhánh `main` của repo này, build rồi đóng gói cùng backend. Push xong, báo người giữ backend chạy lại `make deploy`.

## Trang web lấy dữ liệu ở đâu

Trình duyệt **không** kết nối RabbitMQ. Mọi dữ liệu đi qua **Dashboard API** (Go, chạy trên VPS):

| Endpoint | Dùng cho |
|---|---|
| `GET /api/stream` | Server-Sent Events: `snapshot` (lịch sử nhật ký), `record` (dòng mới), `queues` (số liệu queue, binding, outbox, mỗi giây), `reset` (dữ liệu demo vừa được xóa) |
| `GET /api/catalog` | Danh sách sinh viên, học phần, học phí |
| `POST /api/send` | Gửi đăng ký / hủy (chuyển sang Academic). Body: `{"mode":"work\|pubsub","type":"enrolled\|dropped","n":6}` hoặc `{"mode":"pubsub","student_id":"SV001","course_id":"TH301"}` |

Biến môi trường:

| Biến | Khi nào |
|---|---|
| `NEXT_PUBLIC_API_URL` | Web chạy **khác máy** với Dashboard (Vercel, máy cá nhân dùng backend VPS): `https://thht27.dangpham.id.vn`. Gắn vào lúc build – đổi xong phải build/deploy lại |
| `DASHBOARD_URL` | Web chạy **cùng máy** với Dashboard (VPS, máy chạy cả backend): server Next.js chuyển tiếp `/api/*` tới đây, mặc định `http://127.0.0.1:8080` |

## Chạy trên máy

Dùng backend trên VPS (không cần Docker, Go):

```bash
npm install
NEXT_PUBLIC_API_URL=https://thht27.dangpham.id.vn npm run dev     # http://localhost:3000
```

Windows PowerShell: `$env:NEXT_PUBLIC_API_URL="https://thht27.dangpham.id.vn"; npm run dev`.

Dùng backend chạy trên máy (`scripts/start-all.sh` trong repo `thht-27`): chỉ cần `npm run dev`, giao diện tự chuyển `/api/*` tới Dashboard ở `127.0.0.1:8080`.

Kiểm tra trước khi push: `npm run typecheck && npm run build` (GitHub Actions cũng chạy hai lệnh này).

## Deploy lên Vercel

Bản demo chính hiện chạy trên VPS. Nếu cần deploy thêm lên Vercel, kết nối repo mà tài khoản có quyền truy cập và cấu hình API như dưới đây. Không cần chuyển quyền sở hữu repo để sử dụng demo chính.

1. <https://vercel.com> → **Add New… → Project** → chọn repo này. Framework: Next.js (tự nhận), Root Directory: `./`.
2. **Environment Variables:** `NEXT_PUBLIC_API_URL` = `https://thht27.dangpham.id.vn` (không có `/` ở cuối).
3. **Deploy.** Mỗi lần push lên `main`, Vercel tự deploy lại.

Kiểm tra: góc phải hiện "● đã kết nối máy chủ", sơ đồ có số liệu. Nếu "mất kết nối" mãi: sai `NEXT_PUBLIC_API_URL` (sửa rồi **Redeploy**) hoặc backend trên VPS đang dừng.

## Cấu trúc

```
app/page.tsx → components/Home.tsx            trang Giới thiệu (/): trang mô phỏng gì, hình minh họa (Figures.tsx)
app/message-queue, app/pub-sub → components/ScenarioView.tsx
                               mỗi cách chuyển tin một trang, đọc từ trên xuống: Gửi thử → sơ đồ → kết quả → chi tiết hóa đơn/hoạt động và tình huống lỗi
app/bang-chung → components/EvidenceView.tsx  trang Bằng chứng: đối chiếu, topology, nhật ký
next.config.ts                 /demo, /ung-dung (đường dẫn cũ) chuyển về /message-queue
components/SiteHeader.tsx      thanh đầu trang, điều hướng 4 trang, chế độ trình chiếu
lib/scenarios.ts               chữ của hai cách chuyển tin (tiêu đề, mô tả, tình huống lỗi)
lib/useScenario.ts             cách chuyển tin đang chọn ở trang Bằng chứng (#i / #ii trên địa chỉ)
app/globals.css                toàn bộ giao diện: màu theo vai trò, bố cục desktop/mobile và ký hiệu đi kèm chữ
components/Panel.tsx           khung chung của mọi khối
app/api/*/route.ts             chỉ dùng khi chạy cùng máy với Dashboard: chuyển tiếp /api/*
components/FlowDiagram.tsx     sơ đồ luồng – mỗi dòng nhật ký mới là một gói tin chạy trên sơ đồ
components/RegistrationPortal  khung Phòng đào tạo (Academic): chọn sinh viên, Đăng ký, Hủy, 6/12 lượt, tin lỗi
components/apps.tsx            Finance (hóa đơn), Notification (hộp thư), Analytics (thống kê)
components/EnrollmentAudit.tsx Nhật ký đăng ký mới (subscriber thêm sau)
components/EvidenceView.tsx    trang Bằng chứng: chọn cách chuyển tin, bốn tab bên dưới
components/CheckList.tsx       tab Kiểm tra yêu cầu – mỗi yêu cầu của đề một dòng (lib/checks.ts), kèm WorkBoard / PubSubBoard
components/Topology.tsx        tab Cấu hình RabbitMQ – queue, bên đọc, binding đọc từ broker
components/DeadLetterBox.tsx   tab Hộp lỗi – tin trong academic.dead-letter (qua /api/dead-letters)
components/EventFeed.tsx       tab Nhật ký – dòng log gốc
lib/useEventStream.ts          kết nối SSE, giữ trạng thái
lib/derive.ts, lib/topic.ts    tính toán từ nhật ký – cùng quy tắc với cmd/verify bên Go
```

## Lịch sử

Repo này ban đầu là thư mục `web/` của `thht-27`, được tách ra (giữ nguyên lịch sử commit) để backend và giao diện là hai repo riêng: người làm FE sở hữu và deploy giao diện độc lập.

## Lần thử và nguồn bằng chứng

- Chọn/giữ `run_id` bằng sessionStorage và URL; gửi thành công tự chọn lần vừa tiếp nhận. Không tự nhảy sang lần gửi của người xem khác.
- `/api/runs` lấy manifest từ outbox, số hóa đơn thật (work) và nhật ký của lần thử. SSE bổ sung cập nhật tức thời; thiếu API đối chiếu thì không báo ĐẠT cuối cùng.
- HTTP 202 = đã tiếp nhận vào outbox. Publisher confirm và consumer ack là hai mốc riêng.
- Số liệu queue là toàn hệ thống hiện tại. Giao diện luôn cập nhật; bằng chứng vẫn lọc riêng lần gửi đang chọn.
- Trang Bằng chứng có chọn lịch sử, xem từng Event ID, lọc log và thao tác tab bằng bàn phím. Sơ đồ màn hình hẹp cuộn trong vùng riêng, không thu chữ quá nhỏ.
- Enrollment Audit chỉ ghi đăng ký mới; không thay thế hệ thống quản lý trạng thái học phần. Finance Pub/Sub ghi từng hoạt động đăng ký/hủy từ log, không dựng sổ hóa đơn từ một lần thử. Analytics ghi lượt đăng ký, lượt hủy và biến động trong lần thử; số âm là giảm đăng ký, không phải tổng sinh viên đang học.

Kiểm tra: `npm test && npm run typecheck && npm run build`. Regression suite bao phủ thiếu subscriber, tập rỗng, xử lý lặp, chặn trùng, nhận sai binding, subscriber tham gia muộn, sự kiện còn trong outbox và lô mới publish một phần và hoạt động của lần thử chỉ có sự kiện hủy (14 ca).

Cơ sở thiết kế: [RabbitMQ confirms](https://www.rabbitmq.com/docs/confirms), [NN/g usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/), [progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/), [W3C Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/), [pause/stop/hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html).

Dữ liệu demo hiện dùng Phạm Hải Đăng (SV001), Nguyễn Việt Hùng (SV002), Phạm Minh Đức (SV003), với 12 lượt đăng ký mẫu cho 4 học phần. Mã SV là mã giả lập. Nút gửi lô luôn hiển thị; thử tin lỗi nằm trong mục mở thêm.

## Nhãn kết quả khi trình diễn

Chọn lịch sử ở Bằng chứng bằng loại tin và thời gian gửi; run ID nội bộ giữ trong URL/API, không bắt người xem phải đọc mã đó. Màn hình demo dùng “Hoàn tất” cho lô đã xử lý đủ; kết luận “Đạt” theo từng yêu cầu nằm ở trang Bằng chứng. Checklist tách nội dung riêng của Chủ đề 07 và yêu cầu chung phải thử ít nhất một lỗi/ngoại lệ. Event ID vẫn hiển thị đầy đủ ở phần theo dõi sự kiện, ma trận và nhật ký vì đây là yêu cầu của đề.


## Sơ đồ cộng dồn và kết quả từng lần gửi

Cả Message Queue và Pub/Sub dùng bộ đếm cộng dồn từ toàn bộ nhật ký server (`/api/runs.totals`), không đếm lại từ cửa sổ SSE 3.000 dòng. Chọn lịch sử/gửi lô mới không xóa bộ đếm. Các gói tin chạy theo luồng SSE toàn hệ thống; khung kết quả và các bảng nghiệp vụ vẫn lọc riêng theo lần gửi để kiểm chứng. Nếu nguồn tổng chưa có, hiển thị “–”, không giả số 0. Bộ đếm cộng dồn tính trong nhật ký hiện giữ; reset/xóa nhật ký có chủ đích sẽ bắt đầu lại.

Màu nhận diện vai trò: xanh dương (bên gửi), hổ phách (RabbitMQ), xanh ngọc (bên nhận), đỏ (lỗi); giữ hình và nhãn chữ khi không phân biệt màu. Hộp lỗi hiện lý do gốc từ server và nhận diện tin thử bằng ghi nhận Academic, không đoán chỉ từ đuôi ID.

Nguyên tắc màu: [W3C Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) — màu hỗ trợ nhận diện, không là dấu hiệu duy nhất. Menu điện thoại dùng hai cột; nút Thử demo đặt trước ghi chú và tên nhóm.


## Luồng trình bày và hiệu ứng

- Giới thiệu đưa hai mô hình lên trước; vai trò từng phần mềm và so sánh gọi trực tiếp mở khi cần. Thanh điều hướng và liên kết trên hai hình đủ để đi theo luồng demo, không lặp thêm tuyến hướng dẫn.
- Message Queue/Pub/Sub có ba bước: gửi mẫu → xem tin di chuyển → đọc kết quả. Tự chọn/hủy học phần và bảng hóa đơn/hoạt động mở khi cần; chọn lịch sử, truy Event ID và mở phép thử T3/T6 ở Bằng chứng. Yêu cầu kiểm thử ít nhất một lỗi vẫn giữ nguyên.
- Bằng chứng ưu tiên các yêu cầu chính. Các phép thử lỗi và ma trận từng event mở riêng; ID gốc còn trong phần theo dõi và nhật ký.
- Nút **Hiệu ứng: bật/tắt** dùng chung cả bốn trang, nhớ lựa chọn trên trình duyệt. Mặc định theo `prefers-reduced-motion`; người xem có thể chủ động bật lại. Tắt hiệu ứng không dừng gửi tin hay cập nhật số liệu.
- Hình minh họa trang chủ chạy vòng theo nguyên lý, dừng khi ngoài màn hình/tab ẩn. Sơ đồ demo chỉ chuyển động khi có nhật ký mới; worker nổi viền khi thực sự đang nhận xử lý. Phản hồi gửi, kết quả, tab và bản ghi mới có hiệu ứng ngắn; không giả lập tăng số đếm.

Thiết kế tham khảo [NN/g Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/) và [W3C Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html). Đây là tự nghiệm thu theo tác vụ, chưa phải nghiên cứu với người dùng độc lập hoặc chứng nhận WCAG.


### Những công cụ đã bỏ khỏi giao diện

Nút đóng băng hiển thị và tải JSON đã bỏ vì không thuộc yêu cầu đề, dễ bị hiểu thành dừng worker hoặc phải tải file mới xem được kết quả. Giao diện luôn nhận cập nhật; kết quả vẫn cố định theo lần gửi đang chọn. Chọn lịch sử và theo dõi Event ID tập trung ở trang Bằng chứng. API `/api/runs` vẫn phục vụ đối chiếu cho nhóm, không cần thao tác tải file trên website. Trang chủ bỏ tuyến demo bị lặp với thanh điều hướng; liên kết mã nguồn/báo cáo chỉ còn ở chân trang. “Chữ lớn” diễn đạt đúng chức năng phóng chữ.

Ô lịch sử ở Bằng chứng mô tả đăng ký/hủy/tin lỗi theo các trường `enrolled`, `dropped`, `malformed` trong `/api/runs`; backend đếm từ outbox, ca lỗi không cộng thêm vào lượt đăng ký hợp lệ. Mỗi bản ghi còn giữ nguyên `count`, `created_at`, `run`.


### Bộ kiểm thử tập trung

Trang 4 Kiểm thử mở mặc định tab **Bộ kiểm thử**, có đúng một nút **Chạy toàn bộ 14 ca**. Các ca được chia theo đề riêng, lỗi theo yêu cầu chung và độ tin cậy bổ sung. Mỗi ca có cách thử, kết quả mong đợi và nhật ký thật. API `/api/tests` chạy job trên Dashboard; môi trường RabbitMQ/DB/volume/cổng lab tách khỏi demo, tiến độ giữ trên máy chủ khi rời trang. Không dựng sẵn kết quả thành công.

Trang 2/3 thống nhất: gửi dữ liệu bình thường → xem sơ đồ → đọc kết quả. Không còn chế độ hoặc nút gửi tin lỗi trên hai trang; hash `#thu-tin-loi` cũ chuyển sang bộ kiểm thử. Link bằng chứng từ một lượt gửi chọn tab **Kết quả lần gửi**; tab này đối chiếu run cụ thể, không phải kết quả của lab. T6 chỉ đạt khi thực sự thêm queue mới sau các sự kiện đầu; log SHA256 đối chiếu publisher.
