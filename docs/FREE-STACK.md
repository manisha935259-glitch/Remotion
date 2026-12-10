# Free stack — ₹0 me pura pipeline

Rule: **koi paid API nahi, koi card nahi.** Har stage ke liye pehla free option + ek fallback, aur aakhri fallback aisa jo bina internet ke bhi chale (taaki pipeline kabhi na ruke).

---

## 1. Script kaha se aayegi? (aapka sawal)

Script **LLM se** banegi, par free tier se — aur uske peeche fact sheet hogi (NASA/Wikipedia se numbers, dates, names), isliye output "hawa me" nahi hoga.

```
topic → research.py (facts: dates, numbers, quotes, mission data)
      → writer.py → PROMPT + facts + style rules + banned phrases  →  LLM (free)
      → beats.json  (schema-validated: tts/cap/tag/hook, 8-12 shabd per caption)
```

**Fallback chain (automatic, code me):**

| # | Source | Cost | Card? | Limits (approx) | Kab use hoga |
|---|---|---|---|---|---|
| 1 | **Google AI Studio – Gemini free tier** (`gemini-3.8-flash` / `3.6-flash`) | Free | Nahi | ~10 req/min, daily cap chhota (as low as ~20 req/day) | Default |
| 2 | **Groq free tier** (Llama 3.3 70B / Qwen) | Free | Nahi | generous RPM, daily cap | Gemini limit/429 ho to |
| 3 | **Offline template writer** (`scripts/writer_offline.py`) | Free | — | unlimited | Dono fail ho to bhi video bane |

Note: GitHub Models (jo `GITHUB_TOKEN` se free tha) **30 July 2026 ko band ho gaya** — isliye us par nahi ban rahe.

**Free limits ko design se manage karenge:** pure video ka script **ek hi request** me (poore beats ka JSON ek saath), aur photo checker ke saare images **ek hi request** me batch. Isliye 1 video = 2 API calls → daily cap ke andar aaram se.

**Offline writer kaise kaam karega** (quality guard):
- fact sheet se hi lines banti hain — har beat me ek concrete number/date/naam compulsory
- 8 hook formulas + 6 beat templates, seed se rotate (isliye formula repeat nahi lagega)
- banned phrases list: "is video me hum jaanenge", "aaj hum baat karenge", "dosto", "namaskar dosto", "chaliye shuru karte hain" → hard reject
- har caption 8–12 shabd, ek idea per beat

---

## 2. Baaki stages (sab free)

| Stage | Free source | Card? | Notes |
|---|---|---|---|
| Voice | **edge-tts** (Microsoft Edge voices) | Nahi | abhi chal raha hai, word-level timing milta hai |
| Voice fallback | **Piper TTS** (local, CI me) | Nahi | edge-tts down ho to |
| Music | Pixabay audio / CC0 | Nahi | `assets/music.mp3` |
| Images/video | **NASA** (public domain) | Nahi | NASA API key optional (DEMO_KEY bhi chalta hai) |
| Images/video | **Wikimedia Commons API** | Nahi | licence + author + `depicts` free |
| Stock filler | **Pixabay API** | Nahi | sirf tab jab real cheez na mile |
| 3D models | **NASA 3D Resources** (direct .glb) | Nahi | Voyager, Saturn V, planets |
| 3D models | **Sketchfab API** (free account token) | Nahi | CC models, search + download |
| Photo checker | Wikimedia `depicts` + NASA metadata + Python brightness/blob detection | Nahi | **bina API bhi** kaam karta hai (Pale Blue Dot isi tarah napaali thi) |
| Photo checker (boxes) | Gemini vision, **batched** 1 request | Nahi | optional accuracy boost |
| Fonts | Google Fonts (OFL) self-hosted | Nahi | render deterministic |
| Render | GitHub Actions | **Dekho neeche** | repo private hai |

---

## 3. Actions minutes — yahi ek jagah paisa lag sakta hai

Repo **private** hai → GitHub Free plan = **2,000 minutes/month**.

Aaj ka render bahut quota khaata hai: 26 parallel segment jobs, har job me ~2 min setup (npm install + browser) + render → ek full video ≈ **110–120 min** quota ke. Matlab mahine me sirf ~16 video.

Free me zyada chalane ke 3 raste:

1. **Sasti settings (main kar dunga):** `seg_sec` 12 → 25, segments 26 → ~8. Total billed time ~45–55 min per video (~35–40 videos/month). Quality same.
2. **Repo public karo** → public repo par Actions **unlimited free**. Aapka content YouTube par hi jayega, to code public hone me dikkat nahi honi chahiye. (Aap bolo to main sab secrets-safe rakhunga — keys sirf Secrets me hoti hain.)
3. Shorts alag chhote render (master se cut) — already plan me hai.

---

## 4. Aapko kya karna hai (5 min ka kaam)

1. **Gemini key (free, card nahi):** `aistudio.google.com` → Google account se sign in → "Get API key" → key copy → repo me `Settings → Secrets and variables → Actions → New repository secret` → naam **`GEMINI_KEY`**. (Key chat me na bhejo.)
2. **Optional** `GROQ_KEY` (console.groq.com, free) — Gemini fail hone par.
3. **Optional** `SKETCHFAB_KEY` — 3D models ke liye.
4. Batao: **repo public kar sakte ho?** (unlimited Actions) — haan/nahi.
5. Bolo "shuru karo" — main Part 1 (topic → script → 60s dry run) se shuru karta hoon. Key na bhi ho to offline writer se chalega.

---

## 5. Aage kabhi paisa na lage — safety rules

- Har API call ke peeche **retry + fallback** (429 → next provider → offline writer).
- Har stage ka **local/free fallback** code me hona chahiye, warna pipeline fragile ho jata hai.
- Free tier limits badalte hain → `docs/FREE-STACK.md` me hi update karte rahenge, aur `scripts/doctor.py` ek command me batayega: kaunsi key set hai, kaunsa source live hai, kaunsa fallback chalega.

---

## 6. Error handling — "kuch bhi fail ho, kaam na ruke"

Code: `scripts/llm.py` (chain + retry), `scripts/writer.py` (validate + fallback), `scripts/writer_offline.py` (0 API), `scripts/doctor.py` (health), `scripts/test_resilience.py` (proof).

| Kya fail hua | System kya karta hai |
|---|---|
| `429` / rate limit | `Retry-After` respect, chhota backoff + jitter, phir agla provider |
| `5xx` / timeout / net down | 3 tries exponential backoff, phir agla provider |
| Galat key / `401` / `403` | us provider ko turant chhod ke agla (quota waste nahi) |
| Model band / `404` | Gemini model list me agla model (`3.8-flash` → `3.6-flash` → `flash-lite`) |
| Output kharab JSON / schema fail | ek "repair" attempt (error wapas bhej ke), phir agla provider |
| Saare provider fail | **offline writer** — template + facts se script, pipeline chalti rehti hai |
| Wahi prompt dobara | disk cache (`.llm-cache/`, Actions cache me bhi) — quota dobara nahi khatam |
| Media download fail | 3 tries → us shot par procedural fallback visual |
| Voice (edge-tts) fail | 3 tries → beat silent with estimated duration + warning (build fail nahi) |
| Render segment fail | 3 attempts (dirty file delete karke) |
| Segment missing at join | 3 download retries, phir saaf error + summary (aadha-adhoora video nahi) |

Health check har render me: plan job me `Doctor` step summary me batata hai kaunsi key set hai aur kaunsa fallback chalega.

Test (koi network nahi): `python3 scripts/test_resilience.py` → 8/8 pass
  429→retry, gemini dead→groq, kharab JSON→repair, sab fail→offline writer, cache hit, bina key→offline.
