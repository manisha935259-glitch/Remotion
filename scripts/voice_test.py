import os, json, base64, subprocess, urllib.request, urllib.error, time

KEY = os.environ.get("GEMINI_KEY", "")
BASE = "https://generativelanguage.googleapis.com/v1beta"
FALLBACK_MODELS = ["gemini-2.5-flash-preview-tts", "gemini-2.5-flash-tts"]
VOICES = ["Charon", "Orus", "Puck"]

STYLE = ("Read this as a deep, calm, authoritative documentary narrator, like a premium space "
         "documentary. Resonant low voice, measured and confident, with quiet wonder. "
         "Natural conversational Hindi, not formal. Keep a steady, brisk flow. "
         "Do not speak slowly, do not sound sleepy, do not whisper. "
         "Emphasise key words slightly and pause briefly after questions.\n\n")
TEXT = ("सोचिए ज़रा। एक मशीन है। उन्नीस सौ सतहत्तर में धरती से निकली थी। "
        "और आज, लगभग पचास साल बाद भी, वो हमसे दूर जा रही है। और हमसे बात भी कर रही है। "
        "नाम है, वॉयजर वन।")

os.makedirs("out", exist_ok=True)
os.makedirs("tmp", exist_ok=True)

DEEP = ("aresample=24000,asetrate=22320,atempo=1.0753,aresample=44100,"
        "bass=g=4:f=140,highshelf=f=6000:g=-3,"
        "acompressor=threshold=-18dB:ratio=3:attack=5:release=80,"
        "aecho=0.8:0.88:60|120:0.25|0.15,"
        "loudnorm=I=-16:TP=-1.5:LRA=9")


def run(cmd):
    subprocess.run(cmd, check=True)


def mp3_from(src, dst, af=None, raw=False):
    cmd = ["ffmpeg", "-y", "-loglevel", "error"]
    if raw:
        cmd += ["-f", "s16le", "-ar", "24000", "-ac", "1"]
    cmd += ["-i", src]
    if af:
        cmd += ["-af", af]
    cmd += ["-ar", "44100", "-b:a", "192k", dst]
    run(cmd)


def find_models():
    try:
        req = urllib.request.Request(f"{BASE}/models?pageSize=200", headers={"x-goog-api-key": KEY})
        r = json.loads(urllib.request.urlopen(req, timeout=60).read())
        names = [m["name"].split("/")[-1] for m in r.get("models", [])]
        tts = [n for n in names if "tts" in n.lower()]
        print("TTS models on your key:", tts)
        return tts or FALLBACK_MODELS
    except Exception as e:
        print("model list fail", repr(e))
        return FALLBACK_MODELS


MODELS = find_models()


def gemini(voice):
    for model in MODELS:
        url = f"{BASE}/models/{model}:generateContent"
        body = {
            "contents": [{"parts": [{"text": STYLE + TEXT}]}],
            "generationConfig": {
                "responseModalities": ["AUDIO"],
                "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}},
            },
        }
        req = urllib.request.Request(url, data=json.dumps(body).encode(),
                                     headers={"Content-Type": "application/json", "x-goog-api-key": KEY})
        try:
            r = json.loads(urllib.request.urlopen(req, timeout=180).read())
            data = None
            for p in r["candidates"][0]["content"]["parts"]:
                if "inlineData" in p:
                    data = p["inlineData"]["data"]
                    break
            if not data:
                print("NO AUDIO", voice, model, str(r)[:200])
                continue
            pcm = f"tmp/{voice}.pcm"
            open(pcm, "wb").write(base64.b64decode(data))
            mp3_from(pcm, f"out/gemini_{voice}_plain.mp3", raw=True)
            mp3_from(pcm, f"out/gemini_{voice}_deep.mp3", af=DEEP, raw=True)
            print("OK", voice, model)
            return True
        except urllib.error.HTTPError as e:
            print("FAIL", voice, model, e.code, e.read()[:300])
        except Exception as e:
            print("FAIL", voice, model, repr(e))
    return False


if KEY:
    for i, v in enumerate(VOICES):
        gemini(v)
        if i < len(VOICES) - 1:
            time.sleep(25)
else:
    print("GEMINI_KEY missing")

# Edge-TTS (no limit) for comparison
try:
    run(["python3", "-m", "edge_tts", "--voice", "hi-IN-MadhurNeural",
         "--text", TEXT, "--write-media", "tmp/edge.mp3"])
    mp3_from("tmp/edge.mp3", "out/edge_Madhur_plain.mp3")
    mp3_from("tmp/edge.mp3", "out/edge_Madhur_deep.mp3", af=DEEP)
except Exception as e:
    print("edge fail", repr(e))

print(sorted(os.listdir("out")))
