"""Fetch pinned NASA originals and create a manual record-disc alpha cutout."""
from pathlib import Path
import urllib.request, shutil
from PIL import Image, ImageDraw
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
shutil.copyfile('assets/voyager.glb',p/'voyager.glb')
