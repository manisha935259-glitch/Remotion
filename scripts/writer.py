"""Topic/facts -> Hinglish script (beats list) — resilient by design.

Flow:
  1. LLM (free chain: Gemini -> Groq) se script, 2 chhote hisson me (bada output truncate
     na ho — Gemini ne 8192 tokens par JSON beech me kaat diya tha)
  2. Har hisse ko schema se validate (word limit, banned phrases, shots/queries)
  3. Kahin bhi fail -> `writer_offline` (0 API) — pipeline kabhi nahi rukti
  4. `script.gen.json` = beats ki **list** (director ko yahi chahiye)
     `writer_report.json` = kaun jeeta, kya error aaye

Usage:
  python3 scripts/writer.py --facts topics/black-hole.json --out script.gen.json
"""

import argparse
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, "scripts")
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

import llm  # noqa: E402
import writer_offline  # noqa: E402

BANNED = [
    "is video me hum jaanenge", "aaj hum baat karenge", "is video mein aapka swagat",
    "dosto", "namaskar dosto", "chaliye shuru karte hain", "aaj ki video me",
    "in this video", "let us understand", "as we all know",
]

CHUNK = int(os.environ.get("WRITER_CHUNK", "6"))

SCHEMA = """{"beats": [
  {
    "scene": "SHOTS",
    "tag": "chhota tag (max 5 shabd)",
    "chapter": {"n": "01", "title": "chapter naam", "sub": "date/place"},
    "pause": 0.8,
    "tts": "Devanagari Hindi — jo voice bolega",
    "cap": "Hinglish caption (Latin) — 3 se 12 shabd",
    "shots": [
      {"id": "0a", "t_frac": 0.0,
       "media": {"type": "image", "queries": ["english search words"], "min_width": 900},
       "trans": "fade|zoom|slide|whip|iris|wipe|rack|blinds",
       "move": "push|pull|panL|panR|panU|panD|still",
       "label": "optional english label"}
    ]
  }
]}"""


def facts_text(facts):
    out = []
    for f in facts or []:
        if isinstance(f, dict):
            label, value = f.get("label") or "", f.get("value") or ""
            out.append(f"- {label}: {value}" if label else f"- {value}")
        else:
            out.append(f"- {f}")
    return "\n".join(out) or "- (koi fact nahi diya — sirf nishchit baatein likho)"


def build_prompt(topic, angle, facts, n, part_of=None, keywords=None):
    part = ""
    if part_of:
        idx, total = part_of
        part = (f"\nYe script ka hissa {idx} hai: **sirf {n} beats** do (poori script {total} beats ki hai). "
                f"Pehle hisse ke baad ki kahani aage badhao, repeat mat karo.\n")
    kw = ("\nSEARCH KEYWORDS (media ke liye madad): " + ", ".join(keywords)) if keywords else ""
    return f"""Tum ek space documentary ke Hindi script writer ho. Tone: shaant, cinematic, facts-first.
Channel: Hinglish captions + shudh Hindi voiceover. Audience: India, 16-40 saal.
{part}
TOPIC: {topic}
ANGLE: {angle or "(channel decide kare)"}
BEATS: {n}
{kw}

FACTS (sirf inhi ka istemal karo — koi naya number/date/naam mat banao):
{facts_text(facts)}

RULES:
1. Pehla beat 15 shabd ke andar ka HOOK — sawaal ya chauka dene wali line. Koi intro nahi.
2. Har beat me ek hi idea. `tts` Devanagari me, `cap` Hinglish (Latin) me — matlab same.
   **Technical/English shabd (black hole, event horizon, telescope, galaxy, NASA, M87,
   Sagittarius A*) `tts` me bhi Latin me likho** — voice unhe theek bolti hai aur
   caption unhi shabdon se banti hai (Devanagari me likhne par "blaik hol" jaisa aata hai).
3. `cap` 3-12 shabd. Lamba caption screen par bura lagta hai.
4. Har beat me ek concrete cheez — number, date, naam, jagah. Hawa-hawai line mana hai.
5. Ye phrases bilkul band: {", ".join(BANNED)}.
6. Chapter marker sirf wahan jahan naya hissa shuru ho (max 6), `n` "01".."06".
7. Har beat me 3 `shots`: `t_frac` 0.0, 0.34, 0.68. Jab cheez **chalti hui** ho
   (rocket launch, telescope ghoomta hua, timelapse, computer animation, explosion)
   to us shot ke `media` me `"type": "video"` bhi daalo (beat me max 1 video) —
   real footage slideshow se hamesha behtar lagta hai. Har shot ke `media.queries` me English
   words jo NASA/Wikimedia par **asli** photo layen — **2-4 shabd, chhoti query**
   (jaise "M87 black hole", "event horizon telescope", "LIGO laser"), nahi ki lambi line
   aur nahi generic "cinematic space".
8. `trans`/`move` rotate karo — lagatar same transition nahi. `scene` sirf "SHOTS" rakho.
9. `label` sirf NAAM / DORI / SAAL / specific word (2-3 shabd, English, jaise
   "Sagittarius A*", "55 million light-years", "2019"). Koi sentence, koi Hinglish
   phrase, koi "hook"/"intro" type text nahi — screen par caption ke alawa sirf yahi dikhta hai.
10. Sirf JSON do — koi explanation, koi ```fence nahi.

SCHEMA:
{SCHEMA}"""


def _norm_beat(i, b):
    if not isinstance(b, dict):
        raise ValueError(f"beat {i} dict nahi hai")
    if b.get("scene") not in writer_offline.SCENES:
        b["scene"] = "SHOTS"
    if not (b.get("tts") or "").strip():
        raise ValueError(f"beat {i}: tts khaali")
    cap = (b.get("cap") or "").strip()
    if not cap:
        raise ValueError(f"beat {i}: cap khaali")
    if writer_offline.words(cap) > 14:
        raise ValueError(f"beat {i}: caption bahut lamba ({writer_offline.words(cap)} shabd)")
    low = cap.lower()
    for bad in BANNED:
        if bad in low:
            raise ValueError(f"beat {i}: banned phrase '{bad}'")
    b["cap"] = cap
    b.setdefault("pause", 0.8)
    shots = b.get("shots") or []
    for k, sh in enumerate(shots):
        if not isinstance(sh, dict):
            raise ValueError(f"beat {i}: shot {k} dict nahi hai")
        m = sh.get("media") or {}
        if not (m.get("queries") or m.get("nasa_id") or m.get("wikimedia")):
            raise ValueError(f"beat {i} shot {k}: media.queries khaali")
        sh["media"] = m
        sh["t_frac"] = float(sh.get("t_frac", round(k / max(1, len(shots)), 2)) or 0.0)
        sh.pop("t", None)
        sh.setdefault("trans", "fade" if k == 0 else "zoom")
        sh.setdefault("move", "push")
    b["shots"] = shots
    return b


def validate_beats(d, min_beats=1):
    if not isinstance(d, dict) or not isinstance(d.get("beats"), list):
        raise ValueError("beats list nahi mili")
    beats = d["beats"]
    if len(beats) < min_beats:
        raise ValueError(f"beats bahut kam: {len(beats)}")
    for i, b in enumerate(beats):
        _norm_beat(i, b)
    return d


def validate_script(d):
    """Poori script ke liye (offline path bhi isse guzarta hai)."""
    validate_beats(d, min_beats=5)
    for i, b in enumerate(d["beats"]):
        if b.get("scene") == "SHOTS" and len(b.get("shots") or []) < 2:
            raise ValueError(f"beat {i}: SHOTS me 2 se kam shots")
    return d


def finalize(beats):
    """ids unique karo, shots ko thik karo (merge ke baad)."""
    for i, b in enumerate(beats):
        for k, sh in enumerate(b.get("shots") or []):
            sh["id"] = f"{i}{chr(97 + k)}"
        _norm_beat(i, b)
    return beats


def write_script(facts_path=None, out_path="script.gen.json", count=12, topic=None, angle="",
                 no_cache=False):
    """Return (beats_list, meta). Kabhi raise nahi karta."""
    src = {}
    if facts_path and Path(facts_path).exists():
        try:
            src = json.loads(Path(facts_path).read_text(encoding="utf-8"))
        except Exception as e:
            src = {"topic": str(topic or "Space"), "facts": []}
            print("facts file padhi nahi gayi:", e)
    topic = topic or src.get("topic") or "Space"
    angle = angle or src.get("angle") or ""
    facts = src.get("facts") or []
    queries = src.get("queries") or []
    count = int(src.get("beats") or count or 12)

    meta = {"topic": topic, "provider": None, "model": None, "cached": False, "fallback": None,
            "errors": [], "ms": 0, "chunks": 0, "requested_beats": count}

    beats = None
    if llm.providers():
        got, failed = [], None
        total = count
        start = 0
        while start < total:
            n = min(CHUNK, total - start)
            part = (start // CHUNK + 1, total) if total > CHUNK else None
            try:
                d = llm.ask_json(build_prompt(topic, angle, facts, n, part, queries),
                                 tag=f"script:{topic}:{start}:{n}",
                                 validate=lambda x: validate_beats(x, min_beats=1),
                                 use_cache=not no_cache)
                meta["chunks"] += 1
                meta["provider"] = llm.LAST.get("provider") or meta["provider"]
                meta["model"] = llm.LAST.get("model") or meta["model"]
                meta["cached"] = llm.LAST.get("cached", False)
                meta["errors"] += (llm.LAST.get("errors") or [])[:3]
                got.extend(d["beats"])
            except llm.Unavailable as e:
                failed = str(e)
                meta["errors"] += (llm.LAST.get("errors") or [])[:4]
                break
            start += n
        if got and failed is None:
            beats = got
        elif got and failed is not None:
            # kuch hisse mile, kuch nahi — jo mila use rakho, baaki offline se bharna
            extra = writer_offline.build(topic, angle, facts, max(3, total - len(got)), queries)["beats"]
            beats = (got + extra)[:total]
            meta["fallback"] = "partial (offline se bhara)"
        else:
            meta["fallback"] = "offline"
    else:
        meta["fallback"] = "offline (koi key nahi)"

    if not beats:
        beats = writer_offline.build(topic, angle, facts, count, queries)["beats"]
        meta["fallback"] = meta["fallback"] or "offline"
        try:
            validate_script({"beats": beats})
        except ValueError as e:
            print("offline script bhi valid nahi:", e)

    beats = finalize(beats)
    Path(out_path).write_text(json.dumps(beats, ensure_ascii=False, indent=1), encoding="utf-8")
    meta["beats"] = len(beats)
    meta["shots"] = sum(len(b.get("shots") or []) for b in beats)
    meta["out"] = out_path
    Path("writer_report.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    return beats, meta


def summary(meta):
    won = meta.get("provider") or meta.get("fallback") or "?"
    line = (f"**Script**: {meta['beats']} beats / {meta.get('shots', 0)} shots · source `{won}`"
            + (f" ({meta['model']})" if meta.get("model") else "")
            + (f" · chunks {meta['chunks']}" if meta.get("chunks") else ""))
    if meta.get("fallback"):
        line += f" · fallback: {meta['fallback']}"
    for e in (meta.get("errors") or [])[:5]:
        line += f"\n- handled: {e}"
    return line


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--facts", default="facts.json")
    ap.add_argument("--out", default="script.gen.json")
    ap.add_argument("--count", type=int, default=12)
    ap.add_argument("--no-cache", action="store_true")
    a = ap.parse_args()
    beats, meta = write_script(a.facts, a.out, a.count, no_cache=a.no_cache)
    print(summary(meta).replace("**", ""))
    print(f"likha: {a.out} ({len(beats)} beats)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
