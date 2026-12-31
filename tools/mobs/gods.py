"""
The two gods of the cube (src/world/GodFight.js), over five blocks tall in
their hall. Drawn 80 pixels tall, so that at that size their pixels are as
small as the world's own. (They were a 32 pixel person blown up; owner, 31
December: "the stone god avatar looks weird", "low quality".)

The stone god is a giant of broken basalt held together by violet light. The
sky god is a marble statue in gold and cloth, with a halo and two great wings.
The bones have the names every person's have, so src/render/personPose.js
moves them.
"""
from lib import *
from lib import _hash
from people import cloth, shade, mix
from goblins import about, both, cull, plain, edged

H = 80
SCALE = 3.2 * 16 / H
SIDES = ('north', 'south', 'east', 'west')
GOLD, GOLD_L, GOLD_D = '#ecba48', '#ffe08c', '#a87a22'


def at(name, bone, c, size, paint, turn=None, pivot=None, skip=()):
    """A box by its middle (x, z) and its foot (y): c = (x, y, z). `turn`: (axis, degrees), or a list of them."""
    (x, y, z), (w, h, d) = c, size
    q = box(name, bone, (x - w / 2, y, z - d / 2), (x + w / 2, y + h, z + d / 2), paint, skip=skip)
    if not turn:
        return q
    return about(q, pivot or (x, y, z), *turn)


# --------------------------------------------------------------------------
# The stone god.

ROCK, ROCK_L, ROCK_D, ROCK_DD = '#4a4654', '#635e70', '#35313d', '#221f29'
VIO, VIO_D = G['violet'], '#7a45b8'


def rock(crack=0.0, base=ROCK, lit=True):
    """Hewn basalt: patches of three greys two pixels wide, a lit top edge, a dark foot, and violet in the cracks."""
    def f(p, face):
        b = shade(base, 1.16) if face == 'up' else shade(base, 0.66) if face == 'down' else base
        l, d = mix(b, ROCK_L, 0.4), mix(b, ROCK_DD, 0.28)
        for y in range(p.h):
            for x in range(p.w):
                r = _hash(x // 2, y // 2, p.seed) * 0.65 + _hash(x, y, p.seed + 9) * 0.35
                p.set(x, y, d if r < 0.27 else l if r > 0.76 else b)
        if face in SIDES and lit:
            for x in range(p.w):
                p.set(x, 0, shade(l, 1.18 if _hash(x, 3, p.seed) > 0.25 else 1))
                p.set(x, p.h - 1, shade(d, 0.78))
            for y in range(1, p.h - 1):
                if _hash(5, y, p.seed) > 0.4: p.set(0, y, shade(l, 1.05))
                if _hash(6, y, p.seed) > 0.4: p.set(p.w - 1, y, shade(d, 0.9))
        if crack and face in SIDES and p.w > 4 and p.h > 5 and _hash(1, fi(face), p.seed) < crack:
            x = int(p.w * (0.3 + 0.4 * _hash(2, 2, p.seed)))
            for y in range(1, p.h - 1):
                r = _hash(3, y, p.seed)
                x = max(1, min(p.w - 2, x + (1 if r > 0.66 else -1 if r < 0.33 else 0)))
                p.set(x, y, VIO if _hash(4, y, p.seed) > 0.3 else VIO_D)
                p.set(x + 1, y, ROCK_DD)
    return f


def fi(face):
    return FACES.index(face)


def seam(p, face):
    """What shows between the stones."""
    for y in range(p.h):
        for x in range(p.w):
            r = _hash(x, y, p.seed)
            p.set(x, y, VIO if r > 0.55 else VIO_D if r > 0.25 else '#4b2a78')


def glassy(p, face):
    """A crystal: dark at the foot, bright at the tip and down one edge."""
    for y in range(p.h):
        t = y / max(1, p.h - 1)
        for x in range(p.w):
            p.set(x, y, VIO if t < 0.28 or (x == 0 and t < 0.75) else VIO_D if t < 0.6 else '#4b2a78' if t < 0.85 else '#2a1a40')
    if face == 'up': p.fill(VIO)
    if face == 'down': p.fill('#2a1a40')


def shard(name, bone, c, w, h, turns=(), tip=True):
    """A standing crystal: a shaft and a narrower point, leant over by `turns` about its foot."""
    out = [at(name, bone, c, (w, h, w), glassy)]
    if tip:
        out.append(at(name + '_tip', bone, (c[0], c[1] + h, c[2]), (w * 0.55, h * 0.45, w * 0.55), {'all': VIO}, skip=('down',)))
    return [lean(q, c, turns) for q in out]


def lean(q, pivot, turns):
    """One turn only survives in a box's own rotation, so a lean both ways is one turn about the axis it is most."""
    for axis, deg in turns[:1]:
        q = about(q, pivot, axis, deg)
    return q


def dark_god():
    dark = '#2b2631'
    pel = 34
    def brow(p, face):
        rock()(p, face)
        if face == 'north': p.row(-1, ROCK_DD)
    def skull(p, face):
        rock(0)(p, face)
        if face == 'north':
            w = p.w
            p.rect(0, 3, w, 5, ROCK_DD)                                      # one deep shadow under the brow
            for x in (2, w - 6):
                p.rect(x, 5, 4, 2, VIO)
                p.set(x if x < w // 2 else x + 3, 4, VIO)                   # slanted, angry
                p.set(x + 3 if x < w // 2 else x, 6, VIO_D)
            p.rect(3, 10, w - 6, 1, ROCK_DD)
    def runes(p, face):
        cloth(p, dark, face, 0.16)
        if face in ('north', 'south'):
            p.col(0, '#4a3a5a').col(-1, '#4a3a5a').col(1, shade(dark, 0.8))
            if face == 'north':
                for i, y in enumerate(range(3, p.h - 5, 6)):
                    p.stamp(RUNE[i % 4], {'#': VIO if i % 2 == 0 else VIO_D}, None, y)
            for x in range(p.w):                                              # a torn hem
                if _hash(x, 1, p.seed) > 0.5: p.set(x, p.h - 1, shade(dark, 0.6))
    def ragged(p, face):
        cloth(p, '#241f2b', face, 0.2)
        if face in ('north', 'south'):
            for x in range(1, p.w, 4): p.rect(x, 0, 1, p.h, '#1a161f')
            for x in range(3, p.w, 4): p.rect(x, 0, 1, p.h, '#332c3d')
            p.row(-1, '#4a3a5a')

    q = []
    # Legs of stacked stones, with the light between them.
    q += both([
        at('foot', 'leg_r', (8.5, 0, -1.5), (13, 5, 18), rock(), skip=('down',)),
        at('toe_a', 'leg_r', (5, 0, -11.5), (5, 3.6, 4), rock(), skip=('down', 'south')),
        at('toe_b', 'leg_r', (11, 0, -11), (5.6, 3.2, 3.4), rock(), skip=('down', 'south')),
        at('ankle', 'leg_r', (8.2, 5, 0), (7, 1.6, 8), seam, skip=('up', 'down')),
        at('shin', 'leg_r', (8.2, 6.4, 0), (10.6, 11.6, 11.6), rock(0.8)),
        at('shin_plate', 'leg_r', (8.4, 7.4, -6), (7, 12, 2), rock(base=ROCK_L), turn=(0, 5)),
        at('knee_light', 'leg_r', (8.2, 17.6, 0), (7, 2.4, 8), seam, skip=('up', 'down')),
        at('knee', 'leg_r', (8.4, 17, -5), (9.4, 7.4, 5), rock(base=ROCK_L), turn=(0, -8)),
        at('knee_spike', 'leg_r', (8.4, 20, -8), (3, 3, 3), rock(), turn=(0, 40)),
        at('thigh', 'leg_r', (7.8, 20, 0), (11.4, 15, 12.6), rock(0.5), skip=('up',)),
        at('hip_plate', 'leg_r', (13.2, 24, 0), (3, 12, 13.6), rock(base=ROCK_L), turn=(2, -8)),
    ])
    # The trunk: a narrow waist of light, a great chest of slabs.
    q += [
        at('pelvis', 'body', (0, pel - 1, 0), (21, 7, 13), rock(0.4)),
        at('girdle', 'body', (0, pel + 4, 0), (23, 3.4, 14.6), edged('#3a2d46', '#5c4870', '#241a2e')),
        at('girdle_stone', 'body', (0, pel + 3, -7.4), (6, 6, 2), glassy, turn=(2, 45), pivot=(0, pel + 6, -7.4), skip=('south',)),
        at('cloth_front', 'body', (0, 12, -7.4), (9, 26, 1), runes, skip=('up',)),
        at('cloth_back', 'body', (0, 9, 7.4), (15, 29, 1), ragged, skip=('up',)),
        at('waist', 'body', (0, pel + 7, 0), (14, 6, 9), seam, skip=('up', 'down')),
        at('rib_l', 'body', (-6.4, pel + 6.6, -3.6), (6, 5, 5), rock()), at('rib_r', 'body', (6.4, pel + 6.6, -3.6), (6, 5, 5), rock()),
        at('spine', 'body', (0, pel + 6, 5), (6, 8, 5), rock()),
        at('chest', 'body', (0, pel + 11, 0.5), (31, 18, 17), rock(0.9)),
        at('collar', 'body', (0, pel + 28, 2), (24, 5, 14), rock(), skip=('down',)),
        at('pec_l', 'body', (-8, pel + 15, -9), (12.6, 12, 4), rock(0.3, ROCK_L), turn=(1, -7)),
        at('pec_r', 'body', (8, pel + 15, -9), (12.6, 12, 4), rock(0.3, ROCK_L), turn=(1, 7)),
        at('plate_low_l', 'body', (-6, pel + 10.4, -8.6), (9.6, 5, 3), rock(), turn=(2, 6)),
        at('plate_low_r', 'body', (6, pel + 10.4, -8.6), (9.6, 5, 3), rock(), turn=(2, -6)),
        at('heart_bed', 'body', (0, pel + 14, -9.6), (6, 13, 3.6), {'all': ROCK_DD}),
        at('heart', 'body', (0, pel + 13, -11.6), (6, 6, 3), {'all': VIO}, turn=(2, 45), pivot=(0, pel + 16, -11.6)),
        at('heart_rim', 'body', (0, pel + 11.6, -10.8), (8.8, 8.8, 2.4), rock(base='#5a4870'), turn=(2, 45), pivot=(0, pel + 16, -10.8)),
    ]
    # Crystals out of the back.
    q += shard('back0', 'body', (0, pel + 26, 8), 5, 17, [(0, -34)])
    q += shard('back1', 'body', (-9, pel + 24, 7), 4, 13, [(2, 34)])
    q += shard('back2', 'body', (9, pel + 24, 7), 4, 13, [(2, -34)])
    q += shard('back3', 'body', (-4.6, pel + 17, 8), 3.4, 10, [(0, -58)])
    q += shard('back4', 'body', (5, pel + 14, 8), 3.4, 9, [(0, -62)])
    # Arms: boulders for shoulders, forearms like pillars.
    q += both([
        at('boulder', 'arm_r', (22, pel + 20, 0), (14, 12, 16), rock(0.9), turn=(2, -10)),
        at('boulder_top', 'arm_r', (21, pel + 30.4, 0), (10, 4, 11.6), rock(base=ROCK_L), turn=(2, -10)),
        at('boulder_rim', 'arm_r', (24.4, pel + 18.4, 0), (12, 3.6, 17.4), rock(base=ROCK_D), turn=(2, -10)),
        at('upper', 'arm_r', (22, pel + 9.4, 0), (8.6, 12, 9.4), rock(0.5), skip=('up',)),
        at('elbow', 'arm_r', (22, pel + 7.6, 0), (6.4, 2.4, 7), seam, skip=('up', 'down')),
        at('forearm', 'arm_r', (22, pel - 7.4, 0), (12.4, 15.4, 13), rock(1)),
        at('band', 'arm_r', (22, pel - 4, 0), (13.6, 2.6, 14.2), edged('#3a2d46', '#5c4870', '#241a2e')),
        at('band_top', 'arm_r', (22, pel + 4, 0), (13.6, 2.6, 14.2), edged('#3a2d46', '#5c4870', '#241a2e')),
        at('wrist', 'arm_r', (22, pel - 9, 0), (7.6, 1.8, 8), seam, skip=('up', 'down')),
        at('fist', 'arm_r', (22, pel - 17, 0), (10.6, 8.4, 11.4), rock()),
        at('knuckles', 'arm_r', (22, pel - 14.6, -6.4), (10, 5, 2.4), rock(base=ROCK_L), skip=('south',)),
        at('thumb', 'arm_r', (15.8, pel - 15, -2), (3, 6, 4.6), rock(base=ROCK_L)),
    ])
    q += shard('arm_shard', 'arm_r', (25, pel + 29, 3), 4, 12, [(2, -24)])
    q += shard('arm_shard_b', 'arm_r', (20, pel + 31, -3), 3, 8, [(2, -6)])
    q += shard('arm_shard_l', 'arm_l', (-25, pel + 29, 2), 4.4, 10, [(2, 26)])
    # The head: a heavy brow, a beard of basalt columns, swept horns, a crown of stones that float.
    hy = pel + 31
    q += [
        at('neck', 'head', (0, hy - 2, -3), (9, 5, 9), seam, skip=('up', 'down')),
        at('skull', 'head', (0, hy + 1.4, -4.6), (14, 13, 13), skull),
        at('brow', 'head', (0, hy + 10, -11.4), (15.4, 3.4, 3.4), brow, turn=(0, 10)),
        at('brow_point', 'head', (0, hy + 8.4, -12), (3, 5, 2.4), rock(base=ROCK_L)),
        at('nose', 'head', (0, hy + 4.6, -11.8), (2.6, 4.4, 1.8), rock(base=ROCK_L), skip=('south',)),
        at('cheek_l', 'head', (-6.4, hy + 2, -10.4), (3.4, 5, 3), rock(base=ROCK_L)),
        at('cheek_r', 'head', (6.4, hy + 2, -10.4), (3.4, 5, 3), rock(base=ROCK_L)),
        at('jaw', 'head', (0, hy - 1.6, -9), (12, 4, 7), rock()),
    ]
    for i, (x, low, w) in enumerate(((-5.4, 3, 2.6), (-2.8, 6, 2.8), (0, 9, 3), (2.8, 7, 2.8), (5.4, 4, 2.6))):
        q.append(at(f'beard{i}', 'head', (x, hy + 0.6 - low, -12.4 + abs(x) * 0.18), (w, low, 2.8), rock(base=ROCK_D if i % 2 else ROCK)))
        q.append(at(f'beard_tip{i}', 'head', (x, hy - 0.6 - low, -12.4 + abs(x) * 0.18), (w * 0.5, 1.4, 1.4), {'all': VIO_D}, skip=('up',)))
    horn = edged('#7d7488', '#9b92a8', '#574f63', 0.2)
    q += both([
        at('horn_a', 'head', (9, hy + 9, -4), (6, 5, 5.4), horn),
        at('horn_b', 'head', (13, hy + 11, -4), (4.4, 8, 4.4), horn, turn=(2, -28)),
        at('horn_c', 'head', (16.2, hy + 17.4, -4), (3.2, 8, 3.2), horn, turn=(2, -4)),
        at('horn_d', 'head', (16.6, hy + 24.6, -4), (2, 5, 2), {'all': '#c9c0d6'}, turn=(2, 14)),
    ])
    import math as m
    for i in range(7):                                                       # the crown floats, touching nothing
        a = -m.pi / 2 + (i - 3) * 0.62
        x, z, tall = 9.6 * m.cos(a), -4.6 + 9.6 * m.sin(a), 9 - abs(i - 3) * 1.4
        q.append(at(f'crown{i}', 'head', (x, hy + 17 + (i % 2) * 0.8, z), (3, tall, 2.4), glassy if i % 2 == 1 else rock(base='#5a4870'), turn=(1, -m.degrees(a) - 90)))
    # The sword: obsidian, as long as he is to the chest, lit down its edge.
    hand = (22, pel - 13, 0)
    def blade(p, face):
        for y in range(p.h):
            for x in range(p.w):
                r = _hash(x // 2, y // 2, p.seed)
                p.set(x, y, '#2a2138' if r < 0.4 else '#3b3050' if r < 0.8 else '#54457a')
        if face in ('east', 'west'):
            p.row(0, VIO).row(1, VIO_D)
            for x in range(3, p.w - 2, 7):
                p.stamp(RUNE[(x // 7) % 4], {'#': VIO if (x // 7) % 2 else VIO_D}, x, p.h // 2 - 1)
        elif face == 'up': p.fill(VIO)
    q += [about(b, hand, 0, 34) for b in (
        at('grip', 'arm_r', (22, pel - 14.4, 0), (3, 3, 22), edged('#3a2d46', '#5c4870')),
        at('pommel', 'arm_r', (22, pel - 15.6, 12), (5.4, 5.4, 4), glassy),
        at('guard', 'arm_r', (22, pel - 22, -11), (4.4, 18, 4), rock(base='#5a4870')),
        at('guard_top', 'arm_r', (22, pel - 5, -13), (3.4, 4, 5), rock(base='#5a4870')),
        at('guard_low', 'arm_r', (22, pel - 25, -13), (3.4, 4, 5), rock(base='#5a4870')),
        at('blade', 'arm_r', (22, pel - 18, -33), (2.6, 10, 40), blade, skip=('south',)),
        at('blade_end', 'arm_r', (22, pel - 16.6, -57), (2.4, 7, 9), blade, skip=('south',)),
        at('blade_tip', 'arm_r', (22, pel - 15, -64), (2, 4, 6), blade, skip=('south',)),
    )]
    return figure('dark_god', 'The stone god', q, hip=pel, hipx=8, neck=pel + 30, shoulder=(19, pel + 26))


# --------------------------------------------------------------------------
# The sky god.

MARBLE, MARBLE_D, MARBLE_DD = '#efeae0', '#cfc8ba', '#a79f92'
LIGHT = G['gold']


def marble(base=MARBLE, vein=0.5):
    """White stone: faint patches, and here and there a vein of gold."""
    def f(p, face):
        b = shade(base, 0.8) if face == 'down' else base
        for y in range(p.h):
            for x in range(p.w):
                r = _hash(x // 2, y // 2, p.seed)
                p.set(x, y, shade(b, 0.94) if r < 0.22 else b)
        if face in SIDES:
            p.row(-1, shade(b, 0.84))
            if p.w > 5 and p.h > 6 and _hash(2, fi(face), p.seed) < vein:
                x = int(p.w * (0.25 + 0.5 * _hash(1, 1, p.seed)))
                for y in range(p.h):
                    r = _hash(7, y, p.seed)
                    x = max(0, min(p.w - 1, x + (1 if r > 0.6 else -1 if r < 0.2 else 0)))
                    p.set(x, y, '#d9bf7a')
    return f


def gilt(p, face):
    cloth(p, GOLD, face, 0.14)
    if face in SIDES:
        p.row(0, GOLD_L)
        if p.h > 2: p.row(-1, GOLD_D)


def drape(base, hem=GOLD, folds=4, glow=False):
    """Hanging cloth: a dark and a light line to every fold, and a gold hem."""
    def f(p, face):
        cloth(p, base, face, 0.06)
        if face in SIDES:
            for x in range(p.w):
                k = (x + p.seed) % folds
                if k == 0: p.rect(x, 0, 1, p.h, shade(base, 0.8))
                elif k == 1: p.rect(x, 0, 1, p.h, shade(base, 0.9))
                elif k == folds - 1: p.rect(x, 0, 1, p.h, shade(base, 1.05))
            if hem and p.h > 5:
                p.row(-1, GOLD_D).row(-2, LIGHT if glow else hem).row(-3, GOLD_L)
    return f


def feather(tone, tip=None):
    def f(p, face):
        cloth(p, tone, face, 0.05)
        if face in ('north', 'south'):
            p.col(p.w // 2, shade(tone, 0.86))
            if tip: p.rect(0, p.h - 3, p.w, 3, tip)
            else: p.row(-1, shade(tone, 0.84))
    return f


def great_wing():
    """The right wing, spread: an arm of gold, then three rows of feathers fanned from it."""
    root = (5, 62, 9)
    q = [at('wing_arm', 'wing_r', (14, 61, 9), (20, 4, 3.4), gilt, turn=(2, 26), pivot=root),
         at('wing_hand', 'wing_r', (31, 70, 9), (18, 3.2, 3), gilt, turn=(2, 6), pivot=(22, 71, 9))]
    for i in range(8):                                                       # the long ones, fanned from down to out
        t = i / 7
        x, y = 9 + t * 29, 63.5 + min(1, t * 2) * 7.5
        long = 25 + 17 * math.sin(math.pi * (0.25 + t * 0.6))
        q.append(at(f'long{i}', 'wing_r', (x, y - long, 9.4 + (i % 2) * 0.7), (7.4, long, 0.9), feather('#fffdf6' if i % 2 == 0 else '#efe9da', GOLD), turn=(2, 8 + t * 50), pivot=(x, y, 9)))
    for i in range(7):                                                       # a second row over them
        t = i / 6
        x, y = 9 + t * 27, 64 + min(1, t * 2) * 7
        q.append(at(f'mid{i}', 'wing_r', (x, y - 15, 8 - (i % 2) * 0.5), (6.8, 17, 0.9), feather('#e8dcc0' if i % 2 else '#f3ead2', GOLD_L), turn=(2, 8 + t * 46), pivot=(x, y, 8)))
    for i in range(6):                                                       # and the short ones at the arm
        t = i / 5
        x, y = 9 + t * 25, 65 + min(1, t * 2) * 6.6
        q.append(at(f'short{i}', 'wing_r', (x, y - 8, 7.2 - (i % 2) * 0.4), (6.4, 9, 0.9), feather(GOLD if i % 2 else '#e0b04a'), turn=(2, 6 + t * 40), pivot=(x, y, 7)))
    return q


def white_god():
    pel = 36
    def face_(p, face):
        marble(vein=0)(p, face)
        if face == 'north':
            w, m = p.w, p.w // 2
            p.rect(1, 4, w - 2, 1, MARBLE_D)
            for x in (1, w - 5):
                p.rect(x, 5, 4, 2, MARBLE_DD)
                p.rect(x, 6, 4, 1, LIGHT)
                p.rect(x + 1, 5, 2, 1, LIGHT)
            p.rect(m - 2, 11, 4, 1, '#b08a5a')                               # a calm, closed mouth
            p.rect(m - 1, 12, 2, 1, MARBLE_D)
            p.set(2, 8, LIGHT).set(2, 9, GOLD).set(w - 3, 8, LIGHT).set(w - 3, 9, GOLD)   # light runs down from the eyes
            p.set(2, 10, GOLD_D).set(w - 3, 10, GOLD_D)
    hairc = '#e6dcc6'
    def hair(p, face):
        cloth(p, hairc, face, 0.08)
        if face in SIDES:
            for x in range(0, p.w, 3): p.rect(x, 0, 1, p.h, shade(hairc, 0.82))
            for x in range(1, p.w, 3): p.rect(x, 0, 1, p.h, shade(hairc, 1.06))
    def sun(p, face):
        gilt(p, face)
        if face == 'north':
            m = p.w // 2
            p.fill(GOLD)
            for i in range(p.w):
                for j in range(p.h):
                    d = max(abs(i - m + 0.5), abs(j - p.h / 2 + 0.5))
                    if (i + j) % 2 and d > 3: p.set(i, j, GOLD_D)
            p.rect(m - 2, p.h // 2 - 2, 4, 4, LIGHT)
            p.border(GOLD_L)
    white, cream, blue = '#f4efe2', '#dccfae', '#3f5f9a'
    q = []
    # Feet and shins under the robe.
    q += both([
        at('sole', 'leg_r', (5, 0, -1.4), (6.4, 1, 11), gilt),
        at('foot', 'leg_r', (5, 1, -1.4), (5, 3, 9.4), marble(vein=0), skip=('down',)),
        at('strap', 'leg_r', (5, 1.6, -3), (5.8, 1.4, 2), gilt),
        at('shin', 'leg_r', (5, 3.6, 0.6), (5, 15, 5), marble(vein=0), skip=('up', 'down')),
        at('greave', 'leg_r', (5, 6, -2.2), (5.6, 11, 1.6), gilt),
        at('leg_drape', 'leg_r', (5.4, 7, 0.4), (9.4, 29, 10), drape(white), skip=('up',)),
    ])
    # The robe, in layers that widen to the hem.
    q += [
        at('robe_back', 'body', (0, 3, 5.6), (17, 34, 2), drape(white), turn=(0, -6), pivot=(0, pel, 5.6)),
        at('robe_side_l', 'body', (-9.6, 9, 1), (3, 28, 10), drape(cream), turn=(2, -6), pivot=(-9.6, pel, 1)),
        at('robe_side_r', 'body', (9.6, 9, 1), (3, 28, 10), drape(cream), turn=(2, 6), pivot=(9.6, pel, 1)),
        at('stole', 'body', (0, 6, -6.4), (6.6, 32, 1.2), sash(blue), skip=('up',)),
        at('hips', 'body', (0, pel - 4, 0), (19, 8, 12.4), drape(white, None)),
        at('belt', 'body', (0, pel + 2.6, 0), (18.4, 3, 12.8), gilt),
        at('buckle', 'body', (0, pel + 1.4, -6.8), (5.4, 5.4, 1.6), sun, skip=('south',)),
        at('waist', 'body', (0, pel + 5, 0), (15, 6, 10), drape(white, None)),
        at('chest', 'body', (0, pel + 10, 0), (21, 14, 12.4), marble()),
        at('breast_l', 'body', (-5, pel + 13, -6.8), (9.6, 9, 2.4), gilt, turn=(1, -6)),
        at('breast_r', 'body', (5, pel + 13, -6.8), (9.6, 9, 2.4), gilt, turn=(1, 6)),
        at('sun', 'body', (0, pel + 13, -8), (8, 8, 1.6), sun, skip=('south',)),
        at('sun_turned', 'body', (0, pel + 13, -7.6), (8, 8, 1.6), gilt, turn=(2, 45), pivot=(0, pel + 17, -7.6), skip=('south',)),
        at('collar', 'body', (0, pel + 23, 0.4), (17, 2.6, 12), gilt),
        at('gorget', 'body', (0, pel + 25, 0.4), (10, 2, 9), gilt, skip=('down',)),
        at('mantle_l', 'body', (-8.4, pel + 1, 7), (6, 23, 1.2), drape(blue), turn=(2, -5), pivot=(-8, pel + 24, 7)),
        at('mantle_r', 'body', (8.4, pel + 1, 7), (6, 23, 1.2), drape(blue), turn=(2, 5), pivot=(8, pel + 24, 7)),
    ]
    q += both([
        at('pauldron', 'arm_r', (13.4, pel + 19.4, 0), (9, 5, 11), gilt, turn=(2, -14)),
        at('pauldron_top', 'arm_r', (12.6, pel + 23.6, 0), (6.4, 2.4, 8), gilt, turn=(2, -14)),
        at('pauldron_low', 'arm_r', (14.4, pel + 16.8, 0), (7.6, 3.4, 9.6), marble(vein=0), turn=(2, -14)),
        at('sleeve', 'arm_r', (13.4, pel + 7, 0), (6.4, 13, 7.4), drape(white, None), skip=('up',)),
        at('sleeve_wide', 'arm_r', (13.6, pel - 4, 1), (8.4, 13, 10), drape(white)),
        at('sleeve_fall', 'arm_r', (13.8, pel - 12, 4), (7, 10, 5), drape(cream), turn=(0, 8)),
        at('bracer', 'arm_r', (13.4, pel - 7, -1), (5.6, 5, 6), gilt),
        at('hand', 'arm_r', (13.4, pel - 12.6, -1), (4.6, 6, 5.4), fingers),
    ])
    hy = pel + 26
    q += [
        at('neck', 'head', (0, hy - 1, 0), (6, 4, 6), marble(vein=0), skip=('up', 'down')),
        at('face', 'head', (0, hy + 2, -0.6), (12, 14, 11), face_),
        at('nose', 'head', (0, hy + 6, -6.8), (2, 5, 1.6), marble(vein=0), skip=('south',)),
        at('hair_top', 'head', (0, hy + 14, 0), (13.4, 3.4, 13), hair, skip=('down',)),
        at('hair_back', 'head', (0, hy - 6, 5.4), (13, 21, 3.6), hair),
        at('hair_l', 'head', (-6.6, hy - 5, 1), (2, 20, 8), hair), at('hair_r', 'head', (6.6, hy - 5, 1), (2, 20, 8), hair),
        at('lock_l', 'head', (-6, hy - 9, -4.6), (2.6, 15, 2.6), hair), at('lock_r', 'head', (6, hy - 9, -4.6), (2.6, 15, 2.6), hair),
        at('beard', 'head', (0, hy - 3, -5.4), (8, 6.4, 3), hair), at('beard_low', 'head', (0, hy - 8, -5.6), (5, 6, 2.4), hair),
        at('beard_ring', 'head', (0, hy - 6, -5.8), (5.6, 1.4, 3), gilt),
        at('diadem', 'head', (0, hy + 12.4, -0.4), (14, 2.6, 13.4), gilt, skip=('up', 'down')),
        at('diadem_gem', 'head', (0, hy + 12, -7.6), (3, 3.4, 1.2), {'all': LIGHT}, skip=('south',)),
    ]
    for i, (x, tall) in enumerate(((-6, 4), (-3.4, 6), (0, 9), (3.4, 6), (6, 4))):   # rays up from the diadem
        q.append(at(f'ray{i}', 'head', (x, hy + 14.6, -6.6), (1.8, tall, 1.4), gilt, turn=(2, -x * 2.6), pivot=(x, hy + 14.6, -6.6)))
    for i in range(16):                                                      # the halo, a ring behind the head
        a = i * math.pi / 8
        c = (0, hy + 9, 8.6)
        q.append(at(f'halo{i}', 'head', (0, hy + 22, 8.6), (5.8, 2, 1.4), {'all': LIGHT, 'south': GOLD, 'down': GOLD_D}, turn=(2, i * 22.5), pivot=c))
        if i % 2 == 0:
            q.append(at(f'halo_ray{i}', 'head', (0, hy + 24.6, 8.6), (1.8, 5.4 if i % 4 == 0 else 3.4, 1.2), gilt, turn=(2, i * 22.5), pivot=c))
    q += both(great_wing())
    # The staff: a sun on a gold pole.
    x, z = 13.4, -6
    top = 76
    q += [
        at('staff', 'arm_r', (x, 2, z), (2, top - 4, 2), pole),
        at('staff_foot', 'arm_r', (x, 0, z), (3, 3, 3), gilt), at('staff_ring', 'arm_r', (x, pel + 6, z), (3.2, 2, 3.2), gilt),
        at('staff_neck', 'arm_r', (x, top - 6, z), (4, 4, 4), gilt),
        at('staff_heart', 'arm_r', (x, top + 3, z), (6, 6, 3), {'all': LIGHT}, turn=(2, 45), pivot=(x, top + 6, z)),
    ]
    for i in range(8):
        q.append(at(f'staff_sun{i}', 'arm_r', (x, top + 12.4, z), (6, 1.8, 2), gilt, turn=(2, i * 45), pivot=(x, top + 6, z)))
        q.append(at(f'staff_ray{i}', 'arm_r', (x, top + 14.6, z), (1.6, 4.4 if i % 2 == 0 else 2.6, 1.4), gilt, turn=(2, i * 45), pivot=(x, top + 6, z)))
    return figure('white_god', 'The sky god', q, hip=pel, hipx=5, neck=pel + 25, shoulder=(12, pel + 21), wing=(5, 62, 9))


def fingers(p, face):
    marble(vein=0)(p, face)
    if face in ('north', 'east', 'west'):
        for x in range(1, p.w, 2): p.rect(x, 3, 1, p.h - 3, MARBLE_D)


def pole(p, face):
    cloth(p, GOLD, face, 0.14)
    if face in SIDES:
        p.col(0, GOLD_L)
        for y in range(4, p.h, 9): p.row(y, GOLD_D)


def sash(c):
    def f(p, face):
        cloth(p, c, face, 0.08)
        if face in ('north', 'south'):
            p.col(0, GOLD).col(-1, GOLD).row(-1, GOLD).row(-2, GOLD_L)
            if face == 'north':
                for y in range(4, p.h - 6, 7):
                    p.stamp(['.#.', '###', '.#.'], {'#': LIGHT}, None, y)
    return f


# --------------------------------------------------------------------------
# END-3: the Keeper of the floors under the library. He was put together from
# what was down there: old masonry, bookcases, a lantern and the door's key.

BRICK, BRICK_L, BRICK_D = '#6b727c', '#8b929b', '#454b54'
WOOD, WOOD_L, WOOD_D = '#5d4330', '#7d5d42', '#3d2b20'
BRASS, BRASS_L, BRASS_D = '#b98a3c', '#e6c06a', '#7a5a26'
FIRE, FIRE_D = G['teal'], '#2f9a86'
SPINES = ('#8a3a34', '#33587a', '#4a6b3c', '#a8843c', '#5a3f6b', '#7a5236', '#2f6b68')


def masonry(base=BRICK, rows=5):
    """Courses of old stone brick, moss in some of the joints."""
    def f(p, face):
        b = shade(base, 1.14) if face == 'up' else shade(base, 0.68) if face == 'down' else base
        for y in range(p.h):
            for x in range(p.w):
                r = _hash(x, y, p.seed)
                p.set(x, y, shade(b, 0.92) if r < 0.25 else shade(b, 1.07) if r > 0.8 else b)
        if face not in SIDES: return
        for y in range(p.h):
            k = y // rows
            if y % rows == rows - 1:
                for x in range(p.w): p.set(x, y, '#4f6b48' if _hash(x // 2, k, p.seed + 4) > 0.82 else BRICK_D)
            else:
                for x in range((3 if k % 2 else 7), p.w, 8): p.set(x, y, BRICK_D)
                if y % rows == 0:
                    for x in range(p.w): p.set(x, y, shade(BRICK_L, 0.94)) if p.px[y][x] != BRICK_D else None
    return f


def brass(p, face):
    cloth(p, BRASS, face, 0.12)
    if face in SIDES:
        p.row(0, BRASS_L)
        if p.h > 2: p.row(-1, BRASS_D)


def timber(p, face):
    for y in range(p.h):
        for x in range(p.w):
            r = _hash(x if face in SIDES else x // 5, y // 5 if face in SIDES else y, p.seed)
            p.set(x, y, WOOD_D if r < 0.22 else WOOD_L if r > 0.82 else WOOD)
    p.border(WOOD_D)


def shelves(rows=2):
    """A bookcase seen from the front: spines of every height, a gap here and there, one of them alight."""
    def f(p, face):
        if face not in ('north', 'south'): return timber(p, face)
        p.fill('#1f1612')
        tall = p.h // rows
        for r in range(rows):
            y0 = r * tall
            p.rect(0, y0, p.w, 1, WOOD_L)
            x = 1
            while x < p.w - 1:
                w = 2 if _hash(x, r, p.seed) > 0.35 else 1
                h = tall - 2 - int(_hash(x, r, p.seed + 7) * 3)
                k = _hash(x, r, p.seed + 3)
                if k > 0.1:
                    c = FIRE if k > 0.95 else SPINES[int(k * 97) % len(SPINES)]
                    p.rect(x, y0 + tall - h, min(w, p.w - 1 - x), h, c)
                    p.rect(x, y0 + tall - h + 1, min(w, p.w - 1 - x), 1, shade(c, 1.4) if k <= 0.95 else '#d8fff4')
                x += w
        p.border(WOOD_D)
    return f


def book(c):
    def f(p, face):
        if face in ('up', 'down'): cloth(p, c, face, 0.08); p.border(shade(c, 0.7))
        elif face == 'south': cloth(p, c, face, 0.08); p.col(2, BRASS_L).col(-3, BRASS_L)
        else:
            p.grain(['#e6d9b8', '#d2c299'])
            p.row(0, c).row(-1, shade(c, 0.7))
    return f


def keeper():
    pel = 34
    def lamp(p, face):
        for y in range(p.h):
            for x in range(p.w):
                r = _hash(x, y, p.seed)
                p.set(x, y, FIRE if r > 0.35 else '#b6ffe9' if r > 0.18 else FIRE_D)
        if face == 'north':
            w = p.w
            # Two slits that lean down to the middle: he is cross with whoever came in.
            for i in range(4):
                for k in (0, 1): p.set(i, 3 + i // 2 + k, '#0e2a28').set(w - 1 - i, 3 + i // 2 + k, '#0e2a28')
                p.set(i, 5 + i // 2, '#d8fff4' if i > 1 else '#0e2a28').set(w - 1 - i, 5 + i // 2, '#d8fff4' if i > 1 else '#0e2a28')
            for x in range(2, w - 2, 2): p.rect(x, 9, 1, 2, FIRE_D)
    q = []
    q += both([
        at('foot', 'leg_r', (8.5, 0, -1.5), (13, 6, 18), masonry(), skip=('down',)),
        at('foot_band', 'leg_r', (8.5, 5, -1), (11, 2, 13), brass),
        at('shin', 'leg_r', (8.2, 6.6, 0), (10.6, 12, 11.4), masonry()),
        at('knee', 'leg_r', (8.4, 17, -4.6), (9, 7, 5), masonry(BRICK_L)),
        at('knee_stud', 'leg_r', (8.4, 19, -7.4), (3, 3, 1.4), brass, skip=('south',)),
        at('thigh', 'leg_r', (7.8, 19, 0), (11, 16, 12), masonry(), skip=('up',)),
    ])
    q += [
        at('pelvis', 'body', (0, pel - 1, 0), (22, 8, 13), masonry()),
        at('girdle', 'body', (0, pel + 5, 0), (24, 3, 15), brass),
        at('lock', 'body', (0, pel + 2, -8), (7, 8, 2), brass, skip=('south',)),
        at('keyhole', 'body', (0, pel + 3.4, -9.2), (2.4, 5, 0.8), {'all': '#0e2a28', 'north': FIRE}, skip=('south',)),
        at('case', 'body', (0, pel + 8, 0), (29, 21, 15), shelves(2)),
        at('case_foot', 'body', (0, pel + 7.4, 0), (31, 2.4, 17), timber),
        at('case_top', 'body', (0, pel + 28, 0), (33, 3, 18), timber),
        at('post_l', 'body', (-14.4, pel + 9, -7.4), (3, 19, 3), brass), at('post_r', 'body', (14.4, pel + 9, -7.4), (3, 19, 3), brass),
        at('post_bl', 'body', (-14.4, pel + 9, 7.4), (3, 19, 3), brass), at('post_br', 'body', (14.4, pel + 9, 7.4), (3, 19, 3), brass),
        at('book_out', 'body', (-5, pel + 20, -8.6), (3, 7, 4), book(SPINES[0]), turn=(0, 14)),
        at('book_out_b', 'body', (7, pel + 10.6, -8.4), (3, 7, 3), book(SPINES[1]), turn=(0, 10)),
        at('leaf_a', 'body', (4, pel + 4, -9), (5, 8, 0.6), leaf_, turn=(2, 10)), at('leaf_b', 'body', (-9, pel + 2, -8.6), (4.6, 7, 0.6), leaf_, turn=(2, -14)),
    ]
    # Shoulders of great books laid on each other, arms of masonry with brass round them.
    q += both([
        at('shoulder', 'arm_r', (22.4, pel + 19, 0), (13, 10, 15), masonry(BRICK_L)),
        at('tome', 'arm_r', (22.6, pel + 29, 0), (15, 4, 13), book(SPINES[2]), turn=(1, 8)),
        at('tome_b', 'arm_r', (22, pel + 33, 0), (12, 3.4, 11), book(SPINES[3]), turn=(1, -10)),
        at('upper', 'arm_r', (22, pel + 8, 0), (9, 12, 9.4), masonry(), skip=('up',)),
        at('elbow', 'arm_r', (22, pel + 6.4, 0), (10.4, 2.6, 10.8), brass),
        at('forearm', 'arm_r', (22, pel - 8, 0), (12.4, 15, 13), masonry()),
        at('cuff', 'arm_r', (22, pel - 6.6, 0), (13.8, 2.6, 14.4), brass),
        at('fist', 'arm_r', (22, pel - 17, 0), (10.6, 8.6, 11.4), masonry(BRICK_L)),
        at('thumb', 'arm_r', (15.8, pel - 15, -2), (3, 6, 4.6), masonry(BRICK_L)),
    ])
    q.append(at('tome_c', 'arm_l', (-22.4, pel + 36.6, 0), (10, 3, 9), book(SPINES[4]), turn=(1, 22)))
    # The head: a brass lantern under a stone hood, with the fire for a face.
    hy = pel + 31
    q += [
        at('neck', 'head', (0, hy - 1, -1), (8, 4, 8), brass),
        at('base', 'head', (0, hy + 2, -2), (15, 2.6, 14), brass),
        at('flame', 'head', (0, hy + 4.4, -2), (11.4, 12, 10.6), lamp, skip=('down',)),
        at('hood', 'head', (0, hy + 16, -2), (16, 3, 15), brass),
        at('hood_b', 'head', (0, hy + 19, -2), (12, 3, 11), masonry(BRICK_D)),
        at('hood_c', 'head', (0, hy + 22, -2), (7, 3, 7), brass),
        at('ring', 'head', (0, hy + 25, -2), (2, 4, 6), brass),
        at('back', 'head', (0, hy + 4, 4.4), (13, 12.4, 2.4), masonry(BRICK_D)),
    ]
    for x, z in ((-6.4, -7.6), (6.4, -7.6), (-6.4, 3.4), (6.4, 3.4)):
        q.append(at(f'bar{x}{z}', 'head', (x, hy + 4.4, z), (1.8, 12, 1.8), brass))
    # The key to the door above, as long as he is to the chest.
    hand = (22, pel - 13, 0)
    q += [about(b, hand, 0, 34) for b in (
        at('shaft', 'arm_r', (22, pel - 15, -19), (4, 4, 60), brass),
        at('collar_a', 'arm_r', (22, pel - 16, -12), (6, 6, 3), brass), at('collar_b', 'arm_r', (22, pel - 16, -34), (6, 6, 3), brass),
        at('bit', 'arm_r', (22, pel - 28, -44), (3.4, 14, 9), brass), at('bit_b', 'arm_r', (22, pel - 32, -41), (3.4, 5, 3.4), brass), at('bit_c', 'arm_r', (22, pel - 32, -47), (3.4, 5, 3.4), brass),
        at('bow_a', 'arm_r', (22, pel - 7, 17), (4, 4, 14), brass), at('bow_b', 'arm_r', (22, pel - 23, 17), (4, 4, 14), brass), at('bow_c', 'arm_r', (22, pel - 20, 23), (4, 14, 4), brass),
        at('bow_gem', 'arm_r', (22, pel - 16, 16), (3, 6, 6), {'all': FIRE}),
    )]
    return figure('keeper', 'The Keeper', q, hip=pel, hipx=8, neck=pel + 30, shoulder=(19, pel + 26))


def leaf_(p, face):
    p.grain(['#e6d9b8', '#d2c299'])
    if face in ('north', 'south'):
        for y in range(1, p.h - 1, 2):
            for x in range(1, p.w - 1):
                if _hash(x, y, p.seed) > 0.25: p.set(x, y, '#7d6f58')


def figure(id, name, cubes, hip, hipx, neck, shoulder, wing=None):
    sx, sy = shoulder
    bones = [('body', None, (0, hip, 0)), ('head', 'body', (0, neck, 0)), ('arm_l', 'body', (-sx, sy, 0)), ('arm_r', 'body', (sx, sy, 0)),
             ('leg_l', None, (-hipx, hip, 0)), ('leg_r', None, (hipx, hip, 0))]
    if wing:
        bones += [('wing_l', 'body', (-wing[0],) + wing[1:]), ('wing_r', 'body', wing)]
    anim = {'leg_l': swing(16), 'leg_r': swing(-16), 'arm_l': swing(-10), 'arm_r': swing(6)}
    still = {b: (0, 0, 0) for b in ('leg_l', 'leg_r', 'arm_l', 'arm_r')}
    return dict(id=id, name=name, bones=bones, cubes=cull(cubes), anim=anim, rest={}, scale=SCALE, join=True, show=still)


GODS = [white_god(), dark_god(), keeper()]
