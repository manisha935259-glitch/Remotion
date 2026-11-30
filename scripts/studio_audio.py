import asyncio
import json
import os
import math
import wave
import struct
import random
import edge_tts

os.makedirs("my-video/public", exist_ok=True)

CHAPTERS = [
    {
        "id": 1,
        "title": "CHAPTER 01: THE COSMIC ABYSS",
        "text": "Brahmand ki gahraiyon mein kuch aise rahasya chhupe hain jahan vigyan ke saare niyam fail ho jaate hain. Aaj hum ek aise hi adrishya daanav ke baare mein janenge jise Black Hole kaha jata hai. Ye koi khali gaddha nahi hai, balki itni zyada mass aur gravity ka ek aisa jaal hai ki roshni bhi isse bach kar nahi nikal sakti."
    },
    {
        "id": 2,
        "title": "CHAPTER 02: DEATH OF A GIANT STAR",
        "text": "Lekin ek Black Hole aakhir banta kaise hai? Iski shuruat hoti hai ek vishal tare ki maut se. Hamare suraj se bees se pachaas guna bade tare jab apna saara nuclear fuel khatam kar dete hain, to unki apni hi gravity unhe andar ki taraf itni tezi se nichodti hai ki ek bhayanak Supernova dhamaka hota hai."
    },
    {
        "id": 3,
        "title": "CHAPTER 03: EVENT HORIZON & TIME",
        "text": "Black Hole ke charo taraf ek adrishya seema hoti hai jise Event Horizon kaha jata hai. Is line ko paar karne ke baad wapas aane ke liye light se bhi tez raftaar chahiye hogi, jo namumkin hai. Einstein ki theory ke mutabik yahan gravity itni zyada hoti hai ki samay yani time bhi dheema padne lagta hai."
    },
    {
        "id": 4,
        "title": "CHAPTER 04: SPACETIME WARP",
        "text": "Albert Einstein ne bataya tha ki antariksh ek chadar ki tarah hai jise Spacetime kehte hain. Ek Black Hole is spacetime ki chadar mein itna gehra gaddha kar deta hai ki uske aas-paas ka space aur time dono mud jaate hain. Center mein hoti hai Singularity jahan density anant hoti hai."
    },
    {
        "id": 5,
        "title": "CHAPTER 05: SAGITTARIUS A STAR",
        "text": "Hamari apni Milky Way galaxy ke center mein bhi ek supermassive Black Hole maujood hai. Vaigyanikon ne iska naam Sagittarius A Star rakha hai, aur iska wazan hamare suraj se chaar million guna zyada hai. Brahmand ke is rahasya par aaj bhi research chal rahi hai."
    }
]

def make_soundtrack(duration_sec, rate=44100):
    cut_times = [0, 35, 70, 105, 140]
    with wave.open("my-video/public/soundtrack.wav", "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(rate)
        for i in range(duration_sec * rate):
            t = i / rate
            pad = (math.sin(2 * math.pi * 55 * t) * 0.25 + math.sin(2 * math.pi * 82.4 * t) * 0.15)
            lfo = 0.6 + 0.4 * math.sin(2 * math.pi * 0.12 * t)
            sample = pad * lfo
            for ct in cut_times:
                dt = t - ct
                if 0 <= dt < 2.5:
                    freq = 80 * math.exp(-dt * 1.2) + 28
                    boom = math.sin(2 * math.pi * freq * dt) * math.exp(-dt * 1.8) * 0.65
                    whoosh = (random.random() * 2 - 1) * math.sin(math.pi * min(1.0, dt / 1.5)) * 0.25
                    sample += boom + whoosh
            val = int(max(-1.0, min(1.0, sample)) * 16000)
            wf.writeframes(struct.pack("<h", val))

async def build():
    full_text = " ".join([c["text"] for c in CHAPTERS])
    comm = edge_tts.Communicate(full_text, "hi-IN-MadhurNeural", rate="+2%", pitch="-2Hz")
    timings = []
    with open("my-video/public/voice.mp3", "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] in ("WordBoundary", "SentenceBoundary"):
                words = chunk["text"].split()
                s, d = chunk["offset"] / 1e7, chunk["duration"] / 1e7
                for idx, w in enumerate(words):
                    timings.append({"w": w, "s": round(s + idx * (d / len(words)), 3), "e": round(s + (idx + 1) * (d / len(words)), 3)})

    total_dur = math.ceil(timings[-1]["e"] + 3) if timings else 180
    make_soundtrack(total_dur)
    with open("my-video/public/studio_data.json", "w", encoding="utf-8") as f:
        json.dump({"durationInSeconds": total_dur, "chapters": CHAPTERS, "timings": timings}, f, ensure_ascii=False)

if __name__ == "__main__":
    asyncio.run(build())

