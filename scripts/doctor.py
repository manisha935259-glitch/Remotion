"""Preflight doctor — batata hai kaunsi key set hai, kaunsa source live hai, kya fallback chalega.

Usage:
  python3 scripts/doctor.py            # sirf config + cache (koi network call nahi)
  python3 scripts/doctor.py --probe    # har configured LLM par ek chhota live call
"""

import argparse
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, "scripts")
import llm  # noqa: E402


def check():
    rows = []

    def add(name, ok, note=""):
        rows.append({"name": name, "ok": ok, "note": note})

    add("GEMINI_KEY", bool(os.environ.get("GEMINI_KEY") or os.environ.get("GOOGLE_API_KEY")),
        "script + vision (free tier, card nahi)")
    add("GROQ_KEY", bool(os.environ.get("GROQ_KEY")), "LLM fallback (free)")
    add("PIXABAY_KEY", bool(os.environ.get("PIXABAY_KEY")), "stock filler (free)")
    add("SKETCHFAB_KEY", bool(os.environ.get("SKETCHFAB_KEY")), "3D models (free)")
    add("Wikimedia", True, "free, key nahi chahiye")
    add("NASA", True, "public domain, key optional")
    add("edge-tts", True, "voice (free)")

    s = llm.stats()
    add("LLM cache", True, f"{s['cache_files']} saved replies in {s['cache_dir']}")

    chain = s["configured"]
    add("Script fallback chain",
        True,
        (" -> ".join(chain) + " -> offline writer") if chain else "offline writer (0 API)")
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--probe", action="store_true")
    ap.add_argument("--out", default="", help="markdown yahan bhi likho (jaise qc/doctor.md)")
    a = ap.parse_args()

    rows = check()
    live = llm.probe() if a.probe else []
    for r in live:
        note = f"{r['model']} · {r['ms']}ms" if r["ok"] else f"FAIL · {r.get('error') or ''}"
        rows.append({"name": f"probe {r['provider']}", "ok": r["ok"], "note": note})

    lines = ["### Doctor", "", "| cheez | status | note |", "|---|---|---|"]
    for r in rows:
        lines.append(f"| {r['name']} | {'✅' if r['ok'] else '⚠️ missing'} | {r['note']} |")
    out = "\n".join(lines)
    print(out)
    if a.out:
        from pathlib import Path as _P
        _P(a.out).parent.mkdir(parents=True, exist_ok=True)
        _P(a.out).write_text(out + "\n", encoding="utf-8")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(out + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
