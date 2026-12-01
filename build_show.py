import asyncio
import json
import os
import re
import subprocess
import urllib.request
import edge_tts

os.makedirs("public", exist_ok=True)
os.makedirs("src", exist_ok=True)

# 1. Black Hole Documentary Script (Dhruv Rathee Style - Hinglish)
# Is list mein aap jitne chahe utne scenes jod kar video ko 5 minute ka kar sakte hain!
SCENES = [
    {
        "mode": "STOCK_VIDEO",
        "badge": "COSMIC MYSTERY",
        "headline": "THE MONSTER IN SPACE",
        "keyword": "BLACK HOLE",
        "narration": "Brahmand mein ek aisi jagah hai jahan physics ke saare niyam toot jaate hain. Ise hum kehte hain ek Black Hole. Yahan ki gravity itni zyada takatwar hoti hai ki khud roshni bhi isse bach kar bahar nahi nikal sakti.",
        "media_query": "black hole space galaxy",
        "media_type": "video"
    },
    {
        "mode": "EXPLAINER_GRAPH",
        "badge": "GRAVITY & SPACETIME",
        "headline": "HOW SPACETIME BENDS",
        "keyword": "SINGULARITY",
        "diagram_labels": ["Massive Star Collapse", "Infinite Density", "Singularity Core"],
        "narration": "Jab ek bahut bada tara apna indhan khatam karke apne hi wajan se andar ki taraf girta hai, toh woh ek chhote se bindu mein simat jaata hai. Vigyan ki bhasha mein ise Singularity kaha jaata hai.",
        "media_type": "diagram"
    },
    {
        "mode": "PARALLAX_PHOTO",
        "badge": "POINT OF NO RETURN",
        "headline": "THE EVENT HORIZON",
        "keyword": "EVENT HORIZON",
        "narration": "Singularity ke chaaron taraf ek invisible boundary hoti hai jise Event Horizon kehte hain. Agar koi cheez is seema ko paar kar le, toh woh hamesha ke liye is andhere mein gayab ho jaati hai.",
        "media_query": "black hole accretion disk",
        "media_type": "image"
    },
    {
        "mode": "NEWSPAPER_PROOF",
        "badge": "EINSTEIN'S PREDICTION",
        "headline": "THE SHADOW OF M87 — RESEARCH LOG",
        "article_text": "Astronomers captured the first direct visual evidence of a supermassive black hole and its glowing darkspot shadow at the center of galaxy M87.",
        "highlight_phrase": "glowing darkspot shadow",
        "narration": "Saalon tak log ise sirf ek theory maante the, lekin Event Horizon Telescope ne jab M87 galaxy ke center mein maujood is darkspot shadow ki asli tasveer li, toh poori duniya hairan reh gayi.",
        "media_type": "newspaper"
    },
    {
        "mode": "STOCK_VIDEO",
        "badge": "TIME DILATION",
        "headline": "TIME SLOWS DOWN",
        "keyword": "INTERSTELLAR TIME",
        "narration": "Agar aap kisi black hole ke paas khade ho jayein, toh aapke liye waqt bahut dheema ho jayega. Wahan bitaya gaya ek ghanta, prithvi ke kai saalon ke barabar ho sakta hai.",
        "media_query": "nebula stars deep space",
        "media_type": "video"
    }
]
VOICE = "hi-IN-MadhurNeural"
FPS = 30

def fetch_cinematic_media(query, media_type, index):
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
    if media_type == "video":
        out_path = f"public/vid_{index}.mp4"
        try:
            q = urllib.parse.quote(query)
            req = urllib.request.Request(f"https://mixkit.co{q}/", headers=headers)
            html = urllib.request.urlopen(req, timeout=10).read().decode("utf-8", errors="ignore")
            links = re.findall(r'https://assets\.mixkit\.co/videos/[^"\']+\.mp4', html)
            if links:
                urllib.request.urlretrieve(links[0], "temp_raw.mp4")
                # Apply Interstellar-style high-contrast dark cinematic color grading
                subprocess.run([
                    "ffmpeg", "-y", "-i", "temp_raw.mp4", "-t", "12",
                    "-vf", "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,eq=contrast=1.22:brightness=-0.06:saturation=1.25",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an", out_path
                ], check=True)
                return f"vid_{index}.mp4"
        except Exception as e:
            print("Fallback video used:", e)

        # Fallback: High-tech cinematic space particle field via FFmpeg
        subprocess.run([
            "ffmpeg", "-y", "-f", "lavfi",
            "-i", "color=c=0x030712:s=1920x1080:d=12:r=30,geq=lum='if(gt(random(1),0.996),255,lum(X,Y))':cb=128:cr=128",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", out_path
        ], check=True)
        return f"vid_{index}.mp4"

    elif media_type == "image":
        out_path = f"public/img_{index}.jpg"
        try:
            q = urllib.parse.quote("Black hole M87")
            api_url = f"https://nasa.gov{q}&media_type=image"
            req = urllib.request.Request(api_url, headers=headers)
            data = json.loads(urllib.request.urlopen(req, timeout=10).read().decode())
            items = data.get("collection", {}).get("items", [])
            for item in items:
                links = item.get("links", [])
                if links and links[0].get("href"):
                    urllib.request.urlretrieve(links[0]["href"], out_path)
                    return f"img_{index}.jpg"
        except Exception as e:
            print("Fallback image used:", e)

        subprocess.run([
            "ffmpeg", "-y", "-f", "lavfi",
            "-i", "gradients=s=1920x1080:d=1:c0=0x09090b:c1=0x7c2d12:c2=0x020617",
            "-frames:v", "1", out_path
        ], check=True)
        return f"img_{index}.jpg"
    return ""

async def generate_voice_and_sync():
    timeline = []
    current_frame = 0

    for idx, scene in enumerate(SCENES):
        audio_file = f"public/voice_{idx}.mp3"
        communicate = edge_tts.Communicate(scene["narration"], VOICE, rate="-4%")
        word_events = []

        with open(audio_file, "wb") as f:
            async for chunk in communicate.stream():
                if chunk["type"] == "audio":
                    f.write(chunk["data"])
                elif chunk["type"] == "WordBoundary":
                    word_events.append({
                        "text": chunk["text"],
                        "startSec": chunk["offset"] / 10_000_000,
                        "endSec": (chunk["offset"] + chunk["duration"]) / 10_000_000
                    })

        # Get exact audio duration via ffprobe
        probe = subprocess.check_output([
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", audio_file
        ]).decode().strip()
        dur_sec = float(probe) + 0.6  # 0.6s dramatic pause between scenes
        dur_frames = int(round(dur_sec * FPS))

        # Find exact frame when keyword or highlight_phrase is spoken
        trigger_frame = int(dur_frames * 0.25)
        highlight_start_frame = int(dur_frames * 0.2)
        highlight_end_frame = int(dur_frames * 0.75)

        target_word = (scene.get("keyword") or scene.get("highlight_phrase") or "").lower().split()
        if target_word and word_events:
            first_w = target_word[0]
            last_w = target_word[-1]
            for w in word_events:
                if first_w in w["text"].lower():
                    trigger_frame = int(w["startSec"] * FPS)
                    highlight_start_frame = trigger_frame
                    break
            for w in reversed(word_events):
                if last_w in w["text"].lower():
                    highlight_end_frame = max(highlight_start_frame + 12, int(w["endSec"] * FPS))
                    break

        media_file = fetch_cinematic_media(scene.get("media_query", ""), scene.get("media_type", ""), idx)

        timeline.append({
            "id": f"scene-{idx}",
            "mode": scene["mode"],
            "badge": scene["badge"],
            "headline": scene["headline"],
            "keyword": scene.get("keyword", ""),
            "diagramLabels": scene.get("diagram_labels", []),
            "articleText": scene.get("article_text", ""),
            "highlightPhrase": scene.get("highlight_phrase", ""),
            "audioFile": f"voice_{idx}.mp3",
            "mediaFile": media_file,
            "fromFrame": current_frame,
            "durationInFrames": dur_frames,
            "triggerFrame": trigger_frame,
            "highlightStartFrame": highlight_start_frame,
            "highlightEndFrame": highlight_end_frame
        })
        current_frame += dur_frames

    # Generate Interstellar-inspired deep ambient space drone BGM + Whoosh SFX
    total_sec = (current_frame / FPS) + 2
    subprocess.run([
        "ffmpeg", "-y", "-f", "lavfi",
        "-i", f"anoisesrc=color=brown:duration={total_sec}:amplitude=0.18",
        "-af", "lowpass=f=180,aecho=0.8:0.88:600:0.4,volume=0.35",
        "public/bgm_space.mp3"
    ], check=True)

    subprocess.run([
        "ffmpeg", "-y", "-f", "lavfi",
        "-i", "anoisesrc=color=pink:duration=0.6:amplitude=0.4",
        "-af", "bandpass=f=450:width_type=h:w=300,afade=t=in:ss=0:d=0.25,afade=t=out:st=0.25:d=0.35,volume=0.45",
        "public/sfx_whoosh.mp3"
    ], check=True)

    with open("src/storyboard.json", "w") as f:
        json.dump({"totalFrames": current_frame, "scenes": timeline}, f, indent=2)

    print(f"Generated {len(timeline)} synced scenes ({current_frame / FPS:.1f} seconds total)!")

if __name__ == "__main__":
    asyncio.run(generate_voice_and_sync())
