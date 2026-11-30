"""Cut animation rows, effects, items, props and audio used by the game.

Outputs go to assets/game/{anim,fx,items,props,ui,boss,audio} and assets/game/extra.json.
Originals are never modified. Sources outside this project (older game folders) are
optional: when missing, previously exported copies are kept.
"""
from pathlib import Path
from PIL import Image, ImageSequence, ImageDraw, ImageFilter
import json, shutil, subprocess, hashlib

ROOT = Path(__file__).resolve().parents[1]
PARENT = ROOT.parent
FF = ROOT / 'assets/feeding-frenzy'
OUT = ROOT / 'assets/game'
V1 = PARENT / 'game-ca-lon-nuot-ca-be'
BAR = PARENT / 'tiktok-live-bar'
for d in ['anim', 'fx', 'items', 'props', 'ui', 'boss', 'audio']:
    (OUT / d).mkdir(parents=True, exist_ok=True)

catalog = json.loads((OUT / 'catalog.json').read_text(encoding='utf-8'))
extra = {'anims': {}, 'fx': {}, 'items': {}, 'props': {}, 'ui': {}, 'boss': {}, 'audio': {}}


def url(path):
    digest = hashlib.sha256(path.read_bytes()).hexdigest()[:10]
    return '/' + path.relative_to(ROOT).as_posix() + '?v=' + digest


def union(boxes):
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))


def strip(frames, name, folder):
    """Same-size frames -> horizontal strip trimmed to their common bounds."""
    box = union([f.getbbox() for f in frames if f.getbbox()])
    w, h = box[2] - box[0], box[3] - box[1]
    out = Image.new('RGBA', (w * len(frames), h))
    for i, f in enumerate(frames):
        out.paste(f.crop(box), (i * w, 0))
    path = OUT / folder / f'{name}.png'
    out.save(path)
    return {'file': url(path), 'width': w, 'height': h, 'frames': len(frames)}, box


# ---- eat / turn animation rows: slug -> {name: (row y, row height, frame count)}
ANIMS = {
    'angelfish': {'eat': (0, 106, 6), 'turn': (318, 106, 5)},
    'anglerfish': {'eat': (0, 181, 6), 'turn': (543, 181, 5)},
    'barracuda': {'eat': (0, 121, 6), 'turn': (242, 121, 5)},
    'john-dory': {'eat': (0, 181, 6), 'turn': (362, 181, 5)},
    'lionfish': {'eat': (0, 161, 6), 'turn': (483, 161, 5)},
    'marlin': {'eat': (0, 176, 5), 'turn': (352, 176, 5)},
    'minnow': {'turn': (49, 49, 3)},
    'orca': {'eat': (0, 121, 6), 'turn': (363, 121, 5)},
    'parrotfish': {'eat': (0, 146, 6), 'turn': (292, 146, 5)},
    'pufferfish': {'eat': (0, 121, 7), 'puff': (242, 171, 6), 'turn': (534, 121, 5)},
    'shark': {'eat': (0, 141, 6), 'turn': (282, 141, 5)},
    'surgeonfish': {'eat': (0, 106, 5), 'turn': (212, 106, 5)},
    'tuna': {'eat': (0, 121, 6), 'turn': (242, 121, 5)},
    'anglerfish-feeding-frenzy-2': {'eat': (0, 250, 7), 'turn': (750, 250, 7)},
    'humphead-wrasse': {'eat': (0, 146, 8), 'turn': (438, 146, 6)},
}
by_slug = {c['slug']: c for c in catalog['characters']}
for slug, rows in ANIMS.items():
    c = by_slug[slug]
    grid = c['sourceGrid']
    sheet = Image.open(FF / 'characters' / f'{slug}.png').convert('RGBA')
    tx, ty = c['trim'][0], c['trim'][1]
    for name, (y, h, n) in rows.items():
        x, w = grid['x'], grid['cellWidth']
        frames = [sheet.crop((x + i * w + 1, y + 1, x + (i + 1) * w, y + h)) for i in range(n)]
        meta, box = strip(frames, f'{slug}-{name}', 'anim')
        # Offset of this strip's centre from the swim strip's centre, in sprite pixels.
        meta['ox'] = (box[0] + box[2]) / 2 - (tx + c['width'] / 2)
        meta['oy'] = (box[1] + box[3]) / 2 - (ty + c['height'] / 2)
        # Taller puff cells share the baseline of the swim cell.
        if name == 'puff':
            meta['oy'] -= (h - grid['cellHeight']) / 2
        extra['anims'].setdefault(str(c['id']), {})[name] = meta

# ---- effect sprites
effects = Image.open(FF / 'miscellaneous/effects.png').convert('RGBA')


def cut(img, box, name, folder, group):
    im = img.crop(box)
    path = OUT / folder / f'{name}.png'
    im.save(path)
    extra[group][name] = {'file': url(path), 'width': im.width, 'height': im.height, 'frames': 1}


for i, name in enumerate(['chomp', 'crunch', 'gulp']):
    cut(effects, (2 + i * 171, 2, 172 + i * 171, 140), name, 'fx', 'fx')
for i, name in enumerate(['chomp-small', 'crunch-small', 'yum']):
    cut(effects, (517 + i * 114, 2, 630 + i * 114, 94), name, 'fx', 'fx')
for i, name in enumerate(['munch', 'gulp-mini', 'slurp']):
    cut(effects, (861 + i * 74, 2, 934 + i * 74, 62), name, 'fx', 'fx')
for i, name in enumerate(['sparkle-pink', 'sparkle-gold', 'sparkle-green', 'sparkle-amber']):
    cut(effects, (2, 166 + i * 34, 32, 197 + i * 34), name, 'fx', 'fx')
cut(effects, (2, 351, 68, 416), 'flare', 'fx', 'fx')
cut(effects, (2, 419, 496, 914), 'shock', 'fx', 'fx')
cut(effects, (2, 984, 34, 1016), 'bubble', 'fx', 'fx')
cut(effects, (2, 1019, 29, 1047), 'smoke-green', 'fx', 'fx')
cut(effects, (2, 1050, 168, 1216), 'starburst', 'fx', 'fx')
cut(effects, (2, 1219, 26, 1241), 'star', 'fx', 'fx')
stars = [effects.crop((2 + i * 101, 307, 102 + i * 101, 331)) for i in range(10)]
extra['fx']['stun'], _ = strip(stars, 'stun', 'fx')

# ---- mine + explosion
mine = Image.open(FF / 'miscellaneous/mine.png').convert('RGBA')
cut(mine, (151, 1, 219, 69), 'mine', 'items', 'items')
boom = [mine.crop((151 + i * 164, 70, 314 + i * 164, 213)) for i in range(5)]
extra['fx']['explosion'], _ = strip(boom, 'explosion', 'fx')
cut(mine, (151, 334, 283, 467), 'smoke', 'fx', 'fx')

# ---- bonus bubbles (opaque sheet -> circular mask)
bonus = Image.open(FF / 'miscellaneous/bonuses.png').convert('RGBA')


def bubble(box, name):
    im = bonus.crop(box)
    big = Image.new('L', (im.width * 4, im.height * 4), 0)
    ImageDraw.Draw(big).ellipse((4, 4, big.width - 5, big.height - 5), fill=255)
    im.putalpha(big.resize(im.size, Image.LANCZOS))
    path = OUT / 'items' / f'{name}.png'
    im.save(path)
    extra['items'][name] = {'file': url(path), 'width': im.width, 'height': im.height, 'frames': 1}


# Rows located on the sheet: 2x, fish, 1up(2 rows), fury, mystery, shield, speed, star, stun, time.
bubble((1, 1, 37, 37), 'double')
bubble((1, 197, 37, 233), 'mystery')
bubble((1, 276, 37, 312), 'speed')
bubble((1, 395, 37, 431), 'time')

# ---- main menu pieces
menu = Image.open(FF / 'miscellaneous/main-menu-interface.png').convert('RGBA')
cut(menu, (645, 1, 1202, 448), 'bamboo-frame', 'ui', 'ui')
path = OUT / 'bg-shipwreck.jpg'
menu.crop((0, 0, 640, 479)).convert('RGB').save(path, quality=93)
extra['ui']['shipwreck'] = {'file': url(path), 'width': 640, 'height': 479, 'frames': 1}

# ---- transparent foreground props beside each background
PROPS = {
    'big-ridge': [(1284, 0, 1684, 124), (1284, 128, 1458, 312), (1464, 128, 1654, 280), (1284, 314, 1460, 492)],
    'deep-sea': [(804, 0, 1210, 134), (804, 136, 1072, 236), (804, 240, 956, 374)],
    'lost-city': [(0, 602, 620, 756), (622, 602, 746, 738)],
    'pottery-cave': [(804, 0, 1078, 106), (804, 110, 1096, 208), (804, 460, 1016, 578), (1018, 460, 1132, 544)],
    'star-fish': [(0, 610, 436, 756), (596, 610, 800, 712)],
    'sunken-treasure': [(802, 0, 1192, 108), (802, 110, 938, 236), (940, 110, 1126, 228)],
    'shipwreck': [],
}
for slug, boxes in PROPS.items():
    extra['props'][slug] = []
    if not boxes:
        continue
    sheet = Image.open(FF / 'backgrounds' / f'{slug}.png').convert('RGBA')
    for i, box in enumerate(boxes):
        im = sheet.crop(box)
        # Some boxes keep a magenta separator line from the sheet.
        im.putdata([(0, 0, 0, 0) if r > 180 and g < 70 and b > 180 else (r, g, b, a) for r, g, b, a in im.getdata()])
        bounds = im.getbbox()
        if not bounds:
            continue
        im = im.crop(bounds)
        path = OUT / 'props' / f'{slug}-{i}.png'
        im.save(path)
        extra['props'][slug].append({'file': url(path), 'width': im.width, 'height': im.height})

# ---- older prototype assets (optional sources)


def gif_strip(source, name, folder, group, max_side=220, step=1):
    if source.exists():
        img = Image.open(source)
        frames = [f.convert('RGBA') for i, f in enumerate(ImageSequence.Iterator(img)) if i % step == 0]
        for f in frames:
            f.thumbnail((max_side, max_side))
        meta, _ = strip(frames, name, folder)
        extra[group][name] = meta


def still(source, name, folder, group, max_side=520):
    path = OUT / folder / f'{name}.png'
    if source.exists():
        im = Image.open(source).convert('RGBA')
        if im.getbbox():
            im = im.crop(im.getbbox())
        im.thumbnail((max_side, max_side))
        im.save(path)
    if path.exists():
        w, h = Image.open(path).size
        extra[group][name] = {'file': url(path), 'width': w, 'height': h, 'frames': 1}


M = V1 / 'Feeding-Frenzy-master/images'
gif_strip(M / 'Box_And_Boom/box-open-motion.gif', 'chest-open', 'items', 'items')
still(M / 'Box_And_Boom/closed-box-pic.gif', 'chest', 'items', 'items', 220)
gif_strip(M / 'Box_And_Boom/BOOOM.gif', 'boom', 'fx', 'fx', 220, 3)
still(M / 'Bonus/seaStar.png', 'seastar', 'items', 'items', 96)
still(M / 'Badges/Champion.png', 'champion', 'ui', 'ui')
still(M / 'Badges/congratulations.png', 'congratulations', 'ui', 'ui')
still(M / 'Badges/HighScore.png', 'terminator', 'ui', 'ui')
still(M / 'Badges/TimeBadge.png', 'speed-badge', 'ui', 'ui')
for n in range(10):
    still(M / f'Characters/numbers/{n}.png', f'number-{n}', 'ui', 'ui', 260)
P = V1 / 'Fish Pack/PNG/Large'
still(P / 'Coin Gold.png', 'coin', 'items', 'items', 96)
still(P / 'Coin Silver.png', 'coin-silver', 'items', 'items', 96)
still(P / 'Diamond.png', 'diamond', 'items', 'items', 96)
for n in range(1, 7):
    still(P / f'Jellyfish{n}.png', f'jelly-{n}', 'items', 'items', 140)
C = V1 / 'Fish/Fish'
for pattern, name in [('*anchor.svg*', 'anchor'), ('*seaweed*', 'seaweed'), ('*red_starfish*', 'starfish'),
                      ('*turtle*', 'turtle'), ('seahorse-md.png', 'seahorse')]:
    found = next(iter(C.glob(pattern)), C / 'missing')
    still(found, name, 'items', 'items', 260)


def clean(im):
    """Generated frames carry faint coloured haze: drop it and keep the main body."""
    im = im.convert('RGBA')
    solid = im.getchannel('A').point(lambda a: 255 if a > 200 else 0)
    w, h = solid.size
    px = solid.load()
    seen = bytearray(w * h)
    best = []
    for sy in range(h):
        for sx in range(w):
            if seen[sy * w + sx] or not px[sx, sy]:
                continue
            seen[sy * w + sx] = 1
            stack, comp = [(sx, sy)], []
            while stack:
                x, y = stack.pop()
                comp.append((x, y))
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and px[nx, ny]:
                        seen[ny * w + nx] = 1
                        stack.append((nx, ny))
            if len(comp) > len(best):
                best = comp
    mask = Image.new('L', (w, h), 0)
    mp = mask.load()
    for x, y in best:
        mp[x, y] = 255
    mask = mask.filter(ImageFilter.MaxFilter(3))
    alpha = Image.composite(im.getchannel('A'), Image.new('L', (w, h), 0), mask)
    im.putalpha(alpha)
    return im


S = V1 / 'demo/assets/fish-swim'
for kind in ['boss', 'large']:
    name = 'predator' if kind == 'boss' else 'royal'
    if (S / f'{kind}-0.png').exists():
        # Source faces right; the game's sheets face left.
        frames = [clean(Image.open(S / f'{kind}-{i}.png')).transpose(Image.FLIP_LEFT_RIGHT) for i in range(8)]
        extra['boss'][name], _ = strip(frames, name, 'boss')
    elif (OUT / 'boss' / f'{name}.png').exists():
        old = json.loads((OUT / 'extra.json').read_text(encoding='utf-8'))
        extra['boss'][name] = old['boss'][name]

# ---- audio
SOUNDS = {
    'eat': V1 / 'Feeding-Frenzy-master/sound/eat.wav',
    'die': V1 / 'Feeding-Frenzy-master/sound/die.wav',
    'levelup': V1 / 'Feeding-Frenzy-master/sound/levelUp.wav',
    'sizeup': V1 / 'Feeding-Frenzy-master/sound/size_up.wav',
    'victory': V1 / 'Feeding-Frenzy-master/sound/congratulation.wav',
    'gameover': V1 / 'Feeding-Frenzy-master/sound/GameOver.wav',
    'underwater': V1 / 'Feeding-Frenzy-master/sound/underWater.wav',
    'fireworks': BAR / 'UnityProject/Assets/Resources/Audio/dragon-studio-fireworks-07-419025.mp3',
}
ffmpeg = shutil.which('ffmpeg')
for name, source in SOUNDS.items():
    path = OUT / 'audio' / f'{name}.mp3'
    if source.exists() and ffmpeg:
        subprocess.run([ffmpeg, '-y', '-loglevel', 'error', '-i', str(source), '-b:a', '128k', str(path)], check=True)
    if path.exists():
        extra['audio'][name] = url(path)

(OUT / 'extra.json').write_text(json.dumps(extra, ensure_ascii=False, indent=1), encoding='utf-8')
print({k: len(v) for k, v in extra.items()})
