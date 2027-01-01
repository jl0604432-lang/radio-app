"use client";
import { useEffect, useState } from "react";
import { VOICES, MODES, EMOTIONS, DEFAULTS, Settings } from "@/lib/voices";

const SLIDERS = [["speed","السرعة",-40,40],["pitch","طبقة الصوت",-20,20],["volume","شدة الصوت",-40,40],["energy","الطاقة",-30,30],
  ["feeling","شدة الانفعال",0,200],["pause","طول الوقفات",0,300],["emphasis","قوة التشديد",0,100],["range","التعبيرية",-40,40]] as const;
const CUES = ["Pause briefly","Pause dramatically","Speak slowly","Increase intensity","Lower voice","Emphasize the next sentence","Speak with reverence","Speak with authority","Return to normal tone"];
type Take = { name: string; url: string; ext: string };
type Project = { name: string; text: string; dict: string; s: Settings };

// Rule-based suggestion, not an AI model
function direct(t: string): [string, string] {
  if (/الرب|الله|المسيح|الإنجيل|مزمور|آمين/.test(t)) return ["قراءة كتابية ودينية", "خاشع"];
  if (/عاجل/.test(t)) return ["نشرة أخبار", "عاجل"];
  if (/عرض|خصم|الآن|اشتر/.test(t)) return ["إعلان", "متحمس"];
  if (/كان يا ما كان|ذات يوم/.test(t)) return ["قصة", "مشوّق"];
  if (/حزن|فراق|دموع|وداع/.test(t)) return ["عاطفي", "حزين"];
  return ["إذاعي", "محايد"];
}

export default function Studio() {
  const [text, setText] = useState("");
  const [dict, setDict] = useState("");
  const [s, setS] = useState<Settings>(DEFAULTS);
  const [format, setFormat] = useState<"mp3"|"wav">("mp3");
  const [takes, setTakes] = useState<Take[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const paragraphs = text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);

  useEffect(() => { try { setProjects(JSON.parse(localStorage.getItem("projects") ?? "[]")); } catch {} }, []);
  const save = () => {
    const name = text.trim().slice(0, 30);
    if (!name) return;
    const list = [{ name, text, dict, s }, ...projects.filter(p => p.name !== name)];
    setProjects(list);
    try { localStorage.setItem("projects", JSON.stringify(list)); } catch { setStatus("تعذّر الحفظ"); }
  };

  async function generate(jobs: [string, string][]) {
    setBusy(true);
    try {
      for (const [i, [name, body]] of jobs.entries()) {
        setStatus(`جارٍ التوليد ${i + 1} من ${jobs.length}…`);
        const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: body, settings: s, dict, format }) });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "فشل الطلب");
        const url = URL.createObjectURL(await res.blob());
        setTakes(t => [{ name, url, ext: format }, ...t]);
      }
      setStatus("اكتمل التوليد");
    } catch (e) { setStatus(e instanceof Error ? e.message : "خطأ"); }
    setBusy(false);
  }

  const select = (label: string, key: "voice"|"mode"|"emotion", options: [string,string][]) => (
    <label>{label}<select className="box" value={s[key]} onChange={e => setS({ ...s, [key]: e.target.value })}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>);
  const same = (o: object): [string,string][] => Object.keys(o).map(k => [k, k]);

  return (
    <main className="mx-auto max-w-5xl p-4 grid gap-4 md:grid-cols-[2fr_1fr]">
      <h1 className="text-3xl font-bold md:col-span-2 border-b-4 border-[#f2b84b] pb-2">استوديو الصوت العربي</h1>
      <section className="grid gap-3 content-start">
        <textarea aria-label="النص" className="box min-h-72 text-xl leading-loose" dir="rtl" value={text} onChange={e => setText(e.target.value)}
          placeholder="اكتب النص هنا. اترك سطرًا فارغًا بين الفقرات." />
        <select aria-label="إضافة توجيه" className="box" value="" onChange={e => setText(text + ` [${e.target.value}] `)}>
          <option value="">إضافة توجيه أداء في آخر النص</option>{CUES.map(c => <option key={c}>{c}</option>)}</select>
        <textarea aria-label="تصحيح النطق" className="box" value={dict} onChange={e => setDict(e.target.value)} placeholder="تصحيح النطق، كل سطر: الكلمة=نطقها المشكول" />
        <div className="flex flex-wrap gap-2">
          <button className="btn bg-[#f2b84b] text-[#14202b] font-bold" disabled={busy || !text.trim()} onClick={() => generate([["النص الكامل", text]])}>توليد النص كاملًا</button>
          <button className="btn" disabled={busy || !paragraphs.length} onClick={() => generate(paragraphs.map((p, i) => [`فقرة ${i+1}`, p]))}>توليد فقرة فقرة</button>
          <button className="btn" onClick={() => { const [mode, emotion] = direct(text); setS({ ...s, mode, emotion }); setStatus(`اقتراح المخرج: ${mode}، ${emotion}`); }}>اقترح الأداء</button>
          <button className="btn" onClick={save}>حفظ المشروع</button>
        </div>
        <p role="status">{status}</p>
        {paragraphs.map((p, i) => <div key={i} className="box flex gap-2 items-center"><span className="flex-1 truncate">{p}</span>
          <button className="btn" disabled={busy} onClick={() => generate([[`فقرة ${i+1}`, p]])}>توليد الفقرة</button></div>)}
        {takes.map(t => <div key={t.url} className="box grid gap-2"><span>{t.name}</span><audio controls src={t.url} className="w-full" />
          <a className="underline" href={t.url} download={`${t.name}.${t.ext}`}>تنزيل {t.ext.toUpperCase()}</a></div>)}
      </section>
      <aside className="grid gap-3 content-start">
        {select("الصوت", "voice", Object.entries(VOICES).map(([k, v]) => [k, v.label]))}
        {select("أسلوب الأداء", "mode", same(MODES))}
        {select("الحالة الشعورية", "emotion", same(EMOTIONS))}
        {SLIDERS.map(([k, l, min, max]) => <label key={k}>{l}: {s[k]}<input type="range" className="w-full accent-[#f2b84b]" min={min} max={max} value={s[k]} onChange={e => setS({ ...s, [k]: +e.target.value })} /></label>)}
        <label>صيغة الملف<select className="box" value={format} onChange={e => setFormat(e.target.value as "mp3"|"wav")}><option value="mp3">MP3</option><option value="wav">WAV</option></select></label>
        {projects.map(p => <button key={p.name} className="box text-start truncate" onClick={() => { setText(p.text); setDict(p.dict); setS(p.s); }}>{p.name}</button>)}
      </aside>
    </main>
  );
}
