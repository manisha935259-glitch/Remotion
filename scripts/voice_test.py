import os, json, base64, subprocess, urllib.request, urllib.error, time, wave

KEY = os.environ.get("GEMINI_KEY", "")
BASE = "https://generativelanguage.googleapis.com/v1beta"
FALLBACK_MODELS = ["gemini-2.5-flash-preview-tts", "gemini-2.5-flash-tts"]
VOICE = "Orus"
EDGE_VOICE = "hi-IN-MadhurNeural"

STYLE = ("Read this as a deep, calm, authoritative documentary narrator, like a premium space "
         "documentary. Resonant low voice, measured and confident, with quiet wonder. "
         "Natural conversational Hindi, not formal. Keep a steady, brisk flow. "
         "Do not speak slowly, do not sound sleepy, do not whisper. "
         "Emphasise key words slightly. Pause only briefly at full stops.\n\n")

# (text, pause_after_seconds)  <- yahin se gap control hota hai
CHUNKS = [
    ("सोचिए ज़रा। एक मशीन है। जो उन्नीस सौ सतहत्तर में धरती से निकली थी। "
     "और आज, लगभग पचास साल बाद भी, वो हमसे दूर जा रही है। "
     "और हमसे बात भी कर रही है। नाम है, वॉयजर वन।", 1.0),
    ("पाँच सितंबर, उन्नीस सौ सतहत्तर। फ्लोरिडा से एक रॉकेट उठा। "
     "उसके ऊपर एक छोटा सा यान था, जिसका वज़न एक छोटी कार के आसपास था। "
     "किसी को नहीं पता था कि यही यान, इंसानियत का सबसे दूर जाने वाला दूत बन जाएगा।", 0.7),
    ("उसने बृहस्पति की तस्वीरें भेजीं। फिर शनि की। "
     "और फिर, उन्नीस सौ नब्बे में, एक आख़िरी तस्वीर। "
     "लगभग छह अरब किलोमीटर दूर से, धरती एक नन्हे से बिंदु जैसी दिखी। "
     "कार्ल सेगन ने उसे नाम दिया, पेल ब्लू डॉट।", 1.0),
    ("आज वॉयजर वन, तारों के बीच की जगह में है। "
     "वहाँ से रेडियो संदेश को हम तक पहुँचने में, करीब तेईस घंटे लगते हैं। "
     "और उसके अंदर, एक सोने की रिकॉर्ड रखी है। "
     "जिसमें धरती की आवाज़ें हैं। लहरें, बच्चों की हँसी, "
     "और पचपन भाषाओं में नमस्ते।", 0.0),
]

SHORT_GAP = 0.3   # tukde ke andar lambe gap itne tak chhote honge
SR = 24000

os.makedirs("out", exist_ok=True)
os.makedirs("tmp", exist_ok=True)

TRIM = ("silenceremove=start_periods=1:start_threshold=-45dB:"
        "stop_periods=-1:stop_duration=0.55:stop_threshold=-45dB:"
        f"stop_silence={SHORT_GAP},"
        "areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse")

DEEP = ("aresample=24000,asetrate=22320,atempo=1.0753,aresample=44100,"
        "bass=g=4:f=140,highshelf=f=6000:g=-3,"
        "acompressor=threshold=-18dB:ratio=3:attack=5:release=80,"
        "aecho=0.8:0.88:60|120:0.25|0.15,"
        "loudnorm=I=-16:TP=-1.5:LRA=9")


def run(cmd):
    subprocess.run(cmd, check=True)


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


if KEY:
    _all = find_models()
    _pref = [m for m in _all if "3.8" in m or "3-8" in m]
    MODELS = _pref[:1] if _pref else _all
else:
    MODELS = []
    print("GEMINI_KEY missing, sirf Edge chalega")
print("USING MODELS:", MODELS)


def gemini_chunk(i, text):
    for model in MODELS:
        for attempt in range(3):
            url = f"{BASE}/models/{model}:generateContent"
            body = {
                "contents": [{"parts": [{"text": STYLE + text}]}],
                "generationConfig": {
                    "responseModalities": ["AUDIO"],
                    "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": VOICE}}},
                },
            }
            req = urllib.request.Request(url, data=json.dumps(body).encode(),
                                         headers={"Content-Type": "application/json",
                                                  "x-goog-api-key": KEY})
            try:
                r = json.loads(urllib.request.urlopen(req, timeout=180).read())
                data = None
                for p in r["candidates"][0]["content"]["parts"]:
                    if "inlineData" in p:
                        data = p["inlineData"]["data"]
                        break
                if not data:
                    print("NO AUDIO", i, model, str(r)[:200])
                    break
                pcm = f"tmp/c{i}.pcm"
                open(pcm, "wb").write(base64.b64decode(data))
                wav = f"tmp/c{i}.wav"
                run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR),
                     "-ac", "1", "-i", pcm, "-af", TRIM, "-ar", str(SR), "-ac", "1", wav])
                print(f"chunk {i}: GEMINI OK ({model})")
                return wav
            except urllib.error.HTTPError as e:
                msg = e.read()[:200]
                print("FAIL", i, model, e.code, msg)
                if e.code == 429 and attempt < 2:
                    print("limit, 65 sec ruk kar retry")
                    time.sleep(65)
                    continue
                break
            except Exception as e:
                print("FAIL", i, model, repr(e))
                break
    return None


def edge_chunk(i, text):
    mp3 = f"tmp/e{i}.mp3"
    run(["python3", "-m", "edge_tts", "--voice", EDGE_VOICE, "--text", text, "--write-media", mp3])
    wav = f"tmp/c{i}.wav"
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", mp3, "-af", TRIM,
         "-ar", str(SR), "-ac", "1", wav])
    print(f"chunk {i}: EDGE fallback")
    return wav


wavs = []
for i, (text, pause) in enumerate(CHUNKS):
    w = gemini_chunk(i, text) if MODELS else None
    if not w:
        w = edge_chunk(i, text)
    wavs.append((w, pause))
    if MODELS and i < len(CHUNKS) - 1:
        time.sleep(25)   # 3 requests/minute ki limit

# tukde jodo, beech mein exact silence
out = wave.open("tmp/full.wav", "wb")
out.setnchannels(1)
out.setsampwidth(2)
out.setframerate(SR)
total = 0.0
for w, pause in wavs:
    r = wave.open(w, "rb")
    frames = r.readframes(r.getnframes())
    total += r.getnframes() / SR
    out.writeframes(frames)
    r.close()
    if pause > 0:
        out.writeframes(b"\x00\x00" * int(SR * pause))
        total += pause
out.close()
print("total seconds:", round(total, 1))

run(["ffmpeg", "-y", "-loglevel", "error", "-i", "tmp/full.wav",
     "-ar", "44100", "-b:a", "192k", "out/voyager_orus_plain.mp3"])
run(["ffmpeg", "-y", "-loglevel", "error", "-i", "tmp/full.wav",
     "-af", DEEP, "-ar", "44100", "-b:a", "192k", "out/voyager_orus_deep.mp3"])
print(sorted(os.listdir("out")))
