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


def get_font(size: int, bold: bool = False):
    candidates = [
        "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


def hex_to_rgb(h: str):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * max(0.0, min(1.0, t))


def generate_sfx_wav(path: Path, kind: str = "pop", sr: int = 44100):
    dur = 0.22
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    if kind == "whoosh":
        noise = np.random.normal(0, 1, len(t))
        env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
        freq = np.linspace(180, 520, len(t))
        wave_data = 0.35 * noise * env + 0.15 * np.sin(2 * np.pi * freq * t) * env
    else:
        freq = np.linspace(320, 680, len(t))
        env = np.exp(-14 * t)
        wave_data = 0.45 * np.sin(2 * np.pi * freq * t) * env

    pcm = np.clip(wave_data * 32767, -32767, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def generate_bg_music_wav(path: Path, duration_sec: int, sr: int = 44100):
    t = np.linspace(0, duration_sec, int(sr * duration_sec), endpoint=False)
    chords = [130.81, 164.81, 196.00, 146.83]  # C3, E3, G3, D3
    bar_len = 4.0
    pad = np.zeros_like(t)
    for idx, base in enumerate(chords):
        mask = ((t % (bar_len * len(chords))) >= idx * bar_len) & (
            (t % (bar_len * len(chords))) < (idx + 1) * bar_len
        )
        pad += np.where(
            mask,
            0.08 * np.sin(2 * np.pi * base * t)
            + 0.04 * np.sin(2 * np.pi * (base * 1.5) * t)
            + 0.03 * np.sin(2 * np.pi * (base * 2.0) * t),
            0.0,
        )
    pulse = 0.85 + 0.15 * np.sin(2 * np.pi * 2.0 * t)
    pcm = np.clip(pad * pulse * 32767, -32767, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def draw_scene_frame(beat: dict, local_t: float, beat_dur: float, width: int, height: int) -> Image.Image:
    progress = max(0.0, min(1.0, local_t / max(beat_dur, 0.001)))
    c1, c2, accent = [hex_to_rgb(x) for x in beat["palette"]]

    # Base gradient canvas
    y_grid = np.linspace(0, 1, height)[:, None]
    x_grid = np.linspace(0, 1, width)[None, :]
    blend = np.clip(0.6 * y_grid + 0.4 * x_grid + 0.08 * np.sin(local_t * 1.5), 0, 1)
    rgb = (
        (1.0 - blend)[..., None] * np.array(c1, dtype=np.float32)
        + blend[..., None] * np.array(c2, dtype=np.float32)
    ).astype(np.uint8)
    frame = Image.fromarray(rgb, mode="RGB")
    draw = ImageDraw.Draw(frame)

    mode = beat["mode"]
    if mode == "stock_sim":
        # Simulated HD motion layers + depth bars
        for i in range(6):
            shift = int((progress - 0.5) * (180 + i * 45))
            bar_y = 110 + i * 85
            draw.rounded_rectangle(
                [120 + shift, bar_y, width - 120 + shift, bar_y + 42],
                radius=20,
                fill=accent,
            )
    elif mode == "draw_explain":
        # Animated sketch strokes, box, and arrow
        pts1 = [(220, 260), (540, 260), (540, 440), (220, 440), (220, 260)]
        seg_count = int(progress * (len(pts1) - 1) * 10)
        total_steps = (len(pts1) - 1) * 10
        for s in range(min(seg_count, total_steps)):
            idx = s // 10
            frac = (s % 10) / 10.0
            x0, y0 = pts1[idx]
            x1, y1 = pts1[idx + 1]
            draw.line([(x0, y0), (lerp(x0, x1, frac), lerp(y0, y1, frac))], fill=accent, width=6)

        if progress > 0.35:
            arrow_p = min(1.0, (progress - 0.35) / 0.4)
            ax_end = lerp(570, 820, arrow_p)
            draw.line([(570, 350), (ax_end, 350)], fill=(255, 255, 255), width=6)
            if arrow_p > 0.8:
                draw.polygon([(820, 350), (790, 332), (790, 368)], fill=(255, 255, 255))

        if progress > 0.55:
            draw.rounded_rectangle([840, 270, 1080, 430], radius=16, outline=accent, width=5)
    else:
        # 2.5D / 3D perspective grid + tilted plane
        horizon_y = int(height * 0.52 + math.sin(local_t * 2.0) * 25)
        for i in range(-8, 9):
            top_x = width // 2 + i * 55 + int((progress - 0.5) * 120)
            bot_x = width // 2 + i * 190 + int((progress - 0.5) * 240)
            draw.line([(top_x, horizon_y), (bot_x, height)], fill=accent, width=3)
        tilt_x = int(math.cos(local_t * 1.8) * 35)
        draw.polygon(
            [
                (width // 2 - 150 + tilt_x, horizon_y - 140),
                (width // 2 + 170 + tilt_x, horizon_y - 110),
                (width // 2 + 120 + tilt_x, horizon_y + 40),
                (width // 2 - 190 + tilt_x, horizon_y + 10),
            ],
            fill=accent,
            outline=(255, 255, 255),
        )

    # Keyframe zoom & pan
    kf = beat["keyframe"]
    zoom = lerp(kf["zoom_start"], kf["zoom_end"], progress)
    pan_x = lerp(0.0, kf["pan_x"], progress)
    pan_y = lerp(0.0, kf["pan_y"], progress)

    zw = max(width, int(width * zoom))
    zh = max(height, int(height * zoom))
    zoomed = frame.resize((zw, zh), Image.Resampling.BILINEAR)
    left = max(0, min(zw - width, (zw - width) // 2 + int(pan_x)))
    top = max(0, min(zh - height, (zh - height) // 2 + int(pan_y)))
    composed = zoomed.crop((left, top, left + width, top + height))

    # Optional background blur
    if beat.get("blur_bg", False):
        composed = composed.filter(ImageFilter.GaussianBlur(radius=8))

    # Spotlight mask
    spot = beat.get("mask_spotlight")
    if spot:
        cx = int(spot["x"] * width)
        cy = int(spot["y"] * height)
        rad = int(spot["radius"])
        yy, xx = np.ogrid[:height, :width]
        dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
        dim_factor = np.clip((dist - rad * 0.6) / max(rad * 0.8, 1.0), 0.0, 0.55)
        arr = np.asarray(composed, dtype=np.float32)
        arr = arr * (1.0 - dim_factor[..., None])
        composed = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")

    # Overlay badge + Hinglish caption
    ov_draw = ImageDraw.Draw(composed)
    tag_font = get_font(22, bold=True)
    cap_font = get_font(30, bold=True)

    tag = beat.get("overlay_tag", "STUDIO")
    ov_draw.rounded_rectangle([40, 36, 40 + len(tag) * 14 + 28, 80], radius=10, fill=(15, 23, 42))
    ov_draw.text((54, 45), tag, fill=accent, font=tag_font)

    caption = beat.get("caption", "")
    box_top = height - 135
    ov_draw.rounded_rectangle([60, box_top, width - 60, height - 38], radius=14, fill=(10, 15, 28))
    ov_draw.text((88, box_top + 28), caption[:78], fill=(255, 255, 255), font=cap_font)

    return composed


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--duration", type=int, default=20)
    parser.add_argument("--timeline", type=str, default="timeline.json")
    parser.add_argument("--out", type=str, default="output/sample_video.mp4")
    args = parser.parse_args()

    with open(args.timeline, "r", encoding="utf-8") as f:
        spec = json.load(f)

    fps = spec.get("fps", 24)
    width = spec.get("width", 1280)
    height = spec.get("height", 720)
    beats = spec["beats"]

    # Map beats sequentially to fill requested duration
    scheduled_beats = []
    cursor = 0.0
    idx = 0
    while cursor < args.duration - 1e-6:
        b = dict(beats[idx % len(beats)])
        raw_dur = max(1.0, float(b["end"]) - float(b["start"]))
        seg_dur = min(raw_dur, args.duration - cursor)
        b["abs_start"] = cursor
        b["abs_end"] = cursor + seg_dur
        scheduled_beats.append(b)
        cursor += seg_dur
        idx += 1

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        frames_dir = tmp / "frames"
        frames_dir.mkdir()

        total_frames = int(args.duration * fps)
        beat_ptr = 0
        for f_idx in range(total_frames):
            t = f_idx / fps
            while beat_ptr < len(scheduled_beats) - 1 and t >= scheduled_beats[beat_ptr]["abs_end"]:
                beat_ptr += 1
            b = scheduled_beats[beat_ptr]
            frame = draw_scene_frame(b, t - b["abs_start"], b["abs_end"] - b["abs_start"], width, height)
            frame.save(frames_dir / f"frame_{f_idx:06d}.png")

        # Generate voiceover audio (gTTS)
        voice_mp3 = tmp / "voice.mp3"
        script_text = " ".join(b.get("caption", "") for b in scheduled_beats)
        gTTS(text=script_text, lang="hi").save(str(voice_mp3))

        # Generate BG music and SFX
        bg_wav = tmp / "bg.wav"
        generate_bg_music_wav(bg_wav, args.duration)

        sfx_filter_inputs = ["-i", str(frames_dir / "frame_%06d.png"), "-i", str(voice_mp3), "-i", str(bg_wav)]
        sfx_overlays = []
        for i, b in enumerate(scheduled_beats):
            sfx_path = tmp / f"sfx_{i}.wav"
            generate_sfx_wav(sfx_path, b.get("sfx", "pop"))
            sfx_filter_inputs.extend(["-i", str(sfx_path)])
            delay_ms = int(b["abs_start"] * 1000)
            sfx_overlays.append(f"[{3 + i}]adelay={delay_ms}|{delay_ms}[sfx{i}]")

        # Duck BG music while voice is present; mix voice + ducked music + SFX
        mix_labels = ["[1:a]", "[bg_duck]"] + [f"[sfx{i}]" for i in range(len(scheduled_beats))]
        filter_complex = (
            f"[2:a]volume=0.22[bg_duck];"
            + ";".join(sfx_overlays)
            + (";" if sfx_overlays else "")
            + f"{''.join(mix_labels)}amix=inputs={len(mix_labels)}:duration=first:normalize=0[aout]"
        )

        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)

        cmd = [
            "ffmpeg",
            "-y",
            "-framerate",
            str(fps),
            *sfx_filter_inputs,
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
