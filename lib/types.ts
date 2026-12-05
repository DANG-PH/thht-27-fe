// Kiểu dữ liệu nhận từ Dashboard API. EvRecord khớp với evidence.Record bên Go.

export type Status =
  | "queued" // Academic đã ghi vào outbox, chờ relay gửi
  | "published"
  | "received"
  | "processed"
  | "rejected"
  | "requeued"
  | "dead-lettered"
  | "duplicate" // nhận trùng, bị chặn nhờ idempotent consumer
  | "subscribed"; // consumer bắt đầu đọc queue (kèm binding ở kịch bản ii)

export type EventType = "student.enrolled" | "student.dropped";

export interface EvRecord {
  ts: string;
  service: string;
  instance: string;
  scenario: string; // "work" | "pubsub"
  queue?: string;
  event_id: string;
  event_type?: EventType | string;
  status: Status;
  redelivered?: boolean;
  note?: string;
  student_id?: string;
  course_id?: string;
  binding?: string;
  new_queue?: boolean;
}

export interface QueueInfo {
  name: string;
  messages_ready: number;
  messages_unacknowledged: number;
  consumers: number;
}

/** Một binding của exchange academic.events, đọc thẳng từ broker. */
export interface BindingInfo {
  queue: string;
  key: string;
}

export interface QueuesPayload {
  queues: QueueInfo[];
  bindings?: BindingInfo[];
  error?: string;
  outbox_pending?: number; // -1 = không hỏi được Academic
}

export type ConnState = "connecting" | "open" | "error";

/** Một tin đang nằm trong hộp lỗi academic.dead-letter (GET /api/dead-letters). */
export interface DeadLetter {
  detail?: string;
  test_message?: boolean;
  message_id: string;
  body: string;
  queue: string; // queue đã từ chối tin (header x-death)
  reason: string; // rejected / expired / maxlen
  count: number;
  time: number; // giây Unix, 0 = không rõ
  routing_key: string;
}

export interface DeadLettersPayload {
  total: number;
  messages: DeadLetter[];
  error?: string;
}

export interface RunSummary { run: string; count: number; created_at: number; enrolled?: number; dropped?: number; malformed?: number }
export interface RunEvent { event_id: string; event_type: string; student_id: string; course_id: string; malformed: boolean; created_at: number; published_at: number | null; invoice_count: number | null }
export interface DiagramTotals { published: number; processed: Record<string, number>; duplicates: Record<string, number> }
export interface RunPayload { totals?: DiagramTotals; first_publication_at?: string; runs: RunSummary[]; run: string; scenario: string; events: RunEvent[]; records: EvRecord[]; database_verified: boolean; database_error?: string; checked_at: string }
export interface AcceptedRun { run: string; target: string; event_ids: string[]; mode?: string; event_type?: string; created_at?: number }
