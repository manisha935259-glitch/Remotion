import asyncio, json, os, re, shutil, subprocess, time, urllib.parse, urllib.request

MEDIA_FAILURES = []
MEDIA_REASONS = []
MEDIA_REPORT = []
LAST_MEDIA = {}

VOICE = "hi-IN-MadhurNeural"
LEAD = 0.35      # src/engine.tsx ke LEAD jaisa
OVERLAP = 0.4    # src/engine.tsx ke OVERLAP jaisa
PIX = os.environ.get("PIXABAY_KEY", "")
UA = "VoyagerDocBot/1.0 (personal project)"
NASA = "https://images-api.nasa.gov"

os.makedirs("public/voice", exist_ok=True)
os.makedirs("public/media", exist_ok=True)
os.makedirs("tmp", exist_ok=True)
SCRIPT = json.load(open("script.json", encoding="utf-8"))

if os.path.isfile("assets/voyager.glb"):
    shutil.copy("assets/voyager.glb", "public/voyager.glb")
    print("voyager.glb copied", os.path.getsize("public/voyager.glb"))
else:
    print("WARNING: assets/voyager.glb nahi mila")


def get(url):
    last = None
    for _ in range(3):
        try:
            r = urllib.request.Request(url, headers={"User-Agent": UA})
            return urllib.request.urlopen(r, timeout=180).read()
        except Exception as e:
            last = e
            time.sleep(2)
    raise last


def jget(url):
    return json.loads(get(url))


# ---------------- scout index (sheet#number -> nasa_id) ----------------
TOPICS = [
    ("craft", "image", "Voyager 1 spacecraft", ["voyager"]),
    ("launch_img", "image", "Voyager launch Titan Centaur", ["voyager"]),
    ("launch_vid", "video", "Voyager launch", ["voyager"]),
    ("jupiter", "image", "Voyager 1 Jupiter", ["voyager"]),
    ("io", "image", "Voyager 1 Io volcano", ["voyager"]),
    ("saturn", "image", "Voyager 1 Saturn rings", ["voyager"]),
    ("titan", "image", "Voyager 1 Titan", ["voyager"]),
    ("team", "image", "Voyager mission control JPL team", ["voyager"]),
    ("dsn", "image", "Deep Space Network antenna", []),
    ("trajectory", "image", "Voyager trajectory heliosphere", ["voyager", "heliosphere", "heliopause"]),
    ("interstellar", "video", "Voyager interstellar space", ["voyager"]),
    ("animation", "video", "Voyager spacecraft animation", ["voyager"]),
    ("golden", "image", "Voyager Golden Record", ["golden", "record"]),
    ("family", "image", "Voyager family portrait solar system", ["voyager", "family", "portrait"]),
    ("rtg", "image", "radioisotope thermoelectric generator", []),
    ("mission_vid", "video", "Voyager mission", ["voyager"]),
    ("flyby_vid", "video", "Jupiter Saturn flyby Voyager", ["voyager"]),
    ("pale", "image", "Pale Blue Dot", ["pale"]),
]


def build_index():
    idx = {}
    for name, mtype, query, must in TOPICS:
        try:
            url = f"{NASA}/search?q={urllib.parse.quote(query)}&media_type={mtype}&page_size=100"
            items = jget(url).get("collection", {}).get("items", [])
        except Exception as e:
            print("scout search fail", name, e)
            continue
        picked = []
        for it in items:
            d = (it.get("data") or [{}])[0]
            text = (d.get("title", "") + " " + d.get("description", "")).lower()
            if must and not any(m in text for m in must):
                continue
            links = it.get("links") or []
            if not links or not d.get("nasa_id"):
                continue
            picked.append(d["nasa_id"])
            if len(picked) >= 20:
                break
        idx[name] = {"type": mtype, "items": {str(n): nid for n, nid in enumerate(picked, 1)}}
    return idx


def load_index():
    if os.path.isfile("scout_index.json"):
        print("scout_index.json mila")
        return json.load(open("scout_index.json", encoding="utf-8"))
    print("scout_index.json nahi mila, queries se dobara bana raha hoon")
    return build_index()


INDEX = load_index()


# ---------------- media ----------------
def probe_w(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                        "stream=width", "-of", "csv=p=0", path], capture_output=True, text=True)
    try:
        return int(r.stdout.strip().split()[0])
    except Exception:
        return 0


def nasa_meta(nid):
    try:
        items = jget(f"{NASA}/search?nasa_id={urllib.parse.quote(nid)}").get("collection", {}).get("items", [])
        d = (items[0].get("data") or [{}])[0]
        return d.get("title", ""), d.get("description", "")
    except Exception:
        return "", ""


def nasa_search(q, mtype, must, tmust, texcl, dmust):
    url = f"{NASA}/search?q={urllib.parse.quote(q)}&media_type={mtype}&page_size=60"
    items = jget(url).get("collection", {}).get("items", [])
    out = []
    for it in items:
        d = (it.get("data") or [{}])[0]
        title = d.get("title", "")
        tl = title.lower()
        text = (tl + " " + d.get("description", "") + " " + " ".join(d.get("keywords", []) or [])).lower()
        if tmust and not any(m in tl for m in tmust):
            continue
        if not tmust and must and not any(m in text for m in must):
            continue
        if texcl and any(x in tl for x in texcl):
            continue
        if dmust and not any(m in text for m in dmust):
            continue
        if d.get("nasa_id"):
            out.append((d["nasa_id"], title))
    out.sort(key=lambda x: 0 if x[0].upper().startswith("PIA") else 1)
    return out


def pick_href(hrefs, mtype):
    if mtype == "video":
        prefs, exts = ["~large.mp4", "~medium.mp4", "~small.mp4", "~orig.mp4"], (".mp4",)
    else:
        prefs, exts = ["~orig.jpg", "~large.jpg", "~medium.jpg"], (".jpg", ".jpeg", ".png", ".tif", ".tiff")
    low = [(h, h.lower()) for h in hrefs]
    for p in prefs:
        for h, l in low:
            if l.endswith(p):
                return h
    for h, l in low:
        if l.endswith(exts):
            return h
    return None


def finish(raw, mtype, name, clip, historic_reason=None):
    width = probe_w(raw)
    if not width:
        raise ValueError("cannot determine source width")
    if width < 1280 and not (mtype == "image" and historic_reason):
        raise ValueError(f"source width {width} below 1280 pixels")
    LAST_MEDIA["width"] = width
    if os.environ.get("MEDIA_ONLY") == "1":
        ext = os.path.splitext(raw)[1]
        out = f"public/media/{name}{ext}"
        shutil.copyfile(raw, out)
        return out[len("public/"):]
    if mtype == "video":
        out = f"public/media/{name}.mp4"
        # Never enlarge an undersized input.
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-stream_loop", "-1", "-i", raw,
                        "-t", str(clip), "-an",
                        "-vf", "scale=1280:-2,fps=30", "-c:v", "libx264", "-crf", "26",
                        "-preset", "veryfast", "-pix_fmt", "yuv420p", out], check=True)
    else:
        out = f"public/media/{name}.jpg"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw,
                        "-vf", "scale='min(2200,iw)':-2", "-q:v", "3", out], check=True)
    return out[len("public/"):]


def fetch_nasa(nid, mtype, name, clip, historic_reason=None):
    items = jget(f"{NASA}/asset/{urllib.parse.quote(nid)}").get("collection", {}).get("items", [])
    hrefs = [i["href"] for i in items if "href" in i]
    # Try original first, then alternatives if a rendition is unavailable or too small.
    while hrefs:
        u = pick_href(hrefs, mtype)
        if not u:
            break
        hrefs.remove(u)
        u = u.replace(" ", "%20").replace("http://", "https://")
        raw = "tmp/raw_" + re.sub(r"\W", "_", name) + os.path.splitext(u)[1]
        try:
            open(raw, "wb").write(get(u))
            if nid == "PIA04200" and mtype == "image":
                # Remove the black corner gaps at the top of this Hubble mosaic.
                cropped = "tmp/cropped_" + re.sub(r"\W", "_", name) + ".png"
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw,
                                "-vf", "crop=iw:trunc(ih*0.75/2)*2:0:trunc(ih*0.25/2)*2", cropped], check=True)
                raw = cropped
            return finish(raw, mtype, name, clip, historic_reason)
        except Exception as e:
            MEDIA_REASONS.append(f"{nid}: {type(e).__name__}: {str(e)[:120]}")
    return None


def fetch_pixabay(q, mtype, name, clip, pixabay_id):
    qq = urllib.parse.quote(q)
    if mtype == "video":
        hits = jget(f"https://pixabay.com/api/videos/?key={PIX}&id={int(pixabay_id)}")["hits"]
        for h in hits:
            for size in ("large", "medium"):
                u = h["videos"].get(size, {}).get("url")
                if u:
                    raw = f"tmp/raw_{name}.mp4"
                    open(raw, "wb").write(get(u))
                    return finish(raw, "video", name, clip)
    else:
        hits = jget(f"https://pixabay.com/api/?key={PIX}&id={int(pixabay_id)}")["hits"]
        if hits:
            raw = f"tmp/raw_{name}.jpg"
            open(raw, "wb").write(get(hits[0]["largeImageURL"]))
            return finish(raw, "image", name, clip)
    return None


def nasa_try(spec, name, dmust):
    mtype = spec.get("type", "image")
    must = [m.lower() for m in spec.get("must", [])]
    tmust = [m.lower() for m in spec.get("title_must", [])]
    texcl = [m.lower() for m in spec.get("title_exclude", [])]
    avoid = [m.lower() for m in spec.get("avoid", [])]
    min_w = max(1280, spec.get("min_width", 0))
    clip = spec.get("clip", 16)
    cands = []
    if spec.get("nasa_id"):
        cands.append((spec["nasa_id"], "(given id)"))
    for q in spec.get("queries", []):
        try:
            if not spec.get("nasa_id"):
                cands += nasa_search(q, mtype, must, tmust, texcl, dmust)[:8]
        except Exception as e:
            print("nasa search fail", q, e)
    seen = set()
    tried = 0
    for nid, title in cands:
        if nid in seen:
            continue
        seen.add(nid)
        tried += 1
        if tried > 12:
            break
        try:
            if title == "(given id)":
                title, desc = nasa_meta(nid)
                if avoid and any(a in (title + " " + desc).lower() for a in avoid):
                    print("  avoid-word mila, skip:", nid, title)
                    continue
            p = fetch_nasa(nid, mtype, name, clip, spec.get("historic_reason"))
            if not p:
                continue
            w = probe_w("public/" + p)
            if min_w and w < min_w and mtype == "image" and not spec.get("historic_reason"):
                print("  chhoti photo, skip:", nid, title, w)
                continue
            LAST_MEDIA.update(source="NASA", id=nid, title=title, license="NASA media guidelines; individual rights NOT VERIFIED")
            print(f"MEDIA OK {name} <- NASA {nid} | {title} | source {LAST_MEDIA.get('width')}px")
            return p
        except Exception as e:
            MEDIA_REASONS.append(f"{nid}: {type(e).__name__}")
    return None


def media(spec, name):
    # Explicitly allow only this NASA-published Voyager trajectory diagram.
    if spec.get("nasa_svs") == "voyager-perspective":
        url = "https://assets.science.nasa.gov/dynamicimage/assets/science/missions/hubble/releases/2017/01/STScI-01EVVBV7ZY6M2VV7FWT1JCHZMR.tif?w=2000&h=1934&fit=clip"
        raw = f"tmp/raw_{name}.jpeg"
        with open(raw, "wb") as f:
            f.write(get(url))
        path = finish(raw, "image", name, 0)
        LAST_MEDIA.update(source="NASA", id="voyager-perspective", title="Voyager 1 perspective (artist concept)", license="NASA media guidelines; individual rights NOT VERIFIED")
        return path
    pk = spec.get("pick")
    if pk:
        sheet, _, n = pk.partition("#")
        info = INDEX.get(sheet)
        if info and info["items"].get(n):
            spec = dict(spec)
            spec["type"] = info["type"]
            spec["nasa_id"] = info["items"][n]
            print(f"PICK {pk} -> {spec['nasa_id']}")
        else:
            print("PICK NAHI MILA:", pk)
    mtype = spec.get("type", "image")
    clip = spec.get("clip", 16)
    dmust = [m.lower() for m in spec.get("desc_must", [])]
    p = nasa_try(spec, name, dmust)
    if not p and dmust:
        print("RELAXED (desc_must hata kar dobara):", name)
        p = nasa_try(spec, name, [])
    if p:
        return p
    if spec.get("pixabay") and PIX:
        try:
            if not spec.get("pixabay_id"):
                raise ValueError("Pixabay ID required")
            p = fetch_pixabay(spec["pixabay"], mtype, name, clip, spec["pixabay_id"])
            if p:
                LAST_MEDIA.update(source="Pixabay", id=str(spec["pixabay_id"]), title=spec["pixabay"], license="Pixabay Content License; individual rights NOT VERIFIED")
                print("MEDIA OK", name, "<- PIXABAY", spec["pixabay_id"])
                return p
        except Exception as e:
            MEDIA_REASONS.append("Pixabay download failed: " + type(e).__name__)
    if spec.get("pixabay") and not PIX:
        MEDIA_REASONS.append("Pixabay key not configured")
    print("MEDIA FAIL", name)
    return None


def prep(items, i):
    items = items or []
    for l in items:
        m = l.pop("media", None)
        if not m and not l.get("src") and l.get("kind") != "text":
            l["_fail"] = True
            MEDIA_FAILURES.append(f"beat {i + 1} | shot {l['id']} | query unspecified | reason no media or source specified")
        if m:
            MEDIA_REASONS.clear()
            LAST_MEDIA.clear()
            if m.get("historic_reason") and not (m.get("nasa_id") and not m.get("pixabay") and m.get("type", "image") == "image"):
                MEDIA_REASONS.append("historic exception requires a pinned NASA image")
                p = None
            else:
                p = None
            try:
                if not MEDIA_REASONS:
                    p = media(m, f"s{i}_{l['id']}")
            except Exception as e:
                p = None
                MEDIA_REASONS.append(type(e).__name__)
            if p:
                l["src"] = p
                if m.get("historic_reason") and LAST_MEDIA.get("width", 1280) < 1280:
                    l["nativeWidth"] = LAST_MEDIA["width"]
                MEDIA_REPORT.append(dict(beat=i+1, shot=l["id"], path="public/"+p, **LAST_MEDIA))
                l["kind"] = "video" if p.endswith(".mp4") else "image"
            else:
                l["_fail"] = True
                query = m.get("pick") or m.get("nasa_id") or m.get("pixabay") or ", ".join(m.get("queries", [])) or "unspecified"
                MEDIA_FAILURES.append(f"beat {i + 1} | shot {l['id']} | query {query} | reason {'; '.join(MEDIA_REASONS) or 'no usable media found'}")
    return items


# ---------------- voice ----------------
def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                        "-of", "csv=p=0", path], capture_output=True, text=True)
    return float(r.stdout.strip())


async def speak(i, text):
    import edge_tts
    path = f"public/voice/b{i}.mp3"
    pre = f"assets/voice/b{i}.mp3"   # baad mein Gemini ki banayi voice yahan rakhna
    if os.path.isfile(pre):
        subprocess.run(["cp", pre, path], check=True)
        print("voice", i, "assets se")
        return [], probe(path)
    last = None
    for attempt in range(6):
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
                        events.append((ch["offset"] / 1e7, ch.get("duration", 0) / 1e7))
            return events, probe(path)
        except Exception as e:
            last = e
            wait = 6 * (attempt + 1)
            print(f"voice {i} attempt {attempt + 1} fail: {type(e).__name__}, {wait}s ruk kar retry")
            await asyncio.sleep(wait)
    raise last


def sent_split(s):
    return [x for x in re.split(r"(?<=[.?!])\s+", s.strip()) if x]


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
    key, off = m.group(1), float(m.group(2) or 0)
    for w in words:
        if key and key in re.sub(r"[^\w]", "", w["w"].lower()):
            return max(0.0, w["t"] + off)
    return None


def resolve(obj, words, mid):
    if isinstance(obj, dict):
        if "cue" in obj:
            spec = obj.pop("cue")
            t = find_cue(words, spec)
            if t is None:
                print("CUE NOT FOUND:", spec)
                t = mid
            obj["t"] = round(t, 2)
        for v in obj.values():
            resolve(v, words, mid)
    elif isinstance(obj, list):
        for v in obj:
            resolve(v, words, mid)


# ---------------- main ----------------
async def main():
    # Complete media preflight before requesting any speech, and report all failures.
    for i, b in enumerate(SCRIPT):
        for k in ("layers", "shots"):
            if b.get(k):
                b[k] = prep(b[k], i)
        if b.get("bg_media"):
            bg = prep([{"id": "background", "media": b.pop("bg_media")}], i)[0]
            if bg.get("src"):
                b["bg"] = bg["src"]
        if b.get("scene") == "SHOTS" and not any(x.get("t") == 0 for x in b.get("shots", [])):
            MEDIA_FAILURES.append(f"beat {i + 1} | shot initial | query none | reason no shot at time zero")
    if os.environ.get("MEDIA_ONLY") == "1":
        os.makedirs("preflight", exist_ok=True)
        with open("preflight/media.json", "w", encoding="utf-8") as f:
            json.dump({"media": MEDIA_REPORT, "failures": MEDIA_FAILURES}, f, indent=2)
    if MEDIA_FAILURES:
        raise SystemExit("Media preparation failed:\n" + "\n".join(MEDIA_FAILURES))
    if os.environ.get("MEDIA_ONLY") == "1":
        print("Media preflight succeeded; speech skipped")
        return
    t, beats = 0.0, []
    for i, b in enumerate(SCRIPT):
        events, dur = await speak(i, b["tts"])
        await asyncio.sleep(1.5)
        words = build_words(b["cap"], events, dur)
        for w in words:
            w["t"] = round(w["t"] + LEAD, 2)
        mid = words[len(words) // 2]["t"]

        beat = {"scene": b.get("scene", "LAYERS"), "text": b["cap"], "words": words,
                "audio": f"voice/b{i}.mp3"}
        for k in ("tag", "spots", "hud", "cam", "model", "labels", "diagram"):
            if b.get(k):
                beat[k] = b[k]
        for k in ("layers", "shots"):
            lst = b.get(k) or []
            if lst:
                beat[k] = lst
        if b.get("bg"):
            beat["bg"] = b["bg"]
        for k in ("layers", "shots", "spots", "hud", "model", "labels", "diagram"):
            if k in beat:
                resolve(beat[k], words, mid)

        length = max(dur + LEAD + b.get("pause", 0.8), b.get("min", 0))
        beat["start"] = round(t, 2)
        beat["end"] = round(t + length, 2)
        beats.append(beat)
        print(f"beat {i} {beat['scene']} voice={dur:.1f}s events={len(events)} start={beat['start']} end={beat['end']}")
        t = t + length - OVERLAP

    out = {"beats": beats}
    if os.path.exists("public/music.mp3"):
        out["music"] = "music.mp3"
    else:
        print("WARNING: music.mp3 nahi mila")
    json.dump(out, open("input_props.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("total seconds:", round(beats[-1]["end"], 1))


if __name__ == "__main__":
    asyncio.run(main())
