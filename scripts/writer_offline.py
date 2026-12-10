"""Offline script writer — 0 API, 0 internet. Aakhri safety net.

Jab Gemini/Groq dono fail ho jayen (ya key hi na ho), tab bhi video ban sake.
Yeh fact-sheet se Hinglish/Hindi beats banata hai: pakke templates + fact lines,
seed se rotate hota hai taaki har baar same na lage.

Output format wahi hai jo `script.json` / director samajhta hai:
  {scene, tag, chapter?, tts (Devanagari), cap (Hinglish), pause, bg_media}
"""

import hashlib
import re

SCENES = ("SHOTS", "DIAGRAM", "LAYERS", "MODEL")

# (hindi tts, hinglish caption) — space documentary ke liye neutral lines
BANK = [
    ("सोचिए ज़रा।", "Sochiye zara."),
    ("ये कहानी शुरू होती है एक सवाल से।", "Ye kahani shuru hoti hai ek sawaal se."),
    ("और यहाँ एक बात है, जो अक्सर छूट जाती है।", "Aur yahan ek baat hai, jo aksar chhoot jati hai."),
    ("इंसान ने जो भेजा, वो आज भी चल रहा है।", "Insaan ne jo bheja, wo aaj bhi chal raha hai."),
    ("दूरी इतनी है, कि रोशनी को भी साल लगते हैं।", "Doori itni hai, ki roshni ko bhi saal lagte hain."),
    ("आज के दिन, ये दूरी और बढ़ गई है।", "Aaj ke din, ye doori aur badh gayi hai."),
    ("और ये सफ़र, अभी ख़त्म नहीं हुआ।", "Aur ye safar, abhi khatam nahi hua."),
    ("ये सिर्फ़ एक आंकड़ा नहीं है।", "Ye sirf ek aankda nahi hai."),
    ("इसका मतलब, कोशिश अभी जारी है।", "Iska matlab, koshish abhi jaari hai."),
    ("एक चिट्ठी, जो आज भी रास्ते में है।", "Ek chitthi, jo aaj bhi raaste mein hai."),
]

# fact line ka dhaancha — {v} me fact ki value aati hai
FACT_FRAMES = [
    ("{v}। ये गिनती आसान लगती है, पर असल में नहीं है।", "{v}. Ye ginti aasaan lagti hai, par asal mein nahi hai."),
    ("{v}। और यही वो आंकड़ा है जो सब बदल देता है।", "{v}. Aur yahi wo aankda hai jo sab badal deta hai."),
    ("{v}। इसे समझने के लिए, एक पल रुकिए।", "{v}. Ise samajhne ke liye, ek pal rukiye."),
    ("{v}। यहाँ से आगे, सब कुछ बदल जाता है।", "{v}. Yahan se aage, sab kuch badal jata hai."),
]

CTA = [
    ("पूरी कहानी, अगले हिस्से में।", "Poori kahani, agle hisse mein."),
    ("अगर ये नया लगा, तो बाकी वीडियो भी देखिए।", "Agar ye naya laga, to baaki video bhi dekhiye."),
]


def words(s: str):
    return len(re.findall(r"\S+", s or ""))


def _seed(*parts) -> int:
    return int(hashlib.sha256("|".join(str(p) for p in parts).encode()).hexdigest()[:8], 16)


def _pick(lst, seed, i):
    return lst[(seed + i * 7) % len(lst)]


def _fact_lines(facts, limit=4):
    out = []
    for f in facts or []:
        if isinstance(f, dict):
            label, value = f.get("label") or "", f.get("value") or ""
            line = f"{label} — {value}" if label and value else (value or label)
        else:
            line = str(f)
        line = line.strip().rstrip(".")
        if line:
            out.append(line)
        if len(out) >= limit:
            break
    return out


def build(topic: str, angle: str = "", facts=None, count: int = 10, queries_in=None) -> dict:
    """Deterministic beats banao. Kabhi fail nahi hota."""
    seed = _seed(topic, angle, json_safe(facts))
    facts = _fact_lines(facts)
    n = max(6, min(18, count))

    beats = []

    queries = list(queries_in or []) or [topic, topic + " space", "space nebula", "deep space stars"]
    q_i = {"n": 0}

    def next_q():
        q = queries[q_i["n"] % len(queries)]
        q_i["n"] += 1
        return q

    def add(i, hi, cap, tag, scene="SHOTS"):
        shots = []
        for k, frac in enumerate((0.0, 0.34, 0.68)):
            shots.append({
                "id": f"{i}{chr(97 + k)}",
                "t_frac": frac,
                "media": {"type": "image", "queries": [next_q()], "min_width": 900},
                "trans": ["fade", "zoom", "slide", "iris", "whip"][(i + k) % 5],
                "move": ["push", "panL", "pull", "panR", "still"][(i + k) % 5],
            })
        beats.append({
            "scene": scene,
            "tag": tag,
            "pause": 0.8,
            "tts": hi,
            "cap": cap,
            "bg_media": {"type": "image", "queries": [next_q()], "min_width": 1200},
            "shots": shots,
        })

    hook = _pick(BANK[0:2], seed, 0)
    add(0, hook[0], hook[1], topic[:48])

    for i, line in enumerate(facts):
        fr = _pick(FACT_FRAMES, seed, i)
        hi = fr[0].replace("{v}", line)
        cap = fr[1].replace("{v}", line)
        if words(cap) > 13:  # caption chhota rakho
            cap = line if words(line) <= 12 else " ".join(line.split()[:11]) + "."
        add(i + 1, hi, cap, line[:40])

    # beech me neutral story lines
    pool = BANK[2:]
    used = 0
    while len(beats) < n - 2 and used < len(pool):
        ln = _pick(pool, seed, used)
        if all(ln[1] != b["cap"] for b in beats):
            add(len(beats), ln[0], ln[1], angle[:40] if angle else topic[:40])
        used += 1

    tail = _pick(BANK[6:], seed, 3)
    add(len(beats), tail[0], tail[1], angle[:40] if angle else "Aakhir")
    cta = _pick(CTA, seed, 5)
    add(len(beats), cta[0], cta[1], "Ant")

    # chapters: har 3rd beat par (title card ke liye)
    nums = ["01", "02", "03", "04", "05", "06", "07", "08"]
    ci = 0
    for i, b in enumerate(beats):
        if i in (1, 3, 5, 7, 9, 11) and ci < len(nums):
            b["chapter"] = {"n": nums[ci], "title": b["tag"] or "Aage", "sub": ""}
            ci += 1
    return {"beats": beats, "offline": True, "seed": seed}


def json_safe(o) -> str:
    import json
    try:
        return json.dumps(o, sort_keys=True, ensure_ascii=False)[:800]
    except Exception:
        return str(o)[:800]
