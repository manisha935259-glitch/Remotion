import asyncio, json, os, subprocess, urllib.parse, urllib.request
import edge_tts

KEY = os.environ.get("PIXABAY_KEY", "")
VOICE = "hi-IN-MadhurNeural"
UA = "RemotionDocBot/1.0 (https://github.com/manisha935259-glitch/Remotion; personal project)"
os.makedirs("public/voice", exist_ok=True)
os.makedirs("public/media", exist_ok=True)
SCRIPT = json.load(open("script.json", encoding="utf-8"))

def get(url):
    r = urllib.request.Request(url, headers={"User-Agent": UA})
    return urllib.request.urlopen(r, timeout=120).read()

def wiki(i, b):
    base = "https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|mime&iiurlwidth=2400"
    if b.get("title"):
        url = base + "&titles=" + urllib.parse.quote(b["title"])
    else:
        q = urllib.parse.quote("filetype:bitmap " + b["query"])
        url = base + f"&generator=search&gsrnamespace=6&gsrlimit=8&gsrsearch={q}"
    pages = json.loads(get(url)).get("query", {}).get("pages", {})
    for pg in sorted(pages.values(), key=lambda x: x.get("index", 0)):
        info = (pg.get("imageinfo") or [{}])[0]
        u = info.get("thumburl") or info.get("url")
        if u and info.get("mime", "").startswith("image/"):
            p = f"media/w{i}.jpg"
            open("public/" + p, "wb").write(get(u))
            print("wiki", i, pg.get("title"))
            return p
    return None

def fetch_media(i, b):
    if b.get("src") and os.path.exists("public/" + b["src"]):
        return b["src"]
    kind = b.get("kind")
    if kind == "wiki":
        try:
            return wiki(i, b)
        except Exception as e:
            print("wiki fail", i, e)
            return None
    q0 = b.get("query")
    if not kind or not q0 or not KEY:
        return None
    q = urllib.parse.quote(q0)
    try:
        if kind == "video":
            hits = json.loads(get(f"https://pixabay.com/api/videos/?key={KEY}&q={q}&per_page=10"))["hits"]
            for h in hits:
                for size in ("large", "medium"):
                    u = h["videos"].get(size, {}).get("url")
                    if u:
                        p = f"media/v{i}.mp4"
                        open("public/" + p, "wb").write(get(u))
                        print("video", i, u)
                        return p
        else:
            hits = json.loads(get(f"https://pixabay.com/api/?key={KEY}&q={q}&image_type=photo&orientation=horizontal&per_page=10"))["hits"]
            if hits:
                p = f"media/p{i}.jpg"
                open("public/" + p, "wb").write(get(hits[0]["largeImageURL"]))
                return p
    except Exception as e:
        print("media fail", i, e)
    return None

def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                        "-of", "csv=p=0", path], capture_output=True, text=True)
    return float(r.stdout.strip())

async def speak(i, text):
    path = f"public/voice/b{i}.mp3"
    try:
        com = edge_tts.Communicate(text, VOICE, boundary="WordBoundary")
    except TypeError:
        com = edge_tts.Communicate(text, VOICE)
    times = []
    with open(path, "wb") as f:
        async for ch in com.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                times.append(ch["offset"] / 1e7)
    return times, probe(path)

def spread(cap, dur):
    tot = sum(len(w) + 2 for w in cap)
    span, t, out = dur - 0.3, 0.15, []
    for w in cap:
        out.append({"w": w, "t": round(t, 2)})
        t += span * (len(w) + 2) / tot
    return out

async def main():
    t, beats = 0.0, []
    for i, b in enumerate(SCRIPT):
        times, dur = await speak(i, b["tts"])
        cap = b["cap"].split()
        if len(times) >= max(3, int(len(cap) * 0.6)):
            words = [{"w": w, "t": round(times[min(int(k * len(times) / len(cap)), len(times) - 1)], 2)}
                     for k, w in enumerate(cap)]
        else:
            words = spread(cap, dur)
        for a in b.get("actions", []):
            k = a.pop("cue", None)
            if k:
                for w in words:
                    if k in w["w"].lower():
                        a["at"] = w["t"]
                        break
        src = fetch_media(i, b)
        length = dur + 0.6
        skip = ("tts", "cap", "kind", "query", "title")
        extra = {k: v for k, v in b.items() if k not in skip}
        if src:
            extra["src"] = src
        beats.append({**extra, "text": b["cap"], "start": round(t, 2),
                      "end": round(t + length, 2), "words": words,
                      "audio": f"voice/b{i}.mp3"})
        t += length
        print("beat", i, "ok", src, "words", len(times))
    out = {"beats": beats}
    if os.path.exists("public/bgm.mp3"):
        out["bgm"] = "bgm.mp3"
    json.dump(out, open("input_props.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("total sec:", round(t, 1))

asyncio.run(main())
