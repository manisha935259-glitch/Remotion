import json, os, re, subprocess, sys, time, urllib.parse, urllib.request
from io import BytesIO

subprocess.run([sys.executable, "-m", "pip", "install", "--break-system-packages", "-q", "pillow"], check=False)
from PIL import Image, ImageDraw, ImageFont

UA = "VoyagerDocBot/1.0 (personal project)"
NASA = "https://images-api.nasa.gov"
os.makedirs("sheets", exist_ok=True)

# (sheet naam, media type, search query, title/description mein ye shabd hone chahiye)
TOPICS = [
    ("craft",        "image", "Voyager 1 spacecraft",              ["voyager"]),
    ("launch_img",   "image", "Voyager launch Titan Centaur",      ["voyager"]),
    ("launch_vid",   "video", "Voyager launch",                    ["voyager"]),
    ("jupiter",      "image", "Voyager 1 Jupiter",                 ["voyager"]),
    ("io",           "image", "Voyager 1 Io volcano",              ["voyager"]),
    ("saturn",       "image", "Voyager 1 Saturn rings",            ["voyager"]),
    ("titan",        "image", "Voyager 1 Titan",                   ["voyager"]),
    ("team",         "image", "Voyager mission control JPL team",  ["voyager"]),
    ("dsn",          "image", "Deep Space Network antenna",        []),
    ("trajectory",   "image", "Voyager trajectory heliosphere",    ["voyager", "heliosphere", "heliopause"]),
    ("interstellar", "video", "Voyager interstellar space",        ["voyager"]),
    ("animation",    "video", "Voyager spacecraft animation",      ["voyager"]),
    ("golden",       "image", "Voyager Golden Record",             ["golden", "record"]),
    ("family",       "image", "Voyager family portrait solar system", ["voyager", "family", "portrait"]),
    ("rtg",          "image", "radioisotope thermoelectric generator", []),
    ("mission_vid",  "video", "Voyager mission",                   ["voyager"]),
    ("flyby_vid",    "video", "Jupiter Saturn flyby Voyager",      ["voyager"]),
    ("pale",         "image", "Pale Blue Dot",                     ["pale"]),
]

COLS, ROWS, CW, CH, TH = 5, 4, 380, 270, 205


def get(url):
    last = None
    for _ in range(3):
        try:
            r = urllib.request.Request(url, headers={"User-Agent": UA})
            return urllib.request.urlopen(r, timeout=60).read()
        except Exception as e:
            last = e
            time.sleep(1.5)
    raise last


def font(sz):
    for p in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
              "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        if os.path.isfile(p):
            return ImageFont.truetype(p, sz)
    return ImageFont.load_default()


F1, F2 = font(22), font(15)
index = {}

for name, mtype, query, must in TOPICS:
    try:
        url = f"{NASA}/search?q={urllib.parse.quote(query)}&media_type={mtype}&page_size=100"
        items = json.loads(get(url)).get("collection", {}).get("items", [])
    except Exception as e:
        print("SEARCH FAIL", name, e)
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
        picked.append((d["nasa_id"], d.get("title", ""), (d.get("date_created") or "")[:4], links[0]["href"]))
        if len(picked) >= COLS * ROWS:
            break
    sheet = Image.new("RGB", (COLS * CW, ROWS * CH), (14, 18, 30))
    dr = ImageDraw.Draw(sheet)
    index[name] = {"type": mtype, "items": {}}
    print(f"\n=== {name} ({mtype}) : {len(picked)} mile ===")
    for n, (nid, title, year, thumb) in enumerate(picked, 1):
        index[name]["items"][str(n)] = nid
        print(f"{name}#{n} | {year} | {nid} | {title[:90]}")
        x, y = (n - 1) % COLS * CW, (n - 1) // COLS * CH
        try:
            im = Image.open(BytesIO(get(thumb))).convert("RGB")
            im.thumbnail((CW - 10, TH))
            sheet.paste(im, (x + 5, y + 5))
        except Exception as e:
            dr.text((x + 10, y + 80), "thumb nahi", fill=(200, 80, 80), font=F2)
        dr.rectangle([x + 5, y + 5, x + 62, y + 36], fill=(255, 212, 0))
        dr.text((x + 11, y + 8), f"#{n}", fill=(0, 0, 0), font=F1)
        cap = f"{year}  {title}"
        dr.text((x + 6, y + TH + 8), cap[:46], fill=(235, 235, 235), font=F2)
        dr.text((x + 6, y + TH + 28), cap[46:92], fill=(170, 175, 190), font=F2)
    sheet.save(f"sheets/{name}.jpg", quality=82)

json.dump(index, open("scout_index.json", "w"), indent=1)
print("\nsheets:", sorted(os.listdir("sheets")))
