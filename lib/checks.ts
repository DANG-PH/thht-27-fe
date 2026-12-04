// Danh sách kiểm tra trên trang Bằng chứng: mỗi dòng là một yêu cầu của đề, kết luận tính từ nhật ký
// (cùng quy tắc với cmd/verify bên Go). Mã T1, T2… trùng với bảng kiểm thử trong báo cáo (mục 5.2).
//
//   T1 – lần gửi gần nhất;  T2, T3, T10 – mọi tin còn trong nhật ký (thử lỗi xong gửi thêm vẫn còn bằng chứng).
import { allTrails, clock, expects, latestRun, type Scenario, seqOf, subscribers, subscriptionAt, type Trail, trailsOfRun, } from "./derive";
import { TYPE_LABEL } from "./topic";
import type { EvRecord } from "./types";
/** pass = đạt · fail = sai · pending = đang chạy, chờ thêm · untried = chưa làm thử nên chưa kết luận được. */
export type Verdict = "pass" | "fail" | "pending" | "untried";
export interface Check {
    code: string; // mã kiểm thử trong báo cáo
    title: string;
    verdict: Verdict;
    detail: string;
}
export interface RunInfo {
    run: string;
    count: number; // số tin hợp lệ của lần gửi
    at: string; // giờ gửi
    firstId: string;
    lastId: string;
}
export const APP_NAME: Record<string, string> = {
    finance: "Finance",
    notification: "Notification",
    analytics: "Analytics",
    audit: "Nhật ký đăng ký mới",
};
const appName = (s: string) => APP_NAME[s] ?? s;
/** Lần gửi gần nhất (bỏ qua lần chỉ có tin lỗi): mấy tin, lúc nào, mã từ đâu tới đâu. */
export function runInfo(records: EvRecord[], scenario: Scenario): RunInfo | null {
    const run = latestRun(records, scenario);
    if (!run)
        return null;
    const trails = trailsOfRun(records, scenario, run).filter((t) => !t.malformed);
    if (trails.length === 0)
        return null;
    return {
        run,
        count: trails.length,
        at: clock(trails[0].ts).slice(0, 8),
        firstId: trails[0].id,
        lastId: trails[trails.length - 1].id,
    };
}
const processedOnce = (t: Trail) => {
    const n = t.steps.filter((s) => s.status === "processed").length;
    return n === 1 || (n === 0 && t.steps.some((s) => s.status === "duplicate"));
};
const processedTwice = (t: Trail) => t.steps.filter((s) => s.status === "processed").length > 1;
/** Tin lỗi (sai hợp đồng) gửi gần nhất của kịch bản, kèm các bên đã từ chối nó. */
function latestBad(records: EvRecord[], scenario: Scenario) {
    const bad = allTrails(records, scenario).filter((t) => t.malformed);
    const t = bad[bad.length - 1];
    if (!t)
        return null;
    const rejecters = [
        ...new Set(t.steps
            .filter((s) => s.status === "rejected")
            .map((s) => s.queue ?? s.service)),
    ];
    return { trail: t, rejecters, total: bad.length };
}
function badCheck(records: EvRecord[], scenario: Scenario, expected: number): Check {
    const title = "Tin sai định dạng bị từ chối và chuyển vào hộp lỗi";
    const b = latestBad(records, scenario);
    const page = scenario === "work" ? "Message Queue" : "Publish/Subscribe";
    if (!b) {
        return {
            code: "T3",
            title,
            verdict: "untried",
            detail: `Chưa gửi tin lỗi nào. Thử: bấm "Gửi tin lỗi" ở trang ${page}.`,
        };
    }
    const n = b.rejecters.length;
    const where = n > 0 ? b.rejecters.join(", ") : "";
    if (n === 0) {
        return {
            code: "T3",
            title,
            verdict: "pending",
            detail: `${b.trail.id}: chưa bên nhận nào đọc tới tin này.`,
        };
    }
    const copies = scenario === "pubsub" ? ` (${n} bản, mỗi hệ thống một bản)` : "";
    return {
        code: "T3",
        title,
        verdict: n >= expected ? "pass" : "pending",
        detail: `${b.trail.id} bị ${where} từ chối; RabbitMQ chuyển sang academic.dead-letter${copies}. Xem nội dung ở tab Hộp lỗi.`,
    };
}
/** Kịch bản (i): một queue finance.work, nhiều worker. */
export function workChecks(records: EvRecord[], workers: number): Check[] {
    const run = latestRun(records, "work");
    const trails = run
        ? trailsOfRun(records, "work", run).filter((t) => !t.malformed)
        : [];
    const n = trails.length;
    const once = trails.filter(processedOnce).length;
    const twice = trails.filter(processedTwice).length;
    const unpublished = trails.filter(t => !t.published).length;
    const perWorker = new Map<string, number>();
    for (const t of trails)
        for (const s of t.steps)
            if (s.status === "processed")
                perWorker.set(s.instance, (perWorker.get(s.instance) ?? 0) + 1);
    const split = [...perWorker.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([w, k]) => `${w}: ${k} tin`)
        .join(" · ");
    const checks: Check[] = [];
    const t1 = "Theo nhật ký: mỗi tin được xử lý thành công một lần";
    if (n === 0)
        checks.push({
            code: "T1",
            title: t1,
            verdict: "untried",
            detail: "Chưa có lần gửi nào.",
        });
    else if (twice > 0)
        checks.push({
            code: "T1",
            title: t1,
            verdict: "fail",
            detail: `${twice} tin bị lập hóa đơn hai lần.`,
        });
    else if (once === n && unpublished === 0)
        checks.push({
            code: "T1",
            title: t1,
            verdict: "pass",
            detail: `${n}/${n} tin xử lý xong, mỗi tin đúng một lần.`,
        });
    else
        checks.push({
            code: "T1",
            title: t1,
            verdict: "pending",
            detail: `${once}/${n} tin đã xong; ${unpublished} tin chưa được xác nhận publish. Số còn lại đang chờ hoặc đang xử lý.`,
        });
    const t1b = "Các worker cùng chia việc";
    if (n < 2)
        checks.push({
            code: "T1",
            title: t1b,
            verdict: "untried",
            detail: 'Cần gửi từ 2 tin trở lên. Thử: bấm "Gửi 12 lượt".',
        });
    else if (perWorker.size >= 2)
        checks.push({ code: "T1", title: t1b, verdict: "pass", detail: split });
    else if (once < n)
        checks.push({
            code: "T1",
            title: t1b,
            verdict: "pending",
            detail: split || "Chưa worker nào xong tin nào.",
        });
    else
        checks.push({
            code: "T1",
            title: t1b,
            verdict: "fail",
            detail: `${split}: chỉ một worker làm hết (lúc đó đang có ${workers} worker kết nối).`,
        });
    // T2: tin bị giao lại (worker chết khi chưa ack) – xét mọi tin còn trong nhật ký.
    const all = allTrails(records, "work").filter((t) => !t.malformed);
    const again = all.filter((t) => t.steps.some((s) => s.redelivered));
    const t2 = "Giao lại: nhật ký không có xử lý thành công lặp";
    if (again.length === 0)
        checks.push({
            code: "T2",
            title: t2,
            verdict: "untried",
            detail: 'Chưa có tin nào phải giao lại. Thử: mục "Thử tình huống lỗi" ở trang Message Queue.',
        });
    else {
        const dup = again.filter(processedTwice).length;
        const done = again.filter(processedOnce).length;
        const ids = again.map((t) => seqOf(t.id)).join(", ");
        checks.push({
            code: "T2",
            title: t2,
            verdict: dup > 0 ? "fail" : done === again.length ? "pass" : "pending",
            detail: dup > 0
                ? `${dup} tin giao lại bị xử lý hai lần.`
                : `${again.length} tin được giao lại cho worker khác (${ids}); ${done}/${again.length} đã xong, không có bản ghi xử lý thành công lặp. Đối chiếu CSDL ở mục riêng.`,
        });
    }
    checks.push(badCheck(records, "work", 1));
    return checks;
}
/** Kịch bản (ii): exchange academic.events, mỗi hệ thống một queue riêng. */
export function pubsubChecks(records: EvRecord[], firstPublicationAt?: string): Check[] {
    const run = latestRun(records, "pubsub");
    const subs = subscribers(records);
    const checks: Check[] = [];
    const trails = run ? trailsOfRun(records, "pubsub", run).filter(t => !t.malformed) : [];
    const required = ["finance", "notification", "analytics"];
    const relevant = subs;
    let missing = 0, repeated = 0, wrongDelivery = 0, requiredUnavailable = false;
    const counts = relevant.map(s => {
        let got = 0, want = 0;
        for (const t of trails) {
            const expected = expects(s, t);
            if (required.includes(s.service) && !expected)
                requiredUnavailable = true;
            const mine = t.steps.filter(x => x.service === s.service);
            const n = mine.filter(x => x.status === "processed").length;
            const duplicate = mine.some(x => x.status === "duplicate");
            if (n > 1)
                repeated++;
            if (!expected && mine.length > 0)
                wrongDelivery++;
            if (expected) {
                want++;
                if (n === 1 || n === 0 && duplicate)
                    got++;
                else
                    missing++;
            }
        }
        return `${appName(s.service)} ${got}/${want}`;
    }).join(" · ");
    const waitingPublish = trails.filter(t => !t.published).length;
    const broken = repeated > 0 || wrongDelivery > 0;
    checks.push({ code: "T4", title: "Ba ứng dụng bắt buộc nhận đủ bản sao theo đăng ký", verdict: trails.length === 0 ? "untried" : broken ? "fail" : missing > 0 || requiredUnavailable || waitingPublish > 0 ? "pending" : "pass",
        detail: trails.length === 0 ? "Chưa có sự kiện hợp lệ trong lần gửi này." :
            broken ? `${repeated} sự kiện có xử lý lặp; ${wrongDelivery} bản sao nhận sai đăng ký.` :
                `${counts}.${waitingPublish ? ` Còn ${waitingPublish} sự kiện trong outbox.` : ""}${requiredUnavailable ? " Chưa đủ đăng ký của Finance, Notification và Analytics tại thời điểm phát." : ""}` });
    const added = subs.filter(s => !required.includes(s.service) && s.starts.some(x => x.new_queue && firstPublicationAt && Date.parse(firstPublicationAt) < Date.parse(x.ts)));
    const joined = added.find(s => trails.some(t => t.published && expects(s, t) && t.steps.some(x => x.service === s.service && x.status === "processed")));
    checks.push({ code: "T6", title: "Subscriber thêm sau tự tạo queue và nhận sự kiện mới", verdict: joined ? "pass" : "untried", detail: joined ?
            `${appName(joined.service)} có bản ghi queue mới và đã xử lý sự kiện sau khi tham gia. Đối chiếu mã Academic trong Git để chứng minh publisher không đổi.` :
            "Chạy audit-sub sau ba subscriber gốc với queue audit.events chưa tồn tại, rồi gửi sự kiện đăng ký mới. Khởi động lại queue cũ chỉ chứng minh nhận bù." });
    // T10: mọi tin còn trong nhật ký – exchange chỉ chép tin cho hệ thống đăng ký đúng loại đó.
    const all = allTrails(records, "pubsub").filter((t) => !t.malformed && t.published);
    let wrong = 0;
    const skipped = new Map<string, Map<string, number>>(); // hệ thống → loại tin → số tin không nhận
    for (const t of all)
        for (const s of subs) {
            if (!subscriptionAt(s, t.ts).joined)
                continue;
            if (expects(s, t))
                continue;
            if (t.steps.some((x) => x.service === s.service))
                wrong++;
            else {
                const m = skipped.get(s.service) ?? new Map<string, number>();
                m.set(t.eventType, (m.get(t.eventType) ?? 0) + 1);
                skipped.set(s.service, m);
            }
        }
    const t10 = "Mỗi hệ thống chỉ nhận loại tin mình đăng ký";
    if (wrong > 0)
        checks.push({
            code: "T10",
            title: t10,
            verdict: "fail",
            detail: `${wrong} bản sao tới nhầm hệ thống không đăng ký.`,
        });
    else if (skipped.size === 0)
        checks.push({
            code: "T10",
            title: t10,
            verdict: "untried",
            detail: 'Mới gửi tin đăng ký, mà hệ thống nào cũng nhận tin đăng ký. Thử: bấm "Hủy" một học phần, Nhật ký đăng ký mới sẽ không nhận tin hủy.',
        });
    else {
        const parts = [...skipped.entries()].map(([svc, m]) => {
            const kinds = [...m.entries()]
                .map(([type, k]) => `${k} tin ${TYPE_LABEL[type] ?? type}`)
                .join(", ");
            const sub = subs.find((s) => s.service === svc);
            const binding = sub?.starts[sub.starts.length - 1]?.binding;
            return `${appName(svc)} không nhận ${kinds}${binding ? ` (chỉ đăng ký ${binding})` : ""}`;
        });
        checks.push({
            code: "T10",
            title: t10,
            verdict: "pass",
            detail: `${parts.join("; ")}; không bản sao nào tới nhầm chỗ.`,
        });
    }
    const bad=latestBad(records,"pubsub");
    checks.push(badCheck(records, "pubsub", bad?subs.filter(s=>expects(s,bad.trail)).length:subs.length));
    return checks;
}
