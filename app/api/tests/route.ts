export const dynamic = "force-dynamic";
const DASHBOARD = process.env.DASHBOARD_URL ?? "http://127.0.0.1:8080";

async function proxy(req: Request, method: "GET" | "POST") {
  if (method === "POST") {
    const origin = req.headers.get("origin");
    if (!origin || origin !== new URL(req.url).origin) return Response.json({error:"Yêu cầu phải xuất phát từ trang kiểm thử."},{status:403});
  }
  const code = new URL(req.url).searchParams.get("case");
  const job = new URL(req.url).searchParams.get("job");
  const query = method === "GET" && code ? `?case=${encodeURIComponent(code)}${job?`&job=${encodeURIComponent(job)}`:""}` : "";
  const body = method === "POST" ? await req.text() : undefined;
  if (body && body.length > 1024) return Response.json({error:"Yêu cầu quá lớn."},{status:413});
  try {
    const response = await fetch(`${DASHBOARD}/api/tests${query}`, {method,body,headers:method==="POST"?{Origin:req.headers.get("origin")??"","Content-Type":"application/json"}:undefined,cache:"no-store",signal:AbortSignal.timeout(8000)});
    return new Response(await response.text(), {status:response.status,headers:{"Content-Type":response.headers.get("content-type")??"application/json", "Cache-Control":"no-store"}});
  } catch {
    return Response.json({error:"Chưa kết nối được dịch vụ kiểm thử. Hãy thử lại."},{status:502});
  }
}
export function GET(req: Request) { return proxy(req,"GET"); }
export function POST(req: Request) { return proxy(req,"POST"); }
