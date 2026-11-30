"""Verify all output RGBA pixels against their original, transparent sheets."""
from pathlib import Path
from PIL import Image, ImageChops
import json

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/game'
catalog=json.loads((OUT/'catalog.json').read_text(encoding='utf-8'))
count=0;dark_preserved=0
for a in catalog['characters']:
    src=Image.open(ROOT/a['sourceFile'].lstrip('/')).convert('RGBA')
    strip=Image.open(OUT/(a['slug']+'.png')).convert('RGBA')
    grid=a['sourceGrid'];x,y,w,h,n=[grid[k] for k in ['x','y','cellWidth','cellHeight','frames']]
    assert strip.size==(a['width']*n,a['height']),a['slug']
    for f in range(n):
        original=src.crop((x+f*w+1,y+1,x+(f+1)*w,y+h))
        expected=original.crop(tuple(a['trim']))
        actual=strip.crop((f*a['width'],0,(f+1)*a['width'],a['height']))
        # Test each channel: RGBA.getbbox alone misses RGB changes at alpha=0.
        delta=ImageChops.difference(expected,actual)
        assert all(ch.getbbox() is None for ch in delta.split()),(a['slug'],f,'RGBA pixels changed')
        assert original.getchannel('A').histogram()[1:]==expected.getchannel('A').histogram()[1:],(a['slug'],f,'visible pixels cropped')
        assert actual.getbbox(),(a['slug'],f,'empty frame')
        # A wrong pitch leaves the opaque sheet grid crossing later frames.
        pixels=actual.load()
        for color in [(0,255,0,255),(0,255,33,255),(91,39,185,255),(62,13,85,255),(104,95,185,255)]:
            for yy in range(actual.height):
                assert sum(pixels[xx,yy]==color for xx in range(actual.width))<max(8,actual.width*.8),(a['slug'],f,'horizontal grid remains')
            for xx in range(actual.width):
                assert sum(pixels[xx,yy]==color for yy in range(actual.height))<max(8,actual.height*.8),(a['slug'],f,'vertical grid remains')
        if a['slug']=='orca':
            dark=sum(1 for r,g,b,alpha in actual.getdata() if alpha>220 and max(r,g,b)<26)
            assert dark>1000,('Orca dark body missing',f,dark)
            dark_preserved+=dark
        count+=1
report={'characters':len(catalog['characters']),'framesChecked':count,'rgbaExactMatch':True,'visiblePixelsLost':0,'orcaDarkPixelsPreserved':dark_preserved,'gridLinesRemaining':0}
(OUT/'audit'/'report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report,indent=2))
