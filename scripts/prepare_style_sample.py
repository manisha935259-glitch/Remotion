"""Prepare only the first 30 seconds: locked speech, NASA images and original CC0 SFX."""
import asyncio, json, math, os, struct, subprocess, urllib.request, wave
from pathlib import Path
import edge_tts

root=Path('public/style'); root.mkdir(parents=True,exist_ok=True)
beats=json.load(open('script.json',encoding='utf8'))
# Phrase boundaries only: concatenation is checked against each locked beat.
parts=[
(["सोचिए ज़रा।", "एक चिट्ठी।", "जो हमने अँधेरे में फेंक दी थी।", "इस उम्मीद में, कि शायद कभी, कहीं, कोई उसे पढ़ेगा।", "उसे गए, उनचास साल हो चुके हैं।"],
 ["Sochiye zara.", "Ek chitthi.", "Jo humne andhere mein phenk di thi.", "Is ummeed mein, ki shayad kabhi, kahin, koi use padhega.", "Use gaye, unchaas saal ho chuke hain."]),
(["और आज भी, वो चिट्ठी, हमें जवाब भेज रही है।", "आज, उसका हर संदेश हम तक पहुँचने में, पूरा एक दिन लगता है।", "उसका नाम है, वॉयजर वन।"],
 ["Aur aaj bhi, wo chitthi, humein jawab bhej rahi hai.", "Aaj, uska har sandesh hum tak pahunchne mein, poora ek din lagta hai.", "Uska naam hai, Voyager One."]),
(["पाँच सितंबर, उन्नीस सौ सतहत्तर।", "फ्लोरिडा की सुबह।", "एक रॉकेट उठा, और उसके अंदर था एक छोटा सा यान।", "उसे बनाने वाले इंजीनियर, तब जवान थे।", "उन्होंने सोचा था, बस कुछ ही साल।", "बृहस्पति, शनि, और बस।", "किसी ने नहीं सोचा था, कि ये यान, उनसे भी लंबा सफ़र तय करेगा।"],
 ["Paanch september, unnees sau sattahattar.", "Florida ki subah.", "Ek rocket utha, aur uske andar tha ek chhota sa yaan.", "Use banane wale engineer, tab jawan the.", "Unhone socha tha, bas kuch hi saal.", "Brihaspati, shani, aur bas.", "Kisi ne nahi socha tha, ki ye yaan, unse bhi lamba safar tay karega."])]
for i,(spoken,caps) in enumerate(parts):
    assert ' '.join(spoken)==beats[i]['tts'], f'locked narration mismatch at {i}'
    assert ' '.join(caps)==beats[i]['cap'], f'locked captions mismatch at {i}'
async def voice():
    entries=[]; start=0
    for texts,caps in parts:
        for text,cap in zip(texts,caps):
            if start>=30: break
            p=root/f'voice{len(entries)}.mp3'
            await edge_tts.Communicate(text, 'hi-IN-SwaraNeural').save(str(p))
            dur=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',str(p)]))
            entries.append({'start':start,'end':start+dur,'caption':cap,'file':p.name}); start+=dur
    json.dump(entries,open(root/'timings.json','w'),ensure_ascii=False,indent=2)
asyncio.run(voice())
# Pinned NASA original renditions; no stock, invented objects, or library modifications.
for name,url in {
 'record.jpg':'https://images-assets.nasa.gov/image/PIA21741/PIA21741~orig.jpg',
 'stars.jpg':'https://images-assets.nasa.gov/image/PIA20468/PIA20468~orig.jpg',
 'voyager.jpg':'https://images-assets.nasa.gov/image/101-KSC-77P-229/101-KSC-77P-229~orig.jpg',
 'launch.jpg':'https://images-assets.nasa.gov/image/PIA21746/PIA21746~orig.jpg',
 'earth.jpg':'https://images-assets.nasa.gov/image/as17-148-22727/as17-148-22727~medium.jpg',
}.items():
    req=urllib.request.Request(url,headers={'User-Agent':'style-sample/1.0'})
    with urllib.request.urlopen(req,timeout=90) as r, open(root/name,'wb') as f: f.write(r.read())
# Original synthesized swoosh/pulse/tick, CC0: deterministic mathematical waveforms, no third-party samples.
for kind in ('paper','sweep','pulse','tick'):
    rate=44100; length=.32 if kind!='tick' else .12
    with wave.open(str(root/(kind+'.wav')),'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
        x=9321; frames=[]
        for i in range(int(rate*length)):
            t=i/rate; env=math.sin(math.pi*t/length)**2
            x=(1103515245*x+12345)&0x7fffffff; noise=x/1073741824-1
            if kind=='paper': v=noise*.10*env
            elif kind=='sweep': v=(noise*.06+math.sin(2*math.pi*(280*t+420*t*t))*.07)*env
            elif kind=='pulse': v=math.sin(2*math.pi*650*t)*math.exp(-t*17)*.12
            else: v=(noise*.09+math.sin(2*math.pi*1200*t)*.05)*math.exp(-t*45)
            frames.append(struct.pack('<h',int(max(-1,min(1,v))*32767)))
        w.writeframes(b''.join(frames))
