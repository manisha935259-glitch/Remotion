import asyncio
import json
import os
import subprocess
import urllib.parse
import urllib.request
import edge_tts

os.makedirs("public", exist_ok=True)
os.makedirs("src", exist_ok=True)

PIXABAY_KEY = os.environ.get("PIXABAY_API_KEY", "")

# Har scene sirf 3.5 se 5 second ka hoga (Fast Dhruv Rathee / Vox Pacing)
# Screen par sirf wahi likha aayega jo bola ja raha hai!
SCENES = [
    {
        "mode": "STOCK_VIDEO",
        "query": "black hole space galaxy",
        "keyword": "BLACK HOLE",
        "narration": "Brahmand mein ek aisi jagah hai jise hum Black Hole kehte hain."
    },
    {
        "mode": "PARALLAX_FOCUS",
        "query": "deep space stars nebula",
        "keyword": "GRAVITY",
        "narration": "Yahan ki gravity itni takatwar hoti hai ki khud roshni bhi bahar nahi nikal sakti."
    },
    {
        "mode": "SPACETIME_3D",
        "keyword": "SINGULARITY",
        "narration": "Jab ek vishal tara apne hi wajan se simat kar ek bindu banta hai, toh use Singularity kehte hain."
    },
    {
        "mode": "PARALLAX_FOCUS",
        "query": "black hole cosmos",
        "keyword": "EVENT HORIZON",
        "narration": "Iske chaaron taraf ek invisible boundary hoti hai jise Event Horizon kaha jaata hai."
    },
    {
        "mode": "NEWSPAPER_SYNC",
        "article": "Scientists captured the first real image of the supermassive darkspot shadow inside galaxy M87.",
        "highlight": "darkspot shadow",
        "narration": "Event Horizon Telescope ne jab M87 galaxy ke darkspot shadow ki tasveer li, toh poori duniya hairan reh gayi."
    },
    {
        "mode": "STOCK_VIDEO",
        "query": "clock time space wormhole",
        "keyword": "TIME DILATION",
        "narration": "Black hole ke paas waqt dheema ho jaata hai, jahan ek ghanta prithvi ke kai saalon ke barabar hota hai."
    }
]
VOICE = "hi-IN-MadhurNeural"
FPS = 30

def fetch_pixabay_media(query, mode, idx):
    if mode in ["SPACETIME_3D", "NEWSPAPER_SYNC"]:
        return ""
    headers = {"User-Agent": "VoxDocumentaryEngine/2.0"}
    q = urllib.parse.quote(query)

    if mode == "STOCK_VIDEO":
        out_path = f"public/vid_{idx}.mp4"
        try:
            url = f"https://pixabay.com{PIXABAY_KEY}&q={q}&per_page=5&orientation=horizontal"
            req = urllib.request.Request(url, headers=headers)
            data = json.loads(urllib.request.urlopen(req, timeout=15).read().decode())
            hits = data.get("hits", [])
            if hits:
                pick = hits[idx % len(hits)]
                vids = pick.get("videos", {})
                vid_url = (vids.get("large") or vids.get("medium") or {}).get("url")
                if vid_url:
                    urllib.request.urlretrieve(vid_url, "raw_vid.mp4")
                    subprocess.run([
                        "ffmpeg", "-y", "-i", "raw_vid.mp4", "-t", "8",
                        "-vf", "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,eq=contrast=1.2:brightness=-0.04:saturation=1.22",
                        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an", out_path
                    ], check=True)
                    return f"vid_{idx}.mp4"
        except Exception as e:
            print(f"Pixabay video fallback {idx}:", e)

    out_img = f"public/img_{idx}.jpg"
    try:
        url = f"https://pixabay.com{PIXABAY_KEY}&q={q}&image_type=photo&orientation=horizontal&per_page=5"
        req = urllib.request.Request(url, headers=headers)
        data = json.loads(urllib.request.urlopen(req, timeout=15).read().decode())
        hits = data.get("hits", [])
        if hits:
            pick = hits[idx % len(hits)]
            img_url = pick.get("largeImageURL")
            if img_url:
                urllib.request.urlretrieve(img_url, out_img)
                return f"img_{idx}.jpg"
    except Exception as e:
        print(f"Pixabay image fallback {idx}:", e)

    subprocess.run([
        "ffmpeg", "-y", "-f", "lavfi",
        "-i", "gradients=s=1920x1080:d=1:c0=0x090d16:c1=0x1e1b4b:c2=0x000000",
        "-frames:v", "1", out_img
    ], check=True)
    return f"img_{idx}.jpg"

async def build_timeline():
    timeline = []
    cursor = 0

    for idx, sc in enumerate(SCENES):
        voice_path = f"public/voice_{idx}.mp3"
        comm = edge_tts.Communicate(sc["narration"], VOICE, rate="+2%")
        words = []

        with open(voice_path, "wb") as f:
            async for chunk in comm.stream():
                if chunk["type"] == "audio":
                    f.write(chunk["data"])
                elif chunk["type"] == "WordBoundary":
                    words.append({
                        "text": chunk["text"],
                        "start": chunk["offset"] / 10_000_000,
                        "end": (chunk["offset"] + chunk["duration"]) / 10_000_000
                    })

        dur_raw = subprocess.check_output([
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", voice_path
        ]).decode().strip()
        dur_frames = int(round((float(dur_raw) + 0.35) * FPS))

        trig_frame = int(dur_frames * 0.2)
        hi_start = int(dur_frames * 0.2)
        hi_end = int(dur_frames * 0.8)

        phrase = (sc.get("keyword") or sc.get("highlight") or "").lower().split()
        if phrase and words:
            for w in words:
                if phrase[0] in w["text"].lower():
                    trig_frame = int(w["start"] * FPS)
                    hi_start = trig_frame
                    break
            for w in reversed(words):
                if phrase[-1] in w["text"].lower():
                    hi_end = max(hi_start + 10, int(w["end"] * FPS))
                    break

        media_file = fetch_pixabay_media(sc.get("query", ""), sc["mode"], idx)

        timeline.append({
            "id": f"sc-{idx}",
            "mode": sc["mode"],
            "keyword": sc.get("keyword", ""),
            "article": sc.get("article", ""),
            "highlight": sc.get("highlight", ""),
            "audioFile": f"voice_{idx}.mp3",
            "mediaFile": media_file,
            "fromFrame": cursor,
            "durationInFrames": dur_frames,
            "triggerFrame": trig_frame,
            "hiStart": hi_start,
            "hiEnd": hi_end
        })
        cursor += dur_frames

    # Interstellar-Style Ambient Organ/Pad Chord Synthesis (No Static Noise)
    total_sec = (cursor / FPS) + 2
    subprocess.run([
        "ffmpeg", "-y", "-f", "lavfi",
        "-i", f"aevalsrc=0.12*sin(2*PI*110*t)+0.10*sin(2*PI*164.81*t)+0.08*sin(2*PI*220*t)+0.06*sin(2*PI*261.63*t)*sin(2*PI*0.25*t):s=44100:d={total_sec}",
        "-af", "lowpass=f=650,aecho=0.8:0.9:800:0.5,volume=0.45",
        "public/bgm_interstellar.mp3"
    ], check=True)

    # Smooth Cinematic Whoosh SFX
    subprocess.run([
        "ffmpeg", "-y", "-f", "lavfi",
        "-i", "anoisesrc=color=pink:duration=0.45:amplitude=0.35",
        "-af", "bandpass=f=380:width_type=h:w=220,afade=t=in:ss=0:d=0.18,afade=t=out:st=0.18:d=0.27,volume=0.35",
        "public/sfx_whoosh.mp3"
    ], check=True)

    with open("src/storyboard.json", "w") as f:
        json.dump({"totalFrames": cursor, "scenes": timeline}, f, indent=2)

    print(f"Ready: {len(timeline)} fast-paced scenes ({cursor / FPS:.1f}s)")

if __name__ == "__main__":
    asyncio.run(build_timeline())
