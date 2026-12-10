"""Release notes ke liye chhota summary: script kitne beats/shots aur kis source se bani."""
import json
from pathlib import Path


def main():
    try:
        rep = json.loads(Path("writer_report.json").read_text(encoding="utf-8"))
    except Exception:
        return
    shots = 0
    try:
        beats = json.loads(Path("script.gen.json").read_text(encoding="utf-8"))
        shots = sum(len(b.get("shots") or []) for b in beats)
    except Exception:
        pass
    src = rep.get("provider") or rep.get("fallback") or "?"
    model = rep.get("model") or ""
    print(f"script: {rep.get('beats', 0)} beats · {shots} shots · source: {src} {model}"
          + (f" · fallback: {rep['fallback']}" if rep.get("fallback") else ""))


if __name__ == "__main__":
    main()
