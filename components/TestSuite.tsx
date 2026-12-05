"use client";
import { useEffect, useState } from "react";

const CASES = [
  {id:"T1",group:"Đúng yêu cầu Chủ đề 07",title:"Một hàng đợi, ba worker chia việc",action:"Gửi 12 đăng ký tới finance.work với W1, W2, W3 cùng chạy.",expect:"Cả ba worker có việc; mỗi sự kiện chỉ tạo một hóa đơn, tổng 12 hóa đơn."},
  {id:"T4",group:"Đúng yêu cầu Chủ đề 07",title:"Một sự kiện tới ba ứng dụng",action:"Gửi 5 đăng ký tới Finance, Notification và Analytics, mỗi bên có queue riêng.",expect:"Cùng Event ID xuất hiện ở cả ba bên; mỗi bên nhận đủ 5 bản sao."},
  {id:"T6",group:"Đúng yêu cầu Chủ đề 07",title:"Thêm ứng dụng, giữ nguyên bên gửi",action:"Gửi tin với ba ứng dụng gốc. Sau đó tạo subscriber Audit với queue mới rồi gửi tiếp.",expect:"Audit nhận tin mới, không nhận tin trước khi queue tồn tại; tệp chạy Academic giữ nguyên SHA256."},
  {id:"T10",group:"Đúng yêu cầu Chủ đề 07",title:"Ứng dụng chỉ nhận loại tin đã đăng ký",action:"Gửi đăng ký và hủy; Audit chỉ đăng ký student.enrolled.",expect:"Ba ứng dụng gốc nhận cả hai loại. Audit nhận đăng ký và không nhận tin hủy."},
  {id:"T3",group:"Yêu cầu chung: kiểm thử lỗi",title:"Tin sai được từ chối và giữ trong hộp lỗi",action:"Gửi 3 tin hợp lệ và 1 tin cố ý thiếu dữ liệu.",expect:"Tin hợp lệ xử lý đủ; tin sai bị từ chối và xuất hiện trong dead-letter queue với lý do rejected."},
  {id:"T2",group:"Bổ sung: độ tin cậy và đánh đổi",title:"Worker dừng khi đang giữ tin",action:"Cho W1 dừng trước khi báo xử lý xong.",expect:"RabbitMQ giao lại tin cho worker còn sống; mọi sự kiện vẫn có đúng một hóa đơn."},
  {id:"T5",group:"Bổ sung: độ tin cậy và đánh đổi",title:"Ứng dụng tạm ngừng rồi nhận bù",action:"Dừng Notification, gửi 5 sự kiện rồi bật lại.",expect:"Queue riêng giữ 5 tin; sau khi bật lại, Notification nhận đủ."},
  {id:"T7",group:"Bổ sung: độ tin cậy và đánh đổi",title:"Gửi tin khi chưa có worker",action:"Gửi 5 sự kiện khi không có consumer.",expect:"5 tin chờ trong queue, chưa bị mất hoặc báo xử lý thành công."},
  {id:"T8",group:"Bổ sung: độ tin cậy và đánh đổi",title:"Khởi động lại broker, tin chờ còn nguyên",action:"Khởi động lại RabbitMQ sau T7 rồi bật worker.",expect:"5 tin vẫn còn và được xử lý đủ sau khi worker hoạt động."},
  {id:"T9",group:"Bổ sung: độ tin cậy và đánh đổi",title:"Đo tác dụng của việc thêm worker",action:"Đo cùng 12 sự kiện với một worker, sau đó ba worker; mỗi việc chậm 500 ms.",expect:"Ba worker hoàn thành nhanh hơn trong điều kiện thử; nhật ký ghi thời gian thực, không giả lập số."},
  {id:"T11a",group:"Bổ sung: độ tin cậy và đánh đổi",title:"Đối chứng: có thể lập trùng nếu không chặn trùng",action:"Tắt idempotency; W1 dừng sau khi ghi hóa đơn nhưng trước khi ack.",expect:"Phải phát hiện hóa đơn trùng từ CSDL. ĐẠT ở đây nghĩa là phát hiện đúng lỗi đã chủ động tạo."},
  {id:"T11b",group:"Bổ sung: độ tin cậy và đánh đổi",title:"Chặn lập trùng bằng giao dịch và Event ID",action:"Lặp lại T11a với idempotency bật.",expect:"Worker nhận lại tin nhưng bỏ qua tác dụng đã thực hiện; mỗi sự kiện chỉ một hóa đơn."},
  {id:"T12",group:"Bổ sung: độ tin cậy và đánh đổi",title:"Consumer tự kết nối lại",action:"Khởi động lại broker khi worker đang chạy, rồi gửi 6 sự kiện.",expect:"Worker kết nối lại mà không khởi động lại tiến trình, xử lý đủ 6 sự kiện."},
  {id:"T13",group:"Bổ sung: độ tin cậy và đánh đổi",title:"Broker ngừng, Academic giữ tin để gửi bù",action:"Dừng broker, gửi 4 đăng ký qua HTTP rồi bật broker.",expect:"HTTP 202; outbox giữ 4 sự kiện khi broker tắt và gửi bù đủ khi broker hoạt động."},
];
type Verdict = "pass"|"fail"|"incomplete";
type CaseRun = {job:string;verdict:Verdict;finished_at?:number};
type LabState = {id?:string;status:string;phase?:string;selection?:string;requested_cases?:string[];started_at?:number;finished_at?:number;results?:Record<string,Verdict>;case_runs?:Record<string,CaseRun>;error?:string;source_commit?:string};

function CaseLog({id,job}:{id:string;job?:string}) {
  const [log,setLog]=useState(""); const [error,setError]=useState("");
  return <details className="case-log" onToggle={async e=>{
    if(!e.currentTarget.open||log||!job)return;
    try {const r=await fetch(`/api/tests?case=${id}&job=${job}`,{cache:"no-store"});if(!r.ok)throw new Error(await r.text());setLog(await r.text());setError("");}catch {setError("Chưa có nhật ký cho ca này. Thử mở lại sau khi ca chạy xong.");}
  }}><summary>Đọc nhật ký kiểm chứng</summary>{error?<p role="status">{error}</p>:<pre>{log||"Đang lấy nhật ký…"}</pre>}</details>;
}

export function TestSuite() {
  const [state,setState]=useState<LabState>({status:"loading"});
  const [error,setError]=useState(""); const [starting,setStarting]=useState(false);
  useEffect(()=>{
    let stopped=false;
    async function load(){try{const r=await fetch("/api/tests",{cache:"no-store",signal:AbortSignal.timeout(8000)});const data=await r.json();if(!r.ok)throw new Error(data.error);if(!stopped){setState(data);setError("");}}catch{if(!stopped)setError("Chưa lấy được trạng thái máy chủ; chưa thể kết luận kiểm thử.");}}
    void load();const timer=setInterval(load,2000);return()=>{stopped=true;clearInterval(timer);};
  },[]);
  async function start(selected="all"){
    setStarting(true);setError("");
    try{const r=await fetch("/api/tests",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({case:selected})});const data=await r.json();if(!r.ok)throw new Error(data.error);setState(previous=>({...data,case_runs:previous.case_runs,results:{},phase:"Đang khởi động môi trường riêng"}));}
    catch(e){setError(e instanceof Error?e.message:"Không khởi động được bộ kiểm thử.");}
    finally{setStarting(false);}
  }
  const results=state.results??{};const done=Object.keys(results).length;
  const requested=state.requested_cases??CASES.map(c=>c.id);const total=requested.length;
  const runLabel=state.selection&&state.selection!=="all"?`ca ${state.selection}`:"toàn bộ";
  const passed=Object.values(results).filter(x=>x==="pass").length;
  const running=starting||state.status==="running";
  return <div className="test-suite">
    <section className="suite-start" aria-labelledby="suite-heading">
      <div><p className="suite-kicker">Kiểm chứng bài làm · RabbitMQ thật</p><h2 id="suite-heading">Kiểm tra đầy đủ yêu cầu bài</h2>
      <p>Mở một ca để chạy lại ngay, hoặc chạy toàn bộ 14 ca.</p></div>
      <button type="button" className="btn btn-primary" onClick={()=>start()} disabled={running||["disabled","loading"].includes(state.status)}>{running?`Đang chạy ${runLabel}…`:"Chạy toàn bộ 14 ca"}</button>
      <p className="suite-note">Khoảng 5–10 phút. Chạy trong môi trường riêng; bạn vẫn dùng được hai trang demo. Có thể rời trang rồi quay lại xem tiến độ.</p>
    </section>
    {(error||state.error)&&<p className="banner bad" role="alert">{error||state.error}</p>}
    <section className={`suite-status ${state.status}`} aria-label="Tiến độ kiểm thử" aria-live="polite">
      <b>{running?`Đang chạy ${runLabel} · ${done}/${total} ca đã có kết quả`:state.status==="passed"?`Hoàn tất ${runLabel} · ${passed}/${total} ca đạt`:state.status==="failed"?`Cần kiểm tra ${runLabel} · ${passed}/${total} ca đạt`:state.status==="disabled"?"Chưa bật môi trường kiểm thử":state.status==="loading"?"Đang lấy kết quả bộ kiểm thử…":"Chưa chạy bộ kiểm thử"}</b>
      {running&&<><progress value={done} max={total}/><span>{state.phase}</span></>}
      {state.started_at&&<small>Bắt đầu: {new Date(state.started_at*1000).toLocaleString("vi-VN",{timeZone:"Asia/Bangkok"})}{state.finished_at?` · Kết thúc: ${new Date(state.finished_at*1000).toLocaleTimeString("vi-VN",{timeZone:"Asia/Bangkok"})}`:""}</small>}
      {state.id&&<a href={`/api/tests?case=output&job=${state.id}`} target="_blank" rel="noreferrer">Nhật ký toàn bộ lần chạy ↗</a>}
    </section>
    {[...new Set(CASES.map(c=>c.group))].map(group=><section className="suite-group" key={group}><h3>{group}</h3>
      {CASES.filter(c=>c.group===group).map(c=>{
        const active=running&&requested.includes(c.id);
        const current=results[c.id];const last=state.case_runs?.[c.id];
        const incomplete=state.status==="failed"&&requested.includes(c.id)&&!current;
        const verdict=incomplete?"incomplete":current??last?.verdict;
        const job=current?state.id:last?.job;
        const at=current?state.finished_at:last?.finished_at;
        const label=active&&!current?(total===1?"Đang chạy…":"Chờ kết quả"):verdict==="pass"?"Đạt":verdict==="fail"?"Cần kiểm tra":verdict==="incomplete"?"Chưa hoàn tất":state.status==="loading"?"Đang tải…":"Chưa chạy";
        return <details className={`suite-case ${active&&!current?"waiting":verdict??"waiting"}`} key={c.id} id={c.id}>
        <summary><span className="case-code">{c.id}</span><span className="case-name">{c.title}</span><span className="case-verdict">{label}</span></summary>
        <div className="case-body"><p><b>Cách thử:</b> {c.action}</p><p><b>Kết quả mong đợi:</b> {c.expect}</p>
          <div className="case-actions"><button type="button" className="btn btn-primary btn-sm" disabled={running||["disabled","loading"].includes(state.status)} onClick={()=>start(c.id)}>{active?(total===1?`Đang chạy ${c.id}…`:"Đang chạy cả bộ…"):"Chạy lại ca này"}</button>
          <span>{active?(total===1?state.phase:current?"Đã đối chiếu xong; nhật ký lưu khi lượt chạy kết thúc.":"Đang chờ đến ca này trong bộ kiểm thử."):"Tự chuẩn bị điều kiện và đối chiếu trong môi trường riêng."}</span></div>
          {!active&&at&&<p className="case-last">Lần kiểm tra gần nhất: {new Date(at*1000).toLocaleString("vi-VN",{timeZone:"Asia/Bangkok"})} · {label}</p>}
          {!active&&!incomplete&&job&&(verdict==="pass"||verdict==="fail")&&<CaseLog key={`${c.id}-${job}`} id={c.id} job={job}/>}
        </div>
      </details>;})}
    </section>)}
    <p className="hint">Mỗi ca giữ kết quả lần chạy gần nhất và nhật ký tương ứng. Chạy lại một ca không xóa kết quả các ca khác.</p>
  </div>;
}
