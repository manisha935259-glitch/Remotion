# assets/

Ye folder sirf wo cheezein rakhta hai jo **script ke saath version-control** honi chahiye.

| File | Kya hai | Kaise use hota hai |
|---|---|---|
| `voyager.glb` | Voyager 1 ka 3D model (~3.0 MB, 4 mesh: `tex_01`, `tex_02_AO`, `tex_02_AO_dark`) | `director.py` ise `public/` me copy karta hai; MODEL scene isse render karta hai |
| `music.mp3` | background score (~1.9 MB) | `director.py`/workflow `public/music.mp3` banate hain; `mix_audio.py` ise duck karke voice ke neeche mix karta hai |
| `voice/b<beat>.mp3` | (optional) kisi beat ki apni voice | agar ye file mil jaye to edge-tts skip ho jaata hai |

## Model ke baare me

`python3 scripts/inspect_glb.py` se node/bbox dekh sakte hain:

```
#3 _root          min [-0.50, -0.50, -0.50]  max [ 0.50,  0.50,  0.50]
  #0 tex_01       min [-3.88, -2.03, -4.21]  max [ 3.87,  9.00, 12.70]
  #1 tex_02_AO    min [-1.91,  0.70, -1.91]  max [ 1.90,  2.31,  1.91]
  #2 tex_02_AO_dark min [-0.92, 0.60, -0.92] max [ 0.92,  1.01,  0.92]
```

Model ka scale meters me hai (dish ~7.7 wide ≈ 3.66 m), aur +Z boom ki taraf hai.
`src/ModelView.tsx` ke `DEFAULTS` anchors (dish / rtg / boom / scan) isi geometry par
tune kiye gaye hain — model badalne par unhe dobara check karein.

## Voice override

Kisi beat ki voice manually deni ho:

```bash
mkdir -p assets/voice
cp my-voice.mp3 assets/voice/b3.mp3   # beat index 3 (0-based)
```

`director.py` us file ko `public/voice/b3.mp3` par copy karke words ko proportionally
distribute kar deta hai (WordBoundary events nahi milte, to fallback timing chalti hai).
