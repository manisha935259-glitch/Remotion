import argparse
import json
import math
import os
import subprocess
import tempfile
import wave
from pathlib import Path
from gtts import gTTS
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


DOC_BEATS = [
    ("stock_space", "HOOK // COSMIC TRAP", "Kya aapne kabhi socha hai jahan roshni bhi bahar na nikal sake wahan kya hota hai?", "whoosh", True),
    ("draw_explain", "GRAVITY // SPACETIME", "Einstein ke hisaab gravity sirf khinchav nahi, space-time ki chadar mein gahra gaddha hai.", "pop", False),
    ("25d_3d", "EVENT HORIZON", "Event horizon woh border hai jiske paar jaane ke baad wapas aana namumkin ho jata hai.", "whoosh", True),
    ("stock_space", "SINGULARITY", "Black hole ke center mein singularity hoti hai jahan mass infinitely dense mana jata hai.", "pop", False),
    ("draw_explain", "ESCAPE VELOCITY", "Kisi cheez ko space se nikalne ke liye ek speed chahiye, black hole par woh roshni se tez hoti hai.", "pop", True),
    ("25d_3d", "ACCRETION DISK", "Black hole ke charon taraf ghoomti garam gas aur dhool ek chamakti disk banati hai.", "whoosh", False),
    ("stock_space", "WHY IT LOOKS DARK", "Black hole khud kala isliye dikhta hai kyunki woh koi roshni reflect ya emit nahi karta.", "pop", True),
    ("draw_explain", "TIME DILATION", "Tez gravity ke paas waqt dheere chalta dikhta hai—yeh theory of relativity ka asar hai.", "pop", False),
    ("25d_3d", "GRAVITATIONAL WELL", "Jitna bhari object hoga, space-time ka gaddha utna hi gehra aur steep hoga.", "whoosh", True),
    ("stock_space", "SPAGHETTIFICATION", "Black hole ke kaafi kareeb jaane par tidal force kisi cheez ko lamba khinch sakta hai.", "pop", False),
    ("draw_explain", "TIDAL FORCES", "Pair aur sir par lagne wali gravity mein bada fark aane se stretch feel hota hai.", "pop", True),
    ("25d_3d", "PHOTON SPHERE", "Photon sphere woh jagah hai jahan roshni ki kirnen bhi mudkar orbit karne lagti hain.", "whoosh", False),
    ("stock_space", "STELLAR BLACK HOLES", "Jab koi bada tara apna fuel khatam karke collapse karta hai toh stellar black hole banta hai.", "pop", True),
    ("draw_explain", "SUPERNOVA COLLAPSE", "Bade taare ke core par inward gravity outward pressure se jeet jati hai.", "pop", False),
    ("25d_3d", "SUPERMASSIVE GIANTS", "Hamari Milky Way ke center mein Sagittarius A* naam ka supermassive black hole hai.", "whoosh", True),
    ("stock_space", "GALAXY CENTERS", "Laghar har badi galaxy ke beech mein ek supermassive black hole maujood hota hai.", "pop", False),
    ("draw_explain", "TON 618 SCALE", "Kuch black holes itne bade hain ki unke andar poore solar systems sama sakte hain.", "pop", True),
    ("25d_3d", "HAWKING RADIATION", "Stephen Hawking ne bataya ki quantum effects se black hole dheere dheere energy khota hai.", "whoosh", False),
    ("stock_space", "EVAPORATION", "Bahut lambe waqt baad black holes evaporate bhi ho sakte hain.", "pop", True),
    ("draw_explain", "INFORMATION PARADOX", "Agar sab kuch black hole mein chala jaye toh uski information kahan jati hai?", "pop", False),
    ("25d_3d", "EHT FIRST IMAGE", "2019 mein Event Horizon Telescope ne pehli baar black hole ki shadow capture ki.", "whoosh", True),
    ("stock_space", "RADIO TELESCOPES", "Ek single camera nahi, balki duniya bhar ke telescopes milkar virtual earth-sized dish banate hain.", "pop", False),
    ("draw_explain", "M87* BLACK HOLE", "M87* black hole hamare solar system se bhi bada area gher kar rakhta hai.", "pop", True),
    ("25d_3d", "GRAVITATIONAL WAVES", "Jab do black holes takrate hain toh space-time mein lahren paida hoti hain.", "whoosh", False),
    ("stock_space", "LIGO DETECTION", "In gravitational waves ko earth par ultra-sensitive detectors se measure kiya jata hai.", "pop", True),
    ("draw_explain", "DOPPLER BEAMING", "Disk ka jo hissa hamari taraf aata hai woh zyada chamakdar dikhta hai.", "pop", False),
    ("25d_3d", "RELATIVISTIC JETS", "Kuch black holes poles se light ki speed ke kareeb plasma jets bahar fekte hain.", "whoosh", True),
    ("stock_space", "QUASARS", "Jab black hole tezi se gas nigalta hai toh quasar ban kar poore galaxy ko roshan kar deta hai.", "pop", False),
    ("draw_explain", "SCHWARZSCHILD RADIUS", "Har mass ka ek critical radius hota hai jiske andar dabne par woh black hole ban sakta hai.", "pop", True),
    ("25d_3d", "EARTH AS BLACK HOLE", "Agar dharti ko black hole banana ho toh use ek chhoti si ball ke size mein dabana hoga.", "whoosh", False),
    ("stock_space", "SOLAR SYSTEM MYTH", "Agar sooraj ki jagah utne hi mass ka black hole aa jaye toh grah usse takrayenge nahi.", "pop", True),
    ("draw_explain", "ORBIT STABILITY", "Doori barabar rakhne par gravity wahi rahegi, bas sooraj ki garmi aur roshni gayab ho jayegi.", "pop", False),
    ("25d_3d", "DARKNESS & COLD", "Bina sunlight ke dharti ka temperature kuch hi hafton mein freezing point ke neeche chala jayega.", "whoosh", True),
    ("stock_space", "PRIMORDIAL IDEAS", "Big Bang ke turant baad chhote primordial black holes banne ki theory bhi hai.", "pop", False),
    ("draw_explain", "DARK MATTER LINK", "Kya dark matter ka kuch hissa chhote black holes se bana ho sakta hai? Research jaari hai.", "pop", True),
    ("25d_3d", "WORMHOLE SPECULATION", "Equations mein wormhole ki baat aati hai, par uske stable hone ka koi proof nahi hai.", "whoosh", False),
    ("stock_space", "WHITE HOLES", "White hole ek theoretical ulta concept hai jahan se kuch bahar aa sakta hai, andar nahi.", "pop", True),
    ("draw_explain", "GENERAL RELATIVITY", "Black holes ne prove kiya ki space aur waqt alag-alag nahi balki jude hue hain.", "pop", False),
    ("25d_3d", "QUANTUM GRAVITY", "Extreme gravity aur quantum physics ko jodna aaj science ki sabse badi challenge hai.", "whoosh", True),
    ("stock_space", "COSMIC MYSTERY", "Jahan hamari samajh khatam hoti hai, aksar wahin naye physics ki shuruat hoti hai.", "pop", False),
    ("draw_explain", "LIGHT BENDING", "Bhari mass ke paas se guzarte waqt roshni bhi mudti hai—ise gravitational lensing kehte hain.", "pop", True),
    ("25d_3d", "EINSTEIN RING", "Jab alignment sahi ho toh door ki galaxy ka prakash ek ring jaisa dikh sakta hai.", "whoosh", False),
    ("stock_space", "DEEP SPACE", "Har naye observation ke saath brahmand ki gehrai aur zyada dilchasp lagti hai.", "pop", True),
    ("draw_explain", "SPINNING KERR HOLE", "Ghoomte hue black holes apne aas-paas space-time ko bhi twist kar dete hain.", "pop", False),
    ("25d_3d", "ERGOSPHERE", "Ghoomte black hole ke bahar ek aisa zone hota hai jahan koi bhi cheez ruk nahi sakti.", "whoosh", True),
    ("stock_space", "PENROSE PROCESS", "Theory ke mutabik ghoomte black hole ki rotational energy nikali bhi ja sakti hai.", "pop", False),
    ("draw_explain", "STAR FORMATION", "Aas-paas ki gas compress hokar naye taare banne ki prakriya ko bhi influence kar sakti hai.", "pop", True),
    ("25d_3d", "COSMIC CLOCK", "Black hole ke kareeb ek ghanta bahar ke kai saalon ke barabar ho sakta hai.", "whoosh", False),
    ("stock_space", "INTERSTELLAR IDEA", "Sci-fi films is time difference ko dramatic stories ke liye use karti hain.", "pop", True),
    ("draw_explain", "REAL VS FICTION", "Asli science aur movie fiction ke beech ka fark samajhna hamesha zaroori hai.", "pop", False),
    ("25d_3d", "NEXT GEN TELESCOPES", "Aane wale telescopes black hole ke aur kareeb ki detail dikha sakenge.", "whoosh", True),
    ("stock_space", "HUMAN CURIOSITY", "Insaan ne kabhi aag aur sitaron ko dekha, aaj black holes ke raaz suljha raha hai.", "pop", False),
    ("draw_explain", "DATA & MATH", "Aankhon se na dikhne wali cheez ko bhi math aur data se samjha ja sakta hai.", "pop", True),
    ("25d_3d", "SILENT UNIVERSE", "Space mein aawaz nahi hoti, par data ko sound aur visuals mein translate kiya jata hai.", "whoosh", False),
    ("stock_space", "SCALE OF LIFE", "Is vishal brahmand mein hamari dharti ek chhota sa par anmol ghar hai.", "pop", True),
    ("draw_explain", "KEY TAKEAWAY 1", "Black hole koi vacuum cleaner nahi, balki extreme gravity ka region hai.", "pop", False),
    ("25d_3d", "KEY TAKEAWAY 2", "Event horizon ke paar jaane ke baad koi signal bahar nahi aa sakta.", "whoosh", True),
    ("stock_space", "KEY TAKEAWAY 3", "Gravity waqt aur roshni dono ke chalne ke tarike ko badal sakti hai.", "pop", False),
    ("draw_explain", "FINAL THOUGHT", "Vigyan humein batata hai ki hum kitna kam jaante hain aur kitna kuch seekhna baaki hai.", "pop", True),
    ("25d_3d", "END // KEEP EXPLORING", "Aise hi topics ke saath milte hain agle episode mein—dhanyawad.", "whoosh", False),
]


def get_font(size: int, bold: bool = False):
    candidates = [
        "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


def ease_in_out(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * max(0.0, min(1.0, t))


def paste_with_shadow(base_img: Image.Image, overlay_rgba: Image.Image, pos=(0, 0), shadow_offset=(6, 7), shadow_blur=8, shadow_alpha=130):
    shadow = Image.new("RGBA", overlay_rgba.size, (0, 0, 0, 0))
    alpha = overlay_rgba.split()[3]
    shadow_layer = Image.new("RGBA", overlay_rgba.size, (0, 0, 0, shadow_alpha))
    shadow.paste(shadow_layer, (0, 0), mask=alpha)
    if shadow_blur > 0:
        shadow = shadow.filter(ImageFilter.GaussianBlur(radius=shadow_blur))

    base_rgba = base_img.convert("RGBA")
    sx, sy = pos[0] + shadow_offset[0], pos[1] + shadow_offset[1]
    base_rgba.alpha_composite(shadow, (sx, sy))
    base_rgba.alpha_composite(overlay_rgba, pos)
    return base_rgba.convert("RGB")


def generate_sfx_wav(path: Path, kind: str = "pop", sr: int = 44100):
    dur = 0.24
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    if kind == "whoosh":
        noise = np.random.normal(0, 1, len(t))
        env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
        freq = np.linspace(140, 440, len(t))
        wave_data = 0.35 * noise * env + 0.14 * np.sin(2 * np.pi * freq * t) * env
    else:
        freq = np.linspace(280, 620, len(t))
        env = np.exp(-13 * t)
        wave_data = 0.42 * np.sin(2 * np.pi * freq * t) * env

    pcm = np.clip(wave_data * 32767, -32767, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def generate_bg_music_wav(path: Path, duration_sec: int, sr: int = 44100):
    t = np.linspace(0, duration_sec, int(sr * duration_sec), endpoint=False)
    chords = [110.0, 138.59, 164.81, 123.47]
    bar_len = 5.0
    pad = np.zeros_like(t)
    for idx, base in enumerate(chords):
        mask = ((t % (bar_len * len(chords))) >= idx * bar_len) & (
            (t % (bar_len * len(chords))) < (idx + 1) * bar_len
        )
        pad += np.where(
            mask,
            0.07 * np.sin(2 * np.pi * base * t)
            + 0.035 * np.sin(2 * np.pi * (base * 1.5) * t)
            + 0.02 * np.sin(2 * np.pi * (base * 2.0) * t),
            0.0,
        )
    pulse = 0.88 + 0.12 * np.sin(2 * np.pi * 1.5 * t)
    pcm = np.clip(pad * pulse * 32767, -32767, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def draw_beat_frame(beat_tuple, beat_idx: int, local_t: float, beat_dur: float, width: int, height: int) -> Image.Image:
    mode, tag, caption, sfx_kind, blur_bg = beat_tuple
    raw_p = max(0.0, min(1.0, local_t / max(beat_dur, 0.001)))
    p = ease_in_out(raw_p)

    palettes = [
        ((10, 15, 30), (24, 38, 72), (56, 189, 248)),
        ((15, 23, 42), (49, 46, 129), (250, 204, 21)),
        ((17, 24, 39), (88, 28, 135), (244, 114, 182)),
        ((9, 13, 22), (17, 94, 89), (45, 212, 191)),
    ]
    c1, c2, accent = palettes[beat_idx % len(palettes)]

    y_grid = np.linspace(0, 1, height)[:, None]
    x_grid = np.linspace(0, 1, width)[None, :]
    blend = np.clip(0.55 * y_grid + 0.45 * x_grid + 0.06 * math.sin(local_t * 1.2 + beat_idx), 0, 1)
    rgb = (
        (1.0 - blend)[..., None] * np.array(c1, dtype=np.float32)
        + blend[..., None] * np.array(c2, dtype=np.float32)
    ).astype(np.uint8)
    frame = Image.fromarray(rgb, mode="RGB")

    # Starfield / documentary particles
    rng = np.random.default_rng(1000 + beat_idx)
    stars_x = rng.integers(0, width, size=45)
    stars_y = rng.integers(0, height - 150, size=45)
    star_layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    s_draw = ImageDraw.Draw(star_layer)
    for sx, sy in zip(stars_x, stars_y):
        twinkle = int(120 + 110 * math.sin(local_t * 3.0 + sx))
        drift_x = int((sx + (p - 0.5) * 45) % width)
        s_draw.ellipse([drift_x - 2, sy - 2, drift_x + 2, sy + 2], fill=(255, 255, 255, twinkle))
    frame = Image.alpha_composite(frame.convert("RGBA"), star_layer).convert("RGB")

    if mode == "stock_space":
        # Layered cosmic ring / horizon motion with drop shadow
        layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        cx, cy = width // 2, int(height * 0.44)
        rad = int(110 + p * 26)
        ld.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=(8, 10, 18, 245), outline=accent + (220,), width=6)
        ld.ellipse([cx - rad - 38, cy - rad + 22, cx + rad + 38, cy + rad - 22], outline=(255, 255, 255, 110), width=3)
        frame = paste_with_shadow(frame, layer, (0, 0), shadow_offset=(0, 10), shadow_blur=14, shadow_alpha=150)

    elif mode == "draw_explain":
        # Smoothly drawn diagram: source -> gravity well -> effect
        layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        box1 = [180, 230, 440, 390]
        box2 = [840, 230, 1100, 390]
        if p > 0.05:
            b1_p = min(1.0, (p - 0.05) / 0.3)
            ld.rounded_rectangle([180, 230, int(lerp(180, 440, b1_p)), 390], radius=16, fill=(20, 30, 52, 220), outline=accent + (255,), width=4)
        if p > 0.35:
            ar_p = min(1.0, (p - 0.35) / 0.35)
            end_x = int(lerp(465, 815, ar_p))
            ld.line([(465, 310), (end_x, 310)], fill=(255, 255, 255, 235), width=5)
            if ar_p > 0.85:
                ld.polygon([(815, 310), (790, 295), (790, 325)], fill=accent + (255,))
        if p > 0.65:
            b2_p = min(1.0, (p - 0.65) / 0.3)
            ld.rounded_rectangle([840, 230, int(lerp(840, 1100, b2_p)), 390], radius=16, fill=(20, 30, 52, 220), outline=(255, 255, 255, 230), width=4)
        frame = paste_with_shadow(frame, layer, (0, 0), shadow_offset=(5, 6), shadow_blur=8, shadow_alpha=140)

    else:
        # 2.5D perspective funnel / depth planes
        layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        cx, cy = width // 2 + int((p - 0.5) * 40), int(height * 0.45)
        for ring in range(1, 5):
            r_scale = (ring / 4.0) * (0.85 + 0.25 * p)
            rw = int(340 * r_scale)
            rh = int(120 * r_scale)
            ld.ellipse([cx - rw, cy - rh, cx + rw, cy + rh], outline=accent + (int(90 + ring * 35),), width=3)
        frame = paste_with_shadow(frame, layer, (0, 0), shadow_offset=(0, 8), shadow_blur=10, shadow_alpha=130)

    # Smooth keyframe zoom + pan
    zoom = lerp(1.0, 1.09, p)
    pan_x = lerp(-14.0, 14.0, p) * (1 if beat_idx % 2 == 0 else -1)
    pan_y = lerp(-8.0, 8.0, p)
    zw, zh = int(width * zoom), int(height * zoom)
    zoomed = frame.resize((zw, zh), Image.Resampling.BICUBIC)
    left = max(0, min(zw - width, (zw - width) // 2 + int(pan_x)))
    top = max(0, min(zh - height, (zh - height) // 2 + int(pan_y)))
    composed = zoomed.crop((left, top, left + width, top + height))

    if blur_bg:
        composed = composed.filter(ImageFilter.GaussianBlur(radius=5.0))

    # Soft spotlight focus mask
    cx_m, cy_m = int(width * 0.5), int(height * 0.45)
    yy, xx = np.ogrid[:height, :width]
    dist = np.sqrt((xx - cx_m) ** 2 + (yy - cy_m) ** 2)
    vignette = np.clip((dist - 210) / 360.0, 0.0, 0.45)
    arr = np.asarray(composed, dtype=np.float32) * (1.0 - vignette[..., None])
    composed = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")

    # Overlay tag + Hinglish caption with drop shadows
    tag_font = get_font(21, bold=True)
    cap_font = get_font(28, bold=True)

    tag_box = Image.new("RGBA", (min(width - 80, len(tag) * 14 + 36), 44), (10, 15, 28, 225))
    td = ImageDraw.Draw(tag_box)
    td.rounded_rectangle([0, 0, tag_box.width - 1, tag_box.height - 1], radius=10, outline=accent + (200,), width=2)
    td.text((16, 9), tag, fill=accent + (255,), font=tag_font)
    composed = paste_with_shadow(composed, tag_box, (40, 32), shadow_offset=(4, 5), shadow_blur=6, shadow_alpha=140)

    cap_box = Image.new("RGBA", (width - 100, 96), (9, 13, 24, 232))
    cd = ImageDraw.Draw(cap_box)
    cd.rounded_rectangle([0, 0, cap_box.width - 1, cap_box.height - 1], radius=14, outline=(255, 255, 255, 45), width=2)
    cd.text((26, 31), caption[:86], fill=(255, 255, 255, 255), font=cap_font)
    composed = paste_with_shadow(composed, cap_box, (50, height - 132), shadow_offset=(5, 6), shadow_blur=8, shadow_alpha=150)

    return composed


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--duration", type=int, default=300)
    parser.add_argument("--timeline", type=str, default="timeline.json")
    parser.add_argument("--out", type=str, default="output/sample_video.mp4")
    args = parser.parse_args()

    spec = {}
    if os.path.exists(args.timeline):
        with open(args.timeline, "r", encoding="utf-8") as f:
            spec = json.load(f)

    fps = spec.get("fps", 24)
    width = spec.get("width", 1280)
    height = spec.get("height", 720)
    beat_dur = float(spec.get("beat_duration", 5.0))

    total_beats_needed = max(1, math.ceil(args.duration / beat_dur))
    scheduled_beats = []
    for i in range(total_beats_needed):
        start_s = i * beat_dur
        end_s = min(float(args.duration), (i + 1) * beat_dur)
        if end_s <= start_s:
            break
        scheduled_beats.append((i, DOC_BEATS[i % len(DOC_BEATS)], start_s, end_s))

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        frames_dir = tmp / "frames"
        frames_dir.mkdir()

        total_frames = int(args.duration * fps)
        ptr = 0
        for f_idx in range(total_frames):
            t = f_idx / fps
            while ptr < len(scheduled_beats) - 1 and t >= scheduled_beats[ptr][3]:
                ptr += 1
            b_idx, b_tuple, s_start, s_end = scheduled_beats[ptr]
            frame = draw_beat_frame(b_tuple, b_idx, t - s_start, s_end - s_start, width, height)
            frame.save(frames_dir / f"frame_{f_idx:06d}.png")

        voice_mp3 = tmp / "voice.mp3"
        script_text = " ".join(item[1][2] for item in scheduled_beats)
        gTTS(text=script_text, lang="hi").save(str(voice_mp3))

        bg_wav = tmp / "bg.wav"
        generate_bg_music_wav(bg_wav, args.duration)

        inputs = ["-i", str(frames_dir / "frame_%06d.png"), "-i", str(voice_mp3), "-i", str(bg_wav)]
        sfx_filters = []
        for idx, (_, b_tuple, s_start, _) in enumerate(scheduled_beats):
            sfx_path = tmp / f"sfx_{idx}.wav"
            generate_sfx_wav(sfx_path, b_tuple[3])
            inputs.extend(["-i", str(sfx_path)])
            delay_ms = int(s_start * 1000)
            sfx_filters.append(f"[{3 + idx}]adelay={delay_ms}|{delay_ms}[sfx{idx}]")

        mix_inputs = ["[1:a]", "[bg_duck]"] + [f"[sfx{i}]" for i in range(len(scheduled_beats))]
        filter_complex = (
            "[2:a]volume=0.20[bg_duck];"
            + ";".join(sfx_filters)
            + (";" if sfx_filters else "")
            + f"{''.join(mix_inputs)}amix=inputs={len(mix_inputs)}:duration=first:normalize=0[aout]"
        )

        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)

        cmd = [
            "ffmpeg",
            "-y",
            "-framerate",
            str(fps),
            *inputs,
            "-filter_complex",
            filter_complex,
            "-map",
            "0:v",
            "-map",
            "[aout]",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-preset",
            "fast",
            "-crf",
            "23",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-t",
            str(args.duration),
            str(out_path),
        ]
        subprocess.run(cmd, check=True)


if __name__ == "__main__":
    main()
