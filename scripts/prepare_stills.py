"""Fetch pinned NASA originals and create a manual record-disc alpha cutout."""
from pathlib import Path
import urllib.request, shutil
from PIL import Image, ImageDraw, ImageFilter
import random
p=Path('public/stills');p.mkdir(parents=True,exist_ok=True)
items={'composite':'PIA14113','launch':'PIA21747','hands':'PIA21741','dish':'PIA24163','earth':'as17-148-22727','stars':'PIA20468'}
for name,id in items.items():
 url=f'https://images-assets.nasa.gov/image/{id}/{id}~orig.jpg'
 req=urllib.request.Request(url,headers={'User-Agent':'Voyager storyboard preview/1.0'})
 with urllib.request.urlopen(req,timeout=90) as resp,open(p/f'{name}.jpg','wb') as f:shutil.copyfileobj(resp,f)
 im=Image.open(p/f'{name}.jpg');print(name, im.size)
# The disc occupies the left portion of NASA PIA14113. Ellipse is a hand-created alpha mask,
# not an assertion that an AI background-removal model has segmented the photograph.
im=Image.open(p/'composite.jpg').convert('RGBA'); w,h=im.size
# Crop the left disc without its right-hand cover / spacecraft inset.
box=(round(w*.192),round(h*.152),round(w*.529),round(h*.751)); disc=im.crop(box); mask=Image.new('L',disc.size);d=ImageDraw.Draw(mask)
d.ellipse((0,0,disc.width-1,disc.height-1),fill=255);disc.putalpha(mask);disc.save(p/'record.png')
req=urllib.request.Request('https://www.nasa.gov/wp-content/uploads/2024/10/9460968490-6983cc09d1-o.jpg',headers={'User-Agent':'Voyager storyboard preview/1.0'})
with urllib.request.urlopen(req,timeout=90) as resp,open(p/'cover.jpg','wb') as f:shutil.copyfileobj(resp,f)
# Hand-traced alpha matte of the visible rocket body in PIA21747; kept at source dimensions.
rocket=Image.open(p/'launch.jpg').convert('RGBA'); rw,rh=rocket.size
outline=[(.499,.070),(.486,.078),(.473,.112),(.473,.228),(.478,.234),(.478,.276),(.468,.278),(.460,.294),(.452,.294),(.452,.401),(.549,.401),(.549,.294),(.541,.294),(.533,.278),(.524,.276),(.524,.234),(.529,.228),(.529,.112),(.516,.078)]
alpha=Image.new('L',(rw,rh));ImageDraw.Draw(alpha).polygon([(round(x*rw),round(y*rh)) for x,y in outline],fill=255);rocket.putalpha(alpha);rocket.save(p/'rocket-cutout.png')
# Separate the Apollo Earth from the dark photographic background with a feathered luminance matte.
earth=Image.open(p/'earth.jpg').convert('RGBA'); earth.thumbnail((1200,1200))
luma=earth.convert('L'); matte=luma.point(lambda v: 0 if v<13 else min(255,(v-13)*12)).filter(ImageFilter.GaussianBlur(1))
earth.putalpha(matte); bbox=matte.getbbox(); earth=earth.crop(bbox); earth.save(p/'earth-cutout.png')
# Procedural, irregular monochrome film grain: not the library's repeating dot-grid overlay.
rng=random.Random(1977); grain=Image.new('RGBA',(384,384));grain.putdata([(255,255,255,rng.randrange(7,32)) if rng.random()<.5 else (0,0,0,rng.randrange(7,32)) for _ in range(384*384)]);grain.save(p/'grain.png')
shutil.copyfile('assets/voyager.glb',p/'voyager.glb')
