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
# Tiny per-second previews exposed as annotations for visual inspection when artifact download is unavailable.
for start in range(0,30,5):
 strip=Image.new('RGB',(140*5,79))
 for k,p in enumerate(files[start:start+5]):
  im=Image.open(p).convert('RGB'); im.thumbnail((140,79)); strip.paste(im,(k*140,0))
 out=io.BytesIO(); strip.save(out,format='JPEG',quality=22)
 print(f'::notice title=FRAMES-{start:02}::{base64.b64encode(out.getvalue()).decode()}')
