import asyncio, json, os, re, subprocess, time, urllib.parse, urllib.request
import edge_tts

VOICE = "hi-IN-MadhurNeural"
UA = "RemotionDocBot/2.0 (https://github.com/manisha935259-glitch/Remotion; personal project)"
LEAD = 0.35      # DocumentaryVideo.tsx ke LEAD jaisa
OVERLAP = 0.4    # DocumentaryVideo.tsx ke OVERLAP jaisa
TAIL = 0.8

os.makedirs("public/voice", exist_ok=True)
os.makedirs("public/media", exist_ok=True)
SCRIPT = json.load(open("script.json", encoding="utf-8"))

API = ("https://commons.wikimedia.org/w/api.php?action=query&format=json"
       "&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=2400")


def get(url):
    last = None
    for _ in range(3):
        try:
            r = urllib.request.Request(url, headers={"User-Agent": UA})
            return urllib.request.urlopen(r, timeout=120).read()
        except Exception as e:
            last = e
            time.sleep(2)
    raise last


def wiki_pick(spec, name):
    must = [m.lower() for m in spec.get("must", [])]
    tries = []
    if spec.get("title"):
        tries.append(("t", spec["title"]))
    for q in spec.get("queries", []):
        tries.append(("q", q))
    for kind, val in tries:
        try:
            if kind == "t":
                url = API + "&titles=" + urllib.parse.quote(val)
            else:
                url = (API + "&generator=search&gsrnamespace=6&gsrlimit=15&gsrsearch="
                       + urllib.parse.quote("filetype:bitmap " + val))
            pages = json.loads(get(url)).get("query", {}).get("pages", {})
        except Exception as e:
            print("wiki lookup fail", val, e)
            continue
        for pg in sorted(pages.values(), key=lambda x: x.get("index", 0)):
            title = pg.get("title", "")
            if must and not any(m in title.lower() for m in must):
                continue
            info = (pg.get("imageinfo") or [{}])[0]
            mime = info.get("mime", "")
            if not mime.startswith("image/") or info.get("width", 0) < 800:
                continue
            u = info.get("thumburl") or info.get("url")
            if not u:
                continue
            ext = "png" if "png" in mime else "jpg"
            p = f"media/{name}.{ext}"
            try:
                open("public/" + p, "wb").write(get(u))
            except Exception as e:
                print("download fail", title, e)
                continue
            print("wiki OK", name, "<-", title)
            return p
    print("wiki FAIL", name)
    return None


def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                        "-of", "csv=p=0", path], capture_output=True, text=True)
    return float(r.stdout.strip())


async def speak(i, text):
    path = f"public/voice/b{i}.mp3"
    last = None
    for _ in range(3):
        try:
            try:
                com = edge_tts.Communicate(text, VOICE, boundary="WordBoundary")
            except TypeError:
                com = edge_tts.Communicate(text, VOICE)
            events = []
            with open(path, "wb") as f:
                async for ch in com.stream():
                    if ch["type"] == "audio":
                        f.write(ch["data"])
                    elif ch["type"] in ("WordBoundary", "SentenceBoundary"):
                        events.append((ch["offset"] / 1e7, ch.get("duration", 0) / 1e7, ch.get("text", "")))
            return events, probe(path)
        except Exception as e:
            last = e
            await asyncio.sleep(2)
    raise last


def sent_split(s):
    return [x for x in re.split(r"(?<=[.?!।])\s+", s.strip()) if x]


def distribute(ws, t0, t1):
    wt = [len(re.sub(r"\W", "", w)) + 2 for w in ws]
    tot = sum(wt)
    out, t = [], t0
    for w, x in zip(ws, wt):
        out.append({"w": w, "t": round(t, 2)})
        t += (t1 - t0) * x / tot
    return out


def build_words(cap, events, dur):
    ws = cap.split()
    n = len(ws)
    if len(events) >= max(3, int(n * 0.6)):
        return [{"w": w, "t": round(events[min(int(k * len(events) / n), len(events) - 1)][0], 2)}
                for k, w in enumerate(ws)]
    sents = sent_split(cap)
    if events and len(events) == len(sents):
        res = []
        for si, s in enumerate(sents):
            t0 = events[si][0]
            if events[si][1] > 0:
                t1 = t0 + events[si][1]
            elif si + 1 < len(events):
                t1 = events[si + 1][0]
            else:
                t1 = dur - 0.15
            res += distribute(s.split(), t0, t1)
        return res
    return distribute(ws, 0.15, dur - 0.2)


def find_cue(words, spec):
    m = re.match(r"^(.*?)([+-]\d+(?:\.\d+)?)?$", str(spec).strip().lower())
    key = m.group(1)
    off = float(m.group(2) or 0)
    for w in words:
        if key and key in re.sub(r"[^\w]", "", w["w"].lower()):
            return max(0.0, w["t"] + off)
    print("CUE NOT FOUND:", spec)
    return None


def resolve(obj, words):
    if isinstance(obj, dict):
        if "cue" in obj:
            t = find_cue(words, obj.pop("cue"))
            if t is not None:
                obj["t"] = round(t, 2)
        for v in obj.values():
            resolve(v, words)
    elif isinstance(obj, list):
        for v in obj:
            resolve(v, words)


async def main():
    t, beats = 0.0, []
    for i, b in enumerate(SCRIPT):
        events, dur = await speak(i, b["tts"])
        words = build_words(b["cap"], events, dur)
        for w in words:
            w["t"] = round(w["t"] + LEAD, 2)

        layers = b.get("layers", [])
        for l in layers:
            m = l.pop("media", None)
            if m:
                p = wiki_pick(m, f"s{i}_{l['id']}")
                if p:
                    l["src"] = p
                else:
                    l["_fail"] = True
        byid = {l["id"]: l for l in layers}
        for l in layers:
            if l.get("_fail"):
                alt = byid.get(l.get("else", ""))
                if alt and alt.get("src"):
                    l["src"] = alt["src"]
                    l.pop("_fail")
                    print("using fallback image for", l["id"])
            l.pop("else", None)
        layers = [l for l in layers if not l.get("_fail")]

        bg = None
        if b.get("bg_from"):
            src = byid.get(b["bg_from"], {}).get("src")
            bg = src

        cues = {}
        for k, spec in b.get("cues", {}).items():
            v = find_cue(words, spec)
            if v is not None:
                cues[k] = round(v, 2)

        beat = {"scene": b["scene"], "text": b["cap"], "words": words,
                "audio": f"voice/b{i}.mp3"}
        if b.get("tag"):
            beat["tag"] = b["tag"]
        if bg:
            beat["bg"] = bg
        if layers:
            beat["layers"] = layers
        if b.get("spots"):
            beat["spots"] = b["spots"]
        if b.get("cam"):
            beat["cam"] = b["cam"]
        beat["cues"] = cues
        resolve(beat.get("layers", []), words)
        resolve(beat.get("spots", []), words)

        length = max(dur + LEAD + TAIL, b.get("min", 0))
        beat["start"] = round(t, 2)
        beat["end"] = round(t + length, 2)
        beats.append(beat)
        print(f"beat {i} {b['scene']} voice={dur:.1f}s events={len(events)} cues={cues}")
        t = t + length - OVERLAP

    out = {"beats": beats}
    if os.path.exists("public/music.mp3"):
        out["music"] = "music.mp3"
    else:
        print("WARNING: music.mp3 nahi mila, video bina music ke banega")
    json.dump(out, open("input_props.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("total seconds:", round(beats[-1]["end"], 1))


asyncio.run(main())
