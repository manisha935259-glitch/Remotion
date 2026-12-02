import argparse
import asyncio
import json
import math
import os
import subprocess
import tempfile
import urllib.parse
import urllib.request
from pathlib import Path
#_
import edge_tts
import numpy as np
from gtts import gTTS
from PIL import Image, ImageDraw, ImageFilter, ImageFont

#nothing
BEATS_60S = [
    ("clip", [0.50, 0.48], "BLACK HOLE", "Roshni bhi jahan se bahar na nikal sake, wahi se black hole ka rahasya shuru hota hai.", "whoosh", False),
    ("freeze_highlight", [0.50, 0.45], "EVENT HORIZON", "Event horizon woh boundary hai jiske paar jaane ke baad kuch bhi wapas nahi aa sakta.", "impact", True),
    ("photo_zoom", [0.52, 0.46], "SINGULARITY", "Iske center mein mass aur density itni extreme hoti hai ki physics ke niyam chalenge padhne lagte hain.", "riser", False),
    ("draw_diagram", [0.50, 0.50], "SPACETIME CURVE", "Einstein ke mutabik gravity sirf khinchav nahi, balki space-time ki chadar mein gahra bend hai.", "whoosh", True),
    ("clip", [0.48, 0.47], "TIME DILATION", "Jab koi ghadi tez gravity ke kareeb hoti hai, toh uske liye waqt dheere chalta dikhta hai.", "impact", False),
    ("freeze_highlight", [0.50, 0.46], "ESCAPE VELOCITY", "Yahan se bachne ke liye roshni ki raftaar se bhi tez speed chahiye, jo mumkin nahi hai.", "whoosh", True),
    ("photo_zoom", [0.51, 0.45], "ACCRETION DISK", "Black hole ke charon taraf ghoomti garam gas aur dhool ek tez chamakti disk banati hai.", "riser", False),
    ("draw_diagram", [0.49, 0.47], "BLACK HOLE SHADOW", "Humein black hole ka kala hissa nahi, balki uske aas-paas ki murti hui roshni dikhti hai.", "impact", True),
    ("clip", [0.52, 0.49], "TIDAL FORCES", "Kareeb jaane par sir aur pair ki gravity mein itna bada fark aa sakta hai ki cheezein khinch jayein.", "whoosh", False),
    ("freeze_highlight", [0.50, 0.45], "PHOTON SPHERE", "Photon sphere woh zone hai jahan roshni ki kirnen bhi mudkar black hole ka chakkar lagati hain.", "riser", True),
    ("photo_zoom", [0.50, 0.46], "GALACTIC CORE", "Har badi galaxy ke center mein ek supermassive black hole uske dhang ko aakar deta hai.", "impact", False),
    ("draw_diagram", [0.50, 0.48], "COSMIC MYSTERY", "Black holes humein batate hain ki hamare universe ke sabse bade raaz abhi bhi samne aane baaki hain.", "whoosh", True),
]


def http_json(url: str, timeout: int = 20):
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "DocumentaryBot60s/1.0 (GitHubActions)"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def download_file(url: str, dest: Path, timeout: int = 30) -> bool:
    try:
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "DocumentaryBot60s/1.0 (GitHubActions)"},
        )
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = resp.read()
        if len(data) < 512:
            return False
        dest.write_bytes(data)
        return True
    except Exception as exc:
        print(f"[WARN] Download failed ({url}): {exc}")
        return False


def fetch_nasa_media(query: str = "black hole space", max_videos: int = 6, max_photos: int = 6):
    videos, photos = [], []
    try:
        q = urllib.parse.quote(query)
        url = f"https://images-api.nasa.gov/search?q={q}&media_type=video,image"
        payload = http_json(url)
        items = payload.get("collection", {}).get("items", [])

        for item in items:
            media_type = ""
            data_list = item.get("data", [])
            if data_list:
                media_type = data_list[0].get("media_type", "")
            asset_json_url = item.get("href", "")
            if not asset_json_url:
                continue

            try:
                asset_files = http_json(asset_json_url, timeout=15)
            except Exception:
                continue

            if media_type == "video" and len(videos) < max_videos:
                mp4s = [u for u in asset_files if isinstance(u, str) and u.lower().endswith(".mp4")]
                if mp4s:
                    # Prefer medium/mobile mp4 first for fast cloud download
                    chosen = next((u for u in mp4s if "mobile" in u.lower() or "orig" not in u.lower()), mp4s[0])
                    videos.append(chosen)
            elif media_type == "image" and len(photos) < max_photos:
                imgs = [u for u in asset_files if isinstance(u, str) and u.lower().endswith((".jpg", ".jpeg", ".png"))]
                if imgs:
                    chosen = next((u for u in imgs if "orig" not in u.lower()), imgs[0])
                    photos.append(chosen)

            if len(videos) >= max_videos and len(photos) >= max_photos:
                break
    except Exception as exc:
        print(f"[WARN] NASA search failed: {exc}")

    return videos, photos


def fetch_openverse_photos(query: str = "galaxy nebula space", limit: int = 6):
    urls = []
    try:
        q = urllib.parse.quote(query)
        url = f"https://api.openverse.org/v1/images/?q={q}&page_size={limit}"
        payload = http_json(url)
        for row in payload.get("results", []):
            u = row.get("url")
            if u:
                urls.append(u)
    except Exception as exc:
        print(f"[WARN] Openverse photo search failed: {exc}")
    return urls


def fetch_freesound_audio(api_key: str, query: str, limit: int = 3):
    urls = []
    if not api_key:
        return urls
    try:
        q = urllib.parse.quote(query)
        token = urllib.parse.quote(api_key)
        url = (
            f"https://freesound.org/apiv2/search/text/"
            f"?query={q}&fields=id,name,previews&page_size={limit}&token={token}"
        )
        payload = http_json(url)
        for item in payload.get("results", []):
            previews = item.get("previews", {})
            mp3_url = previews.get("preview-hq-mp3") or previews.get("preview-lq-mp3")
            if mp3_url:
                urls.append(mp3_url)
    except Exception as exc:
        print(f"[WARN] Freesound search failed for '{query}': {exc}")
    return urls


async def synth_edge_tts(text: str, out_mp3: Path, voice: str = "hi-IN-MadhurNeural"):
    comm = edge_tts.Communicate(text=text, voice=voice)
    await comm.save(str(out_mp3))


def make_voiceover(script_text: str, out_mp3: Path):
    try:
        asyncio.run(synth_edge_tts(script_text, out_mp3))
        if out_mp3.exists() and out_mp3.stat().st_size > 512:
            return
    except Exception as exc:
        print(f"[WARN] edge-tts fallback to gTTS: {exc}")
    gTTS(text=script_text, lang="hi").save(str(out_mp3))


def get_font(size: int, bold: bool = False):
    candidates = [
        "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for p in candidates:
        if os.path.exists(p):
            return ImageFont.truetype(p, size=size)
    return ImageFont.load_default()


def ease_in_out(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * max(0.0, min(1.0, t))


def extract_video_frames(video_path: Path, start_sec: float, dur_sec: float, fps: int, width: int, height: int, out_dir: Path):
    if not video_path or not video_path.exists():
        return []
    out_dir.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-ss",
        f"{start_sec:.2f}",
        "-t",
        f"{dur_sec:.2f}",
        "-i",
        str(video_path),
        "-vf",
        f"fps={fps},scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}",
        str(out_dir / "v_%04d.png"),
    ]
    res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if res.returncode != 0:
        return []
    return sorted(out_dir.glob("v_*.png"))


def apply_photo_zoom(photo_path: Path, p: float, width: int, height: int, focus=(0.5, 0.5)) -> Image.Image:
    if not photo_path or not photo_path.exists():
        return Image.new("RGB", (width, height), (10, 14, 26))
    try:
        im = Image.open(photo_path).convert("RGB")
        # Scale up to cover canvas first
        scale_base = max(width / max(1, im.width), height / max(1, im.height))
        bw, bh = int(im.width * scale_base), int(im.height * scale_base)
        im = im.resize((bw, bh), Image.Resampling.BICUBIC)

        # Smooth zoom into focus point
        zoom = lerp(1.03, 1.32, p)
        zw, zh = int(bw * zoom), int(bh * zoom)
        im = im.resize((zw, zh), Image.Resampling.BICUBIC)

        target_cx = int(zw * focus[0])
        target_cy = int(zh * focus[1])
        left = max(0, min(zw - width, target_cx - width // 2))
        top = max(0, min(zh - height, target_cy - height // 2))
        return im.crop((left, top, left + width, top + height))
    except Exception:
        return Image.new("RGB", (width, height), (10, 14, 26))


def render_beat(
    beat_tuple,
    beat_idx: int,
    local_t: float,
    beat_dur: float,
    fps: int,
    width: int,
    height: int,
    clip_frames,
    photo_path: Path,
) -> Image.Image:
    move_type, focus, label, caption, _, dark_mood = beat_tuple
    p = ease_in_out(local_t / max(beat_dur, 0.001))

    if move_type == "clip":
        idx = min(len(clip_frames) - 1, int(local_t * fps)) if clip_frames else 0
        frame = (
            Image.open(clip_frames[idx]).convert("RGB")
            if clip_frames
            else apply_photo_zoom(photo_path, p, width, height, focus)
        )
    elif move_type == "freeze_highlight":
        # Freeze first frame of clip (or photo) and focus/highlight on point
        base = (
            Image.open(clip_frames[0]).convert("RGB")
            if clip_frames
            else apply_photo_zoom(photo_path, 0.15, width, height, focus)
        )
        z = lerp(1.0, 1.07, p)
        zw, zh = int(width * z), int(height * z)
        base = base.resize((zw, zh), Image.Resampling.BICUBIC)
        frame = base.crop(((zw - width) // 2, (zh - height) // 2, (zw - width) // 2 + width, (zh - height) // 2 + height))
    elif move_type == "photo_zoom":
        frame = apply_photo_zoom(photo_path, p, width, height, focus)
    else:  # draw_diagram
        frame = apply_photo_zoom(photo_path, 0.08, width, height, focus).filter(ImageFilter.GaussianBlur(radius=4.0))

    if dark_mood:
        arr = np.asarray(frame, dtype=np.float32) * 0.78
        frame = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")

    # Context-aware drawing & text overlay
    overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    fx = int(focus[0] * width)
    fy = int(focus[1] * height)
    accent = (96, 165, 250, 245)
    lbl_font = get_font(22, bold=True)

    if move_type == "freeze_highlight":
        # Freeze badge + glowing ring + callout
        badge_font = get_font(16, bold=True)
        od.rounded_rectangle([48, 42, 162, 74], radius=6, fill=(220, 38, 38, 235))
        od.text((60, 49), "FROZEN FRAME", fill=(255, 255, 255, 255), font=badge_font)

        rad = int(lerp(48, 98, p))
        od.ellipse([fx - rad, fy - rad, fx + rad, fy + rad], outline=accent, width=4)
        lx = int(lerp(fx + rad, min(width - 280, fx + rad + 110), min(1.0, p * 1.4)))
        od.line([(fx + rad, fy), (lx, fy)], fill=(255, 255, 255, 240), width=3)
        if p > 0.2:
            od.rounded_rectangle([lx + 8, fy - 22, lx + 250, fy + 22], radius=8, fill=(10, 15, 28, 235), outline=accent, width=2)
            od.text((lx + 18, fy - 12), label[:22], fill=(255, 255, 255, 255), font=lbl_font)

    elif move_type == "draw_diagram":
        # Spacetime / concept curve drawing + label
        pts = []
        steps = 36
        active = max(2, int(steps * min(1.0, p * 1.35)))
        for i in range(active):
            u = i / (steps - 1)
            px = int(lerp(width * 0.15, width * 0.85, u))
            dip = math.exp(-((u - 0.50) ** 2) / 0.03) * 105
            py = int(fy - 45 + dip)
            pts.append((px, py))
        od.line(pts, fill=accent, width=5)
        if p > 0.3:
            od.rounded_rectangle([fx - 135, fy + 64, fx + 135, fy + 104], radius=8, fill=(10, 15, 28, 235), outline=accent, width=2)
            od.text((fx - 120, fy + 73), label[:24], fill=(255, 255, 255, 255), font=lbl_font)

    elif move_type == "photo_zoom":
        # Subtle corner marker on zoomed focus
        bw, bh = int(lerp(80, 130, p)), int(lerp(56, 92, p))
        x0, y0, x1, y1 = fx - bw, fy - bh, fx + bw, fy + bh
        cl = 22
        for sx, sy, dx, dy in [(x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1)]:
            od.line([(sx, sy), (sx + dx * cl, sy)], fill=accent, width=4)
            od.line([(sx, sy), (sx, sy + dy * cl)], fill=accent, width=4)
        od.text((x0, max(24, y0 - 30)), label[:24], fill=(255, 255, 255, 255), font=lbl_font)

    else:
        # Clean documentary title tag on real clip
        od.rounded_rectangle([48, 42, 310, 82], radius=8, fill=(10, 15, 28, 215), outline=accent, width=2)
        od.text((62, 50), label[:22], fill=(255, 255, 255, 255), font=lbl_font)

    # Subtitle bar at bottom
    cap_font = get_font(25, bold=True)
    od.rounded_rectangle([48, height - 118, width - 48, height - 34], radius=12, fill=(8, 12, 22, 232))
    od.text((70, height - 88), caption[:92], fill=(255, 255, 255, 255), font=cap_font)

    rgba = frame.convert("RGBA")
    rgba.alpha_composite(overlay)
    return rgba.convert("RGB")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=str, default="output/black_hole_60s.mp4")
    parser.add_argument("--fps", type=int, default=24)
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=720)
    args = parser.parse_args()

    freesound_key = os.environ.get("FREESOUND_API_KEY", "").strip()
    beat_dur = 5.0
    total_sec = len(BEATS_60S) * beat_dur

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        media_dir = tmp / "media"
        media_dir.mkdir()

        nasa_vids, nasa_photos = fetch_nasa_media("black hole galaxy space", max_videos=5, max_photos=6)
        ov_photos = fetch_openverse_photos("cosmos nebula astronomy", limit=6)

        all_photo_urls = nasa_photos + ov_photos
        downloaded_videos = []
        for i, u in enumerate(nasa_vids):
            dest = media_dir / f"nasa_vid_{i}.mp4"
            if download_file(u, dest):
                downloaded_videos.append(dest)

        downloaded_photos = []
        for i, u in enumerate(all_photo_urls):
            dest = media_dir / f"photo_{i}.jpg"
            if download_file(u, dest):
                downloaded_photos.append(dest)

        # Fetch Freesound SFX & deep ambient/cinematic pads
        sfx_map = {}
        for sfx_name in ["whoosh", "impact", "riser"]:
            urls = fetch_freesound_audio(freesound_key, sfx_name, limit=2)
            sfx_files = []
            for idx, su in enumerate(urls):
                s_dest = media_dir / f"sfx_{sfx_name}_{idx}.mp3"
                if download_file(su, s_dest):
                    sfx_files.append(s_dest)
            sfx_map[sfx_name] = sfx_files

        ambient_tracks = []
        for amb_q in ["cinematic space drone", "interstellar ambient pad", "deep sci fi pad"]:
            for idx, au in enumerate(fetch_freesound_audio(freesound_key, amb_q, limit=2)):
                a_dest = media_dir / f"amb_{amb_q.replace(' ', '_')}_{idx}.mp3"
                if download_file(au, a_dest):
                    ambient_tracks.append(a_dest)

        frames_dir = tmp / "frames"
        frames_dir.mkdir()
        frame_counter = 0
        beat_start_times = []

        for b_idx, beat in enumerate(BEATS_60S):
            start_t = b_idx * beat_dur
            beat_start_times.append((start_t, beat[4]))

            v_path = downloaded_videos[b_idx % len(downloaded_videos)] if downloaded_videos else None
            p_path = downloaded_photos[b_idx % len(downloaded_photos)] if downloaded_photos else None

            clip_frames = []
            if v_path and beat[0] in ("clip", "freeze_highlight"):
                offset = float((b_idx * 4) % 24)
                dur_extract = beat_dur if beat[0] == "clip" else 0.5
                clip_frames = extract_video_frames(
                    v_path, offset, dur_extract, args.fps, args.width, args.height, tmp / f"clip_{b_idx}"
                )

            n_frames = int(round(beat_dur * args.fps))
            for f_i in range(n_frames):
                img = render_beat(
                    beat,
                    b_idx,
                    f_i / args.fps,
                    beat_dur,
                    args.fps,
                    args.width,
                    args.height,
                    clip_frames,
                    p_path,
                )
                img.save(frames_dir / f"frame_{frame_counter:06d}.png")
                frame_counter += 1

        # Voiceover audio
        voice_mp3 = tmp / "voiceover.mp3"
        full_narration = " ".join(b[3] for b in BEATS_60S)
        make_voiceover(full_narration, voice_mp3)

        # Build FFmpeg audio mix: voice + ducked ambient bed + beat SFX
        inputs = ["-i", str(frames_dir / "frame_%06d.png"), "-i", str(voice_mp3)]
        mix_tags = ["[1:a]"]
        filters = []
        next_idx = 2

        if ambient_tracks:
            inputs.extend(["-stream_loop", "-1", "-i", str(ambient_tracks[0])])
            filters.append(f"[{next_idx}:a]volume=0.22[amb0]")
            mix_tags.append("[amb0]")
            next_idx += 1

        if len(ambient_tracks) > 1:
            inputs.extend(["-stream_loop", "-1", "-i", str(ambient_tracks[1])])
            filters.append(f"[{next_idx}:a]volume=0.14[amb1]")
            mix_tags.append("[amb1]")
            next_idx += 1

        for s_t, sfx_key in beat_start_times:
            pool = sfx_map.get(sfx_key) or []
            if pool:
                s_file = pool[int(s_t // beat_dur) % len(pool)]
                delay_ms = int(s_t * 1000)
                inputs.extend(["-i", str(s_file)])
                tag = f"s{next_idx}"
                filters.append(f"[{next_idx}:a]adelay={delay_ms}|{delay_ms},volume=0.55[{tag}]")
                mix_tags.append(f"[{tag}]")
                next_idx += 1

        filters.append(f"{''.join(mix_tags)}amix=inputs={len(mix_tags)}:duration=first:normalize=0[aout]")
        filter_complex = ";".join(filters)

        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)

        cmd = [
            "ffmpeg",
            "-y",
            "-framerate",
            str(args.fps),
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
            "22",
            "-c:a",
            "aac",
            "-b:a",
            "160k",
            "-t",
            f"{total_sec:.1f}",
            str(out_path),
        ]
        subprocess.run(cmd, check=True)
        print(f"[DONE] Rendered 60s documentary at: {out_path}")


if __name__ == "__main__":
    main()
