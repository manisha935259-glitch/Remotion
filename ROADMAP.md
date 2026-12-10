# Roadmap — "Topic do, video ban jaye" (sirf space channel)

Ye repo ek **space-video factory** ban jayegi: ek topic file do → research → script → media → storyboard → render → ek 16:9 YouTube video + 3 vertical shorts. Har video ka look **seed se random template library** se aayega, isliye do videos ek jaise nahi lagenge, par brand ek hi rahega.

---

## Aaj kya hai (baseline)

| Cheez | Status |
|---|---|
| Render pipeline | 15 beats, segmented Actions render (15 parallel jobs), concat + voice/music mix, release par mp4 |
| Voice | edge-tts (Hindi, `+6%` rate), word-level timing → captions perfectly synced |
| Media | NASA search (scout index) + Pixabay fallback |
| Visuals | title / 6 chapter / end cards, progress strip, photo overlays (circle, bracket, arrow, scan, grid, ruler), lens magnifier, spotlight mask, split-tone grade |
| Alignment | har photo render se pehle canvas me **bake** hoti hai → photo coordinate == screen coordinate (lens/mask theek jagah) |
| QC | `stills` input → CI frames nikaalta hai (`qc-<run>` branch) — main dekh ke verify karta hoon |
| Script | abhi **haath se** `script.json` me likha gaya hai (Voyager) |

Baseline ka gap: sab kuch **Voyager ke liye hardcoded** hai. Har naya topic = manual mehnat.

---

## Target pipeline

```
topics/<slug>.json        ← aap sirf yeh dete ho (topic + angle)
        │
        ├─ research.py      NASA / Wikimedia / Sketchfab / Pixabay index + facts
        ├─ writer.py        Hinglish script (hook → story → payoff), beats + cues
        ├─ media_plan.py    har beat ka intent: REAL photo / REAL video / 3D / illustrative
        ├─ fetch.py         source priority ke saath download (licence + resolution check)
        ├─ vision.py        "is photo me kya hai, kahan hai" → regions.json (boxes + labels)
        ├─ storyboard.py    shots, camera moves, overlays, transitions, captions
        ├─ style.py         seed se fonts/palette/caption-anim/transition template chuno
        └─ director.py      props → Remotion
                │
        ┌───────┴────────┐
   master 16:9        shorts 9:16 ×3
   (YouTube)          (smart crop + bade captions)
```

Do render passes hi hain: **master** aur **shorts**. Shorts master se hi bante hain (alag script nahi) — chapter hooks se 3 clips + vertical re-frame.

---

## Parts (kaam ka batwara)

### Part 1 — Topic in, video out (foundation) ⭐ sab isi par depend karta hai
**Kya banega**
- `topics/<slug>.json` — ek hi input file:
  ```json
  {
    "topic": "Voyager 1 ki Pale Blue Dot photo",
    "angle": "ek chhoti si chitthi jo andhere me chhut gayi",
    "language": "hinglish",
    "length_sec": 600,
    "ratios": ["16:9", "9:16"],
    "shorts": 3,
    "style_seed": "auto",
    "tone": "calm, cinematic, facts-first"
  }
  ```
- `scripts/research.py` — topic se NASA/Wikimedia search + fact sheet (dates, numbers, names). Yehi script ko "real" banata hai.
- `scripts/writer.py` — fact sheet → Hinglish script beats (`tts`, `cap`, `tag`, `pause`). Rules: 8–12 shabd per caption, pehle 15 sec me hook, koi "AI" filler ("is video me hum dekhenge" type) nahi, har beat me ek hi idea.
- `render.yml` me naya input `topic` (file path). Baaki sab auto.
- **Specific part change**: `topics/<slug>.beats.json` (generated) edit karo → sirf wahi beat re-render hota hai. Segment cache already beat-wise hai, isliye sirf badla hua hissa dobara banta hai.

**Aapko kya karna hai**: topic file bharo (ya mujhe chat me topic + angle do, main file bana dunga). Pehle 60-sec dry run approve karo.

---

### Part 2 — Media brain: real-first + "photo me kya hai" checker
**Kya banega**
- `scripts/sources.py` — priority chain, har beat ke intent ke hisaab se:

  | Intent | Pehla try | Fallback |
  |---|---|---|
  | `real_object` (Voyager, Saturn V, Golden Record) | NASA image/video → Wikimedia Commons → ESA | Pixabay (sirf neutral filler) |
  | `archival` (Pale Blue Dot, Family Portrait) | NASA/JPL original (highest res) | Wikimedia file |
  | `concept` (interstellar space, heliopause) | NASA visualisation | Pixabay video |
  | `3d` | Sketchfab (CC) → NASA 3D Resources | 2.5D parallax |

- **Wikimedia Commons**: `commons.wikimedia.org/w/api.php` — search, `imageinfo` (width/height/licence/author), aur `depicts` (SDC) se "is me kya hai" free me milta hai.
- `scripts/vision.py` — **photo checker**:
  1. metadata se labels (NASA title/description, Wikimedia `depicts`, categories)
  2. object **boxes**: optional vision model (Gemini Flash / GPT-4o-mini) → `regions.json`:
     ```json
     {"s7_g5.jpg": {"caption": "Pale Blue Dot — ek chhota safed bindu", "objects": [{"label": "Earth", "box": [0.687, 0.508, 0.14, 0.105], "kind": "dot"}]}}
     ```
  3. dot/planet detection ka fallback **bina API**: brightness/gradient peak (Pale Blue Dot isi tarah napaali gayi thi)
- `regions.json` seedha overlays/lens/spotlight ko feed hota hai → annotation khud sahi jagah lagta hai. Licence + credit bhi automatically `build_report.json` me.
- **3D models auto**: Sketchfab API search (`"Voyager 1"`, `"Saturn V"`, `"Titan"`), licence filter → `assets/models/*.glb`; na mile to procedural/2.5D.

**Aapko karna hai** (Secrets → Settings → Secrets and variables → Actions):
- `PIXABAY_KEY` — already hai ✅
- `SKETCHFAB_KEY` — free account se API token (3D models ke liye)
- `VISION_KEY` — Gemini ya OpenAI key (photo checker ke liye). **Na do to bhi chalega** — metadata + brightness detection wala fallback lagega, bas boxes kam accurate honge.

---

### Part 3 — Template library (har video alag lage)
**Kya banega** — `styles/` folder, sabse bada hissa:
- `fonts.json` — 6 display + 4 text + 2 mono (self-hosted `public/fonts/`, render deterministic)
- `palettes.json` — 10 graded palettes (space-grade teal/amber/ice/paper + accent)
- `captions.json` — 8 caption animation presets:
  `word-pop`, `karaoke-highlight`, `mask-sweep`, `tape-label`, `block-zoom`, `underline-draw`, `stack-slide`, `typewriter-tight`
- `cards.json` — title/chapter/end card ke 6 layouts (left-rail, center-stack, split, full-bleed-with-tape, archival-plate, minimal)
- `transitions.json` — 10 transition presets (Part 4 se aate hain)
- `layouts.json` — 2-photo split, photo+text rail, photo-in-photo, full-bleed

**Random but repeatable**: `seed = hash(topic)`. Ek hi topic ka video hamesha same look dega, par har naya topic naya combination uthayega. Chaho to `style_seed` ya individual pick ko topic file me **lock** kar sakte ho.

---

### Part 4 — Motion & transitions (Vox / Dhruv Rathee feel)
**Components jo likhe jayenge**
- `BlurSlide`, `WhipPan`, `StackCards` (photo ek ke peeche se dusri), `SplitTwo` (do photo saath), `PiPZoom` (photo ke andar photo), `TapePin` (photo ko pin/tape se chipkana), `PaperReveal`, `MaskWipe`, `ChartBars`, `KenBurnsPro`
- **Keyframe DSL** har layer par: `[{t, x, y, s, r, o, blur}]` + `anim: pop | slideUp | maskWipe | draw | typeOn`
- Motion rules (yehi "professional" feel deta hai): har overlay par micro-motion, transition me 2-frame lead blur, 6-frame settle, camera kabhi ruke na, captions 2-frame pehle aayein awaaz se.

---

### Part 5 — Shorts (9:16) master se
- 3 clips auto: sabse strong chapter hooks (question/number), 40–55 sec
- Smart crop: `regions.json` ke box se subject ko frame ke center me rakhta hai (insaan/dot/planet)
- Bade captions (safe zone: neeche 22% aur top 12% khaali), progress bar, end par channel tag
- Alag template: shorts ke liye `captions.json` ke 3 bold presets

---

### Part 6 — QA gates + delivery
- Auto stills + **contact sheet** (ek image me 12 frames) → main har render par dekh ke verify karta hoon
- Checks: kaala/khaali frame, text overflow, missing media, cue drift (voice vs caption), overlay region image ke andar hai ya nahi
- Release assets: `full.mp4`, `short-1/2/3.mp4`, `contact-sheet.jpg`

---

## Aapka kaam (checklist)

1. **Secrets**: `SKETCHFAB_KEY`, `VISION_KEY` add karo (Settings → Secrets → Actions → New repository secret). `PIXABAY_KEY` pehle se hai. Keys chat me na bhejo — sirf repo me add karo.
2. **Defaults approve** karo:
   - length: **8–12 min** YouTube + **3×45 sec** shorts — theek hai?
   - language: **English-mix Hinglish** captions ("Ek chitthi — jo humne andhere mein phenk di thi") — confirm?
   - fonts: main 2 candidate pairs bana ke dikhaunga, aap ek chun lo (brand lock).
3. **Per video**: sirf topic + angle. Example: `topic`: "Voyager 2 ka Neptune flyby", `angle`: "jo photo 12 saal me ek baar milti hai".
4. **Review**: pehla 60-sec dry run dekh ke bolo — "script zyada formal hai / captions bade karo / transitions zyada" etc. Main usi hisaab se tune karunga.
5. **Actions minutes**: full render ~8 min, shorts +2 min. Mahine me 8–10 video aaram se.

---

## Order aur effort

| Step | Kya | Kitna |
|---|---|---|
| 1 | Part 1 (topic → 60s dry run) | 1 turn |
| 2 | Part 3 ka skeleton (fonts/palettes/captions core) | 1 turn |
| 3 | Part 4 motion library + Part 3 transitions | 1–2 turn |
| 4 | Part 2 media brain (Wikimedia + vision checker) | 1–2 turn |
| 5 | Part 5 shorts | 1 turn |
| 6 | Part 6 QA + polish | 1 turn |

Har part ke baad main merge karta hoon aur ek **verifiable output** (stills ya dry run) dikhata hoon — bina verify kiye kuch "ho gaya" nahi bolunga.
