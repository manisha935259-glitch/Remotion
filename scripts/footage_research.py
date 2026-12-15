#!/usr/bin/env python3
"""Temporary footage research; download to runner scratch, export stills/metadata only.
No clip audio is played or exported, no video edited/rendered, no repository writes.
"""
import base64, html, io, json, math, re, shutil, subprocess, tempfile, urllib.parse, urllib.request
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont

OUT=Path('research-output'); OUT.mkdir(exist_ok=True)
SVS='https://svs.gsfc.nasa.gov/vis/a010000/a015100/a015120/'
items=[]
for i in range(1,6):
 items.append({'id':f'beauty-{i}', 'title':f'Voyager Beauty Shot {i}', 'url':SVS+f'15120_VoyagerBeauty_S0{i}_1080.mp4','page':'https://svs.gsfc.nasa.gov/15120/','credit':'NASA/Jonathan North','type':'animation','beat':'1, 4, 11–15'})
for id,file,title in [('lightday-1','15120_VoyagerLightDay_01_Launch_from_Earth_clean_1080.mp4','Light-day launch from Earth'),('lightday-2','15120_VoyagerLightDay_02_Orbit_Exit_1080.mp4','Light-day orbit exit'),('lightday-3','15120_VoyagerLightDay_03_Earth_to_Moon_to_Neptune_clean_1080.mp4','Light-day scale')]:
 items.append({'id':id,'title':title,'url':SVS+file,'page':'https://svs.gsfc.nasa.gov/15120/','credit':'NASA/Krystofer Kim','type':'animation','beat':'2, 13'})
items += [
 {'id':'launch','title':'Voyager 1 Launches','page':'https://www.jpl.nasa.gov/videos/voyager-1-launches/','credit':'NASA/JPL-Caltech (verify page/file)','type':'archival launch video; JPL identifies Voyager 1','beat':'3','discover':True},
 {'id':'film-1977','title':'Voyagers’ Mission to the Outer Solar System (1977 Vintage Video)','page':'https://www.jpl.nasa.gov/videos/voyagers-mission-to-the-outer-solar-system-1977-vintage-video/','credit':'NASA/JPL-Caltech','type':'mixed archival footage and animation','beat':'2–4, 10','discover':True},
 {'id':'jupiter','title':'Voyager 1 Jupiter Cloud Sequence','url':'https://svs.gsfc.nasa.gov/vis/a000000/a003600/a003611/voyager1_1620x810.mp4','page':'https://svs.gsfc.nasa.gov/3611/','credit':'NASA/Goddard Space Flight Center Scientific Visualization Studio','type':'animation interpolated from Voyager 1 photographs','beat':'5'},
 {'id':'saturn','title':'Saturn magnetosphere during Voyager 1 flyby','url':'https://svs.gsfc.nasa.gov/vis/a000000/a004100/a004143/Saturn_SaturnFlybyV1_Dayside.HD1080i_p30.webm','page':'https://svs.gsfc.nasa.gov/4143/','credit':'NASA Scientific Visualization Studio','type':'scientific visualization / animation','beat':'6–7'},
 {'id':'trajectory','title':'Voyager 1 trajectory','url':'https://svs.gsfc.nasa.gov/vis/a000000/a004100/a004139/Voyager.ChaseV1.HD1080i_p30.webm','page':'https://svs.gsfc.nasa.gov/4139/','credit':'NASA Scientific Visualization Studio','type':'scientific visualization / animation','beat':'3, 7–9, 13–14'},
 {'id':'pale-blue-dot-context','title':'Pale Blue Dot page — solar system pullout','url':'https://svs.gsfc.nasa.gov/vis/a010000/a013500/a013544/voyager_location_pull_out_from_solar_system_IPAD_high.webm','page':'https://svs.gsfc.nasa.gov/13544/','credit':'NASA Scientific Visualization Studio; NASA/JPL-Caltech','type':'animation of solar-system location; Pale Blue Dot itself is a photograph','beat':'8–9'},
 {'id':'team-2024','title':'Voyager 1 Team Reacts to Receiving Engineering Data From Spacecraft','page':'https://images.nasa.gov/details/JPL-20240425-VOYAGEf-0001-Voyager%201%20Team%20Reacts%20to%20Receiving%20Engineering%20Data%20From%20Spacecraft','credit':'NASA/JPL-Caltech','type':'real April 20, 2024 team footage','beat':'10–11','nasa_id':'JPL-20240425-VOYAGEf-0001-Voyager 1 Team Reacts to Receiving Engineering Data From Spacecraft'}]
allowed=('nasa.gov','jpl.nasa.gov','d2pn8kiwq2w21t.cloudfront.net')
def trusted(url):
 p=urllib.parse.urlparse(url); h=(p.hostname or '').lower()
 return p.scheme=='https' and any(h==x or h.endswith('.'+x) for x in allowed)
def openurl(url):
 if not trusted(url): raise ValueError('non-NASA/JPL asset host not followed')
 return urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'NASA-clip-research/1.0'}),timeout=90)
def readtext(url):
 with openurl(url) as r:return r.read(8_000_000).decode('utf-8','replace')
def nasa_files(nid):
 url='https://images-api.nasa.gov/asset/'+urllib.parse.quote(nid,safe='')
 data=json.loads(readtext(url)); return [x['href'].replace('http://','https://',1).replace(' ','%20') for x in data.get('collection',{}).get('items',[]) if 'href' in x]
def choose(files):
 vids=[x for x in files if trusted(x) and re.search(r'\.(mp4|webm)(?:\?|$)',x,re.I)]
 return sorted(vids,key=lambda x:(not ('~medium.mp4' in x.lower()),not ('~large.mp4' in x.lower()),not ('~orig.mp4' in x.lower()),len(x)))[0] if vids else None
def discover(it):
 if it.get('nasa_id'): return choose(nasa_files(it['nasa_id']))
 # JPL page may expose a directly hosted MP4; do not use YouTube or unrelated matches.
 page=html.unescape(readtext(it['page'])).replace('\\/','/')
 urls=re.findall(r'https?://[^\s\"\'<>\\]+?\.(?:mp4|webm)(?:\?[^\s\"\'<>\\]*)?',page,re.I)
 urls=[u.replace('http://','https://',1) for u in urls if trusted(u.replace('http://','https://',1))]
 if urls:return urls[0]
 # Query NASA's video library by title, accept only exact normalized title.
 q=urllib.parse.quote(it['title'])
 data=json.loads(readtext('https://images-api.nasa.gov/search?q='+q+'&media_type=video&page_size=100'))
 norm=lambda s:re.sub(r'[^a-z0-9]+','',s.lower())
 for x in data.get('collection',{}).get('items',[]):
  for d in x.get('data',[]):
   if norm(d.get('title',''))==norm(it['title']):
    found=choose(nasa_files(d['nasa_id']))
    if found:return found
 return None
font=ImageFont.load_default()
def emit(label,im):
 b=io.BytesIO();im.save(b,'JPEG',quality=22);s=base64.b64encode(b.getvalue()).decode()
 with open(OUT/(label+'.ann'),'w') as f:
  for i in range(0,len(s),3000): f.write(f'::notice title={label}-{i//3000:02}::{s[i:i+3000]}\n')
results=[]
with tempfile.TemporaryDirectory() as temp:
 root=Path(temp)
 for it in items:
  result={**it,'status':'failed','audio_exported':False};results.append(result)
  try:
   url=it.get('url') or discover(it)
   if not url:raise RuntimeError('No direct downloadable NASA/JPL file found; page may embed a third-party player')
   dest=root/(it['id']+'.video')
   with openurl(url) as resp,open(dest,'wb') as f:shutil.copyfileobj(resp,f)
   if dest.stat().st_size<5000: raise RuntimeError('File too small to be valid video')
   probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration:stream=codec_type,width,height','-of','json',str(dest)]))
   v=next(x for x in probe['streams'] if x['codec_type']=='video');duration=float(probe['format']['duration'])
   result.update({'download_url':url,'width':v['width'],'height':v['height'],'duration':duration,'audio_stream_present':any(x['codec_type']=='audio' for x in probe['streams'])})
   frames=root/it['id'];frames.mkdir()
   # Decode exact requested instants. No audio stream is mapped or exported.
   for seconds in range(0,math.ceil(duration),5):
    p=frames/f'{seconds:05}.jpg'
    r=subprocess.run(['ffmpeg','-v','error','-ss',str(seconds),'-i',str(dest),'-frames:v','1','-an','-vf','scale=320:-2',str(p)],capture_output=True,text=True)
    if r.returncode or not p.exists(): result.setdefault('frame_failures',[]).append(seconds)
   fs=sorted(frames.glob('*.jpg'))
   if not fs:raise RuntimeError('No video frames decoded')
   for page in range(math.ceil(len(fs)/48)):
    subset=fs[page*48:(page+1)*48];tilew,tileh=320,205; sheet=Image.new('RGB',(tilew*4,math.ceil(len(subset)/4)*tileh),'#111b28');d=ImageDraw.Draw(sheet)
    for n,p in enumerate(subset):
     im=Image.open(p).convert('RGB');im.thumbnail((320,180));x=n%4*tilew;y=n//4*tileh;sheet.paste(im,(x,y));d.text((x+5,y+182),f'{int(p.stem)} s',font=font,fill='white')
    sheet.save(OUT/f'{it["id"]}-sheet-{page+1:02}.jpg',quality=84)
   # Annotation preview spans the whole clip, up to 20 representative 5-second samples.
   picked=[fs[round(i*(len(fs)-1)/min(19,len(fs)-1))] for i in range(min(20,len(fs)))] if len(fs)>1 else fs
   thumb=Image.new('RGB',(400,math.ceil(len(picked)/4)*70),'#111b28');td=ImageDraw.Draw(thumb)
   for n,p in enumerate(picked):
    im=Image.open(p).convert('RGB');im.thumbnail((100,56));x=n%4*100;y=n//4*70;thumb.paste(im,(x,y));td.text((x+1,y+56),f'{int(p.stem)}s',fill='white',font=font)
   emit('PREVIEW-'+it['id'],thumb)
   result.update({'status':'ok','sampled_frames':len(fs),'sheets':math.ceil(len(fs)/48)})
  except Exception as e:result['error']=f'{type(e).__name__}: {str(e)[:240]}'
  print('::notice title=RESULT-'+it['id']+'::'+json.dumps({k:result.get(k) for k in ('status','width','height','duration','sampled_frames','audio_stream_present','error')},ensure_ascii=True))
  if (OUT/('PREVIEW-'+it['id']+'.ann')).exists(): print((OUT/('PREVIEW-'+it['id']+'.ann')).read_text(),end='')
  if 'dest' in locals():dest.unlink(missing_ok=True)
json.dump(results,open(OUT/'manifest.json','w'),indent=2,ensure_ascii=False)
with open(OUT/'README.md','w') as f:
 f.write('# Footage research\n\nVideo sources are not included. All outputs are silent stills. Timestamps are seconds from source start at five-second intervals. Preview files are annotations only. Source music and third-party rights remain NOT VERIFIED unless documented.\n\n')
 for r in results:f.write(f"- {r['id']}: {r['status']} — {r['page']} — {r.get('width','?')}x{r.get('height','?')} — {r.get('duration','?')} s — {r.get('error','')}\n")
