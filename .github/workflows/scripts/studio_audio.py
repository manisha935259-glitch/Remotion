import asyncio
import json
import os
import math
import wave
import struct
import random
import edge_tts

os.makedirs("my-video/public", exist_ok=True)

# 5-Minute Full Documentary Script (5 Detailed Chapters)
CHAPTERS = [
    {
        "id": 1,
        "title": "CHAPTER 01: THE COSMIC ABYSS",
        "start_hint": 0,
        "text": """
        Brahmand ki gahraiyon mein kuch aise rahasya chhupe hain jahan vigyan ke saare niyam fail ho jaate hain. 
        Aaj hum ek aise hi adrishya daanav ke baare mein janenge jise Black Hole kaha jata hai. 
        Ye koi khali gaddha nahi hai, balki itni zyada mass aur gravity ka ek aisa jaal hai ki roshni bhi isse bach kar nahi nikal sakti.
        Agar aap ek flashlight ki roshni iski taraf maarenge, to wo roshni bhi mud kar iske andar sama jayegi.
        Isliye ye brahmand ki sabse andheri aur khatarnak jagah mani jati hai.
        """
    },
    {
        "id": 2,
        "title": "CHAPTER 02: DEATH OF A GIANT STAR",
        "start_hint": 60,
        "text": """
        Lekin ek Black Hole aakhir banta kaise hai? Iski shuruat hoti hai ek vishal tare ki maut se. 
        Hamare suraj se bees se pachaas guna bade tare jab apna saara nuclear fuel khatam kar dete hain, to unke andar ka dabav khatam ho jata hai.
        Iske baad unki apni hi gravity unhe andar ki taraf itni tezi se nichodti hai ki ek bhayanak Supernova dhamaka hota hai.
        Tare ka bahari hissa antariksh mein bikhar jata hai, aur uska bacha hua core ek chhote se bindu mein simat kar Black Hole ban jata hai.
        """
    },
    {
        "id": 3,
        "title": "CHAPTER 03: EVENT HORIZON & TIME DILATION",
        "start_hint": 120,
        "text": """
        Black Hole ke charo taraf ek adrishya seema hoti hai jise Event Horizon kaha jata hai. 
        Ise point of no return bhi kehte hain, kyunki is line ko paar karne ke baad wapas aane ke liye light se bhi tez raftaar chahiye hogi, jo namumkin hai.
        Einstein ki Theory of Relativity ke mutabik, yahan gravity itni zyada hoti hai ki samay yani time bhi dheema padne lagta hai.
        Agar aap Event Horizon ke paas sirf ek ghanta bitayenge, to shayad prithvi par kai saal beet chuke honge.
        """
    },
    {
        "id": 4,
        "title": "CHAPTER 04: SPACETIME WARP & SINGULARITY",
        "start_hint": 180,
        "text": """
        Albert Einstein ne bataya tha ki antariksh ek chadar ki tarah hai jise Spacetime kehte hain. 
        Ek Black Hole is spacetime ki chadar mein itna gehra gaddha kar deta hai ki uske aas-paas ka space aur time dono mud jaate hain.
        Iske bilkul center mein hoti hai Singularity, jahan saara wazan ek shunya aakar ke bindu mein jama hota hai.
        Yahan density anant hoti hai aur humari aaj ki physics is jagah ko samajhne mein poori tarah asamarth hai.
        """
    },
    {
        "id": 5,
        "title": "CHAPTER 05: SAGITTARIUS A* & MILKY WAY",
        "start_hint": 240,
        "text": """
        Aapko jaan kar hairani hogi ki humari apni Milky Way galaxy ke center mein bhi ek supermassive Black Hole maujood hai. 
        Vaigyanikon ne iska naam Sagittarius A Star rakha hai, aur iska wazan hamare suraj se chaar million guna zyada hai.
        Sाल 2019 aur 2022 mein Event Horizon Telescope ne duniya ko pehli baar Black Hole ki asli tasveer dikhayi thi.
        Brahmand ke is sabse bade rahasya par aaj bhi duniya bhar ke vaigyanik research kar rahe hain.
        """
    }
]

def generate_cinema_soundtrack(duration_sec, sample_rate=44100):
    """Generates Hans Zimmer style ambient score + chapter whoosh/bass drops"""
    total_samples = duration_sec * sample_rate
    cut_times = [0, 60, 120, 180, 240]
    with wave.open("my-video/public/soundtrack.wav", "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        for i in range(total_samples):
            t = i / sample_rate
            # Deep evolving space pad
            pad1 = math.sin(2 * math.pi * 55 * t) * 0.25
            pad2 = math.sin(2 * math.pi * 82.41 * t) * 0.15
            lfo = 0.6 + 0.4 * math.sin(2 * math.pi * 0.12 * t)
            sample = (pad1 + pad2) * lfo

            # Add Sub-Bass Impact + Whoosh at every Chapter Transition
            for ct in cut_times:
                dt = t - ct
                if 0 <= dt < 2.5:
                    # Sub-bass drop (80Hz sweeping down to 30Hz)
                    freq = 80 * math.exp(-dt * 1.2) + 28
                    boom = math.sin(2 * math.pi * freq * dt) * math.exp(-dt * 1.8) * 0.65
                    # Filtered noise whoosh
                    noise = (random.random() * 2 - 1) * math.sin(math.pi * min(1.0, dt / 1.5)) * 0.25
                    sample += boom + noise

            val = int(max(-1.0, min(1.0, sample)) * 16000)
            wf.writeframes(struct.pack("<h", val))

async def build_all():
    full_text = "\n".join([c["text"].strip() for c in CHAPTERS])
    comm = edge_tts.Communicate(full_text, "hi-IN-MadhurNeural", rate="+2%", pitch="-2Hz")
    timings = []
    with open("my-video/public/voice.mp3", "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] in ("WordBoundary", "SentenceBoundary"):
                words = chunk["text"].split()
                s = chunk["offset"] / 1e7
                d = chunk["duration"] / 1e7
                step = d / max(1, len(words))
                for idx, w in enumerate(words):
                    timings.append({
                        "w": w,
                        "s": round(s + idx * step, 3),
                        "e": round(s + (idx + 1) * step, 3)
                    })

    total_dur = math.ceil(timings[-1]["e"] + 3) if timings else 300
    generate_cinema_soundtrack(total_dur)

    meta = {
        "durationInSeconds": total_dur,
        "chapters": CHAPTERS,
        "timings": timings
    }
    with open("my-video/public/studio_data.json", "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False)

if __name__ == "__main__":
    asyncio.run(build_all())
