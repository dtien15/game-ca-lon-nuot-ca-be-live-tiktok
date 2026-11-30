"""Prepare game-only copies. Preserve all original sprite sheets and credits."""
from PIL import Image, ImageDraw
from pathlib import Path
import json
import hashlib

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'assets/feeding-frenzy'
OUT = ROOT / 'assets/game'
OUT.mkdir(parents=True, exist_ok=True)
# x, y, cell width, cell height, frames. Swim rows, excluding sheet labels.
SPECS = {
 'angelfish': (0,212,126,106,15),
 'anglerfish': (0,362,201,181,15),
 'barracuda': (0,121,271,121,14),
 'jellyfish': (0,0,76,201,15),
 'john-dory': (100,181,181,181,15),
 'lionfish': (100,322,181,161,14),
 'marlin': (107,176,251,176,15),
 'mermaid': (0,0,301,101,10),
 'minnow': (0,0,66,49,15),
 'orca': (100,242,241,121,15),
 'oyster': (0,0,101,101,5),
 'parrotfish': (97,146,201,146,14),
 'pufferfish': (122,413,191,121,15),
 'shark': (100,141,376,141,14),
 'surgeonfish': (86,106,171,106,14),
 'tuna': (100,121,241,121,15),
 'anglerfish-feeding-frenzy-2': (130,500,227,250,13),
 'humphead-wrasse': (111,292,277,146,14),
}
NAMES = ['Cá thiên thần','Cá cần câu','Cá nhồng','Sứa vàng','Cá mặt quỷ','Cá sư tử','Cá kiếm','Nàng tiên cá','Cá nhỏ','Cá voi sát thủ','Sò ngọc trai','Cá vẹt','Cá nóc','Cá mập','Cá đuôi gai','Cá ngừ','Cá cần câu II','Cá bàng chài']

def extract_frames(src, spec):
    """Crop inside the original cell borders without modifying any RGBA pixel."""
    x,y,w,h,n=spec
    if src.mode != 'RGBA':
        raise ValueError('Expected an original RGBA sprite sheet')
    if x+w*n > src.width or y+h > src.height:
        raise ValueError(f'Frame grid exceeds source dimensions: {spec}')
    return [src.crop((x+i*w+1,y+1,x+(i+1)*w,y+h)) for i in range(n)]


catalog=[]
for idx,(slug,(x,y,w,h,n)) in enumerate(SPECS.items()):
    src=Image.open(BASE/'characters'/f'{slug}.png')
    frames=extract_frames(src,(x,y,w,h,n))
    bounds=[f.getbbox() for f in frames if f.getbbox()]
    box=(min(b[0] for b in bounds),min(b[1] for b in bounds),max(b[2] for b in bounds),max(b[3] for b in bounds))
    fw,fh=box[2]-box[0],box[3]-box[1]
    # Fixed cell for all animation frames prevents size jitter.
    tw,th=fw,fh
    strip=Image.new('RGBA',(tw*n,th))
    for i,f in enumerate(frames): strip.paste(f.crop(box),(tw*i,0))
    strip.save(OUT/f'{slug}.png')
    frames[0].crop(box).save(OUT/f'portrait-{slug}.png')
    version=hashlib.sha256(strip.tobytes()).hexdigest()[:12]
    catalog.append(dict(id=idx,slug=slug,name=NAMES[idx],original=slug,file=f'/assets/game/{slug}.png?v={version}',portrait=f'/assets/game/portrait-{slug}.png?v={version}',width=tw,height=th,frames=n,sourceFile=f'/assets/feeding-frenzy/characters/{slug}.png',sourceGrid=dict(x=x,y=y,cellWidth=w,cellHeight=h,frames=n),trim=list(box)))

backgrounds=[]
for slug,w,h in [('big-ridge',1280,960),('deep-sea',800,600),('lost-city',800,600),('pottery-cave',800,600),('star-fish',800,600),('sunken-treasure',800,600)]:
    Image.open(BASE/'backgrounds'/f'{slug}.png').crop((0,0,w,h)).convert('RGB').save(OUT/f'bg-{slug}.jpg',quality=92)
    backgrounds.append(dict(slug=slug,file=f'/assets/game/bg-{slug}.jpg'))
(OUT/'catalog.json').write_text(json.dumps(dict(characters=catalog,backgrounds=backgrounds),ensure_ascii=False,indent=2),encoding='utf-8')
preview=Image.new('RGB',(900,((len(catalog)+3)//4)*150),(12,35,48)); d=ImageDraw.Draw(preview)
for i,a in enumerate(catalog):
    im=Image.open(OUT/f"{a['slug']}.png").crop((0,0,a['width'],a['height'])); im.thumbnail((190,105))
    x=(i%4)*225;y=(i//4)*150;preview.paste(im,(x+15,y+8),im);d.text((x+12,y+120),a['slug'],fill='white')
preview.save(OUT/'preview.jpg')
print(f'Prepared {len(catalog)} characters and {len(backgrounds)} backgrounds')

# A readable atlas of EVERY frame, on a light ocean background. Never validate
# only frame zero: a wrong cell pitch accumulates errors toward the strip end.
audit=OUT/'audit'
audit.mkdir(exist_ok=True)
for page in range(3):
    atlas=Image.new('RGB',(1800,960),(25,67,83))
    draw=ImageDraw.Draw(atlas)
    for row,a in enumerate(catalog[page*6:page*6+6]):
        sheet=Image.open(OUT/f"{a['slug']}.png")
        draw.text((10,row*160+3),f"{a['id']+1}. {a['slug']} - {a['frames']} frames",fill='white')
        for frame in range(a['frames']):
            cell=sheet.crop((frame*a['width'],0,(frame+1)*a['width'],a['height']))
            cell.thumbnail((110,110))
            x=frame*120;y=row*160+25
            atlas.paste(cell,(x+(115-cell.width)//2,y+(110-cell.height)//2),cell)
            draw.text((x+5,y+113),str(frame+1),fill=(156,210,215))
    atlas.save(audit/f'all-frames-{page+1}.png')
