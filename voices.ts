export const VOICES = {
  female: { label: "صوت نسائي شامي", pitch: 0 },
  male: { label: "صوت رجالي فصيح", pitch: 0 },
};
// [rate %, pitch %, volume %, pause multiplier]
export type Preset = [number, number, number, number];
export const MODES: Record<string, Preset> = {
  "إذاعي": [0,0,5,1], "إعلان": [8,4,12,.8], "وثائقي": [-6,-2,0,1.2], "قراءة كتابية ودينية": [-14,-5,-3,1.6],
  "وعظ": [-6,-1,6,1.4], "خطاب رسمي": [-6,-2,5,1.3], "نشرة أخبار": [5,0,4,.8], "قصة": [-5,1,0,1.2],
  "درامي": [-9,-2,4,1.5], "عاطفي": [-10,0,-4,1.3], "ملهم": [-2,2,8,1.2], "شعر": [-14,0,0,1.6], "محادثة": [2,0,0,.9],
};
export const EMOTIONS: Record<string, Preset> = {
  "محايد": [0,0,0,1], "سعيد": [6,6,5,.9], "حزين": [-12,-6,-10,1.3], "جاد": [-3,-3,2,1.1], "هادئ": [-8,-3,-8,1.2],
  "متحمس": [12,8,12,.8], "واثق": [0,-1,6,1], "ملهم": [2,3,8,1.1], "روحاني": [-10,-3,-5,1.4], "خاشع": [-13,-5,-8,1.5],
  "حازم": [-3,-4,10,1.1], "مؤثر": [-8,1,-3,1.2], "درامي": [-7,-2,6,1.4], "مشوّق": [-6,-4,-6,1.5],
  "حنون": [-7,1,-7,1.2], "عاجل": [15,4,10,.6], "متأمل": [-11,-3,-6,1.5],
};
export type Settings = { voice: keyof typeof VOICES; mode: string; emotion: string; speed: number; pitch: number;
  volume: number; energy: number; feeling: number; pause: number; emphasis: number; range: number };
export const DEFAULTS: Settings = { voice: "female", mode: "إذاعي", emotion: "محايد", speed: 0, pitch: 0,
  volume: 0, energy: 0, feeling: 100, pause: 100, emphasis: 50, range: 0 };

// Chatterbox expressiveness per emotion (0.5 is neutral)
const EXAG: Record<string, number> = { "محايد": .5, "سعيد": .65, "حزين": .45, "جاد": .4, "هادئ": .3, "متحمس": .85,
  "واثق": .55, "ملهم": .7, "روحاني": .35, "خاشع": .3, "حازم": .6, "مؤثر": .7, "درامي": .85, "مشوّق": .6,
  "حنون": .45, "عاجل": .7, "متأمل": .3 };

export function resolve(s: Settings) {
  const m = MODES[s.mode] ?? MODES["إذاعي"], e = EMOTIONS[s.emotion] ?? EMOTIONS["محايد"];
  const v = s.voice === "male" ? VOICES.male : VOICES.female;
  const k = s.feeling / 100;
  return {
    voice: s.voice === "male" ? "male" : "female",
    rate: m[0] + e[0] * k + s.speed + s.energy * .4,
    semitones: (v.pitch + m[1] + e[1] * k + s.pitch) / 5,
    volume: m[2] + e[2] * k + s.volume + s.energy * .5,
    pause: m[3] * e[3] * s.pause / 100,
    exaggeration: .5 + ((EXAG[s.emotion] ?? .5) - .5) * k + s.range / 100,
    emphasis: s.emphasis,
  };
}
