"""Create a phone-viewable media audit sheet from media-only preparation."""
import json
import math
import os
import subprocess
from PIL import Image, ImageDraw, ImageFont

os.makedirs('preflight', exist_ok=True)
with open('preflight/media.json', encoding='utf-8') as f:
    data = json.load(f)
items = data['media']
cols, cw, ch = 3, 480, 330
rows = max(1, math.ceil((len(items) + len(data['failures'])) / cols))
sheet = Image.new('RGB', (cols*cw, rows*ch), '#101827')
draw = ImageDraw.Draw(sheet)
font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 19)
for i, item in enumerate(items):
    x, y = i % cols * cw, i // cols * ch
    path = item['path']
    try:
        if path.lower().endswith(('.mp4', '.mov')):
            thumb = f'preflight/frame-{i}.jpg'
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', path, '-frames:v', '1', thumb], check=True)
            path = thumb
        with Image.open(path) as img:
            img.thumbnail((cw-20, 230))
            sheet.paste(img.convert('RGB'), (x+(cw-img.width)//2, y+5))
    except Exception:
        draw.text((x+10,y+75), 'THUMBNAIL FAILED', fill='red', font=font)
    draw.text((x+10,y+238), f"Beat {item['beat']} | {item['shot']} | {item.get('width','?')} px", fill='white', font=font)
    ident = f"{item.get('source','?')}: {item.get('id','?')}"
    for k in range(0,min(len(ident),90),42):
        draw.text((x+10,y+263+(k//42)*23), ident[k:k+42], fill='#ffd400', font=font)
for j, failure in enumerate(data['failures'], start=len(items)):
    x,y=j%cols*cw,j//cols*ch
    draw.text((x+10,y+15), 'MEDIA FAILED',fill='red',font=font)
    for k in range(0,min(len(failure),400),39):
        draw.text((x+10,y+50+(k//39)*23),failure[k:k+39],fill='white',font=font)
sheet.save('preflight/contact-sheet.jpg', quality=88)
