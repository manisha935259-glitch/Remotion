from PIL import Image, ImageDraw, ImageStat
from pathlib import Path
import io,base64
p=Path('out/stills'); files=[p/f'shot-{i:02}.png' for i in range(1,10)]
sheet=Image.new('RGB',(3840,2160))
for i,path in enumerate(files):
 im=Image.open(path).convert('RGB'); assert im.size==(1280,720), (path,im.size)
 assert max(ImageStat.Stat(im).stddev)>5, f'blank: {path}'
 sheet.paste(im,((i%3)*1280,(i//3)*720))
 small=im.resize((480,270)); buf=io.BytesIO();small.save(buf,format='JPEG',quality=25)
 raw=base64.b64encode(buf.getvalue()).decode()
 with open(p/f'inspect-{i+1:02}.txt','w') as f:
  for k in range(0,len(raw),3000):f.write(f'::notice title=STILL-{i+1:02}-{k//3000:02}::{raw[k:k+3000]}\n')
sheet.save('out/contact-sheet.jpg',quality=90)
