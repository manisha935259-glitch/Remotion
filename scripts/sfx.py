"""Sound design — sab SFX code se generate hote hain (koi download nahi).

Kya bajta hai:
  whoosh  : har scene change par (transition ke saath)
  riser   : HUD counter shuru hone se pehle
  impact  : counter poora hone par
  blip    : model label / magnifier callout khulte waqt
  shimmer : diagram (light-day / flyby / heliopause) ke visuals par

`director.py` ke banaye input_props.json se beat timings padhta hai, isliye SFX
voice ke saath exactly usi frame par bajta hai.
"""

import json
import math
import os
import random
import struct
import wave

SR = 48000
LEAD = 0.35  # src/engine.tsx ke LEAD jaisa


# ---------------------------------------------------------------- synthesis
def _env(i, n, attack=0.02, release=0.35):
    """0..1 envelope: attack + exponential decay."""
    a = max(1, int(attack * SR))
    if i < a:
        return i / a
    r = max(1, int(release * SR))
    k = (i - a) / r
    return math.exp(-3.2 * k) if k > 0 else 1.0


def whoosh(dur=0.75, seed=1):
    rnd = random.Random(seed)
    n = int(dur * SR)
    out, lp = [], 0.0
    for i in range(n):
        t = i / n
        cut = 0.02 + 0.5 * math.sin(math.pi * t)  # band "khulta" hai phir band
        x = rnd.uniform(-1, 1)
        lp += cut * (x - lp)
        swell = math.sin(math.pi * t) ** 1.6
        out.append(lp * swell)
    return out


def riser(dur=1.3, seed=2):
    n = int(dur * SR)
    rnd = random.Random(seed)
    out, lp = [], 0.0
    for i in range(n):
        t = i / n
        f = 180 + 900 * (t ** 1.7)
        s = math.sin(2 * math.pi * f * i / SR)
        x = rnd.uniform(-1, 1)
        lp += 0.12 * (x - lp)
        out.append((0.55 * s + 0.45 * lp) * (t ** 1.3))
    return out


def impact(dur=1.5, seed=3):
    n = int(dur * SR)
    rnd = random.Random(seed)
    out, lp = [], 0.0
    for i in range(n):
        t = i / SR
        thump = math.sin(2 * math.pi * (58 - 18 * min(1.0, t / dur)) * t)
        body = thump * math.exp(-2.6 * t)
        x = rnd.uniform(-1, 1)
        lp += 0.05 * (x - lp)
        burst = lp * math.exp(-22 * t) * 1.6
        out.append((0.85 * body + burst) * 0.9)
    return out


def blip(dur=0.22, seed=4):
    n = int(dur * SR)
    out = []
    for i in range(n):
        t = i / SR
        s = math.sin(2 * math.pi * 1180 * t) + 0.4 * math.sin(2 * math.pi * 1760 * t)
        out.append(s * math.exp(-14 * t) * 0.55)
    return out


def shimmer(dur=1.1, seed=5):
    n = int(dur * SR)
    out = []
    for i in range(n):
        t = i / SR
        a = math.sin(2 * math.pi * 1320 * t) * 0.5
        b = math.sin(2 * math.pi * 1980 * t + 1.1) * 0.32
        c = math.sin(2 * math.pi * 2970 * t + 2.3) * 0.2
        env = min(1.0, t / 0.12) * math.exp(-2.4 * t)
        out.append((a + b + c) * env * 0.6)
    return out


# ---------------------------------------------------------------- plan
def _cue_t(obj):
    t = obj.get("t")
    return float(t) if isinstance(t, (int, float)) else None


def build_plan(beats):
    """[{'t': seconds, 'name': ..., 'gain': ...}, ...]"""
    ev = []
    for i, b in enumerate(beats):
        scene = b.get("scene")
        start = float(b.get("start", 0))
        # beat ke andar ke saare cue times (labels/hud/diagram/spots) beat-relative hote hain,
        # kyunki Remotion me har beat apni Sequence me 0 se chalta hai.
        at = lambda t: max(0.0, start + float(t))

        # scene change
        ev.append({"t": max(0.0, start + 0.02), "name": "whoosh", "gain": 0.5 if i else 0.35})

        # HUD counters
        for h in b.get("hud") or []:
            t = _cue_t(h)
            if t is None:
                continue
            if h.get("kind") == "counter":
                ev.append({"t": at(t - 1.25), "name": "riser", "gain": 0.34})
                ev.append({"t": at(t + float(h.get("dur", 2)) + 0.05), "name": "impact", "gain": 0.4})
            else:
                ev.append({"t": at(t - 0.9), "name": "riser", "gain": 0.26})

        # model labels
        for L in b.get("labels") or []:
            t = _cue_t(L)
            if t is not None:
                ev.append({"t": at(t), "name": "blip", "gain": 0.26})

        # magnifier callouts
        for lens in (b.get("diagram") or {}).get("lens") or []:
            t = _cue_t(lens)
            if t is not None:
                ev.append({"t": at(t), "name": "blip", "gain": 0.3})

        # drawn diagrams
        if scene == "DIAGRAM" and (b.get("diagram") or {}).get("kind"):
            d = b["diagram"]
            marks = []
            for key in ("start", "pulse", "cross", "bend", "end"):
                v = d.get(key)
                if isinstance(v, dict) and _cue_t(v) is not None:
                    marks.append(at(_cue_t(v)))
            ev.append({"t": min(marks) if marks else start, "name": "shimmer", "gain": 0.3})

    ev.sort(key=lambda e: e["t"])
    return ev


# ---------------------------------------------------------------- render
LIB = {"whoosh": whoosh, "riser": riser, "impact": impact, "blip": blip, "shimmer": shimmer}


def render(events, seconds, out_path, master=1.0):
    n = int(seconds * SR) + SR // 2
    buf = [0.0] * n
    cache = {}
    for e in events:
        name = e["name"]
        if name not in cache:
            cache[name] = LIB[name]()
        smp = cache[name]
        s0 = int(e["t"] * SR)
        g = float(e["gain"]) * master
        for i, v in enumerate(smp):
            j = s0 + i
            if 0 <= j < n:
                buf[j] += v * g

    # soft clip + thoda headroom
    peak = max((abs(v) for v in buf), default=0.0) or 1.0
    norm = min(1.0, 0.85 / peak)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with wave.open(out_path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        frames = bytearray()
        for v in buf:
            x = max(-1.0, min(1.0, v * norm))
            s = int(x * 32000)
            frames += struct.pack("<hh", s, s)
        w.writeframes(bytes(frames))
    return out_path


def build(props_path="input_props.json", out_path="public/sfx/sfx.wav", master=1.0):
    props = json.load(open(props_path, encoding="utf-8"))
    beats = props["beats"]
    total = max(float(b["end"]) for b in beats) + 0.5
    events = build_plan(beats)
    render(events, total, out_path, master)
    return events, total


if __name__ == "__main__":
    ev, total = build()
    counts = {}
    for e in ev:
        counts[e["name"]] = counts.get(e["name"], 0) + 1
    print(f"sfx: {len(ev)} events, {total:.1f}s -> public/sfx/sfx.wav")
    print("   ", ", ".join(f"{k}×{v}" for k, v in sorted(counts.items())))
