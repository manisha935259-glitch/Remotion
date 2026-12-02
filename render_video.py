import argparse
import json
import math
import os
import subprocess
import tempfile
import urllib.request
from pathlib import Path
from gtts import gTTS
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


REMOTE_MEDIA = {
    "videos": [
        # Public MP4 stock/sample videos (add more direct public MP4 URLs as needed)
        "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
        "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
        "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
        "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4",
    ],
    "photos": [
        # Public space / astronomy / science photos
        "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4f/Black_hole_-_Messier_87_crop_max_res.jpg/640px-Black_hole_-_Messier_87_crop_max_res.jpg",
        "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/HST-SM4.jpeg/640px-HST-SM4.jpeg",
        "https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Great_Orion_Nebula.jpg/640px-Great_Orion_Nebula.jpg",
        "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0d/Milky_Way_Arch.jpg/640px-Milky_Way_Arch.jpg",
    ],
    "bg_music": [
        "https://upload.wikimedia.org/wikipedia/commons/transcoded/9/96/Moonlight_Sonata_1st_movement.ogg/Moonlight_Sonata_1st_movement.ogg.mp3",
    ],
    "sfx": [
        "https://actions.google.com/sounds/v1/science_fiction/sci_fi_whoosh.ogg",
        "https://actions.google.com/sounds/v1/cartoon/pop.ogg",
    ],
}


DOC_SCRIPT = [
    ("ring_callout", [0.52, 0.44], "EVENT HORIZON", "Jahan roshni bhi bahar na nikal sake, wahi se black hole ki shuruat hoti hai.", True),
    ("gravity_curve", [0.50, 0.50], "SPACETIME CURVE", "Einstein ke hisaab gravity koi pull nahi, space-time ki chadar mein gahra bend hai.", False),
    ("target_bracket", [0.48, 0.45], "TIME DILATION", "Tez gravity ke kareeb waqt dheere chalta dikhta hai—yeh relativity ka asar hai.", True),
    ("ring_callout", [0.54, 0.46], "SINGULARITY", "Center mein mass extreme density ke saath simta hua mana jata hai.", False),
    ("gravity_curve", [0.49, 0.52], "ESCAPE VELOCITY", "Yahan se bachne ke liye roshni ki raftaar se bhi tez speed chahiye.", True),
    ("target_bracket", [0.51, 0.44], "ACCRETION DISK", "Ghoomti garam gas aur dhool se black hole ke charon taraf glowing ring banti hai.", False),
    ("ring_callout", [0.47, 0.45], "BLACK HOLE SHADOW", "Black hole khud kala dikhta hai, par uske aas-paas ki roshni uski boundary dikhati hai.", True),
    ("gravity_curve", [0.52, 0.50], "TIDAL FORCES", "Kareeb jaane par gravity ka fark cheezon ko khinch sakta hai—ise spaghettification kehte hain.", False),
    ("target_bracket", [0.50, 0.46], "PHOTON SPHERE", "Photon sphere woh jagah hai jahan roshni ki kirnen bhi mudkar orbit karne lagti hain.", True),
    ("ring_callout", [0.48, 0.43], "STELLAR COLLAPSE", "Jab bada tara apna fuel khatam karke collapse karta hai toh stellar black hole banta hai.", False),
    ("gravity_curve", [0.51, 0.51], "SAGITTARIUS A*", "Hamari Milky Way galaxy ke center mein ek supermassive black hole maujood hai.", True),
    ("target_bracket", [0.49, 0.45], "EHT TELESCOPE", "Duniya bhar ke radio telescopes milkar black hole ki pehli image capture karte hain.", False),
    ("ring_callout", [0.52, 0.46], "GRAVITATIONAL WAVES", "Do heavy objects ke takrane se space-time mein lahren paida hoti hain.", True),
    ("gravity_curve", [0.50, 0.49], "RELATIVISTIC JETS", "Kuch black holes poles se light ki speed ke kareeb plasma jets bahar fekte hain.", False),
    ("target_bracket", [0.48, 0.44], "HAWKING RADIATION", "Quantum effects ke karan black hole dheere dheere energy khone ki theory bhi hai.", True),
    ("ring_callout", [0.51, 0.45], "COSMIC MYSTERY", "Black holes humein sikhate hain ki universe ke sabse bade raaz abhi khulne baaki hain.", False),
]


def download_asset(url: str, dest: Path, timeout: int = 25) -> bool:
    try:
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) DocumentaryBot/1.0"},
        )
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            content = resp.read()
        if len(content) < 512:
            return False
        dest.write_bytes(content)
        return True
    except Exception as exc:
        print(f"[WARN] Could not download {url}: {exc}")
        return False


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


def paste_with_shadow(base_rgb: Image.Image, fg_rgba: Image.Image, pos=(0, 0), offset=(6, 7), blur=8, alpha=145) -> Image.Image:
    shadow = Image.new("RGBA", fg_rgba.size, (0, 0, 0, 0))
    sh_fill = Image.new("RGBA", fg_rgba.size, (0, 0, 0, alpha))
    shadow.paste(sh_fill, (0, 0), mask=fg_rgba.split()[3])
    if blur > 0:
        shadow = shadow.filter(ImageFilter.GaussianBlur(radius=blur))
    out = base_rgb.convert("RGBA")
    out.alpha_composite(shadow, (pos[0] + offset[0], pos[1] + offset[1]))
    out.alpha_composite(fg_rgba, pos)
    return out.convert("RGB")


def extract_short_clip(video_path: Path, src_offset: float, dur_sec: float, fps: int, width: int, height: int, out_dir: Path) -> bool:
    if not video_path or not video_path.exists():
        return False
    out_dir.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-ss",
        f"{src_offset:.2f}",
        "-t",
        f"{dur_sec:.2f}",
        "-i",
        str(video_path),
        "-vf",
        f"fps={fps},scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}",
        str(out_dir / "f_%05d.png"),
    ]
    res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return res.returncode == 0 and len(list(out_dir.glob("f_*.png"))) > 0


def build_integrated_photo(photo_path: Path, title: str, p: float, w=340, h=206) -> Image.Image:
    card = Image.new("RGBA", (w, h), (11, 17, 30, 238))
    cd = ImageDraw.Draw(card)
    cd.rounded_rectangle([0, 0, w - 1, h - 1], radius=16, outline=(56, 189, 248, 225), width=2)

    if photo_path and photo_path.exists():
        try:
            im = Image.open(photo_path).convert("RGB")
            zoom = lerp(1.02, 1.14, p)
            zw, zh = int(w * zoom), int(h * zoom)
            im = im.resize((zw, zh), Image.Resampling.BICUBIC)
            lx = max(0, (zw - w) // 2 + int(lerp(-10, 10, p)))
            ty = max(0, (zh - h) // 2 + int(lerp(-6, 6, p)))
            im = im.crop((lx, ty, min(zw, lx + w), min(zh, ty + h))).resize((w, h), Image.Resampling.BICUBIC)

            mask = Image.new("L", (w - 16, h - 46), 0)
            ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 17, h - 47], radius=12, fill=255)
            card.paste(im.crop((8, 8, w - 8, h - 38)), (8, 8), mask=mask)
        except Exception:
            pass

    f = get_font(16, bold=True)
    cd.text((14, h - 29), title[:30], fill=(240, 249, 255, 255), font=f)
    return card


def render_beat_frame(
    base_frame: Image.Image,
    beat: dict,
    photo_path: Path,
    local_t: float,
    beat_dur: float,
    width: int,
    height: int,
) -> Image.Image:
    p = ease_in_out(local_t / max(beat_dur, 0.001))

    # Smooth keyframe zoom + pan on real video frame
    zoom = lerp(1.0, 1.08, p)
    pan_x = lerp(-12.0, 12.0, p) * (1 if beat["idx"] % 2 == 0 else -1)
    pan_y = lerp(-7.0, 7.0, p)
    zw, zh = int(width * zoom), int(height * zoom)
    z_img = base_frame.resize((zw, zh), Image.Resampling.BICUBIC)
    left = max(0, min(zw - width, (zw - width) // 2 + int(pan_x)))
    top = max(0, min(zh - height, (zh - height) // 2 + int(pan_y)))
    frame = z_img.crop((left, top, left + width, top + height))

    if beat["blur_bg"]:
        frame = frame.filter(ImageFilter.GaussianBlur(radius=3.5))

    fx = int(beat["focus"][0] * width)
    fy = int(beat["focus"][1] * height)

    # Focus spotlight vignette over video
    yy, xx = np.ogrid[:height, :width]
    dist = np.sqrt((xx - fx) ** 2 + (yy - fy) ** 2)
    dim = np.clip((dist - 210) / 400.0, 0.0, 0.36)
    arr = np.asarray(frame, dtype=np.float32) * (1.0 - dim[..., None])
    out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")

    # Context-aware drawing & callout text on top of the video
    ann = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    ad = ImageDraw.Draw(ann)
    accent = (56, 189, 248, 245)
    lbl_font = get_font(20, bold=True)
    draw_type = beat["draw_type"]
    label = beat["label"]

    if draw_type == "ring_callout":
        rad = int(lerp(52, 102, p))
        ad.ellipse([fx - rad, fy - rad, fx + rad, fy + rad], outline=accent, width=4)
        line_x = int(lerp(fx + rad, min(width - 270, fx + rad + 115), min(1.0, p * 1.4)))
        ad.line([(fx + rad, fy), (line_x, fy)], fill=(255, 255, 255, 240), width=3)
        if p > 0.22:
            ad.rounded_rectangle([line_x + 8, fy - 20, line_x + 230, fy + 20], radius=8, fill=(10, 15, 28, 232), outline=accent, width=2)
            ad.text((line_x + 18, fy - 11), label[:20], fill=(255, 255, 255, 255), font=lbl_font)

    elif draw_type == "gravity_curve":
        pts = []
        steps = 32
        active = max(2, int(steps * min(1.0, p * 1.35)))
        for i in range(active):
            u = i / (steps - 1)
            px = int(lerp(width * 0.16, width * 0.68, u))
            dip = math.exp(-((u - 0.52) ** 2) / 0.032) * 90
            py = int(fy - 36 + dip)
            pts.append((px, py))
        ad.line(pts, fill=accent, width=5)
        if p > 0.35:
            ad.text((int(width * 0.42), fy + 46), label[:24], fill=(255, 255, 255, 255), font=lbl_font)

    else:
        bw, bh = int(lerp(75, 125, p)), int(lerp(56, 90, p))
        x0, y0, x1, y1 = fx - bw, fy - bh, fx + bw, fy + bh
        cl = 24
        for sx, sy, dx, dy in [(x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1)]:
            ad.line([(sx, sy), (sx + dx * cl, sy)], fill=accent, width=4)
            ad.line([(sx, sy), (sx, sy + dy * cl)], fill=accent, width=4)
        ad.text((x0, y0 - 30), label[:24], fill=(255, 255, 255, 255), font=lbl_font)

    out = paste_with_shadow(out, ann, (0, 0), offset=(4, 5), blur=6, alpha=135)

    # Smoothly integrated photo card on right side
    if photo_path and photo_path.exists():
        card = build_integrated_photo(photo_path, label, p)
        slide_p = ease_in_out(min(1.0, p * 1.6))
        cx = int(lerp(width + 20, width - card.width - 38, slide_p))
        out = paste_with_shadow(out, card, (cx, 82), offset=(6, 8), blur=10, alpha=150)

    # Bottom documentary caption box with drop shadow
    cap_font = get_font(27, bold=True)
    cap_box = Image.new("RGBA", (width - 100, 88), (9, 13, 24, 236))
    cd = ImageDraw.Draw(cap_box)
    cd.rounded_rectangle([0, 0, cap_box.width - 1, cap_box.height - 1], radius=12, outline=(255, 255, 255, 45), width=2)
    cd.text((24, 28), beat["caption"][:88], fill=(255, 255, 255, 255), font=cap_font)
    out = paste_with_shadow(out, cap_box, (50, height - 122), offset=(5, 6), blur=8, alpha=150)

    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--duration", type=int, default=120)
    parser.add_argument("--timeline", type=str, default="timeline.json")
    parser.add_argument("--out", type=str, default="output/black_hole_doc.mp4")
    args = parser.parse_args()

    spec = {}
    if os.path.exists(args.timeline):
        with open(args.timeline, "r", encoding="utf-8") as f:
            spec = json.load(f)

    fps = spec.get("fps", 24)
    width = spec.get("width", 1280)
    height = spec.get("height", 720)
    beat_dur = float(spec.get("beat_duration", 5.0))

    total_beats = max(1, math.ceil(args.duration / beat_dur))
    scheduled = []
    for i in range(total_beats):
        s_t = i * beat_dur
        e_t = min(float(args.duration), (i + 1) * beat_dur)
        if e_t <= s_t:
            break
        dt, foc, lbl, cap, blur_bg = DOC_SCRIPT[i % len(DOC_SCRIPT)]
        scheduled.append({
            "idx": i,
            "start": s_t,
            "end": e_t,
            "dur": e_t - s_t,
            "draw_type": dt,
            "focus": foc,
            "label": lbl,
            "caption": cap,
            "blur_bg": blur_bg,
        })

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        dl_dir = tmp / "internet_media"
        dl_dir.mkdir()

        videos = []
        for idx, url in enumerate(REMOTE_MEDIA["videos"]):
            dest = dl_dir / f"video_{idx}.mp4"
            if download_asset(url, dest):
                videos.append(dest)

        photos = []
        for idx, url in enumerate(REMOTE_MEDIA["photos"]):
            dest = dl_dir / f"photo_{idx}.jpg"
            if download_asset(url, dest):
                photos.append(dest)

        bg_music = None
        for idx, url in enumerate(REMOTE_MEDIA["bg_music"]):
            dest = dl_dir / f"bg_{idx}.mp3"
            if download_asset(url, dest):
                bg_music = dest
                break

        sfx_list = []
        for idx, url in enumerate(REMOTE_MEDIA["sfx"]):
            dest = dl_dir / f"sfx_{idx}.ogg"
            if download_asset(url, dest):
                sfx_list.append(dest)

        frames_dir = tmp / "frames"
        frames_dir.mkdir()
        frame_idx = 0

        for b in scheduled:
            v_src = videos[b["idx"] % len(videos)] if videos else None
            p_src = photos[b["idx"] % len(photos)] if photos else None
            clip_dir = tmp / f"clip_{b['idx']}"

            # Short non-repeating segment offset so it doesn't stay on one spot
            src_offset = float((b["idx"] * 5) % 30)
            ok = extract_short_clip(v_src, src_offset, b["dur"], fps, width, height, clip_dir) if v_src else False
            clip_frames = sorted(clip_dir.glob("f_*.png")) if ok else []

            n_frames = max(1, int(round(b["dur"] * fps)))
            for f_i in range(n_frames):
                base_img = (
                    Image.open(clip_frames[min(f_i, len(clip_frames) - 1)]).convert("RGB")
                    if clip_frames
                    else Image.new("RGB", (width, height), (12, 18, 34))
                )
                out_img = render_beat_frame(base_img, b, p_src, f_i / fps, b["dur"], width, height)
                out_img.save(frames_dir / f"frame_{frame_idx:06d}.png")
                frame_idx += 1

        # Voiceover via gTTS
        voice_mp3 = tmp / "voiceover.mp3"
        full_script = " ".join(b["caption"] for b in scheduled)
        gTTS(text=full_script, lang="hi").save(str(voice_mp3))

        inputs = ["-i", str(frames_dir / "frame_%06d.png"), "-i", str(voice_mp3)]
        mix_labels = ["[1:a]"]
        filter_lines = []
        next_input_idx = 2

        if bg_music and bg_music.exists():
            inputs.extend(["-stream_loop", "-1", "-i", str(bg_music)])
            filter_lines.append(f"[{next_input_idx}:a]volume=0.20[bg]")
            mix_labels.append("[bg]")
            next_input_idx += 1

        if sfx_list:
            for b in scheduled:
                sfx_src = sfx_list[b["idx"] % len(sfx_list)]
                delay_ms = int(b["start"] * 1000)
                inputs.extend(["-i", str(sfx_src)])
                tag = f"sfx{next_input_idx}"
                filter_lines.append(f"[{next_input_idx}:a]adelay={delay_ms}|{delay_ms}[{tag}]")
                mix_labels.append(f"[{tag}]")
                next_input_idx += 1

        filter_lines.append(f"{''.join(mix_labels)}amix=inputs={len(mix_labels)}:duration=first:normalize=0[aout]")
        filter_complex = ";".join(filter_lines)

        out_file = Path(args.out)
        out_file.parent.mkdir(parents=True, exist_ok=True)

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
            str(out_file),
        ]
        subprocess.run(cmd, check=True)


if __name__ == "__main__":
    main()
