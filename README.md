# Voyager 1 — Hindi documentary (Remotion)

Ek ~3 minute ka Hindi documentary, jo poori tarah code se banta hai: script → voice →
NASA media → Remotion render → ffmpeg mix. Har cheez `script.json` se chalti hai.

## Pipeline

```
script.json            # 15 beats: Hindi tts, roman captions, shots/model/diagram
      │
      ├─ director.py   # edge-tts voice + NASA/Pixabay media + cue → time
      ▼
input_props.json       # Remotion props (beats[], words[], audio[], src[])
      │
      ├─ scripts/plan.py        # frames ko segments me todta hai + hash cache
      ▼
render.yml: plan → render (matrix) → final
      │
      ├─ hash cache                  # jo segment pehle bana hai, wahi reuse hota hai
      ├─ scripts/mix_audio.py        # voice + music (ducking) + loudnorm -16 LUFS
      ▼
out/final.mp4 → GitHub Release
```

## Repo ka structure

| Path | Kaam |
|---|---|
| `script.json` | poori script — isi ko edit karke video badalta hai |
| `director.py` | voice, media download, cue resolution, `build_report.json` |
| `scout_index.json` | NASA library ka index (`sheet#number` → `nasa_id`) |
| `src/engine.tsx` | camera rig, layers, spotlight, HUD, captions, letterbox, music ducking |
| `src/Shots.tsx` | SHOTS scene — 10 transitions, Ken Burns moves, magnifier lens, fallback starfield |
| `src/ModelView.tsx` | MODEL scene — `voyager.glb` + labels jo parts par pin hote hain |
| `src/Diagrams.tsx` | DIAGRAM scene — light-day, Titan flyby, heliopause |
| `src/Planet3D.tsx` | optional `planet3d` diagram (Jupiter/Saturn texture, procedural fallback) |
| `src/theme.ts` | font, colour, safe-area, type scale — ek hi jagah |
| `src/Root.tsx` | compositions: `Documentary` (final), `Test` (smoke test) |
| `scripts/plan.py` | segment plan + `parts` release cache |
| `scripts/mix_audio.py` | final audio mix (voice + ducked music) |
| `scripts/report.py` | build report → GitHub step summary |
| `scripts/scout.py` | (local tool) NASA contact sheets banata hai |
| `scripts/inspect_glb.py` | (local tool) GLB ka node/bbox dump |

## Render karna

GitHub → Actions → **Render** → *Run workflow*.

| Input | Default | Matlab |
|---|---|---|
| `scale` | `0.5` | 0.5 draft · 0.75 good · 1 full HD |
| `t_from` / `t_to` | `0` | sirf ek hissa dekhna ho to seconds me; `0` = poora video |
| `seg_sec` | `12` | ek segment kitne second ka |
| `crf` | `20` | 18 best · 20 good · 23 draft |
| `music_vol` | `0.45` | background music ki awaaz |
| `gl` | `swangle` | WebGL backend — headless runner par `swangle` safest |
| `fresh_media` | `no` | `yes` = media/voice cache ignore karke sab dobara download |

Output: `video-<run>` (ya preview ke liye `preview-<run>`) release me `final.mp4`.

**Secrets:** `PIXABAY_KEY` optional hai — na ho to wo shots procedural starfield par chale
jaate hain (video tootta nahi). `GITHUB_TOKEN` workflow khud deta hai.

**Repo policy — actions pinning:** is repo me koi bhi action tag/branch par nahi, **full-length
commit SHA** par pinned hona chahiye. Isliye `actions/cache` aise likha hai:

```yaml
uses: actions/cache@0057852bfaa89a56745cba8c7296529d2fc39830 # v4.3.0
```

Koi naya action add karte waqt uska SHA `gh api repos/<owner>/<repo>/commits/<tag> --jq .sha`
se le lein. Cache step par `continue-on-error: true` hai — cache fail ho to render nahi rukta.

## Local

```bash
npm install
npm start                    # Remotion Studio (Test + Documentary)
npx tsc --noEmit             # typecheck

# poore props banane ke liye (ffmpeg + edge-tts chahiye)
python3 -m pip install edge-tts
python3 director.py          # public/ + input_props.json likhta hai
```

`input_props.json` repo me ek chhota **sample** hai (title card) taaki Studio turant khul jaye.
Asli props CI me `director.py` banata hai, isliye local run ke baad ye file dirty dikhegi.

## Look & feel (kya screen par dikhta hai)

| Element | Detail |
|---|---|
| **Title card** | video ke pehle 3.8s — bada letterspaced title, gold rule, kicker + subtitle |
| **Chapter cards** | 6 chapters (`beat.chapter`), scene ke upar 2.7s: number + title + sub, gold wipe + flash |
| **Progress / chapter strip** | neeche patli gold line + `02 / 06 · SATURN` |
| **End card** | aakhri 5s: milestones ki row (1977 · Jupiter · Saturn · Pale Blue Dot · 2012) |
| **Photo overlays** | `circle` · `bracket` · `arrow` · `scan` · `grid` · `ruler` — photo ke normalized region par, camera ke saath lock |
| **Light sweeps** | whip / slide / zoom transition par ek halki specular sweep |
| **Grade** | split-tone (teal shadows + warm highlights), vignette, contrast/saturation lift |
| **2.5D depth** | contain photo ke peeche parallax plane + aage dust |
| **Scene change** | dissolve + 1.4% zoom; chapter wale scenes par ek 7-frame flash |

### Chapter aur overlay kaise add karein (`script.json`)

```json
{"scene":"SHOTS","chapter":{"n":"04","title":"Pale Blue Dot","sub":"14 February 1990"}, ...}
```

```json
{"id":"e1","media":{"pick":"jupiter#9"}, ...,
 "overlays":[{"kind":"ruler","cue":"toofan-0.6","dur":3.4,
              "region":[0.16,0.72,0.68,0.02],"label":"~1,40,000 km"}]}
```

`region` photo ke andar `[x, y, w, h]` (0..1). `kind`: `circle`, `bracket`, `arrow`,
`scan`, `grid`, `ruler`. `cue` caption ke kisi shabd se bandha hota hai, isliye overlay
voice ke usi shabd par aata hai.

## Design notes

- **Framing:** 1920x1080, 30 fps, 2.35:1 letterbox (69px bars), safe area 130px.
- **Type:** ek hi font stack (`Helvetica Neue → Liberation Sans → Arial`), Linux runner par bhi
  same metrics. Captions max 4 words per chunk, sentence ke hisaab se tootte hain.
- **Scene change:** slide/blur nahi — sirf dissolve + 1.4% zoom (documentary feel).
- **Fallbacks:** media missing → procedural starfield; `pick` galat → warning + mid-beat cue;
  building report har run me step summary me dikhta hai.
- **Audio:** voice 48kHz, `highpass + compressor`, music sidechain-ducked, `loudnorm -16 LUFS`.
- **2.5D depth:** `fit: "contain"` wali photo ke peeche ek bada blurred plane ulti direction me
  chalta hai aur aage dust motes — flat NASA photo me depth aa jaati hai. Shot me
  `"parallax": 0.35` jaisa number daal kar intensity control karein (`0` = off).
- **HD stock:** Pixabay videos ab `large` (1920x1080) li jaati hain aur 1080p / crf 20 par
  encode hoti hain; photos 2400px tak.

## Photo ke kisi hisse par point karna (Pale Blue Dot wagairah)

Mask (spotlight) ya magnifier (lens) kabhi photo ke galat hisse par na lage, iske liye
coordinates **photo ke** hote hain, frame ke nahi:

```json
"spots": [{"cue":"bindu","dur":4.5,"space":"image","shot":"g5",
           "region":[0.462,0.470,0.075,0.095],"label":"Dharti"}],
"diagram": {"lens":[{"shot":"g5","cue":"bindu+0.5","dur":3.2,
                     "region":[0.462,0.470,0.075,0.095],"label":"Pale Blue Dot"}]}
```

- `region` = `[x, y, width, height]`, photo ke andar **0..1** me.
- `space: "image"` + `shot: "<id>"` → photo par zoom/pan chale to bhi circle usi hisse par
  rehta hai (camera math `src/shotMath.ts` me hai, dono overlays wahi use karte hain).
- Tune karne ka tareeqa: `t_to` us beat ke end par set karke ek preview render lein,
  `region` ke numbers adjust karein, dobara preview — 20 second ka loop.
