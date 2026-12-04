export const dynamic = "force-dynamic";
const DASHBOARD = process.env.DASHBOARD_URL ?? "http://127.0.0.1:8080";
export async function GET(request: Request) {
    try {
        const query = new URL(request.url).search;
        const upstream = await fetch(`${DASHBOARD}/api/runs${query}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
        return new Response(await upstream.text(), { status: upstream.status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
    }
    catch {
        return Response.json({ error: "Chưa kết nối được Dashboard API." }, { status: 502 });
    }
}
