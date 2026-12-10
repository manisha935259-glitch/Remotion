"""Voice (per beat) + music ko ek broadcast-style mix me jodta hai.

Voice ka `adelay` wahi hai jo Remotion me LEAD (0.35s) hai, isliye captions
aur awaaz exactly sync rehte hain. Music voice ke neeche sidechain se dabta hai,
aur end me loudnorm se -16 LUFS par normalize hota hai (YouTube standard).
"""

import json
import os
import subprocess
import sys

LEAD = 0.35  # src/engine.tsx ke LEAD jaisa
SR = 48000  # video ke saath standard sample rate
VOL = os.environ.get("MUSIC_VOL") or "0.45"

beats = json.load(open("input_props.json", encoding="utf-8"))["beats"]
total = max(b["end"] for b in beats) + 0.4

VOICE_CHAIN = (
    f"aformat=sample_rates={SR}:channel_layouts=stereo,"
    "highpass=f=70,"
    "acompressor=threshold=0.12:ratio=2.5:attack=8:release=180"
)

ins, filt, labels = [], [], []
k = 0
for b in beats:
    p = "public/" + b["audio"] if b.get("audio") else None
    if p and os.path.isfile(p):
        ins += ["-i", p]
        ms = int((b["start"] + LEAD) * 1000)
        filt.append(f"[{k}:a]{VOICE_CHAIN},adelay={ms}|{ms}[v{k}]")
        labels.append(f"[v{k}]")
        k += 1

if k == 0:
    sys.exit("koi voice file nahi mili")

filt.append(f"{''.join(labels)}amix=inputs={k}:normalize=0:dropout_transition=0,alimiter=limit=0.95,asplit=2[vo][sc]")

if os.path.isfile("public/music.mp3"):
    ins += ["-stream_loop", "-1", "-i", "public/music.mp3"]
    filt.append(
        f"[{k}:a]aformat=sample_rates={SR}:channel_layouts=stereo,volume={VOL},"
        f"afade=t=in:d=3,afade=t=out:st={max(0.0, total - 5):.2f}:d=5[m]"
    )
    # voice jab bolti hai tab music dheema (ducking)
    filt.append("[m][sc]sidechaincompress=threshold=0.045:ratio=3.2:attack=25:release=650[d]")
    filt.append("[vo][d]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-16:TP=-1.5:LRA=11[out]")
else:
    print("music nahi mila, sirf voice")
    filt.append("[vo]loudnorm=I=-16:TP=-1.5:LRA=11[out]")

cmd = (
    ["ffmpeg", "-y", "-loglevel", "error"]
    + ins
    + [
        "-filter_complex",
        ";".join(filt),
        "-map",
        "[out]",
        "-ar",
        str(SR),
        "-ac",
        "2",
        "-t",
        f"{total:.2f}",
        "audio.wav",
    ]
)
subprocess.run(cmd, check=True)
print("audio.wav ready", round(total, 1), "sec")
