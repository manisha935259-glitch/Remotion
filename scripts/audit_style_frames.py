from PIL import Image,ImageDraw,ImageStat
import glob,base64,io
files=sorted(glob.glob('out/frames/*.jpg'))
assert len(files)==30, f'expected 30 frame samples, got {len(files)}'
sheet=Image.new('RGB',(960,((len(files)+3)//4)*155),'#111c2b'); d=ImageDraw.Draw(sheet)
for n,p in enumerate(files):
 im=Image.open(p).convert('RGB')
 assert im.size==(960,540),f'wrong dimensions: {p}'
 assert max(ImageStat.Stat(im).stddev)>8, f'blank frame: {p}'
 im.thumbnail((240,135)); x=(n%4)*240; y=(n//4)*155; sheet.paste(im,(x,y)); d.text((x+3,y+136),f'{n}s',fill='white')
sheet.save('out/contact-sheet.jpg',quality=85)
# Export bounded annotation chunks so inspection works even without artifact access.
def emit(label, image, quality):
 out=io.BytesIO(); image.save(out,format='JPEG',quality=quality)
 data=base64.b64encode(out.getvalue()).decode()
 with open(f'out/{label}.annotations','w') as f:
  for j in range(0,len(data),3000):
   f.write(f'::notice title={label}-{j//3000:02}::{data[j:j+3000]}\n')
for start in range(0,30,5):
 strip=Image.new('RGB',(140*5,79))
 for k,p in enumerate(files[start:start+5]):
  im=Image.open(p).convert('RGB'); im.thumbnail((140,79)); strip.paste(im,(k*140,0))
 emit(f'FRAMES-{start:02}',strip,25)
for n in (1,5,9,13,17,21,25,29):
 im=Image.open(files[n]).convert('RGB'); im.thumbnail((480,270))
 emit(f'DETAIL-{n:02}',im,35)
