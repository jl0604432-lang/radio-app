import { resolve } from "@/lib/voices";

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(req: Request) {
  try {
    const { text, settings, dict, format } = await req.json();
    if (typeof text !== "string" || !text.trim() || text.length > 5000) return fail("أدخل نصًا لا يتجاوز 5000 حرف", 400);
    const res = await fetch(`${process.env.TTS_URL ?? "http://127.0.0.1:8000"}/tts`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, dict: String(dict ?? ""), format: format === "wav" ? "wav" : "mp3", ...resolve(settings) }),
    });
    if (!res.ok) return fail((await res.json().catch(() => ({}))).detail ?? "فشل توليد الصوت", 502);
    return new Response(res.body, { headers: { "Content-Type": res.headers.get("content-type")! } });
  } catch {
    return fail("تعذّر الوصول إلى محرك الصوت المحلي أو انتهت المهلة. تأكد أنه يعمل، أو ولّد فقرة فقرة.", 503);
  }
}
