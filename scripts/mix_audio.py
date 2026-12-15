import json, os, subprocess, sys

LEAD = 0.35  # engine.tsx ke LEAD jaisa
VOL = os.environ.get("MUSIC_VOL") or "0.5"
beats = json.load(open("input_props.json"))["beats"]
total = max(b["end"] for b in beats) + 0.6

ins, filt, labels = [], [], []
k = 0
for b in beats:
    p = "public/" + b["audio"] if b.get("audio") else None
    if p and os.path.isfile(p):
        ins += ["-i", p]
        ms = int((b["start"] + LEAD) * 1000)
        filt.append(f"[{k}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay={ms}|{ms}[v{k}]")
        labels.append(f"[v{k}]")
        k += 1
if k == 0:
    sys.exit("koi voice file nahi mili")

voice_mix = "".join(labels) + f"amix=inputs={k}:normalize=0:dropout_transition=0"
if os.path.isfile("public/music.mp3"):
    filt.append(voice_mix + ",asplit=2[vo][sc]")
    ins += ["-stream_loop", "-1", "-i", "public/music.mp3"]
    filt.append(f"[{k}:a]aformat=sample_rates=44100:channel_layouts=stereo,volume={VOL},"
                f"afade=t=in:d=3,afade=t=out:st={total - 5:.2f}:d=5[m]")
    filt.append("[m][sc]sidechaincompress=threshold=0.04:ratio=3:attack=30:release=700[d]")
    filt.append("[vo][d]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-16:TP=-1.5:LRA=11[out]")
else:
    filt.append(voice_mix + "[vo]")
    print("music nahi mila, sirf voice")
    filt.append("[vo]loudnorm=I=-16:TP=-1.5:LRA=11[out]")

cmd = (["ffmpeg", "-y", "-loglevel", "error"] + ins +
       ["-filter_complex", ";".join(filt), "-map", "[out]", "-t", f"{total:.2f}", "audio.wav"])
subprocess.run(cmd, check=True)
print("audio.wav ready", round(total, 1), "sec")
