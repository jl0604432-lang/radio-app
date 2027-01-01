import io, re, subprocess, threading
from pathlib import Path
from typing import Literal
import librosa, numpy as np, soundfile as sf, torch
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
from fastapi import FastAPI, HTTPException, Response
from pydantic import BaseModel

VOICES = Path(__file__).resolve().parent.parent / "voices"
DEVICE = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
model = ChatterboxMultilingualTTS.from_pretrained(device=DEVICE)
lock = threading.Lock()
app = FastAPI()

class Req(BaseModel):
    text: str
    dict: str = ""
    format: Literal["mp3", "wav"] = "mp3"
    voice: Literal["female", "male"]
    rate: float
    semitones: float
    volume: float
    pause: float
    exaggeration: float
    emphasis: float

def ffmpeg(data: bytes, args: list[str]) -> bytes:
    return subprocess.run(["ffmpeg", "-loglevel", "error", *args], input=data, capture_output=True, check=True).stdout

def speak(text, ref, sr, rate, semitones, volume, exag):
    torch.manual_seed(42)  # keeps delivery more consistent
    y = model.generate(text, language_id="ar", audio_prompt_path=str(ref),
                       exaggeration=min(max(exag, .25), 1.2), cfg_weight=.35 if exag > .6 else .5)
    y = y.squeeze().cpu().numpy().astype(np.float32)
    if abs(semitones) > .1:
        y = librosa.effects.pitch_shift(y, sr=sr, n_steps=semitones)
    tempo = min(max(1 + rate / 100, .6), 1.6)
    raw = ["-f", "f32le", "-ar", str(sr), "-ac", "1"]
    y = np.frombuffer(ffmpeg(y.tobytes(), [*raw, "-i", "pipe:0", "-filter:a", f"atempo={tempo}", *raw, "pipe:1"]), np.float32)
    return y * max(.1, 1 + volume / 100)

# rate %, semitones, volume %, exaggeration offsets
CUES = {"speak slowly": (-20, 0, 0, 0), "increase intensity": (0, .6, 20, .2), "lower voice": (0, -1, -30, -.1),
        "speak with reverence": (-15, -1, -8, -.2), "speak with authority": (-5, -1.2, 15, 0)}

@app.post("/tts")
def tts(r: Req):
    ref = VOICES / f"{r.voice}.wav"
    if not ref.exists():
        raise HTTPException(400, f"أضف تسجيلًا مرجعيًا في voices/{r.voice}.wav")
    text = r.text
    for line in r.dict.splitlines():
        a, _, b = line.partition("=")
        if a.strip() and b.strip():
            text = text.replace(a.strip(), b.strip())
    sr, out, spoke = model.sr, [], False
    tone, nxt = (0, 0, 0, 0), None
    silence = lambda s: out.append(np.zeros(int(sr * min(s * r.pause, 5)), np.float32))
    with lock:
        for part in re.findall(r"\[[^\]]*\]|[^\[\].،,؛;:؟?!…\n]+[.،,؛;:؟?!…]*|\n+", text):
            if part.startswith("["):  # cues are never spoken
                cue = part[1:-1].strip().lower()
                if cue == "pause briefly": silence(.5)
                elif cue == "pause dramatically": silence(1.6)
                elif cue == "emphasize the next sentence": nxt = (-r.emphasis * .2, 0, r.emphasis * .25, .15)
                elif cue == "return to normal tone": tone, nxt = (0, 0, 0, 0), None
                else: tone = CUES.get(cue, tone)
                continue
            if part.startswith("\n"):
                silence(.8)
                continue
            if not re.search(r"\w", part):
                continue
            t = nxt or tone
            # split very long unpunctuated runs, which the model handles poorly
            for chunk in re.findall(r".{1,250}(?:\s+|$)|\S+", part.strip()):
                out.append(speak(chunk, ref, sr, r.rate + t[0], r.semitones + t[1], r.volume + t[2], r.exaggeration + t[3]))
                spoke = True
            end = part.rstrip()[-1]
            silence(.55 if end in ".؟?!…" else .35 if end in "؛;:" else .2 if end in "،," else .05)
            if end in ".؟?!…": nxt = None
    if not spoke:
        raise HTTPException(400, "لا يوجد نص للقراءة")
    buf = io.BytesIO()
    sf.write(buf, np.clip(np.concatenate(out), -1, 1), sr, format="WAV", subtype="PCM_16")
    if r.format == "wav":
        return Response(buf.getvalue(), media_type="audio/wav")
    mp3 = ffmpeg(buf.getvalue(), ["-i", "pipe:0", "-b:a", "128k", "-f", "mp3", "pipe:1"])
    return Response(mp3, media_type="audio/mpeg")
