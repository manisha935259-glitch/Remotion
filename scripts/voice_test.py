import os, json, base64, subprocess, urllib.request, urllib.error, time

KEY = os.environ.get("GEMINI_KEY", "")
MODELS = ["gemini-2.5-flash-preview-tts", "gemini-2.5-flash-tts", "gemini-2.5-pro-preview-tts"]
VOICES = ["Puck","Fenrir"]
STYLE = ("Read this in natural, conversational Hindi, like an excited young Indian storyteller "
         "narrating a documentary to a friend. Brisk, warm pace. Curious and a little amazed. "
         "Do not speak slowly. Do not sound sleepy or heavy.\n\n")
TEXT = ("सोचिए ज़रा। एक मशीन है। उन्नीस सौ सतहत्तर में धरती से निकली थी। "
        "और आज, लगभग पचास साल बाद भी, वो हमसे दूर जा रही है। और हमसे बात भी कर रही है। "
        "नाम है, वॉयजर वन।")

os.makedirs("out", exist_ok=True)


def gemini(voice):
    for model in MODELS:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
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
            r = json.loads(urllib.request.urlopen(req, timeout=120).read())
            data = r["candidates"][0]["content"]["parts"][0]["inlineData"]["data"]
            open("out/t.pcm", "wb").write(base64.b64decode(data))
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", "24000",
                            "-ac", "1", "-i", "out/t.pcm", f"out/gemini_{voice}.mp3"], check=True)
            print("OK", voice, model)
            return True
        except urllib.error.HTTPError as e:
            print("FAIL", voice, model, e.code, e.read()[:300])
        except Exception as e:
            print("FAIL", voice, model, repr(e))
    return False


for v in VOICES:
    gemini(v)
    time.sleep(8)

subprocess.run(["python3", "-m", "edge_tts", "--voice", "hi-IN-MadhurNeural",
                "--text", TEXT, "--write-media", "out/edge_Madhur.mp3"])
print(os.listdir("out"))
