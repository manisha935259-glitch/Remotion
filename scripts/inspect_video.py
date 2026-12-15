from PIL import Image,ImageDraw,ImageStat
from pathlib import Path
import glob,io,base64,subprocess
files=sorted(glob.glob('out/frames/*.jpg'));assert len(files)==30, f'Expected 30 1s samples, got {len(files)}'
sheet=Image.new('RGB',(960,8*155),'#0b121b');d=ImageDraw.Draw(sheet)
for i,p in enumerate(files):
 im=Image.open(p).convert('RGB');assert im.size==(960,540);assert max(ImageStat.Stat(im).stddev)>7, f'Blank sample: {p}'
 im.thumbnail((240,135));x=i%4*240;y=i//4*155;sheet.paste(im,(x,y));d.text((x+4,y+136),f'{i}s',fill='white')
sheet.save('out/frames-contact-sheet.jpg',quality=85)
def emit(label,im):
 b=io.BytesIO();im.save(b,format='JPEG',quality=25);raw=base64.b64encode(b.getvalue()).decode()
 with open(f'out/{label}.txt','w') as f:
  for i in range(0,len(raw),3000):f.write(f'::notice title={label}-{i//3000:02}::{raw[i:i+3000]}\n')
for start in range(0,30,5):
 strip=Image.new('RGB',(700,79))
 for i,p in enumerate(files[start:start+5]):
  im=Image.open(p).convert('RGB');im.thumbnail((140,79));strip.paste(im,(140*i,0))
 emit(f'FRAMES-{start:02}',strip)
for i in (1,5,10,15,22,29):
 im=Image.open(files[i]).convert('RGB');im.thumbnail((480,270));emit(f'DETAIL-{i:02}',im)
duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1','out/voyager-30s.mp4']))
assert abs(duration-30)<.08, f'wrong duration: {duration}'
