"""director.py ke build_report.json ko GitHub step summary (markdown) me badalta hai."""

import json
import os
import sys


def main() -> int:
    path = "build_report.json"
    if not os.path.isfile(path):
        print("### Build report\n\n`build_report.json` nahi mila — director.py fail hua ya skip hua.")
        return 1

    r = json.load(open(path, encoding="utf-8"))
    dur = float(r.get("duration") or 0)
    mins, secs = divmod(round(dur), 60)

    print("### Build report\n")
    print(f"- beats: **{r.get('beats', 0)}**")
    print(f"- duration: **{mins}:{secs:02d}** ({dur:.1f}s)")
    print(f"- voice files: **{r.get('voice_ok', 0)}**")
    print(f"- Pixabay key: **{'set' if r.get('pixabay_key') else 'missing (stock video fallback)'}**")
    print(f"- media ok / missing: **{r.get('media_ok', 0)} / {r.get('media_missing', 0)}**")

    scenes = r.get("scenes") or {}
    if scenes:
        print("\n| scene | beats |")
        print("|---|---|")
        for k, v in sorted(scenes.items()):
            print(f"| {k} | {v} |")

    warns = r.get("warnings") or []
    if warns:
        print(f"\n**{len(warns)} warnings**\n")
        print("| beat | scene | warning |")
        print("|---|---|---|")
        for w in warns[:25]:
            msg = str(w.get("warning", "")).replace("|", "/")
            print(f"| {w.get('beat')} | {w.get('scene')} | {msg} |")
        if len(warns) > 25:
            print(f"\n_… aur {len(warns) - 25} warnings (log dekhein)_")
    else:
        print("\n_warnings: none_")

    empty = r.get("empty_beats") or []
    if empty:
        print(f"\n**:warning: khaali beats (koi media nahi):** {', '.join(str(x) for x in empty)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
