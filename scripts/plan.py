import hashlib, json, math, os, subprocess

FPS = 30
SEG = float(os.environ.get("SEG_SEC") or 12)
SCALE = os.environ.get("SCALE") or "0.5"
T_FROM = float(os.environ.get("T_FROM") or 0)
T_TO = float(os.environ.get("T_TO") or 0)
REPO = os.environ["GITHUB_REPOSITORY"]


def fhash(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for ch in iter(lambda: f.read(1 << 20), b""):
            h.update(ch)
    return h.hexdigest()


def tree_hash(roots):
    h = hashlib.sha256()
    for r in roots:
        if os.path.isfile(r):
            h.update(r.encode())
            h.update(fhash(r).encode())
            continue
        for dp, dn, fn in os.walk(r):
            dn.sort()
            for n in sorted(fn):
                p = os.path.join(dp, n)
                h.update(p.encode())
                h.update(fhash(p).encode())
    return h.hexdigest()


def strings(o):
    if isinstance(o, str):
        yield o
    elif isinstance(o, dict):
        for v in o.values():
            yield from strings(v)
    elif isinstance(o, list):
        for v in o:
            yield from strings(v)


def beat_key(b):
    h = hashlib.sha256(json.dumps(b, sort_keys=True).encode())
    for s in sorted(set(strings(b))):
        p = "public/" + s
        if os.path.isfile(p):
            h.update(fhash(p).encode())
    return h.hexdigest()


props = json.load(open("input_props.json"))
beats = props["beats"]

# render ke liye bina audio wali props (audio ffmpeg se alag mix hota hai)
rp = {"beats": [{k: v for k, v in b.items() if k != "audio"} for b in beats]}
json.dump(rp, open("render_props.json", "w", encoding="utf-8"), ensure_ascii=False)

total = math.ceil(max(b["end"] for b in beats) * FPS) + 15
cuts = sorted({0, total} | {round(b["start"] * FPS) for b in beats})
raw = []
for a, b in zip(cuts, cuts[1:]):
    n = max(1, math.ceil((b - a) / (SEG * FPS)))
    step = math.ceil((b - a) / n)
    s = a
    while s < b:
        e = min(b, s + step)
        raw.append((s, e - 1))
        s = e

CODE = tree_hash(["src", "package.json", "tsconfig.json"])
bk = [beat_key(b) for b in rp["beats"]]
segs = []
for a, e in raw:
    if T_TO > 0 and not (a / FPS < T_TO and (e + 1) / FPS > T_FROM):
        continue
    inter = [bk[i] for i, b in enumerate(beats)
             if round(b["start"] * FPS) <= e and round(b["end"] * FPS) + 1 >= a]
    h = hashlib.sha256((CODE + SCALE + f"{a}-{e}" + "".join(inter)).encode()).hexdigest()[:16]
    segs.append({"a": a, "b": e, "h": h})

json.dump(segs, open("segs.json", "w"))

r = subprocess.run(["gh", "release", "view", "parts", "--repo", REPO, "--json", "assets",
                    "-q", ".assets[].name"], capture_output=True, text=True)
have = set(r.stdout.split())
missing = [s for s in segs if f"seg_{s['h']}.mp4" not in have]

print(f"total frames {total}, segments {len(segs)}, cached {len(segs) - len(missing)}, to render {len(missing)}")
for s in segs:
    print(s["a"], s["b"], s["h"], "CACHED" if s not in missing else "RENDER")

with open(os.environ["GITHUB_OUTPUT"], "a") as f:
    f.write("matrix=" + json.dumps({"include": missing}) + "\n")
    f.write(f"missing={len(missing)}\n")

summary = os.environ.get("GITHUB_STEP_SUMMARY")
if summary:
    with open(summary, "a") as f:
        f.write("### Render plan\n\n")
        f.write(f"- total frames: **{total}** ({total / FPS:.1f}s)\n")
        f.write(f"- segments: **{len(segs)}** · cached: **{len(segs) - len(missing)}** · to render: **{len(missing)}**\n")
        f.write(f"- segment length: {SEG}s · scale: {SCALE}\n")
