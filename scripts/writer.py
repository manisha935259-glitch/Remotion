"""Topic/facts -> Hinglish script (beats).

Flow:
  1. LLM (free chain: Gemini -> Groq) se poora script ek hi request me
  2. Output ko schema se validate (word count, banned phrases, scene, tts/cap)
  3. Kahin bhi fail -> `writer_offline` (0 API) se script — pipeline kabhi nahi rukta
  4. `writer_report.json` me likhta hai kaun jeeta (provider/cache/offline) aur kyun

Usage:
  python3 scripts/writer.py --facts facts.json --out script.gen.json --count 12
"""

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
sys.path.insert(0, "scripts")

import llm  # noqa: E402
import writer_offline  # noqa: E402

BANNED = [
    "is video me hum jaanenge", "aaj hum baat karenge", "is video mein aapka swagat",
    "dosto", "namaskar dosto", "chaliye shuru karte hain", "aaj ki video me",
    "in this video", "let us understand", "as we all know",
]

SCHEMA = """{
  "beats": [
    {
      "scene": "SHOTS | DIAGRAM | LAYERS | MODEL",
      "tag": "chhota Hindi/Hinglish tag (max 5 shabd)",
      "chapter": {"n": "01", "title": "chapter ka naam", "sub": "date/place (optional)"},
      "pause": 0.8,
      "tts": "Devanagari Hindi — jo voice bolega",
      "cap": "Hinglish caption (Latin letters) — 3 se 12 shabd",
      "bg_media": {"type": "image", "queries": ["search words"], "min_width": 1200},
      "shots": [
        {
          "id": "1a",
          "t_frac": 0.0,
          "media": {"type": "image", "queries": ["english search words"], "title_must": ["black hole"], "min_width": 900},
          "trans": "fade | zoom | slide | whip | iris | wipe | rack | blinds",
          "move": "push | pull | panL | panR | panU | panD | still",
          "label": "chhota English label (optional)"
        }
      ]
    }
  ]
}"""


def build_prompt(topic: str, angle: str, facts, count: int) -> str:
    fact_lines = []
    for f in facts or []:
        if isinstance(f, dict):
            label, value = f.get("label") or "", f.get("value") or ""
            fact_lines.append(f"- {label}: {value}" if label else f"- {value}")
        else:
            fact_lines.append(f"- {f}")
    return f"""Tum ek space documentary ke Hindi script writer ho. Tone: shaant, cinematic, facts-first.
Channel ka style: Hinglish captions + shudh Hindi voiceover. Audience: India, 16-40 saal.

TOPIC: {topic}
ANGLE: {angle or "(channel decide kare)"}
BEATS: {count}

FACTS (sirf inhi ka istemal karo, koi naya number/date mat banao):
{chr(10).join(fact_lines) or "- (koi fact nahi diya — general knowledge se bacho, sirf wahi likho jo nishchit hai)"}

RULES:
1. Pehla beat 15 shabd ke andar ka HOOK ho — sawaal ya chauka dene wali line. Koi intro nahi.
2. Har beat me ek hi idea. `tts` Devanagari me, `cap` Hinglish (Latin) me — dono ka matlab same.
3. `cap` 3-12 shabd. Zyada lamba caption screen par bura lagta hai.
4. Har beat me ek concrete cheez ho — number, date, naam, jagah. Hawa-hawai line mana hai.
5. Ye phrases bilkul band: {", ".join(BANNED)}.
6. Chapter marker unhi beats par jahan naya hissa shuru hota hai (max 6).
7. Har beat me 3-4 `shots`. Har shot me `t_frac` (0, 0.33, 0.66, 0.9) aur `media.queries`
   me English words jo NASA/Wikimedia par *asli* photo layen (koi stock-y "cinematic space" nahi).
8. Scene `SHOTS` rakho (asli photo/video), `LAYERS` sirf abstract beat ke liye.
   `MODEL` / `DIAGRAM` mat use karo — uske liye model/geometry data chahiye hota hai.
9. Shot ka pehla `t_frac` 0.0, transitions alag-alag rakho (same transition lagatar na dohrao).
10. Sirf JSON do, koi explanation nahi.

SCHEMA:
{SCHEMA}"""


def validate_script(d: dict):
    if not isinstance(d, dict) or not isinstance(d.get("beats"), list):
        raise ValueError("beats list nahi mili")
    beats = d["beats"]
    if not 5 <= len(beats) <= 30:
        raise ValueError(f"beats ki ginti galat: {len(beats)}")
    for i, b in enumerate(beats):
        if not isinstance(b, dict):
            raise ValueError(f"beat {i} dict nahi hai")
        if b.get("scene") not in writer_offline.SCENES:
            b["scene"] = "LAYERS"
        if not (b.get("tts") or "").strip():
            raise ValueError(f"beat {i}: tts khaali")
        cap = (b.get("cap") or "").strip()
        if not cap:
            raise ValueError(f"beat {i}: cap khaali")
        n = writer_offline.words(cap)
        if n > 14:
            raise ValueError(f"beat {i}: caption bahut lamba ({n} shabd)")
        low = cap.lower()
        for bad in BANNED:
            if bad in low:
                raise ValueError(f"beat {i}: banned phrase '{bad}'")
        b.setdefault("pause", 0.8)
        shots = b.get("shots") or []
        if b.get("scene") == "SHOTS" and len(shots) < 2:
            raise ValueError(f"beat {i}: SHOTS me 2 se kam shots")
        for k, sh in enumerate(shots):
            if not isinstance(sh, dict):
                raise ValueError(f"beat {i}: shot {k} dict nahi hai")
            sh.setdefault("id", f"{i}{chr(97 + k)}")
            sh.setdefault("t_frac", round(k / max(1, len(shots)), 2))
            if "t" not in sh:
                sh.pop("t", None)
            m = sh.get("media") or {}
            if not (m.get("queries") or m.get("nasa_id") or m.get("wikimedia")):
                raise ValueError(f"beat {i} shot {k}: media.queries khaali")
            sh["media"] = m
            sh.setdefault("trans", "fade" if k == 0 else "zoom")
            sh.setdefault("move", "push")


def write_script(facts_path=None, out_path="script.gen.json", count=12, topic=None, angle="",
                 no_cache=False):
    """Return (result, meta). Kabhi raise nahi karta."""
    src = {}
    if facts_path and Path(facts_path).exists():
        src = json.loads(Path(facts_path).read_text(encoding="utf-8"))
    topic = topic or src.get("topic") or "Space"
    angle = angle or src.get("angle") or ""
    facts = src.get("facts") or []
    queries = src.get("queries") or []
    count = int(src.get("beats") or count)

    meta = {"topic": topic, "provider": None, "model": None, "cached": False,
            "fallback": None, "errors": [], "ms": 0}

    if llm.providers():
        try:
            data = llm.ask_json(build_prompt(topic, angle, facts, count),
                                tag=f"script:{topic}", validate=validate_script,
                                use_cache=not no_cache)
            meta.update({"provider": llm.LAST.get("provider"), "model": llm.LAST.get("model"),
                         "cached": llm.LAST.get("cached"), "ms": llm.LAST.get("ms"),
                         "errors": llm.LAST.get("errors", [])[:6]})
            data["offline"] = False
        except llm.Unavailable as e:
            meta["errors"] = (llm.LAST.get("errors") or [str(e)])[:6]
            meta["fallback"] = "offline"
            data = writer_offline.build(topic, angle, facts, count, src.get("queries"))
    else:
        meta["fallback"] = "offline (koi key nahi)"
        data = writer_offline.build(topic, angle, facts, count, src.get("queries"))

    data.setdefault("topic", topic)
    Path(out_path).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    meta["beats"] = len(data["beats"])
    meta["out"] = out_path
    Path("writer_report.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    return data, meta


def summary(meta: dict) -> str:
    won = meta.get("provider") or meta.get("fallback") or "?"
    lines = [f"**Script**: {meta['beats']} beats · source: `{won}`"
             + (f" ({meta['model']})" if meta.get("model") else "")
             + (" · cache se" if meta.get("cached") else "")]
    for e in meta.get("errors") or []:
        lines.append(f"- handled: {e}")
    return "\n".join(lines)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--facts", default="facts.json")
    ap.add_argument("--out", default="script.gen.json")
    ap.add_argument("--count", type=int, default=12)
    ap.add_argument("--no-cache", action="store_true")
    a = ap.parse_args()
    data, meta = write_script(a.facts, a.out, a.count, no_cache=a.no_cache)
    print(summary(meta).replace("**", ""))
    print(f"likha: {a.out} ({meta['beats']} beats)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
