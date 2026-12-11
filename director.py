import asyncio, json, os, re, shutil, subprocess, time, urllib.parse, urllib.request
import edge_tts

from scripts.hinglish import word_to_hinglish

VOICE = "hi-IN-MadhurNeural"
VOICE_RATE = os.environ.get("VOICE_RATE", "+0%")  # thoda tez = zyada energy
LEAD = 0.35      # src/engine.tsx ke LEAD jaisa
OVERLAP = 0.4    # src/engine.tsx ke OVERLAP jaisa
PIX = os.environ.get("PIXABAY_KEY", "")
UA = "VoyagerDocBot/1.0 (personal project)"
NASA = "https://images-api.nasa.gov"

STATS = {"media_ok": 0, "media_missing": 0, "baked": 0}
WARNINGS = []

os.makedirs("public/voice", exist_ok=True)
os.makedirs("public/media", exist_ok=True)
os.makedirs("tmp", exist_ok=True)
SCRIPT_FILE = os.environ.get("SCRIPT") or os.environ.get("SCRIPT_FILE") or "script.json"
SCRIPT = json.load(open(SCRIPT_FILE, encoding="utf-8"))
print("script:", SCRIPT_FILE, "|", len(SCRIPT), "beats")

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
        prefs, exts = ["~large.jpg", "~medium.jpg", "~orig.jpg"], (".jpg", ".jpeg", ".png")
    low = [(h, h.lower()) for h in hrefs]
    for p in prefs:
        for h, l in low:
            if l.endswith(p):
                return h
    for h, l in low:
        if l.endswith(exts):
            return h
    return None


def finish(raw, mtype, name, clip):
    if mtype == "video":
        out = f"public/media/{name}.mp4"
        # chhoti clip ko loop karke clip seconds tak lamba karna (freeze nahi hoga)
        # HD stock: 1920 wide tak upscale + acchi quality (pehle 1280/crf26 tha)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-stream_loop", "-1", "-i", raw,
                        "-t", str(clip), "-an",
                        "-vf", "scale='min(1920,iw)':-2:flags=lanczos,fps=30",
                        "-c:v", "libx264", "-crf", "20", "-preset", "fast",
                        "-pix_fmt", "yuv420p", out], check=True)
    else:
        os.makedirs(RAW_DIR, exist_ok=True)
        out = f"{RAW_DIR}/{name}.jpg"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw,
                        "-vf", "scale='min(2400,iw)':-2:flags=lanczos", "-q:v", "2", out], check=True)
        # render ke liye canvas-baked version (map_shots coordinate bhi isi par convert karta hai)
        bake_image(f"media/{name}.jpg")
        out = f"public/media/{name}.jpg"
    return out[len("public/"):]


# ---------------- canvas bake ----------------
# Problem jo fix hua: portrait/4:3 photo `objectFit: contain` se frame ke beech me chhoti
# dikhti thi, par lens/spotlight/overlay ka math normalized *frame* coordinate maanta tha.
# Isliye "Pale Blue Dot" par gola center me ban jata tha jabki dot photo ke kinare par tha.
# Fix: har photo ko render se pehle canvas (16:9) me bake kar dete hain — photo ka
# normalized coordinate ab seedha screen coordinate hai. Script me region aaj bhi
# ORIGINAL photo ke hisaab se likha jata hai, director use canvas par convert karta hai.
CANVAS_W, CANVAS_H = 1920, 1080
RAW_DIR = "public/media/raw"
MAPS = {}   # media path -> (sx, ox, sy, oy) : canvas_norm = norm * s + o


def img_size(path):
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0",
                            "-show_entries", "stream=width,height", "-of", "csv=p=0", path],
                           capture_output=True, text=True)
        w, h = r.stdout.strip().split(",")[:2]
        return int(w), int(h)
    except Exception:
        pass
    # ffprobe na ho to ffmpeg ke stderr se hi size nikal lo
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", path], capture_output=True, text=True)
    m = re.search(r", (\d{2,5})x(\d{2,5})[, ]", r.stderr)
    return (int(m.group(1)), int(m.group(2))) if m else None


def bake_image(path):
    """public/<path> (image) ko canvas ratio me bake karta hai. Return mapping."""
    if path in MAPS:
        return MAPS[path]
    src = "public/" + path
    name = os.path.basename(path)
    raw = os.path.join(RAW_DIR, name)
    os.makedirs(RAW_DIR, exist_ok=True)
    # purane cache me baked file ho sakti hai -> use raw maan kar ek hi baar alag karo
    if not os.path.isfile(raw) and os.path.isfile(src):
        shutil.move(src, raw)
    if not os.path.isfile(raw):
        MAPS[path] = None
        return None
    size = img_size(raw)
    if not size:
        MAPS[path] = None
        return None
    iw, ih = size
    cover = abs((iw / ih) / (CANVAS_W / CANVAS_H) - 1) <= 0.18
    if cover:
        s = max(CANVAS_W / iw, CANVAS_H / ih)
        vf = f"scale={CANVAS_W}:{CANVAS_H}:force_original_aspect_ratio=increase,crop={CANVAS_W}:{CANVAS_H}"
    else:
        s = min(CANVAS_W / iw, CANVAS_H / ih)
        vf = (f"scale={CANVAS_W}:{CANVAS_H}:force_original_aspect_ratio=decrease,"
              f"pad={CANVAS_W}:{CANVAS_H}:(ow-iw)/2:(oh-ih)/2:color=black")
    dw, dh = iw * s, ih * s
    ox, oy = (CANVAS_W - dw) / 2, (CANVAS_H - dh) / 2
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-vf",
                    vf + ",setsar=1", "-q:v", "2", src], check=True)
    m = (dw / CANVAS_W, ox / CANVAS_W, dh / CANVAS_H, oy / CANVAS_H)
    MAPS[path] = m
    STATS["baked"] += 1
    print(f"BAKE {name} {iw}x{ih} -> {CANVAS_W}x{CANVAS_H} ({'cover' if cover else 'contain'})")
    return m


def map_rect(path, rect):
    m = bake_image(path)
    if not m or not rect or len(rect) < 4:
        return rect
    sx, ox, sy, oy = m
    x, y, w, h = rect[:4]
    return [round(ox + x * sx, 5), round(oy + y * sy, 5), round(w * sx, 5), round(h * sy, 5)]


def map_shots(beats):
    """shots ke focus/overlays aur diagram.lens ke region ko canvas coordinate me badalta hai."""
    for b in beats:
        byid = {}
        for sh in b.get("shots") or []:
            src = sh.get("src")
            if not src or not src.endswith(".jpg"):
                continue
            byid[sh.get("id")] = src
            if sh.get("focus"):
                sh["focus"] = map_rect(src, sh["focus"])
            for ov in sh.get("overlays") or []:
                if ov.get("region"):
                    ov["region"] = map_rect(src, ov["region"])
        lens = ((b.get("diagram") or {}).get("lens") or [])
        for l in lens:
            src = byid.get(l.get("shot"))
            if src and l.get("region"):
                l["region"] = map_rect(src, l["region"])
        for sp in b.get("spots") or []:
            if sp.get("region") and sp.get("space") == "image":
                src = byid.get(sp.get("shot")) or (list(byid.values())[:1] or [None])[0]
                if src:
                    sp["region"] = map_rect(src, sp["region"])


def fetch_nasa(nid, mtype, name, clip):
    items = jget(f"{NASA}/asset/{urllib.parse.quote(nid)}").get("collection", {}).get("items", [])
    u = pick_href([i["href"] for i in items if "href" in i], mtype)
    if not u:
        return None
    u = u.replace(" ", "%20").replace("http://", "https://")
    raw = "tmp/raw_" + re.sub(r"\W", "_", name) + os.path.splitext(u)[1]
    open(raw, "wb").write(get(u))
    return finish(raw, mtype, name, clip)


def fetch_pixabay(q, mtype, name, clip):
    qq = urllib.parse.quote(q)
    if mtype == "video":
        hits = jget(f"https://pixabay.com/api/videos/?key={PIX}&q={qq}&per_page=10")["hits"]
        for h in hits:
            # large = 1920x1080 (HD), medium = 1280x720
            for size in ("large", "medium"):
                u = h["videos"].get(size, {}).get("url")
                if u:
                    raw = f"tmp/raw_{name}.mp4"
                    open(raw, "wb").write(get(u))
                    print(f"  pixabay video {h['videos'].get(size, {}).get('width')}x{h['videos'].get(size, {}).get('height')}")
                    return finish(raw, "video", name, clip)
    else:
        hits = jget(f"https://pixabay.com/api/?key={PIX}&q={qq}&image_type=photo&per_page=10")["hits"]
        if hits:
            h = hits[0]
            url = h.get("fullHDURL") or h.get("largeImageURL") or h.get("webformatURL")
            if url:
                raw = f"tmp/raw_{name}.jpg"
                open(raw, "wb").write(get(url))
                return finish(raw, "image", name, clip)
    return None


COMMONS = "https://commons.wikimedia.org/w/api.php"
# topic-level broad queries (workflow env se) — jab shot-specific query kuch na de
FQ = [q.strip() for q in (os.environ.get("FALLBACK_QUERIES") or "").split("|") if q.strip()]


def query_variants(q):
    """Lambe LLM query ko chhota karke try karo — NASA/Commons search chhoti query par chalta hai."""
    q = " ".join(str(q or "").split())
    if not q:
        return []
    w = q.split()
    out = [q]
    for n in (4, 3, 2):
        if len(w) > n:
            out.append(" ".join(w[:n]))
    seen, uniq = set(), []
    for v in out + FQ:
        if v.lower() not in seen:
            seen.add(v.lower())
            uniq.append(v)
    return uniq


def fetch_wikimedia(q, mtype, name, clip, min_px=800):
    """Wikimedia Commons se real photo — free licence, resolution + licence check ke saath."""
    if mtype != "image" or not q:
        return None
    params = {
        "action": "query", "format": "json", "generator": "search",
        "gsrsearch": f"filetype:bitmap {q}", "gsrnamespace": "6", "gsrlimit": "30",
        "prop": "imageinfo", "iiprop": "url|size|extmetadata",
    }
    data = jget(COMMONS + "?" + urllib.parse.urlencode(params))
    pages = ((data.get("query") or {}).get("pages") or {}).values()
    best = None
    for pg in pages:
        ii = (pg.get("imageinfo") or [{}])[0]
        w = int(ii.get("width") or 0)
        url = ii.get("url")
        if not url or w < min_px or not url.lower().endswith((".jpg", ".jpeg", ".png")):
            continue
        meta = ii.get("extmetadata") or {}
        lic = str((meta.get("LicenseShortName") or {}).get("value") or "")
        if any(b in lic.lower() for b in ("fair use", "non-free")):
            continue
        if best is None or w > best[0]:
            best = (w, url, lic, str((meta.get("Artist") or {}).get("value") or "")[:80])
    if not best:
        return None
    w, url, lic, artist = best
    ext = ".png" if url.lower().endswith(".png") else ".jpg"
    tmp = f"/tmp/wm_{name}{ext}"
    open(tmp, "wb").write(get(url))
    out = finish(tmp, "image", name, clip)
    print(f"MEDIA OK {name} <- WIKIMEDIA ({w}px, {lic or 'cc'}) {artist}")
    return out


def nasa_try(spec, name, dmust):
    mtype = spec.get("type", "image")
    must = [m.lower() for m in spec.get("must", [])]
    tmust = [m.lower() for m in spec.get("title_must", [])]
    texcl = [m.lower() for m in spec.get("title_exclude", [])]
    avoid = [m.lower() for m in spec.get("avoid", [])]
    min_w = spec.get("min_width", 0)
    clip = spec.get("clip", 16)
    cands = []
    if spec.get("nasa_id"):
        cands.append((spec["nasa_id"], "(given id)"))
    qs = []
    for q in spec.get("queries", []):
        qs += query_variants(q)
    for q in qs[:6]:
        try:
            got = nasa_search(q, mtype, must, tmust, texcl, dmust)
            if got:
                print(f"  nasa search '{q}' -> {len(got)}")
                cands += got[:8]
        except Exception as e:
            print("nasa search fail", q, e)
        if len(cands) >= 10:
            break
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
            p = fetch_nasa(nid, mtype, name, clip)
            if not p:
                continue
            w = probe_w("public/" + p)
            if min_w and w < min_w and mtype == "image":
                print("  chhoti photo, skip:", nid, title, w)
                continue
            print(f"MEDIA OK {name} <- NASA {nid} | {title} | {w}px")
            return p
        except Exception as e:
            print("nasa fail", nid, e)
    return None


def _media(spec, name):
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
    # real photo chahiye: Commons par try karo (NASA se pehle nahi, kyunki NASA public-domain hai)
    wq = spec.get("wikimedia") or ((spec.get("queries") or [None])[0])
    if mtype == "image" and (wq or FQ):
        for q in (query_variants(wq) if wq else FQ)[:5]:
            try:
                p = fetch_wikimedia(q, mtype, name, clip)
                if p:
                    return p
                p = fetch_wikimedia(q, mtype, name, clip, min_px=600)  # thoda relax
                if p:
                    return p
            except Exception as e:
                print("wikimedia fail", name, q, e)
    if spec.get("pixabay") and PIX:
        try:
            p = fetch_pixabay(spec["pixabay"], mtype, name, clip)
            if p:
                print("MEDIA OK", name, "<- PIXABAY", spec["pixabay"])
                return p
        except Exception as e:
            print("pixabay fail", e)
    print("MEDIA FAIL", name)
    return None


def media(spec, name):
    """Best-effort media: 3 tries, phir fallback (procedural starfield). Kabhi crash nahi."""
    p = None
    for attempt in range(1, 4):
        try:
            p = _media(spec, name)
            if p:
                break
        except Exception as e:  # network / API / ffmpeg — koi bhi
            print(f"MEDIA TRY {attempt} fail {name}: {type(e).__name__} {str(e)[:120]}")
            time.sleep(2 * attempt)
    STATS["media_ok" if p else "media_missing"] += 1
    if not p:
        WARNINGS.append({"beat": name, "scene": "MEDIA",
                         "warning": "media nahi mila — fallback visual chalega"})
    return p


def prep(items, i):
    items = items or []
    for l in items:
        m = l.pop("media", None)
        if m:
            p = media(m, f"s{i}_{l['id']}")
            if p:
                l["src"] = p
                l["kind"] = "video" if p.endswith(".mp4") else "image"
            else:
                l["_fail"] = True
    byid = {l["id"]: l for l in items}
    for l in items:
        if l.get("_fail"):
            alt = byid.get(l.get("else", ""))
            if alt and alt.get("src"):
                l["src"], l["kind"] = alt["src"], alt["kind"]
                l.pop("_fail")
                print("fallback used for", l["id"])
        l.pop("else", None)
    return [l for l in items if not l.get("_fail")]


# ---------------- voice ----------------
def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                        "-of", "csv=p=0", path], capture_output=True, text=True)
    return float(r.stdout.strip())


async def speak_with_retry(i, text, tries=3):
    last = None
    for attempt in range(1, tries + 1):
        try:
            return await speak(i, text)
        except Exception as e:
            last = e
            print(f"VOICE TRY {attempt} fail beat {i}: {type(e).__name__} {str(e)[:120]}")
            await asyncio.sleep(2 * attempt)
    raise last


async def speak(i, text):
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
                com = edge_tts.Communicate(text, VOICE, rate=VOICE_RATE, boundary="WordBoundary")
            except TypeError:
                com = edge_tts.Communicate(text, VOICE, rate=VOICE_RATE)
            events = []
            with open(path, "wb") as f:
                async for ch in com.stream():
                    if ch["type"] == "audio":
                        f.write(ch["data"])
                    elif ch["type"] in ("WordBoundary", "SentenceBoundary"):
                        events.append({
                            "t": ch["offset"] / 1e7,
                            "d": ch.get("duration", 0) / 1e7,
                            "w": (ch.get("text") or "").strip(),
                            "k": ch["type"],
                        })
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
    """Aakhri fallback: audio ke word boundaries na hon to text ko barabar baant do."""
    ws = cap.split()
    if not ws:
        return []
    return distribute(ws, 0.15, max(0.35, dur - 0.2))


def words_from_events(events, cap, dur):
    """Caption ke shabd = jo shabd **bola gaya** (edge-tts WordBoundary ka text).

    Pehle `cap` (script) ke words ko events par index se map karte the — jab
    cap aur tts ka wording/count thoda bhi alag hota, captions audio se aage
    ya peeche ho jati thin. Ab shabd hi audio se aate hain, isliye drift = 0.
    """
    wb = [e for e in (events or []) if e.get("k") in (None, "WordBoundary")]
    if not wb:
        wb = list(events or [])
    words, seen = [], set()
    for e in wb:
        w = (e.get("w") or "").strip()
        if not w:
            continue
        key = (w.lower(), round(e["t"], 1))
        if key in seen:
            continue
        seen.add(key)
        words.append({"w": word_to_hinglish(w), "t": round(e["t"], 2)})
    if len(words) < max(2, int(len(cap.split()) * 0.4)):
        print(f"WORDS fallback: events={len(events or [])} words={len(words)} — text se baant rahe hain")
        return build_words(cap, events, dur)
    return words


def find_cue(words, spec):
    m = re.match(r"^(.*?)([+-]\d+(?:\.\d+)?)?$", str(spec).strip().lower())
    key, off = m.group(1), float(m.group(2) or 0)
    for w in words:
        if key and key in re.sub(r"[^\w]", "", w["w"].lower()):
            return max(0.0, w["t"] + off)
    return None


# ---------------- pre-flight: cues aur media pehle hi check karo ----------------
def all_cues(o):
    if isinstance(o, dict):
        for k, v in o.items():
            if k == "cue":
                yield v
            else:
                yield from all_cues(v)
    elif isinstance(o, list):
        for v in o:
            yield from all_cues(v)


def preflight():
    for i, b in enumerate(SCRIPT):
        scene = b.get("scene", "?")
        if not b.get("tts") or not b.get("cap"):
            WARNINGS.append({"beat": i, "scene": scene, "warning": "tts ya cap khaali hai"})
        words = [{"w": w, "t": 0.0} for w in ((b.get("cap") or "") + " " + (b.get("tts") or "")).split()]
        for cue in all_cues({k: b[k] for k in ("shots", "layers", "spots", "hud", "model", "labels", "diagram") if b.get(k)}):
            if not words or find_cue(words, cue) is None:
                WARNINGS.append({"beat": i, "scene": scene,
                                 "warning": f"cue '{cue}' caption me nahi mila (mid-beat par jayega)"})
        for grp in ("shots", "layers"):
            for it in b.get(grp) or []:
                m = it.get("media") or {}
                if not m:
                    WARNINGS.append({"beat": i, "scene": scene,
                                     "warning": f"{grp} '{it.get('id')}' me media spec nahi hai"})
                    continue
                pk = m.get("pick")
                if pk:
                    sheet, _, n = str(pk).partition("#")
                    info = INDEX.get(sheet)
                    if not info or n not in info["items"]:
                        WARNINGS.append({"beat": i, "scene": scene,
                                         "warning": f"pick '{pk}' scout_index me nahi mila"})
                if m.get("pixabay") and not PIX:
                    WARNINGS.append({"beat": i, "scene": scene,
                                     "warning": "PIXABAY_KEY nahi hai — ye media fallback par jayega"})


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
    preflight()
    for w in WARNINGS:
        print("PREFLIGHT WARN beat", w["beat"], "-", w["warning"])
    t, beats, empty = 0.0, [], []
    for i, b in enumerate(SCRIPT):
        try:
            events, dur = await speak_with_retry(i, b["tts"])
        except Exception as e:
            # voice na bane to bhi video ruke nahi: text se duration ka andaza
            words_n = max(1, len((b.get("tts") or "").split()))
            est = round(words_n / 2.6 + 0.6, 2)
            print(f"VOICE FAIL beat {i} -> silent beat ({est}s) [{type(e).__name__}]")
            WARNINGS.append({"beat": i, "scene": "VOICE",
                             "warning": f"voice nahi bani — beat silent ({est}s)"})
            events, dur = [], est
        await asyncio.sleep(1.5)
        cap_clean = re.sub(r"\W", "", (b.get("cap") or "").lower())
        tts_clean = re.sub(r"\W", "", (b.get("tts") or "").lower())
        if cap_clean != tts_clean:
            WARNINGS.append({"beat": i, "scene": "TEXT",
                             "warning": "cap aur tts alag hain — caption bola gaya text se bane"})

        words = words_from_events(events, b["cap"], dur)
        for w in words:
            w["t"] = round(w["t"] + LEAD, 2)
        mid = words[len(words) // 2]["t"]

        # screen par wahi text jo bola gaya (warna caption audio se match nahi karti)
        spoken = " ".join(w["w"] for w in words) if words else b["cap"]
        beat = {"scene": b.get("scene", "LAYERS"), "text": spoken, "words": words,
                "audio": f"voice/b{i}.mp3"}
        for k in ("tag", "chapter", "spots", "hud", "cam", "model", "labels", "diagram"):
            if b.get(k):
                beat[k] = b[k]
        for k in ("layers", "shots"):
            lst = prep(b.get(k), i)
            if lst:
                beat[k] = lst
        if beat["scene"] == "SHOTS" and not any(s.get("src") for s in beat.get("shots") or []):
            # last safety: topic-level broad query se ek real photo le aao (kaala frame na aaye)
            rescue = (FQ[:2] or [beat.get("tag") or "space"])
            got = media({"type": "image", "queries": rescue, "min_width": 700}, f"s{i}_rescue")
            if got:
                beat["shots"] = [{"id": f"{i}r", "t": 0, "src": got,
                                  "kind": "image", "trans": "fade", "move": "push"}]
                print(f"RESCUE shot beat {i} <- {got}")
        if beat["scene"] == "SHOTS" and not any(s.get("src") for s in beat.get("shots") or []):
            empty.append(i)
            WARNINGS.append({"beat": i, "scene": "SHOTS",
                             "warning": "koi shot nahi mila — procedural starfield fallback chalega"})
        if b.get("bg_media"):
            bg = media(b["bg_media"], f"s{i}_bg")
            if bg:
                beat["bg"] = bg
        for k in ("layers", "shots", "spots", "hud", "model", "labels", "diagram"):
            if k in beat:
                resolve(beat[k], words, mid)

        length = max(dur + LEAD + b.get("pause", 0.8), b.get("min", 0))
        # shots me t_frac ho (0..1) to usko beat length ke hisaab se second me badlo
        for sh in beat.get("shots") or []:
            if "t_frac" in sh:
                try:
                    sh["t"] = round(max(0.0, min(0.95, float(sh.pop("t_frac")))) * length, 2)
                except (TypeError, ValueError):
                    sh.pop("t_frac", None)

        # pacing: metronome (har shot theek 0.34/0.68 par) bura lagta hai — har beat
        # me deterministic jitter, taaki cut ke lambai alag lage (kabhi 2s, kabhi 4.5s).
        shots_ord = sorted((beat.get("shots") or []), key=lambda x: x.get("t", 0))
        for k, sh in enumerate(shots_ord):
            if k == 0:
                continue
            h = hash(f"{i}:{k}:{sh.get('id','')}") & 0xFFFF
            j = ((h % 1000) / 1000.0 - 0.5) * 0.9   # +-0.45s
            lo = shots_ord[k - 1].get("t", 0) + 0.9
            hi = max(lo, length - 0.7)
            sh["t"] = round(max(lo, min(hi, sh.get("t", 0) + j)), 2)
        beat["start"] = round(t, 2)
        beat["end"] = round(t + length, 2)
        beats.append(beat)
        print(f"beat {i} {beat['scene']} voice={dur:.1f}s events={len(events)} start={beat['start']} end={beat['end']}")
        t = t + length - OVERLAP

    # photo coordinate == screen coordinate (lens/overlay alignment)
    map_shots(beats)

    out = {"beats": beats}

    # title / end card — topic file se (warna Voyager ka default rehta hai)
    tf = os.environ.get("TOPIC_FILE") or (os.environ.get("SCRIPT") or "").replace("script.gen.json", "")
    if tf and os.path.isfile(tf):
        try:
            td = json.load(open(tf, encoding="utf-8"))
            main = td.get("title") or (td.get("topic") or "").split("—")[0].strip()
            if main:
                out["title"] = {
                    "title": main[:28],
                    "sub": (td.get("subtitle") or (td.get("angle") or "")[:70]) or None,
                    "kicker": td.get("kicker") or "",
                }
            lines = td.get("end_lines")
            if not lines:
                lines = [str(f.get("value") or f.get("label") or "").split(",")[0][:24]
                         for f in (td.get("facts") or [])][:4]
            if lines:
                out["end"] = {"title": main[:28] or "The End", "lines": [l for l in lines if l]}
        except Exception as e:
            print("topic title skip:", e)

    if os.path.exists("public/music.mp3"):
        out["music"] = "music.mp3"
    else:
        print("WARNING: music.mp3 nahi mila")
    json.dump(out, open("input_props.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    scenes = {}
    for b in beats:
        scenes[b["scene"]] = scenes.get(b["scene"], 0) + 1
    report = {
        "pixabay_key": bool(PIX),
        "beats": len(beats),
        "duration": round(beats[-1]["end"], 1),
        "voice_ok": sum(1 for b in beats if b.get("audio")),
        "media_ok": STATS["media_ok"],
        "media_missing": STATS["media_missing"],
        "baked_images": STATS["baked"],
        "scenes": scenes,
        "empty_beats": empty,
        "warnings": WARNINGS,
    }
    json.dump(report, open("build_report.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"total seconds: {beats[-1]['end']:.1f} | media ok {STATS['media_ok']} / missing {STATS['media_missing']} | warnings {len(WARNINGS)}")


if __name__ == "__main__":
    asyncio.run(main())
