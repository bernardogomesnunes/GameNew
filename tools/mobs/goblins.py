"""
The goblins of the great caves (docs/superpowers/specs/2026-12-29-underground-design.md):
miners and brickmakers who came in from the east rock hats first. Kin to the
market's traders (Grub, Snikkit, Mottle and Bramble): green, big ears, a long
nose. Soot, leather and brass, wide hats, a candle or a lamp on the brim.

Drawn in smaller cubes than other people: a pixel here is 0.6 of theirs, and
a goblin stands 1.3 blocks high in the game (a person stands 1.8). The bones
have the same names, so the walk, the blow and the rest of
src/render/personPose.js work on them.
"""
from lib import *
from people import cloth, shade, mix, triangles

SCALE = 0.6
SIDES = ('north', 'south', 'east', 'west')
BRASS, BRASS_D = '#d9a93e', '#97701f'
WAX, IVORY = '#f3ead0', '#f1e6c4'
BRICK, BRICK_L, BRICK_D = '#a8503a', '#c06a4c', '#7c3527'
SOOT = '#2a2522'
FE, FE_L, FE_D = '#83888c', '#b4babd', '#565b60'

LOOK = dict(
    skin='#7da343', eye='#f0c040', coat='#6b4a32', shirt='#c9b88e', trousers='#4b4038', boots='#33241a',
    belt='#33211a', felt='#7d5c36', band='#33211a', kerchief=None, patch=None, soot=True,
    ears='up', notch=False, whiskers=None, quilt=False, long_coat=False, apron=None, crown=5, brim=9.6,
)


def plain(c, fleck=0.12):
    return lambda p, f: cloth(p, c, f, fleck)


def edged(c, top=None, bottom=None, fleck=0.12):
    """Cloth or metal with a line along its top or bottom edge."""
    def f(p, face):
        cloth(p, c, face, fleck)
        if face in SIDES:
            if top: p.row(0, top)
            if bottom: p.row(-1, bottom)
    return f


def about(cube, pivot, axis, deg):
    """A box turned `deg` about one axis (0 x, 1 y, 2 z) through `pivot`."""
    name, bone, a, b, paint = cube[:5]
    c = [(a[i] + b[i]) / 2 for i in range(3)]
    d = [c[i] - pivot[i] for i in range(3)]
    t = math.radians(deg)
    i, j = ((1, 2), (2, 0), (0, 1))[axis]
    n = list(d)
    n[i] = d[i] * math.cos(t) - d[j] * math.sin(t)
    n[j] = d[i] * math.sin(t) + d[j] * math.cos(t)
    m = [pivot[k] + n[k] - c[k] for k in range(3)]
    rot = [0, 0, 0]
    rot[axis] = deg
    return (name, bone, tuple(a[k] + m[k] for k in range(3)), tuple(b[k] + m[k] for k in range(3)), paint, tuple(rot))


def both(cubes):
    """The boxes of the right side, and the same on the left."""
    out = []
    for q in cubes:
        name, bone, a, b, paint = q[:5]
        rot = q[5] if len(q) > 5 else None
        sw = {'east': 'west', 'west': 'east'}
        paint = {**paint, 'skip': tuple(sw.get(f, f) for f in paint.get('skip', ()))}
        l = (name + '_l', bone.replace('_r', '_l'), (-b[0], a[1], a[2]), (-a[0], b[1], b[2]), paint)
        out += [(name + '_r',) + tuple(q[1:]), l + (((rot[0], -rot[1], -rot[2]),) if rot else ())]
    return out


def cull(cubes):
    """Leaves out every face that lies inside another box on the same bone."""
    flat = [q for q in cubes if len(q) < 6]
    out = []
    for q in cubes:
        if len(q) == 6:
            out.append(q)
            continue
        name, bone, a, b, paint = q
        hidden = set(paint.get('skip', ()))
        for face in FACES:
            pts = corners(face, a, b)
            i, step = {'north': (2, -1), 'south': (2, 1), 'east': (0, 1), 'west': (0, -1), 'up': (1, 1), 'down': (1, -1)}[face]
            pts = [tuple(v + (0.02 * step if k == i else 0) for k, v in enumerate(p)) for p in pts]
            if any(o is not q and o[1] == bone and all(o[2][k] <= p[k] <= o[3][k] for p in pts for k in range(3)) for o in flat):
                hidden.add(face)
        out.append((name, bone, a, b, {**paint, 'skip': tuple(hidden)}))
    return out


# --------------------------------------------------------------------------
# What they wear on the brim, carry in the hand and hang on the belt.

def flame(p, face):
    p.fill(G['gold'])
    if p.h > 1:
        p.row(-1, G['lamp'])


def candle(x, z, y, tall=4, wide=2.4, i=0):
    """A lit candle standing on the brim, its wax run down over the edge."""
    w = wide / 2
    def wax(p, face):
        cloth(p, WAX, face, 0.08)
        if face in SIDES:
            p.row(0, '#ffe9a8')
            p.set(p.w - 1, 2, shade(WAX, 0.86))
    return [box(f'candle{i}', 'head', (x - w, y, z - w), (x + w, y + tall, z + w), wax, skip=('down',)),
            box(f'flame{i}', 'head', (x - 0.7, y + tall, z - 0.7), (x + 0.7, y + tall + 2.2, z + 0.7), flame, skip=('down',)),
            box(f'drip{i}', 'head', (x - w - 0.8, y, z - w - 0.5), (x + w - 0.4, y + 0.9, z + w + 0.6), plain(shade(WAX, 0.94)), skip=('down',))]


def lamp(bone, x, y, z, i=0):
    """A small brass lamp, 4 wide and 6 tall, hanging from y."""
    def glass(p, face):
        p.fill(G['lamp'])
        if p.w > 2:
            p.col(p.w // 2, G['gold'])
    return [box(f'lamp_cap{i}', bone, (x - 1.8, y - 1.6, z - 1.8), (x + 1.8, y - 0.6, z + 1.8), plain(BRASS, 0.06)),
            box(f'lamp_ring{i}', bone, (x - 0.5, y - 0.6, z - 0.5), (x + 0.5, y + 0.6, z + 0.5), {'all': BRASS_D}, skip=('down',)),
            box(f'lamp_glass{i}', bone, (x - 1.4, y - 4.4, z - 1.4), (x + 1.4, y - 1.6, z + 1.4), glass, skip=('up', 'down')),
            box(f'lamp_foot{i}', bone, (x - 1.8, y - 5.4, z - 1.8), (x + 1.8, y - 4.4, z + 1.8), plain(BRASS_D, 0.06))]


HAND = (8, 6, -1)


def held(cubes, deg):
    return [about(q, HAND, 0, deg) for q in cubes]


WOODEN = {'all': lambda p, f: cloth(p, '#9a6b3f', f, 0.2)}


def pick(deg=-62):
    steel = edged(FE, FE_L, FE_D)
    return held([
        box('haft', 'arm_r', (7.3, -3.5, -1.7), (8.7, 18, -0.3), WOODEN, skip=('up',)),
        box('pick_eye', 'arm_r', (6.8, 15.2, -2.8), (9.2, 19, 0.8), steel),
        box('pick_fore', 'arm_r', (7.2, 16, -7.4), (8.8, 18.2, -2.8), steel, skip=('south',)),
        box('pick_tip', 'arm_r', (7.5, 14.6, -10.2), (8.5, 16.6, -7), plain(FE_L)),
        box('pick_aft', 'arm_r', (7.2, 16, 0.8), (8.8, 18.2, 5), steel, skip=('north',)),
        box('pick_end', 'arm_r', (7.5, 14.8, 4.7), (8.5, 16.8, 7.4), plain(FE_L)),
    ], deg)


def mattock(deg=-62):
    steel = edged(FE_D, FE, '#3f4347')
    return held([
        box('haft', 'arm_r', (7.2, -3.5, -1.8), (8.8, 19, -0.2), WOODEN, skip=('up',)),
        box('mattock_eye', 'arm_r', (6.6, 15.5, -3), (9.4, 20, 1), steel),
        box('mattock_blade', 'arm_r', (5.6, 16, -9), (10.4, 17.6, -3), edged(FE, FE_L)),
        box('mattock_edge', 'arm_r', (5.2, 15.6, -10.4), (10.8, 17, -9), plain(FE_L), skip=('south',)),
        box('mattock_axe', 'arm_r', (7.2, 14.4, 1), (8.8, 20.4, 5.4), edged(FE, FE_L)),
        box('mattock_wrap', 'arm_r', (7, 10.5, -2), (9, 12.5, 0), plain(BRICK_D)),
    ], deg)


def shovel(deg=-62):
    pan = lambda p, f: cloth(p, FE, f, 0.12).border(FE_L, 'lr').row(0, FE_L)
    return held([
        box('haft', 'arm_r', (7.4, -3, -1.7), (8.6, 12, -0.3), WOODEN, skip=('up',)),
        box('grip', 'arm_r', (6, -4.4, -1.7), (10, -3, -0.3), plain('#6d4726')),
        box('shovel_neck', 'arm_r', (7, 11, -2), (9, 14, 0), plain(FE_D)),
        box('shovel_pan', 'arm_r', (4.6, 14, -1.9), (11.4, 21, -0.7), pan),
        box('shovel_tip', 'arm_r', (6, 21, -1.8), (10, 23, -0.8), plain(FE_L), skip=('down',)),
        box('shovel_dirt', 'arm_r', (5.6, 15, -3.4), (10.4, 19.4, -1.9), plain('#6b4d38', 0.4), skip=('south',)),
    ], deg)


def trowel():
    return [box('trowel_grip', 'arm_r', (7.3, 5, -4.6), (8.7, 6.6, -1.4), plain('#9a6b3f')),
            box('trowel_neck', 'arm_r', (7.6, 5.4, -6), (8.4, 6.2, -4.6), plain(FE_D), skip=('north', 'south')),
            box('trowel_blade', 'arm_r', (6, 5.2, -11), (10, 5.9, -6), plain(FE_L)),
            box('trowel_tip', 'arm_r', (7, 5.2, -12.6), (9, 5.9, -11), plain(FE_L), skip=('south',)),
            box('mortar', 'arm_r', (6.6, 5.9, -10.6), (9.2, 7.2, -7), plain('#c9c2b4', 0.3), skip=('down',))]


def brick(name, bone, x, y, z, w=5.4, h=2.6, d=3, tone=0):
    c = (BRICK, BRICK_L, BRICK_D)[tone]
    return box(name, bone, (x, y, z), (x + w, y + h, z + d), edged(c, shade(c, 1.15), shade(c, 0.75), 0.25))


def pack_frame():
    """A carrying frame on the back with fifteen bricks roped on."""
    wood = plain('#7b5330', 0.2)
    out = [box('frame_foot', 'body', (-9.4, 11.2, 4.4), (9.4, 12.8, 11), wood),
           box('frame_l', 'body', (-7, 12.8, 4.2), (-5.4, 27, 5.4), wood), box('frame_r', 'body', (5.4, 12.8, 4.2), (7, 27, 5.4), wood)]
    courses = [(-8.6, 3, 5.6), (-7.6, 2, 7.4), (-8.6, 3, 5.6), (-8.2, 2, 7.8), (-5.6, 2, 5.4)]
    for r, (x0, n, w) in enumerate(courses):
        for k in range(n):
            out.append(brick(f'brick{r}{k}', 'body', x0 + k * (w + 0.15), 12.8 + r * 2.75, 5.4 + (0.3 if (r + k) % 2 else 0), w, 2.6, 5, (r * 2 + k) % 3))
    out += [box('rope', 'body', (-1.2, 12.6, 10.2), (0.2, 26.8, 11.4), plain('#cdb684', 0.3)),
            box('rope_top', 'body', (-1.2, 26.4, 4.6), (0.2, 27.2, 10.2), plain('#cdb684', 0.3), skip=('down', 'south')),
            box('strap_l', 'body', (-5, 11, -4.1), (-3.2, 21.4, -3.5), plain('#33211a'), skip=('south',)),
            box('strap_r', 'body', (3.2, 11, -4.1), (5, 21.4, -3.5), plain('#33211a'), skip=('south',))]
    return out


def pouch(x, z=-5.2, c='#7a4f2c'):
    return [box('pouch', 'body', (x, 7.4, z), (x + 4, 11, z + 2), plain(c)),
            box('pouch_flap', 'body', (x - 0.3, 10, z - 0.4), (x + 4.3, 11.6, z + 2), edged(shade(c, 0.8), None, shade(c, 0.6)), skip=('south',)),
            box('pouch_stud', 'body', (x + 1.5, 9.4, z - 0.7), (x + 2.5, 10.4, z - 0.2), {'all': BRASS}, skip=('south',))]


def belt_hammer(x=6.2):
    """A brick hammer through the belt, at the hip."""
    return [box('hammer_haft', 'body', (x, 4.6, 0.6), (x + 1.1, 11.6, 1.7), plain('#9a6b3f'), skip=('up',)),
            box('hammer_head', 'body', (x - 0.4, 11.2, -1.2), (x + 1.5, 13, 3.6), edged(FE, FE_L, FE_D))]


# --------------------------------------------------------------------------
# The figure.

def goblin(id, name, hat=None, extra=(), **kw):
    o = {**LOOK, **kw}
    skin = o['skin']
    skin_l, skin_d, skin_dd = shade(skin, 1.14), shade(skin, 0.8), shade(skin, 0.6)
    pink = mix(skin, '#d98a78', 0.6)
    coat, coat_d = o['coat'], shade(o['coat'], 0.74)

    def head(p, face):
        cloth(p, skin, face, 0.1)
        if face == 'north':
            p.row(0, skin_dd).row(1, skin_d)                                   # the brim's shadow
            for x in (2, 8):
                p.rect(x, 3, 3, 3, skin_dd)                                    # the eye sockets
                p.rect(x, 6, 3, 1, skin_d)
            p.rect(1, 7, 2, 1, mix(skin, '#c97b5a', 0.4)).rect(p.w - 3, 7, 2, 1, mix(skin, '#c97b5a', 0.4))
            if o['soot']:
                p.set(1, 5, shade(skin, 0.68)).set(p.w - 2, 8, shade(skin, 0.62)).set(p.w - 3, 8, shade(skin, 0.7)).set(2, 8, shade(skin, 0.72))
        elif face == 'south':
            p.row(-1, skin_d).row(-2, shade(skin, 0.9))                       # the neck
            p.rect(p.w // 2, 2, 1, p.h - 4, shade(skin, 0.9))
        elif face in ('east', 'west'):
            p.row(-1, skin_d).row(0, skin_dd)

    def jaw(p, face):
        cloth(p, skin_l if face == 'north' else skin, face, 0.08)
        if face == 'north':
            p.rect(1, 0, p.w - 2, 1, '#3a2018')                                # a wide mouth
            p.set(0, 0, skin_d).set(p.w - 1, 0, skin_d)
            p.rect(4, 2, p.w - 8, 1, skin_d)
        elif face == 'down':
            p.fill(skin_dd)

    def eye(p, face):
        p.fill(o['eye'])
        if face == 'north':
            p.rect(1, 0, 1, p.h, C['ink']).set(0, 0, '#fff6cf')

    def ear(p, face):
        cloth(p, skin, face, 0.08)
        if face == 'north' and p.w > 1 and p.h > 2:
            p.rect(1, 1, p.w - 1, p.h - 2, pink).row(-2, shade(pink, 0.82))
        elif face in SIDES:
            p.row(-1, skin_d)

    def torso(p, face):
        cloth(p, coat, face)
        if face not in SIDES:
            return
        p.row(-1, coat_d)
        if o['quilt']:
            for y in range(p.h):                                               # padded: stitched in diamonds
                for x in range(p.w):
                    if (x + y) % 4 == 0 or (x - y) % 4 == 0:
                        p.set(x, y, shade(coat, 0.8))
                    elif (x + y) % 4 == 2 and (x - y) % 4 == 2:
                        p.set(x, y, shade(coat, 1.18))
        if face == 'north':
            m = p.w // 2
            if not o['quilt'] and not o['long_coat']:
                p.rect(m - 2, 0, 4, p.h, o['shirt'])                           # the open coat
                p.rect(m - 3, 0, 1, p.h, coat_d).rect(m + 2, 0, 1, p.h, coat_d)
                p.set(m, 3, shade(o['shirt'], 0.7)).set(m, 6, shade(o['shirt'], 0.7))
            elif o['quilt']:
                p.rect(m - 1, 0, 1, p.h, shade(coat, 0.55))
        elif face == 'south' and not o['quilt']:
            p.rect(p.w // 2, 1, 1, p.h - 2, coat_d)
            if o['patch']:
                p.rect(2, 6, 3, 3, o['patch']).set(1, 7, IVORY).set(5, 6, IVORY)

    def belly(p, face):
        c = o['shirt'] if not (o['quilt'] or o['long_coat']) else coat
        torso(p, face) if c == coat else cloth(p, c, face)
        if face in SIDES:
            p.row(-1, shade(c, 0.76))
            if face == 'north' and c != coat:
                p.set(p.w // 2, 1, shade(c, 0.66)).set(p.w // 2, 4, shade(c, 0.66))
                p.col(0, coat).col(-1, coat).set(3, 3, shade(c, 0.82)).set(p.w - 4, 2, shade(c, 0.84))

    def sleeve(p, face):
        cloth(p, coat, face)
        if face in SIDES:
            p.row(0, shade(coat, 1.12))
            if o['quilt']:
                for y in range(2, p.h, 3):
                    p.row(y, shade(coat, 0.8))
            elif o['patch'] and face in ('east', 'north'):
                p.rect(1, 4, 2, 2, o['patch'])

    def hand(p, face):
        cloth(p, skin, face, 0.08)
        if face == 'north':
            p.rect(1, 2, 1, p.h - 2, skin_d)                                   # knuckles and fingers
            if p.w > 3: p.rect(3, 2, 1, p.h - 2, skin_d)
        elif face == 'down':
            p.fill(skin_d)

    def leg(p, face):
        t = o['trousers']
        cloth(p, t, face)
        if face == 'north' and o['patch']:
            p.rect(1, 1, 2, 2, o['patch'])

    boots = o['boots']
    head_y = 20
    cubes = both([
        box('leg', 'leg_r', (1.2, 4, -2.2), (5.6, 9.6, 2.2), leg, skip=('down',)),
        box('boot', 'leg_r', (0.8, 0.8, -2.8), (6.2, 5, 3), edged(boots, shade(boots, 1.5)), skip=('down',)),
        box('toe', 'leg_r', (0.6, 0.8, -5.8), (6.4, 3.4, -2.8), plain(boots), skip=('south', 'down')),
        box('toe_cap', 'leg_r', (1.4, 2.6, -7), (5.6, 4.4, -5), plain(BRASS_D if id == 'goblin_chief' else shade(boots, 1.35))),   # turned up at the end
        box('sole', 'leg_r', (0.5, 0, -6), (6.5, 0.8, 3.2), {'all': shade(boots, 0.6)}),
        box('sleeve', 'arm_r', (6.2, 11.4, -2.3), (10, 20.6, 2.3), sleeve, skip=('down',)),
        box('cuff', 'arm_r', (5.9, 10.2, -2.6), (10.3, 12.2, 2.6), plain(o['kerchief'] or shade(coat, 0.8)), skip=()),
        box('forearm', 'arm_r', (6.7, 7, -1.8), (9.5, 10.2, 1.8), plain(skin), skip=('up', 'down')),
        box('hand', 'arm_r', (6, 3.6, -2.4), (10, 7.4, 2.4), hand),
        box('thumb', 'arm_r', (5.2, 4.6, -3), (6.6, 6.8, -1), plain(skin_l)),
        box('eye', 'head', (1.5, 24.4, -6.7), (4.3, 26.8, -6), eye, skip=('south',)),
        about(box('brow', 'head', (0.9, 26.6, -7.4), (5.4, 28, -5.8), plain(o['whiskers'] or skin_d), skip=('south',)), (1, 27, -6.6), 2, 9),
        box('cheek', 'head', (3.7, 21.7, -6.7), (6.7, 24, -4.6), plain(skin_l, 0.06), skip=('south',)),
        box('tusk', 'head', (2.7, 21, -7.2), (3.6, 22.8, -6.4), {'all': IVORY}, skip=('down',)),
    ]) + [
        box('torso', 'body', (-6, 9, -3.5), (6, 20.8, 3.5), torso),
        box('belly', 'body', (-4.8, 9.8, -4.8), (4.8, 16, -3.5), belly, skip=('south',)),
        box('hunch', 'body', (-4.6, 14.6, 3.5), (4.6, 21.6, 5), plain(coat)),
        box('belt', 'body', (-6.4, 9.6, -5.2), (6.4, 11.6, 3.9), edged(o['belt'], shade(o['belt'], 1.4))),
        box('buckle', 'body', (-1.6, 9.2, -5.7), (1.6, 12, -5.2), lambda p, f: p.fill(BRASS).rect(1, 1, 1, 1, o['belt']), skip=('south',)),
        box('head', 'head', (-6.5, head_y + 1.4, -6), (6.5, 30, 5), head),
        box('jaw', 'head', (-5.2, head_y - 0.6, -6.4), (5.2, head_y + 1.8, 2.6), jaw),
        # The nose: out, along, and down at the end, with a wart on it.
        box('nose', 'head', (-1.4, 23.2, -9), (1.4, 26.6, -6), plain(skin), skip=('south',)),
        box('nose_mid', 'head', (-1.8, 22, -11.6), (1.8, 25.2, -8.6), plain(skin_l, 0.06)),
        box('nose_tip', 'head', (-1.5, 20.8, -13), (1.5, 23.6, -11.2), plain(mix(skin, '#c97b5a', 0.45), 0.06)),
        box('wart', 'head', (0.6, 24.9, -10.6), (1.6, 25.9, -9.6), {'all': skin_dd}, skip=('down',)),
    ]
    if o['ears'] == 'up':
        # Out past the brim and swept back, the tips up.
        r = [box('ear', 'head', (6.2, 21.4, -1.2), (11.6, 27.8, 0.8), ear, skip=('west',)),
             box('ear_mid', 'head', (11.4, 22.8, -1), (16, 27.6, 0.6), ear),
             box('ear_tip', 'head', (15.8, 24.4, -0.8), (19, 27.4, 0.4), plain(skin)),
             box('ear_point', 'head', (18.6, 26, -0.6), (20.8, 28.2, 0.2), plain(skin_l))]
        r = [about(q, (6.4, 25, 0), 1, -16) for q in r]
        ears = both(r)
        if o['notch']:
            ears = [q for q in ears if q[0] not in ('ear_tip_l', 'ear_point_l')]
        cubes += ears
    else:                                                                      # the oldest: they hang to the shoulders
        def droop(p, face):
            cloth(p, skin, face, 0.1)
            if face == 'north' and p.w > 2:
                p.rect(1, 0, p.w - 3, p.h - 2, mix(pink, skin, 0.45)).rect(2, 0, 1, p.h - 3, pink)
            if face in SIDES: p.row(-1, skin_d)
        cubes += both([
            box('ear', 'head', (6.2, 24, -1.2), (10.4, 28.8, 1), ear),
            about(box('ear_mid', 'head', (8.6, 16.8, -1), (12.8, 26.4, 0.8), droop), (10, 26, 0), 2, 7),
            about(box('ear_tip', 'head', (9.4, 12.2, -0.8), (12.6, 17.2, 0.6), plain(skin)), (10, 26, 0), 2, 7),
            box('ear_ring', 'head', (10.8, 12.6, -1.5), (13, 14.8, -0.9), lambda p, f: p.fill(BRASS).rect(1, 1, p.w - 2, 1, skin_d)),
            box('ear_tuft', 'head', (6.6, 25, -2.2), (9, 27, -1.2), plain(o['whiskers'] or skin), skip=('south',)),
        ])
    if o['kerchief']:
        k = o['kerchief']
        cubes += [box('kerchief', 'body', (-5.4, 18.4, -4.6), (5.4, 21, 4.2), plain(k), skip=('up',)),
                  box('kerchief_knot', 'body', (-1.4, 16, -5.2), (1.4, 19, -4.4), edged(shade(k, 0.85), None, k), skip=('south',))]
    cubes += list(hat(o) if hat else wide_hat(o))
    cubes = cull(cubes + list(extra))

    bones = [('body', None, (0, 9.5, 0)), ('head', 'body', (0, 20.5, 0)), ('arm_l', 'body', (-8, 19.4, 0)),
             ('arm_r', 'body', (8, 19.4, 0)), ('leg_l', None, (-3.4, 9.2, 0)), ('leg_r', None, (3.4, 9.2, 0))]
    anim = {'leg_l': swing(28), 'leg_r': swing(-28), 'arm_l': swing(-22), 'arm_r': swing(12),
            'head': [(1, (0, -4, 0)), (13, (0, 4, 0)), (25, (0, -4, 0))]}
    tris = triangles(cubes)
    assert tris <= 1050, (id, tris)
    # Standing for its picture, as it stands in the game.
    still = {b: (0, 0, 0) for b in ('leg_l', 'leg_r', 'arm_l', 'arm_r', 'head')}
    return dict(id=id, name=name, bones=bones, cubes=cubes, anim=anim, rest={}, scale=SCALE, join=True, show=still)


def wide_hat(o, y=29.2):
    """A wide felt hat, dented on top, the brim let down at the sides."""
    c, b = o['felt'], o['band']
    w, tall = o['brim'], o['crown']
    felt = lambda p, f: cloth(p, c, f, 0.18)
    def crown(p, f):
        cloth(p, c, f, 0.18)
        if f in SIDES: p.row(-1, b).row(-2, shade(b, 1.3))
    def brim(p, f):
        cloth(p, c, f, 0.18)
        if f in SIDES: p.fill(shade(c, 0.78))
        elif f == 'down': p.fill(shade(c, 0.55))
        else: p.border(shade(c, 1.22))
    return [box('hat_brim', 'head', (-w, y, -w - 0.6), (w, y + 1.2, w - 0.8), brim),
            box('hat_side_l', 'head', (-w - 1.8, y - 0.5, -w + 3), (-w, y + 0.7, w - 3.8), brim),
            box('hat_side_r', 'head', (w, y - 0.5, -w + 3), (w + 1.8, y + 0.7, w - 3.8), brim),
            box('hat_crown', 'head', (-6.2, y + 1.2, -5.6), (6.2, y + 1.2 + tall, 5), crown, skip=('down',)),
            box('hat_top', 'head', (-4.6, y + 1.2 + tall, -3.4), (4.6, y + 2.6 + tall, 4), felt, skip=('down',))]


def miner_hat(o):
    return wide_hat(o) + candle(0, -8, 30.4, 4)


def lamp_hat(o):
    """A lamp hung out in front of the brim on an iron hook, goggles round the crown."""
    lens = lambda p, f: p.fill(BRASS).rect(1, 1, max(1, p.w - 2), max(1, p.h - 2), '#9fd8d0')
    return wide_hat(o) + [
        box('hook', 'head', (6.6, 30.4, -13.4), (7.8, 31.4, -6), plain('#6d7276')),
        box('goggle_l', 'head', (-4.6, 31.4, -7), (-0.8, 35, -5.6), lens, skip=('south',)),
        box('goggle_r', 'head', (0.8, 31.4, -7), (4.6, 35, -5.6), lens, skip=('south',)),
        box('goggle_strap', 'head', (-6.5, 32.4, -5.9), (6.5, 34, 5.3), plain('#2a1c15'), skip=('up', 'down')),
    ] + lamp('head', 7.2, 31, -13)


def bent_hat(o):
    """A straw-coloured hat burnt at one edge, two candle ends side by side."""
    return wide_hat(o) + candle(-2.6, -8, 30.4, 2.6, i=0) + candle(1.8, -8.2, 30.4, 4.6, i=1)


def keeper_hat(o):
    """Flat and wide, with coins and a pencil in the band and a candle on the shelf of it."""
    return wide_hat(o) + candle(6.4, -7.4, 30.4, 3.4) + [
        box('coin1', 'head', (-4.8, 31, -6.4), (-2, 33.8, -5.6), lambda p, f: p.fill(BRASS).set(1, 1, BRASS_D), skip=('south',)),
        box('coin2', 'head', (-1.6, 31, -6.4), (1.2, 33.8, -5.6), lambda p, f: p.fill('#e6bd58').set(1, 1, BRASS_D), skip=('south',)),
        about(box('pencil', 'head', (6.2, 29.8, -2.4), (7.2, 37.4, -1.4), lambda p, f: cloth(p, '#b8453a', f).row(0, '#2b1d12').row(1, IVORY)), (6.6, 31, -2), 0, -18),
    ]


def pot_hat(o):
    """The guard's: a cooking pot turned over, rim, rivets, handle and all."""
    def pot(p, f):
        cloth(p, FE, f, 0.12)
        if f in SIDES:
            p.row(0, FE_L).row(-2, FE_D)
            for x in range(1, p.w, 4): p.set(x, p.h - 2, FE_L)
            p.set(3, 2, SOOT).set(4, 3, SOOT).set(p.w - 4, 1, FE_D)
        elif f == 'up':
            p.border(FE_L)
            p.rect(p.w // 2 - 2, p.h // 2 - 2, 4, 4, FE_D)
    rim = lambda p, f: (cloth(p, FE_D, f, 0.12), p.border(FE_L) if f == 'up' else None)
    y = 29
    return [box('pot_rim', 'head', (-9.6, y, -9), (9.6, y + 1.2, 8.4), rim),
            box('pot', 'head', (-7, y + 1.2, -6.4), (7, y + 7, 5.8), pot, skip=('down',)),
            box('pot_base', 'head', (-5.4, y + 7, -4.8), (5.4, y + 8, 4.2), rim, skip=('down',)),
            box('pot_handle', 'head', (-1.2, y + 3.4, 5.8), (1.2, y + 4.8, 13.4), plain('#3b3634'), skip=('north',)),
            box('pot_knob', 'head', (-1.7, y + 3, 13.4), (1.7, y + 5.2, 15), plain('#7b5330')),
            ] + candle(0, -7.6, y + 1.2, 3.4)


def chief_hat(o):
    """Tall and very old, three candles run together on the brim, a feather of brass."""
    return wide_hat(o) + candle(-3, -8.2, 30.4, 2.8, i=0) + candle(0, -8.4, 30.4, 5, i=1) + candle(3, -8, 30.4, 3.4, i=2) + [
        box('hat_plate', 'head', (-2.4, 33.4, -6.4), (2.4, 38, -5.6), lambda p, f: p.fill(BRASS).border(BRASS_D).stamp(['#.#', '.#.', '#.#'], {'#': BRASS_D}), skip=('south',)),
    ]


# --------------------------------------------------------------------------
# What makes each one who they are.

def abacus():
    """Held in front in the left hand: a wooden frame and three rows of beads."""
    def frame(p, f):
        if f in ('north', 'south'):
            p.fill('#e9dcb4').border('#7b5330')
            for r, (c, xs) in enumerate((('#b8453a', (2, 3, 4, 8, 9)), ('#2f8f7d', (2, 6, 7, 8, 9)), (BRASS, (2, 3, 7, 8, 9)))):
                y = 2 + r * 3
                p.rect(1, y, p.w - 2, 1, '#6b5a40')
                for x in xs:
                    p.rect(x, y - 1, 1, 2, c)
        else:
            p.fill('#7b5330')
    return [box('abacus', 'arm_l', (-14, 2, -4.6), (-2.4, 12, -3), frame),
            box('abacus_top', 'arm_l', (-14.6, 12, -5), (-1.8, 13.2, -2.6), plain('#5d3d22')),
            box('abacus_foot', 'arm_l', (-14.6, 0.9, -5), (-1.8, 2, -2.6), plain('#5d3d22'))]


def ear_trumpet():
    """A brass horn out of the right ear and past the brim, wider at each step."""
    def rim(p, f):
        p.fill(BRASS)
        if f in ('up',): p.rect(1, 1, p.w - 2, p.h - 2, '#4a3410')
        elif f in SIDES: p.row(0, '#f4d271').row(-1, BRASS_D)
    r = [box('horn1', 'head', (8.2, 25.4, -3.4), (10, 29, -1.6), plain(BRASS, 0.05)),
         box('horn2', 'head', (7.6, 29, -4), (10.6, 32, -1), edged(BRASS, None, BRASS_D, 0.05)),
         box('horn3', 'head', (6.7, 32, -4.9), (11.5, 34.4, -0.1), edged(BRASS, None, BRASS_D, 0.05)),
         box('horn4', 'head', (5.6, 34.4, -6), (12.6, 36.4, 1), rim)]
    return [about(q, (9, 26, -2.5), 2, -68) for q in r]


def loupe():
    return [box('loupe', 'head', (-4.9, 23.8, -8), (-1, 27.6, -6.6), lambda p, f: p.fill(BRASS) if f != 'north' else p.fill('#bfe9e2').border(BRASS).set(1, 1, '#ffffff'), skip=('south',)),
            box('loupe_arm', 'head', (-7, 25.4, -7.4), (-4.9, 26.4, -6), plain(BRASS_D), skip=('east',))]


def apron(c='#d8c8a0'):
    def bib(p, f):
        cloth(p, c, f, 0.16)
        if f == 'north':
            p.border(shade(c, 0.78), 'lrb')
            p.set(2, p.h - 3, '#4a4038').set(3, p.h - 3, '#4a4038').set(6, p.h - 5, '#6b5a48')   # ink on it
    def pocket(p, f):
        cloth(p, shade(c, 0.86), f).row(0, shade(c, 0.6))
    return [box('bib', 'body', (-4.4, 11.6, -5.4), (4.4, 19.4, -4.6), bib),
            box('apron', 'body', (-5.2, 3.8, -5.6), (5.2, 9.8, -4.6), bib),
            box('apron_pocket', 'body', (-3.4, 5.4, -6.4), (3.4, 8.8, -5.6), pocket, skip=('south',)),
            box('note', 'body', (-2.4, 8, -6.2), (0.4, 10.4, -5.7), {'all': '#f4e7c5'}, skip=('south', 'down')),
            box('rule', 'body', (1.2, 7.6, -6.2), (2.2, 11.4, -5.7), {'all': BRASS}, skip=('south', 'down'))]


def pan_lid():
    """The guard's shield, off the same pot: eight-sided, a rim, a knob in the middle."""
    def disc(p, f):
        cloth(p, FE, f, 0.12)
        if f == 'north': p.border(FE_L, 't').border(FE_D, 'b')
        elif f == 'south': cloth(p, '#7b5330', None)
        else: p.fill(FE_L)
    def ring(p, f):
        cloth(p, FE, f, 0.1)
        if f == 'north': p.border(FE_D)
        else: p.fill(FE_D)
    x, y = -9, 8.6
    return [box('lid', 'arm_l', (x - 5.2, y - 7.6, -4.6), (x + 5.2, y + 7.6, -3.4), disc),
            box('lid_l', 'arm_l', (x - 7.6, y - 5.2, -4.6), (x - 5.2, y + 5.2, -3.4), disc, skip=('east',)),
            box('lid_r', 'arm_l', (x + 5.2, y - 5.2, -4.6), (x + 7.6, y + 5.2, -3.4), disc, skip=('west',)),
            box('lid_dome', 'arm_l', (x - 4.4, y - 4.4, -5.8), (x + 4.4, y + 4.4, -4.6), ring, skip=('south',)),
            box('lid_stem', 'arm_l', (x - 0.8, y - 0.8, -7), (x + 0.8, y + 0.8, -5.8), {'all': FE_D}, skip=('north', 'south')),
            box('lid_knob', 'arm_l', (x - 1.9, y - 1.9, -8.8), (x + 1.9, y + 1.9, -7), plain('#7b5330')),
            box('lid_dent', 'arm_l', (x + 1.8, y + 4.8, -5), (x + 4.2, y + 6.6, -4.6), {'all': FE_D}, skip=('south',))]


def padded_skirt(c):
    def f(p, face):
        cloth(p, c, face)
        if face in SIDES:
            for x in range(2, p.w, 3): p.rect(x, 0, 1, p.h, shade(c, 0.8))
            p.row(-1, BRASS_D)
    return [box('padded_skirt', 'body', (-6.8, 5, -4.4), (6.8, 9.8, 4.2), f, skip=('up',)),
            box('shoulder_l', 'body', (-11, 18.6, -3.2), (-5, 21.8, 3.2), edged(shade(c, 0.86), shade(c, 1.2), BRASS_D)),
            box('shoulder_r', 'body', (5, 18.6, -3.2), (11, 21.8, 3.2), edged(shade(c, 0.86), shade(c, 1.2), BRASS_D)),
            box('collar', 'body', (-5.6, 19.8, -4.4), (5.6, 21.6, 4.4), edged(shade(c, 0.7), shade(c, 1.1)), skip=())]


def old_coat(c):
    """A long coat open at the front, brass buttons down both sides, a worn trim."""
    trim = '#b08a3a'
    def tail(p, f):
        cloth(p, c, f)
        if f in SIDES:
            p.row(-1, trim)
            for x in range(3, p.w - 1, 4): p.rect(x, 1, 1, p.h - 2, shade(c, 0.8))
    out = [box('coat_back', 'body', (-6.6, 2.4, 1.4), (6.6, 9.8, 4.4), tail, skip=('up',)),
           box('coat_l', 'body', (-6.8, 2.4, -4.6), (-2, 9.8, 1.6), tail, skip=('up',)),
           box('coat_r', 'body', (2, 2.4, -4.6), (6.8, 9.8, 1.6), tail, skip=('up',)),
           box('lapel_l', 'body', (-4.8, 14.6, -5), (-1.6, 20.6, -3.4), edged(trim, shade(trim, 1.2), shade(trim, 0.7)), skip=('south',)),
           box('lapel_r', 'body', (1.6, 14.6, -5), (4.8, 20.6, -3.4), edged(trim, shade(trim, 1.2), shade(trim, 0.7)), skip=('south',))]
    i = 0
    for x in (-3.6, 2.4):
        for y in (12, 14.2, 7.2, 4.4):
            z = -5.2 if y < 10 else -5.4
            out.append(box(f'button{i}', 'body', (x, y, z), (x + 1.3, y + 1.3, z + 0.7), {'all': '#f0c95a'}, skip=('south',)))
            i += 1
    return out


def key_ring():
    """As big as a plate, at the left hip: four sides of brass and three keys."""
    x, z = -9.4, -4.4
    b = plain(BRASS, 0.06)
    out = [box('ring_top', 'body', (x, 9.6, z), (x + 6, 10.8, z + 1), b), box('ring_low', 'body', (x, 4.8, z), (x + 6, 6, z + 1), b),
           box('ring_l', 'body', (x - 0.6, 5.6, z), (x + 0.6, 10, z + 1), b), box('ring_r', 'body', (x + 5.4, 5.6, z), (x + 6.6, 10, z + 1), b)]
    for i, (kx, len_, c) in enumerate(((x + 0.2, 5, FE_L), (x + 2.4, 6.4, '#f0c95a'), (x + 4.6, 4.4, '#b8743a'))):
        out += [box(f'key{i}', 'body', (kx, 5.2 - len_, z - 0.6 - i * 0.1), (kx + 1.1, 5.6, z + 0.5), plain(c, 0.05)),
                box(f'key_bit{i}', 'body', (kx + 1.1, 5.4 - len_, z - 0.5), (kx + 2.3, 7.2 - len_, z + 0.4), plain(shade(c, 0.85), 0.05), skip=('west',))]
    return out


def whiskers(c):
    return [box('beard', 'head', (-3.6, 14.4, -7), (3.6, 20.6, -5), edged(c, None, shade(c, 0.8), 0.25)),
            box('beard_tip', 'head', (-1.8, 11.6, -6.8), (1.8, 14.4, -5.4), plain(shade(c, 0.92), 0.25), skip=('up',)),
            box('side_l', 'head', (-7, 20, -5), (-5.6, 24, -1.6), plain(c, 0.25), skip=('east',)),
            box('side_r', 'head', (5.6, 20, -5), (7, 24, -1.6), plain(c, 0.25), skip=('west',))]


def cane():
    return [box('cane', 'arm_r', (7.4, -0.4, -3.8), (8.8, 17, -2.4), WOODEN, skip=('down',)),
            box('cane_ferrule', 'arm_r', (7.2, -0.6, -4), (9, 1.2, -2.2), plain(BRASS_D)),
            box('cane_head', 'arm_r', (6.8, 16.4, -4.4), (9.4, 18.8, -1.8), edged(BRASS, '#f4d271', BRASS_D, 0.05)),
            box('cane_beak', 'arm_r', (7.3, 16.6, -7.2), (8.9, 18, -4.4), plain(BRASS, 0.05), skip=('south',))]


GOBLINS = [
    goblin('goblin_miner', 'Goblin miner', hat=miner_hat, kerchief='#a8442f', patch='#8d6a45',
           extra=pick() + pouch(1.6) + belt_hammer(-7.4)),
    goblin('goblin_miner_1', 'Goblin miner 2', hat=lamp_hat, skin='#94a83c', coat='#4a5257', shirt='#b9a06c', trousers='#5d4a35', band='#8a5a2a', felt='#4a3a30',
           patch='#a8503a', notch=True, extra=shovel() + pouch(-5.6, c='#5b3a22') + [
               box('coil', 'body', (6.2, 7, -2.6), (7.6, 12, 2.6), lambda p, f: cloth(p, '#cdb684', f, 0.3).border('#8f7a4c'), skip=('west',)),
           ]),
    goblin('goblin_miner_2', 'Goblin miner 3', hat=bent_hat, skin='#6c9450', coat='#8d6a45', shirt='#a8503a', trousers='#3f4348', band='#7a3a2a', felt='#b08d4e',
           extra=pack_frame() + trowel() + [brick('hand_brick', 'arm_l', -11.4, 2.4, -5.6, 6.8, 3, 3.6, 1)]),
    goblin('goblin_keeper', 'Goblin keeper', hat=keeper_hat, skin='#88a94c', coat='#3f5a52', shirt='#d8c8a0', trousers='#5a4636', soot=False, crown=3, brim=9.6,
           extra=apron() + abacus() + ear_trumpet() + loupe()),
    goblin('goblin_guard', 'Goblin guard', hat=pot_hat, skin='#73963a', coat=BRICK, quilt=True, trousers='#3a332e', boots='#26201c',
           extra=padded_skirt(BRICK) + pan_lid() + mattock()),
    goblin('goblin_chief', 'Goblin chief', hat=chief_hat, skin='#90a070', eye='#e8b23a', coat='#4b2f4a', shirt='#d8c8a0', long_coat=True, whiskers='#e9e2d0',
           trousers='#3a332e', ears='hang', soot=False, crown=9, brim=9.6, extra=old_coat('#4b2f4a') + key_ring() + whiskers('#e9e2d0') + cane()),
]
