"""
Soldiers, guards, archers, kings and the strangers on the road: one figure in
small pixels (a pixel here is 0.625 of a villager's), with real shapes where
person() in people.py had paint. A chest wider than the waist, a hood you look
into, helms with a dome and cheek plates, layered shoulder plates, capes in
two lengths, kite shields. (Owner, 31 December: the gods "look low quality",
"check for others and improve them".) Settlers and citizens stay in people.py.

A figure is about 51 pixels tall to the crown of the head. The bones have the
names every person's have, so src/render/personPose.js moves them, and what is
in the hand sits where it did.
"""
from lib import *
from lib import _hash
from people import cloth, shade, mix, SKIN
from goblins import about, both, cull, plain, edged
from gods import at, drape, feather, SIDES

SCALE = 0.625
STEEL, STEEL_L, STEEL_D = '#b9c3c6', '#e3ecea', '#87959a'
GOLD, GOLD_L, GOLD_D = '#ecba48', '#ffe08c', '#a87a22'
IRON, IRON_L, IRON_D = '#45434e', '#676472', '#2a2830'
WOOD, WOOD_D = '#9a6b3f', '#6d4726'
HAND = (10, 21, 0)

LOOK = dict(
    skin='mid', hair='#4a2e19', eye='#3a2a1c', beard=None, long_beard=False, glow=None, void=False,
    coat='#5a7a8a', shirt=None, trousers='#4a3a30', boots='#38281c', belt='#4a2e19', buckle=GOLD, trim=None,
    plate=None, tabard=None, emblem=None, robe=False, fur=None,
    hat=None, hatColour=None, hatTrim=None, plume=None, horns=None, helm_wings=False, gem=G['teal'], mask=None,
    cape=None, capeTrim=None, scarf=None, apron=None, satchel=None, pack=None, quiver=None,
    gear=None, gearColour=None, gearGlow=None, shield=None, wings=False, goblin=False, scale=1,
)


def metal(c, trim=None, band=False):
    """Beaten plate: lit along the top, dark along the foot, a rivet at each corner."""
    l, d = mix(c, '#ffffff', 0.28), shade(c, 0.72)
    def f(p, face):
        cloth(p, c, face, 0.1)
        if face in SIDES:
            p.row(0, l)
            if p.h > 2: p.row(-1, trim or d)
            if p.h > 4 and p.w > 4: p.set(1, 1, d).set(p.w - 2, 1, d)
            if band and p.h > 5: p.row(p.h // 2, d).row(p.h // 2 + 1, l)
        elif face == 'up' and trim:
            p.border(trim)
    return f


# --------------------------------------------------------------------------

def folk(id, name, extra=(), **kw):
    o = {**LOOK, **kw}
    skin, skin2 = SKIN[o['skin']]
    coat, trim, plate = o['coat'], o['trim'], o['plate']
    coat_d, coat_l = shade(coat, 0.78), shade(coat, 1.12)
    hair, void = o['hair'], o['void']
    helmed = o['hat'] in ('helm', 'visor', 'mask')
    q = []

    def head(p, face):
        if void:
            p.fill('#0e0c12')
        else:
            cloth(p, skin, face, 0.07)
        if face == 'north':
            w, m = p.w, p.w // 2
            if not void:
                p.rect(0, 0, w, 2, hair if hair and not helmed else shade(skin, 0.7))
                p.row(2, shade(skin, 0.84))
                p.row(-1, shade(skin, 0.84))
            g = o['glow']
            for side in (0, 1):
                x = (lambda k: k) if side == 0 else (lambda k: w - 1 - k)
                if g:
                    for k in (1, 2, 3): p.set(x(k), 5, g)
                    for k in (2, 3): p.set(x(k), 6, g)
                else:
                    for k in (1, 2, 3): p.set(x(k), 3 if k < 3 else 4, shade(hair or skin2, 0.85))
                    for y in (5, 6): p.set(x(1), y, C['white']).set(x(2), y, C['white']).set(x(3), y, o['eye'])
                    p.set(x(2), 6, o['eye']).set(x(3), 6, C['ink'])
                    p.set(x(1), 8, mix(skin, C['pink'], 0.35)).set(x(2), 8, mix(skin, C['pink'], 0.35))
            if not void:
                p.rect(m - 1, 9, 3, 1, shade(skin2, 0.62))
        elif not void and face in ('east', 'west', 'south') and hair and not helmed:
            p.rect(0, 0, p.w, 3, hair)

    # --- the legs
    boots, tr = o['boots'], coat if o['robe'] else o['trousers']     # a robe's own cloth where a stride parts it
    def trouser(p, face):
        cloth(p, tr, face)
        if face == 'north': p.rect(1, p.h - 5, 3, 1, shade(tr, 0.84)).rect(2, p.h - 3, 3, 1, shade(tr, 0.84))
    if plate:
        q += both([
            at('thigh', 'leg_r', (3.8, 9, 0), (6.2, 11.4, 6.8), metal(shade(plate, 0.8), band=True), skip=('down',)),
            at('knee', 'leg_r', (3.8, 9, -3.2), (5.4, 4.4, 2.6), metal(plate, trim)),
            at('greave', 'leg_r', (3.8, 1, 0), (6.8, 9, 7.2), metal(plate, trim), skip=('down',)),
            at('shin', 'leg_r', (3.8, 2.6, -4), (3.4, 6.4, 1.2), metal(mix(plate, '#ffffff', 0.12)), skip=('south',)),
            at('sabaton', 'leg_r', (3.8, 0.8, -5), (6, 3, 3.4), metal(shade(plate, 0.86)), skip=('south', 'down')),
            at('sole', 'leg_r', (3.8, 0, -1.2), (6.8, 0.9, 10.6), {'all': shade(boots, 0.6)}),
        ])
    else:
        q += both([
            at('thigh', 'leg_r', (3.8, 8, 0), (6.2, 12.4, 6.6), trouser, skip=('down',)),
            at('boot', 'leg_r', (3.8, 0.9, 0.2), (6.6, 7.6, 7), edged(boots, None, shade(boots, 0.7)), skip=('down',)),
            at('boot_cuff', 'leg_r', (3.8, 7.4, 0.2), (7.2, 2, 7.6), plain(shade(boots, 1.35))),
            at('toe', 'leg_r', (3.8, 0.9, -4.6), (6, 3.2, 3), plain(shade(boots, 1.12)), skip=('south', 'down')),
            at('sole', 'leg_r', (3.8, 0, -1.1), (6.8, 0.9, 10.2), {'all': shade(boots, 0.6)}),
        ])

    # --- the trunk
    def chest(p, face):
        cloth(p, plate and shade(plate, 0.82) or coat, face)
        if plate or face not in SIDES: return
        if face == 'north' and o['shirt']:
            m = p.w // 2
            for y in range(p.h):                                             # an open collar, buttoned lower down
                k = max(1, 4 - y // 2)
                p.rect(m - k, y, k * 2, 1, o['shirt'])
                p.set(m - k - 1, y, coat_d).set(m + k, y, coat_d)
            p.set(m, 7, GOLD_D)
        elif face == 'north':
            m = p.w // 2
            p.rect(m, 3, 1, p.h - 3, coat_d).rect(m - 2, 0, 4, 1, coat_d).rect(m - 1, 1, 2, 2, coat_d)
            p.rect(2, 3, 1, 5, coat_l)
        elif face == 'south':
            p.rect(p.w // 2, 0, 1, p.h, coat_d)
    def waist(p, face):
        cloth(p, plate and shade(plate, 0.62) or coat, face)
        if plate:
            for y in range(0, p.h, 2): p.row(y, shade(plate, 0.5))            # mail
        elif face == 'north' and o['shirt']:
            p.rect(p.w // 2 - 1, 0, 2, p.h, o['shirt'])
    def hem(p, face):
        cloth(p, coat, face)
        if face in SIDES:
            for x in range(1, p.w, 4): p.rect(x, 0, 1, p.h, coat_d)
            p.row(-1, trim or shade(coat, 0.62))
            if trim: p.row(-2, shade(trim, 0.8))
    if plate:
        q += [at('hips', 'body', (0, 18, 0), (13.6, 4, 7.8), metal(shade(plate, 0.7))),
              at('fauld_a', 'body', (0, 17.6, 0), (15, 3.2, 9.2), metal(plate, trim), skip=('up',)),
              at('fauld_b', 'body', (0, 14.8, 0), (15.8, 3.2, 10), metal(shade(plate, 0.88), trim), skip=())]
    elif o['robe']:
        q += [at('robe', 'body', (0, 2.4, 0), (15, 19, 9.6), drape(coat, trim), skip=('up',)),
              at('robe_over', 'body', (0, 8, 0), (16, 13.6, 10.6), over(coat, trim), skip=('up',))]
    else:
        q += [at('hem', 'body', (0, 14.6, 0), (14.4, 7 if o['belt'] else 9, 8.6), hem, skip=('up',) if o['belt'] else ())]
    q += [at('waist', 'body', (0, 23, 0), (12.8, 5, 7.4), waist, skip=('up', 'down')),
          at('chest', 'body', (0, 27.6, 0), (15.6, 10.8, 8.8), chest)]
    if o['belt']:
        q += [at('belt', 'body', (0, 21, 0), (14.4 if not o['robe'] else 15.4, 2.6, 8.8 if not o['robe'] else 10), edged(o['belt'], shade(o['belt'], 1.3), shade(o['belt'], 0.7)))]
        if o['buckle']:
            q += [at('buckle', 'body', (0, 20.6, -4.8 if not o['robe'] else -5.4), (3.6, 3.4, 1), buckle(o['buckle']), skip=('south',))]
    if plate:
        def breast(p, face):
            metal(plate, trim)(p, face)
            if face == 'north':
                p.col(0, trim or shade(plate, 0.7)).col(-1, trim or shade(plate, 0.7))
                if o['emblem']: badge(p, *o['emblem'])
                else: p.rect(p.w // 2, 1, 1, p.h - 2, mix(plate, '#ffffff', 0.3))
        q += [at('breast', 'body', (0, 28.6, -4.7), (13, 9.4, 2), breast, skip=('south',)),
              at('belly', 'body', (0, 23.6, -4), (11.2, 5.4, 1.8), metal(shade(plate, 0.9), band=True), skip=('south',)),
              at('back', 'body', (0, 26, 4.6), (13, 11.6, 1.6), metal(plate, trim), skip=('north',)),
              at('gorget', 'body', (0, 37.6, 0), (10, 2.6, 8.4), metal(plate, trim), skip=('down',))]
    elif o['tabard']:
        a, b = o['tabard']
        def tab(p, face):
            cloth(p, a, face, 0.08)
            if face in ('north', 'south'):
                p.col(0, b).col(-1, b)
                if face == 'north' and o['emblem']: badge(p, *o['emblem'])
        def tail(p, face):
            tab_ = cloth(p, a, face, 0.08)
            if face in ('north', 'south'): tab_.col(0, b).col(-1, b).row(-1, b).row(-2, mix(b, '#ffffff', 0.3)).rect(p.w // 2, 0, 1, p.h - 2, shade(a, 0.84))
        q += [at('tabard', 'body', (0, 23.4, -4.6), (9.6, 14.4, 1), tab, skip=('south',)), at('tabard_tail', 'body', (0, 9.6, -4.7), (8.6, 11.6, 0.9), tail),
              at('tabard_back', 'body', (0, 23.4, 4.6), (9.6, 14.4, 1), tab, skip=('north',)), at('tabard_back_tail', 'body', (0, 9.6, 4.7), (8.6, 11.6, 0.9), tail),
              at('collar', 'body', (0, 37.4, 0), (9.4, 2, 7.8), plain(b), skip=('down',))]
    elif not o['fur'] and not void:
        c = trim or (o['shirt'] or coat_d)
        q += both([at('collar', 'body', (2.8, 36.4, -3.6), (4.4, 2.4, 2.6), plain(c), turn=(2, 12))]) + [at('collar_back', 'body', (0, 37, 2), (9, 2.6, 5), plain(c), skip=('down',))]
    if o['fur']:
        f_ = lambda p, face: tuft(p, o['fur'], face)
        q += [at('fur', 'body', (0, 35.4, 0.6), (19, 4.4, 12), f_), at('fur_l', 'body', (-6.4, 31.4, -4.8), (4.6, 5, 2.4), f_), at('fur_r', 'body', (6.4, 31.4, -4.8), (4.6, 5, 2.4), f_)]

    # --- the arms
    def hand(p, face):
        cloth(p, '#15121a' if void else skin, face, 0.06)
        if face in ('north', 'east', 'west'):
            for x in range(1, p.w, 2): p.rect(x, 2, 1, p.h - 2, '#26212e' if void else skin2)
    if plate:
        q += both([
            at('upper', 'arm_r', (10, 28.6, 0), (5.2, 8.6, 5.8), metal(shade(plate, 0.76), band=True), skip=('down',)),
            at('vambrace', 'arm_r', (10, 22, 0), (5.8, 7, 6.2), metal(plate, trim)),
            at('gauntlet', 'arm_r', (10, 18.4, 0), (5, 4.4, 5.6), metal(shade(plate, 0.8), shade(plate, 0.6)), skip=('up',)),
            at('pauldron', 'arm_r', (10.8, 34.2, 0), (8.4, 4.6, 9), metal(plate, trim), turn=(2, -12)),
            at('pauldron_top', 'arm_r', (10, 38.4, 0), (5.6, 1.6, 6.4), metal(mix(plate, '#ffffff', 0.1)), turn=(2, -12), skip=('down',)),
            at('pauldron_low', 'arm_r', (11.2, 31.6, 0), (7, 3.4, 7.8), metal(shade(plate, 0.86), trim), turn=(2, -12), skip=('up',)),
        ])
    else:
        cuff = trim or coat_d
        wide = o['robe'] and not void
        q += both([
            at('upper', 'arm_r', (10, 28, 0), (5.4, 10.4, 6), edged(coat, coat_l), skip=('down',)),
            at('sleeve', 'arm_r', (10, 23.4, 0), (6.6, 6.2, 7.4) if wide else (5.8, 5.4, 6.4), edged(coat if wide else shade(coat, 0.92), None, cuff)),
            at('bracer', 'arm_r', (10, 21.4, 0), (5.2, 2.4, 5.6), plain(shade(o['belt'] or coat, 1.1)), skip=('up',)),
            at('hand', 'arm_r', (10, 18, 0), (4.6, 4, 5), hand, skip=('up',)),
        ])
        if o['gear'] and o['belt'] and not o['robe']:
            q += both([at('shoulder', 'arm_r', (10.4, 35.2, 0), (6.8, 3.6, 7.4), edged(shade(o['belt'], 1.15), shade(o['belt'], 1.5), trim or shade(o['belt'], 0.7)), turn=(2, -8))])

    # --- the head
    q += [at('neck', 'head', (0, 37.6, 0), (5.4, 2.6, 5.4), {'all': skin2 if not void else '#0e0c12'}, skip=('up', 'down')),
          at('skull', 'head', (0, 39.6, 0), (10.8, 11, 10.8), head)]
    if not void and o['hat'] not in ('visor', 'mask'):
        q += [at('nose', 'head', (0, 42.6, -6), (2, 3.2, 1.4), plain(mix(skin, skin2, 0.4)), skip=('south',))]
        if o['hat'] not in ('helm', 'hood') and not o['goblin']:
            q += both([at('ear', 'head', (5.8, 43, 0.4), (1.1, 3.2, 2.4), plain(skin2), skip=('west',))])
    if hair and o['hat'] not in ('helm', 'visor', 'mask', 'hood') and not void:
        hp = strands(hair)
        q += [at('hair_back', 'head', (0, 41.4, 5), (11.8, 9.4, 2.2), hp)] + both([at('hair_side', 'head', (5.6, 45, 1.8), (1.4, 5.8, 6.6), hp)])
        if o['hat'] in (None, 'crown'):
            q += [at('hair_top', 'head', (0, 49.8, 0.2), (12, 2.4, 11.8), hp), at('fringe', 'head', (-2, 48, -5.7), (7, 2.4, 1.2), hp, skip=('south',))]
    if o['beard']:
        whisk = strands(o['beard'])
        q += [at('beard', 'head', (0, 38.4, -5), (9, 3.4, 2.6), whisk), at('moustache', 'head', (0, 41.6, -6), (6, 1.4, 1.2), whisk, skip=('south',))]
        q += both([at('whisker', 'head', (5, 39.6, -2.4), (1.6, 5, 5), whisk)])
        if o['long_beard']:
            q += [at('beard_mid', 'head', (0, 34.6, -5.6), (7, 4.2, 2.4), whisk), at('beard_end', 'head', (0, 31.4, -5.7), (4, 3.6, 1.8), whisk)]
    if o['goblin']:
        def ear(p, face):
            cloth(p, skin, face, 0.08)
            if face == 'north': p.rect(1, 1, p.w - 2, max(1, p.h - 2), mix(skin, '#d98a78', 0.6))
        q += both([at('ear', 'head', (8.4, 43.4, 0.4), (6, 4.6, 1.4), ear, turn=(2, 14)), at('ear_tip', 'head', (12.4, 45.6, 0.6), (3.6, 2.4, 1), plain(skin), turn=(2, 22))])
        q += [at('snout', 'head', (0, 41.8, -8), (2.6, 3, 4), plain(mix(skin, skin2, 0.4))), at('wart', 'head', (0.6, 41, -9.4), (2, 2, 1.6), plain(skin2))]
        q += both([at('fang', 'head', (1.8, 40.2, -5.9), (0.9, 1.6, 0.8), {'all': '#f1e6c4'}, skip=('south',))])

    q += hats(o, skin)
    if o['cape']: q += cape(o['cape'], o['capeTrim'])
    if o['scarf']:
        s = o['scarf']
        q += [at('scarf', 'body', (0, 36.4, 0), (11.4, 3.4, 9.8), folds(s)), at('scarf_end', 'body', (3.6, 29, -5), (3.4, 8.4, 1.2), folds(s), turn=(2, -6))]
    if o['apron']:
        a = o['apron']
        q += [at('bib', 'body', (0, 23.4, -4.7), (9, 11.6, 0.9), edged(a, shade(a, 1.15)), skip=('south',)), at('apron', 'body', (0, 11, -4.9), (11.4, 10.4, 0.9), pocketed(a))]
    if o['satchel']:
        s = o['satchel']
        q += [at('satchel', 'body', (7.6, 13.6, -0.6), (3.4, 7, 7.4), plain(s)), at('satchel_flap', 'body', (8, 17.4, -0.6), (3.6, 3.6, 7.8), edged(shade(s, 0.84), None, shade(s, 0.6))),
              at('satchel_stud', 'body', (9.9, 17.6, -0.6), (0.8, 1.6, 1.6), {'all': GOLD}, skip=('west',)),
              at('strap', 'body', (0.4, 21, -4.8), (1.8, 21, 0.9), plain(shade(s, 0.7)), turn=(2, 34), pivot=(0.4, 31, -4.8), skip=('south',))]
    if o['quiver']:
        k = o['quiver']
        qu = [at('quiver', 'body', (0, 24, 6.4), (4.6, 15, 4), edged(k, GOLD_D, shade(k, 0.6)))]
        for i, (x, z, h) in enumerate(((-1.2, 5.6, 4.4), (0.4, 7, 5.2), (1.4, 5.7, 3.8))):
            qu += [at(f'arrow{i}', 'body', (x, 39, z), (0.8, h, 0.8), {'all': '#d8c49a'}, skip=('down',)), at(f'fletch{i}', 'body', (x, 39 + h - 2.4, z), (1.8, 2.6, 1.2), {'all': '#f4efe2' if i != 1 else C['red']})]
        q += [about(b, (0, 31, 5), 2, 24) for b in qu]
        q += [at('bandolier', 'body', (0, 21, -4.8), (1.8, 21, 0.9), plain(shade(k, 0.8)), turn=(2, 34), pivot=(0, 31, -4.8), skip=('south',))]
    if o['pack']: q += pedlar(o['pack'])
    if o['shield']: q += shield(*o['shield'])
    if o['wings']: q += both(wing())
    q += GEAR[o['gear']](o['gearColour'], o['gearGlow'], trim) if o['gear'] else []
    if o['gear'] in ('sword', 'sabre') and o['belt'] and not o['robe']:
        q += [about(b, (-8, 20, 1), 0, -24) for b in (at('scabbard', 'body', (-8, 5, 1), (1.6, 16, 3.2), edged(o['belt'], GOLD_D, GOLD_D)),)]
    q += list(extra(o) if callable(extra) else extra)

    bones = [('body', None, (0, 20, 0)), ('head', 'body', (0, 38.4, 0)), ('arm_l', 'body', (-9.4, 36, 0)), ('arm_r', 'body', (9.4, 36, 0)),
             ('leg_l', None, (-3.6, 20, 0)), ('leg_r', None, (3.6, 20, 0))]
    if o['wings']: bones += [('wing_l', 'body', (-3, 35, 5)), ('wing_r', 'body', (3, 35, 5))]
    anim = {'leg_l': swing(28), 'leg_r': swing(-28), 'arm_l': swing(-22), 'arm_r': swing(14)}
    still = {b: (0, 0, 0) for b in ('leg_l', 'leg_r', 'arm_l', 'arm_r')}
    return dict(id=id, name=name, bones=bones, cubes=cull(q), anim=anim, rest={}, scale=SCALE * o['scale'], join=True, show=still)


# --------------------------------------------------------------------------
# Paint.

def strands(c):
    def f(p, face):
        cloth(p, c, face, 0.1)
        if face in SIDES:
            for x in range(p.w):
                r = _hash(x, 1, p.seed)
                if r < 0.34: p.rect(x, 0, 1, p.h, shade(c, 0.82))
                elif r > 0.8: p.rect(x, 0, 1, p.h, shade(c, 1.16))
    return f


def folds(c):
    def f(p, face):
        cloth(p, c, face, 0.1)
        if face in SIDES:
            for y in range(1, p.h, 2): p.row(y, shade(c, 0.84))
    return f


def over(c, trim):
    """The outer coat of a robe, open down the front."""
    def f(p, face):
        drape(c, trim)(p, face)
        if face == 'north':
            m = p.w // 2
            p.rect(m - 2, 0, 4, p.h, shade(c, 0.7)).rect(m - 3, 0, 1, p.h, trim or shade(c, 1.2)).rect(m + 2, 0, 1, p.h, trim or shade(c, 1.2))
    return f


def tuft(p, c, face):
    for y in range(p.h):
        for x in range(p.w):
            r = _hash(x, y // 2, p.seed)
            p.set(x, y, shade(c, 0.78) if r < 0.3 else shade(c, 1.18) if r > 0.75 else c)
    if face == 'down': p.fill(shade(c, 0.6))


def pocketed(c):
    def f(p, face):
        edged(c, None, shade(c, 0.7))(p, face)
        if face == 'north': p.rect(2, 2, 4, 4, shade(c, 0.86)).rect(2, 2, 4, 1, shade(c, 0.66)).set(p.w - 3, 6, shade(c, 0.7)).set(p.w - 4, 7, shade(c, 0.78))
    return f


def buckle(c):
    def f(p, face):
        p.fill(c)
        if face == 'north' and c not in GLOW_SET: p.border(GOLD_L).rect(1, 1, p.w - 2, p.h - 2, GOLD_D)
        elif face == 'north': p.border(GOLD_D)
    return f


BADGES = dict(
    sun=['...#...', '.#.#.#.', '..#o#..', '##ooo##', '..#o#..', '.#.#.#.', '...#...'],
    eye=['.......', '..###..', '.#ooo#.', '##ooo##', '.#ooo#.', '..###..', '...#...'],
    tower=['#.#.#', '#####', '.#o#.', '.#o#.', '.###.', '#####'],
    leaf=['...#.', '..##.', '.#o##', '.#o#.', '.o##.', 'o....'],
    cross=['..#..', '..#..', '##o##', '..#..', '..#..', '..#..'],
)


def badge(p, kind, c, glow=None):
    p.stamp(BADGES[kind], {'#': c, 'o': glow or mix(c, '#ffffff', 0.35)}, None, max(1, min(3, (p.h - 7) // 2)))


# --------------------------------------------------------------------------
# On the head.

def hats(o, skin):
    kind, c, t = o['hat'], o['hatColour'], o['hatTrim']
    out = []
    if kind in ('helm', 'visor', 'mask'):
        m = metal(c, None)
        out += [at('dome', 'head', (0, 46.6, 0), (12.8, 4.6, 12.8), metal(c, None)), at('dome_top', 'head', (0, 51, 0), (9.6, 1.8, 9.6), metal(mix(c, '#ffffff', 0.12)), skip=('down',)),
                at('helm_band', 'head', (0, 45.6, 0), (13.6, 2, 13.6), edged(t or shade(c, 0.8), mix(t or c, '#ffffff', 0.3), shade(t or c, 0.7))),
                at('nape', 'head', (0, 39.6, 5), (12.6, 6.4, 3), m), at('nape_rim', 'head', (0, 38.4, 6), (13.4, 1.8, 3.4), edged(t or shade(c, 0.8), None, shade(t or c, 0.7)))]
        out += both([at('cheek', 'head', (5.9, 39.4, 0 if kind == 'helm' else -1), (1.7, 6.6, 8.6 if kind == 'helm' else 10.6), m)])
        if not o['plume'] and not o['horns']:
            out += [at('ridge', 'head', (0, 52, 0), (1.8, 1.6, 11), plain(t or mix(c, '#ffffff', 0.2)), skip=('down',))]
    if kind == 'helm' and not o['void']:
        out += [at('nasal', 'head', (0, 42.4, -6.7), (1.8, 4.4, 1), plain(t or mix(c, '#ffffff', 0.15)), skip=('south',))]
    elif kind == 'visor':
        def bars(p, face):
            metal(c)(p, face)
            if face == 'north':
                for x in range(1, p.w - 1, 2): p.rect(x, 2, 1, p.h - 3, C['ink'])
        out += [at('visor', 'head', (0, 38.8, -6), (11, 4.6, 2), metal(c, t)), at('visor_nose', 'head', (0, 39.2, -7.6), (6, 4.4, 2), bars, skip=('south',)),
                at('visor_brow', 'head', (0, 45.4, -7), (12, 1.8, 1.8), plain(mix(c, '#ffffff', 0.16)), turn=(0, 8)), at('visor_keel', 'head', (0, 42.6, -6.6), (1.4, 4, 1.4), plain(mix(c, '#ffffff', 0.2)))]
    elif kind == 'mask':
        def mask(p, face):
            metal(o['mask'])(p, face)
            if face == 'north':
                w, m = p.w, p.w // 2
                g = o['glow']
                for x in (1, w - 4): p.rect(x, 2, 3, 1, g).rect(x, 1, 3, 1, shade(o['mask'], 0.66))
                p.rect(m, 1, 1, p.h - 2, mix(o['mask'], '#ffffff', 0.4)).rect(m - 1, p.h - 2, 3, 1, shade(o['mask'], 0.6))
        out += [at('mask', 'head', (0, 39.2, -6), (10.8, 7, 1.6), mask, skip=('south',))]
    elif kind == 'hood':
        h = lambda p, face: (cloth(p, c, face, 0.1), p.row(-1, shade(c, 0.7)) if face in SIDES and p.h > 3 else None)
        lip = plain(t or shade(c, 1.2))
        out += [at('hood_top', 'head', (0, 49.6, 0.4), (13.4, 2.6, 13), h), at('hood_back', 'head', (0, 38.4, 6), (13.4, 11.4, 2), h),
                at('hood_peak', 'head', (0, 47, 7.6), (7, 4.4, 3.4), h, turn=(0, 14)), at('hood_tip', 'head', (0, 45.6, 9.8), (3.6, 3.4, 3), h, turn=(0, 24)),
                at('hood_brow', 'head', (0, 48.6, -6.4), (13.8, 2.4, 1.6), lip)]
        out += both([at('hood_side', 'head', (6, 38.4, 0.4), (1.8, 11.4, 12.4), h), at('hood_lip', 'head', (6.2, 38.8, -6.3), (1.6, 10, 1.5), lip)])
        out += [at('cowl', 'body', (0, 35, 0), (17.6, 3.6, 11), h), at('cowl_front', 'body', (0, 32, -4.9), (9, 3.4, 1.6), h, skip=('south', 'up')), at('cowl_back', 'body', (0, 30.6, 5), (11, 5, 1.6), h, skip=('north', 'up'))]
    elif kind == 'cap':
        out += [at('cap', 'head', (0, 48.8, 0.4), (12.8, 3, 12.8), edged(c, None, t or shade(c, 0.7))), at('cap_top', 'head', (0.6, 51.4, 1), (10.6, 1.8, 10.6), plain(mix(c, '#ffffff', 0.08)), skip=('down',)),
                at('peak', 'head', (0, 48.6, -7.4), (10.6, 1.2, 4), plain(shade(c, 0.86)), turn=(0, -8))]
    elif kind in ('wide', 'straw'):
        w = 20 if kind == 'wide' else 21.6
        def brim(p, face):
            cloth(p, c, face, 0.3 if kind == 'straw' else 0.12)
            if face in ('up', 'down'):
                p.border(shade(c, 0.8))
                if kind == 'straw':
                    for k in (3, 6): p.rect(k, k, p.w - 2 * k, 1, shade(c, 0.86)).rect(k, p.h - k - 1, p.w - 2 * k, 1, shade(c, 0.86)).rect(k, k, 1, p.h - 2 * k, shade(c, 0.86)).rect(p.w - k - 1, k, 1, p.h - 2 * k, shade(c, 0.86))
        out += [at('brim', 'head', (0, 48.2, 0), (w, 1.2, w - 1), brim), at('crown', 'head', (0, 49.4, 0.2), (12.4, 3.6, 12.4), edged(c, None, None, 0.2), skip=('down',)),
                at('band', 'head', (0, 49.4, 0.2), (13, 1.8, 13), plain(t or shade(c, 0.6)), skip=('down',)), at('crown_top', 'head', (0, 53, 0.2), (8.6, 1.8, 8.6), edged(c, None, None, 0.2), skip=('down',))]
        if kind == 'wide':
            out += [at('feather_a', 'head', (6.8, 50.4, 2), (1, 6, 2.6), plain('#f4efe2'), turn=(0, 24)), at('feather_b', 'head', (6.8, 54.6, 4.4), (0.9, 4.4, 2.2), plain(o['plume'] or C['red']), turn=(0, 48))]
    elif kind == 'wizard':
        # A tall hat that has seen weather: four tiers, each a little further back, the tip fallen over.
        felt = edged(c, None, None, 0.16)
        def stars(p, face):
            felt(p, face)
            if face in SIDES:
                for k in range(2, p.w - 2, 5): p.stamp(['.#.', '###', '.#.'], {'#': GOLD}, k, 1 + (k // 5) % 2)
        out += [at('brim', 'head', (0, 48, 0), (20, 1.2, 20), plain(c, 0.16)), at('brim_droop', 'head', (0, 47.2, -9), (12, 1.2, 4), plain(shade(c, 0.9)), turn=(0, -10)), at('tier_a', 'head', (0, 49.2, 0), (12.6, 5, 12.6), stars, skip=('down',)),
                at('band', 'head', (0, 49.2, 0), (13.2, 1.8, 13.2), plain(t or GOLD), skip=('down',)), at('band_buckle', 'head', (0, 48.8, -6.8), (2.8, 2.8, 0.8), buckle(GOLD), skip=('south',)),
                at('tier_b', 'head', (0, 54, 0.8), (9.6, 4.6, 9.6), felt, turn=(0, -5)), at('tier_c', 'head', (0, 58, 1.8), (6.6, 4.6, 6.6), felt, turn=(0, -12)), at('tier_d', 'head', (0, 61.8, 3.6), (4, 4.4, 4), felt, turn=(0, -34)), at('tip', 'head', (0, 64.4, 6.4), (2.2, 4.4, 2.2), felt, turn=(0, -78)),
                at('star', 'head', (0, 63, 10.6), (2, 2, 2), {'all': G['gold']}, turn=(0, 45))]
    elif kind == 'turban':
        w_ = folds(c)
        out += [at('wrap_a', 'head', (0, 46.8, 0), (12.8, 2.8, 12.8), w_, turn=(2, 4)), at('wrap_b', 'head', (0, 49, 0.2), (13.4, 2.8, 13.2), w_, turn=(2, -4)), at('wrap_c', 'head', (0, 51.4, 0.4), (10.4, 2.2, 10.4), w_), at('cap_top', 'head', (0, 53.2, 0.4), (5, 1.6, 5), plain(t or shade(c, 0.7)), skip=('down',)),
                at('turban_gem', 'head', (0, 48.4, -6.8), (2.4, 2.6, 1), {'all': o['gem']}, skip=('south',)), at('turban_tail', 'head', (3.4, 36.6, 6.6), (4, 11, 1.2), w_, turn=(2, 6)), at('veil', 'body', (0, 36, 0), (12, 3.4, 10), w_, skip=('down',))]
    elif kind == 'crown':
        band = edged(c, mix(c, '#ffffff', 0.35), shade(c, 0.66))
        out += [at('crown_f', 'head', (0, 47.8, -6.4), (13.8, 3.2, 1.2), band), at('crown_b', 'head', (0, 47.8, 6.6), (13.8, 3.2, 1.2), band)] + both([at('crown_s', 'head', (6.6, 47.8, 0.1), (1.2, 3.2, 12), band)])
        for i, (x, z, h) in enumerate(((0, -6.4, 6), (0, 6.6, 4))):
            out += [at(f'point{i}', 'head', (x, 51, z), (2.4, h, 1.2), band, skip=('down',)), at(f'pearl{i}', 'head', (x, 51 + h, z), (1.4, 1.4, 1.4), {'all': o['gem']}, skip=('down',))]
        out += both([at('point_c', 'head', (6.2, 51, -6), (1.8, 3.4, 1.8), band, skip=('down',)), at('point_m', 'head', (3.4, 51, -6.4), (1.8, 2.4, 1.2), band, skip=('down',)),
                     at('point_s', 'head', (6.6, 51, 0), (1.2, 3.6, 2.4), band, skip=('down',)), at('point_d', 'head', (6.2, 51, 6.2), (1.8, 3.4, 1.8), band, skip=('down',)),
                     at('stud', 'head', (4, 48.6, -7.2), (1.4, 1.4, 0.8), {'all': o['gem']}, skip=('south',))])
        out += [at('gem', 'head', (0, 48.2, -7.4), (2.4, 2.4, 1), {'all': o['gem']}, skip=('south',))]
    if o['plume'] and kind in ('helm', 'visor', 'mask'):
        f = strands(o['plume'])
        out += [at('plume_a', 'head', (0, 52.4, -4), (2, 3, 3.4), f), at('plume_b', 'head', (0, 52.4, -1), (2.2, 4.6, 3.6), f), at('plume_c', 'head', (0, 52.2, 2.4), (2.2, 4.8, 3.8), f),
                at('plume_d', 'head', (0, 49.6, 6), (2.2, 6, 3.4), f), at('plume_e', 'head', (0, 43.6, 7.8), (2, 7, 2.4), f)]
    if o['horns']:
        h = edged(o['horns'], mix(o['horns'], '#ffffff', 0.3), shade(o['horns'], 0.7), 0.2)
        out += both([at('horn_a', 'head', (8, 46.6, -0.6), (4.4, 3.6, 3.6), h), at('horn_b', 'head', (11, 48.2, -0.6), (3, 5.6, 3), h, turn=(2, -30)),
                     at('horn_c', 'head', (13, 52.4, -0.6), (2.2, 5, 2.2), h, turn=(2, -4)), at('horn_d', 'head', (13.2, 57, -0.6), (1.3, 3, 1.3), plain('#f1e6d2'), turn=(2, 10))])
    if o['helm_wings']:
        out += both([at(f'hw{i}', 'head', (7.6, 46.6 + i * 0.6, 1 + i * 2.2), (1, 6.4 - i, 2.6), feather('#fffdf6', GOLD), turn=(0, -24 - i * 14), pivot=(7.6, 46.8, 0)) for i in range(3)])
    return out


# --------------------------------------------------------------------------
# On the back and the arm.

def cape(c, trim):
    def f(low):
        def g(p, face):
            cloth(p, c, face, 0.08)
            if face in ('north', 'south'):
                for x in range(2, p.w - 1, 4): p.rect(x, 0, 1, p.h, shade(c, 0.78)).rect(x + 1, 0, 1, p.h, shade(c, 1.12))
                if trim:
                    p.col(0, trim).col(-1, trim)
                    if low: p.row(-1, shade(trim, 0.8)).row(-2, trim)
                elif low:
                    for x in range(p.w):
                        if _hash(x, 0, p.seed) > 0.5: p.set(x, p.h - 1, shade(c, 0.6))
        return g
    return [at('cape', 'body', (0, 21, 5.8), (16, 16, 1.2), f(False), turn=(0, -4), pivot=(0, 37, 5.8)),
            at('cape_low', 'body', (0, 5, 7.1), (18, 17, 1.2), f(True), turn=(0, -9), pivot=(0, 21.6, 7))] + \
        both([at('clasp', 'body', (6, 35.6, -4.8), (2.4, 2.4, 1), {'all': trim or GOLD}, skip=('south',))])


def shield(a, b, boss=None, shape='kite', kind=None):
    x, z = -10, -5
    def front(p, face):
        if face == 'north':
            cloth(p, a, None, 0.08).border(b)
            p.border(b)
            if kind: badge(p, kind, b, boss)
            else: p.rect(p.w // 2 - 1, 1, 2, p.h - 1, b)
        elif face == 'south': cloth(p, WOOD, None).border(WOOD_D)
        else: p.fill(shade(b, 0.8))
    def low(p, face):
        front(p, 'none') if face not in ('north', 'south') else cloth(p, a if face == 'north' else WOOD, None, 0.08).border(b, 'lrb')
    out = [at('shield', 'arm_l', (x, 18, z), (13, 13, 1.4), front)]
    if shape == 'tower':
        out = [at('shield', 'arm_l', (x, 9, z), (13, 23, 1.4), front), at('shield_rib', 'arm_l', (x, 9.6, z - 1), (3, 21.8, 1), edged(b, GOLD_L), skip=('south',))]
        return out + [at('boss', 'arm_l', (x, 18.6, z - 1.8), (4.4, 4.4, 1.4), {'all': boss or b}, skip=('south',))]
    out += [at('shield_low', 'arm_l', (x, 14, z), (10, 4, 1.4), low, skip=('up',)), at('shield_tip', 'arm_l', (x, 11, z), (5.6, 3, 1.4), low, skip=('up',)),
            at('shield_top', 'arm_l', (x, 31, z), (9, 1.4, 1.4), plain(b), skip=('down',))]
    if not kind: out += [at('boss', 'arm_l', (x, 22.4, z - 1.2), (4, 4, 1.4), {'all': boss or b}, skip=('south',))]
    return out


def pedlar(c):
    """A pedlar's load: a tall pack, a rolled blanket on top, a pan and a lantern on the side."""
    strap = plain(shade(c, 0.6))
    def pan(p, face):
        p.fill('#565b60')
        if face == 'south': p.border('#83888c').rect(2, 2, p.w - 4, p.h - 4, '#3f4347')
    return [at('pack', 'body', (0, 20, 8.4), (13, 15, 7), edged(c, None, shade(c, 0.7), 0.2)), at('pack_flap', 'body', (0, 31.4, 8.8), (13.8, 4.4, 8.2), edged(shade(c, 0.8), None, shade(c, 0.55))),
            at('blanket', 'body', (0, 35.8, 8.6), (17, 4.6, 5), rolled('#b8402f', '#ecd9a8')), at('blanket_strap_l', 'body', (-4, 35.6, 8.6), (1.4, 5, 5.4), strap), at('blanket_strap_r', 'body', (4, 35.6, 8.6), (1.4, 5, 5.4), strap),
            at('pan', 'body', (-1.6, 22, 12.4), (7, 7, 1), pan), at('pan_handle', 'body', (-1.6, 29, 12.4), (1.4, 4, 0.8), plain('#6d4726')),
            at('lantern', 'body', (8, 22, 8), (3.4, 4, 3.4), {'all': G['lamp'], 'up': GOLD_D, 'down': GOLD_D}), at('lantern_cap', 'body', (8, 26, 8), (4, 1.4, 4), plain(GOLD)), at('lantern_foot', 'body', (8, 21, 8), (4, 1, 4), plain(GOLD_D))] + \
        both([at('pack_strap', 'body', (5.4, 26, -4.7), (1.8, 11.6, 0.8), strap, skip=('south',))])


def rolled(a, b):
    def f(p, face):
        cloth(p, a, face, 0.1)
        if face in ('east', 'west'): p.border(b).rect(2, 2, 1, 1, b)
        else:
            for x in range(1, p.w, 5): p.rect(x, 0, 2, p.h, b)
    return f


def wing():
    root, out = (3, 35, 5), [at('wing_arm', 'wing_r', (9, 35, 5.4), (13, 3, 2.4), edged(GOLD, GOLD_L, GOLD_D), turn=(2, 34), pivot=(3, 35, 5))]
    for i in range(6):
        t = i / 5
        x, y = 5 + t * 10, 36 + t * 6.4
        long = 15 + 8 * math.sin(math.pi * (0.25 + t * 0.6))
        out.append(at(f'long{i}', 'wing_r', (x, y - long, 5.8 + (i % 2) * 0.6), (5.2, long, 0.8), feather('#fffdf6' if i % 2 else '#eae4d4', G['tealMid']), turn=(2, 6 + t * 62), pivot=(x, y, 5)))
    for i in range(4):
        t = i / 3
        x, y = 5 + t * 9, 36.4 + t * 6
        out.append(at(f'short{i}', 'wing_r', (x, y - 9, 4.6 - (i % 2) * 0.4), (5, 9, 0.8), feather('#ead9a8' if i % 2 else '#f3ead2', GOLD), turn=(2, 6 + t * 54), pivot=(x, y, 5)))
    return out


# --------------------------------------------------------------------------
# In the hand. A blade tips up from the fist; a spear or a staff stands before
# it; a bow lies across it, and is upright once the arm is raised.

def sword(c, glow, trim, wide=3.6, long=21, deg=38):
    c = c or STEEL
    def blade(p, face):
        cloth(p, c, face, 0.06)
        if face in ('east', 'west'):
            p.row(0, glow or STEEL_L).row(-1, shade(c, 0.76))
            if p.h > 2: p.row(p.h // 2, shade(c, 0.62))
        elif face == 'up': p.fill(glow or STEEL_L)
    g = edged(trim or GOLD, mix(trim or GOLD, '#ffffff', 0.35), shade(trim or GOLD, 0.7))
    return [about(q, HAND, 0, deg) for q in (
        at('grip', 'arm_r', (10, 20, 0), (1.8, 1.8, 9), folds('#5a3a24')), at('pommel', 'arm_r', (10, 19.6, 5), (2.6, 2.6, 2), g if not glow else {'all': glow}),
        at('guard', 'arm_r', (10, 16.9, -5), (2.4, 8, 1.8), g), at('guard_eye', 'arm_r', (10, 19.6, -5.4), (3, 2.6, 2.2), g),
        at('blade', 'arm_r', (10, 20.9 - wide / 2, -6 - long / 2), (1.3, wide, long), blade, skip=('south',)), at('blade_end', 'arm_r', (10, 20.9 - wide * 0.36, -7.2 - long), (1.2, wide * 0.72, 2.6), blade, skip=('south',)),
        at('blade_tip', 'arm_r', (10, 20.9 - wide * 0.2, -9.4 - long), (1, wide * 0.4, 2), blade, skip=('south',)))]


def sabre(c, glow, trim):
    c = c or STEEL
    def blade(p, face):
        cloth(p, c, face, 0.1)
        if face in ('east', 'west'): p.row(-1, STEEL_L).row(0, shade(c, 0.7))
    return [about(q, HAND, 0, 34) for q in (
        at('grip', 'arm_r', (10, 20, 0), (1.8, 1.8, 8), folds('#5a3a24')), at('guard', 'arm_r', (10, 17.6, -4.6), (2.6, 6, 1.6), edged('#8a6a3a', '#b08a4a')),
        at('blade_a', 'arm_r', (10, 19.2, -10), (1.3, 3.2, 10), blade, skip=('south',)), at('blade_b', 'arm_r', (10, 19.6, -17.6), (1.3, 3.6, 7), blade, turn=(0, 10)), at('blade_c', 'arm_r', (10, 21.4, -23.4), (1.2, 3, 6), blade, turn=(0, 24)))]


def axe(c, glow, trim):
    c = c or IRON_L
    def bit(p, face):
        cloth(p, c, face, 0.12)
        if face in ('east', 'west'):
            p.row(-1, glow or STEEL_L).row(-2, shade(c, 0.8))
            p.rect(p.w // 2 - 1, 1, 2, max(1, p.h - 4), shade(c, 0.7))
        elif face == 'down': p.fill(glow or STEEL_L)
    return [about(q, HAND, 0, 38) for q in (
        at('haft', 'arm_r', (10, 20, -7), (2, 2, 32), folds('#3a2a22')), at('haft_end', 'arm_r', (10, 19.4, 9.6), (3, 3.2, 2), metal(c)), at('eye', 'arm_r', (10, 19, -20), (3.6, 4, 7), metal(c, trim)),
        at('bit', 'arm_r', (10, 13, -20), (1.8, 6.4, 9), bit), at('bit_edge', 'arm_r', (10, 10.4, -20), (1.3, 3, 14), bit), at('spike', 'arm_r', (10, 23, -20), (2, 5, 3.6), metal(c)), at('spike_tip', 'arm_r', (10, 28, -20), (1.2, 2.4, 1.8), {'all': glow or STEEL_L}),
        at('point', 'arm_r', (10, 20, -25.6), (1.6, 2, 5), metal(c)))]


def spear(c, glow, trim, x=10, z=-4):
    c = c or WOOD
    st = {'all': glow} if glow else metal(STEEL)
    return [at('shaft', 'arm_r', (x, -1, z), (1.7, 52, 1.7), wound(c)), at('butt', 'arm_r', (x, -2, z), (2.4, 3, 2.4), metal(trim or STEEL_D)),
            at('socket', 'arm_r', (x, 50, z), (2.8, 3.4, 2.8), metal(trim or STEEL_D)), at('head', 'arm_r', (x, 53, z), (4.4, 5, 1.4), st), at('head_mid', 'arm_r', (x, 58, z), (2.8, 3.4, 1.2), st), at('head_tip', 'arm_r', (x, 61.2, z), (1.3, 2.4, 1), st),
            at('tassel', 'arm_r', (x, 45.6, z), (3, 4.6, 3), strands(trim or C['redDark']))]


def wound(c):
    def f(p, face):
        cloth(p, c, face, 0.2)
        if face in SIDES:
            p.col(0, shade(c, 1.14))
            for y in range(p.h // 2 - 2, p.h // 2 + 8, 2): p.row(y, shade(c, 0.6))
    return f


def crook(c, glow, trim, x=10, z=-4):
    """The hermit's staff: a crooked branch with a crystal held in its fork."""
    w = lambda p, f: cloth(p, c or WOOD_D, f, 0.3)
    g = {'all': glow or G['tealMid']}
    return [at('staff', 'arm_r', (x, 0, z), (2, 28, 2), w), at('staff_b', 'arm_r', (x + 0.5, 27, z), (2.2, 14, 2.2), w), at('staff_c', 'arm_r', (x - 0.2, 40, z), (2.6, 8, 2.6), w), at('knot', 'arm_r', (x + 0.6, 26, z), (3.2, 3, 3), w),
            at('fork_l', 'arm_r', (x - 2.4, 47, z), (1.6, 7, 1.8), w, turn=(2, 14)), at('fork_r', 'arm_r', (x + 2.4, 47, z), (1.6, 8, 1.8), w, turn=(2, -14)), at('crystal', 'arm_r', (x, 49.6, z), (3, 6, 3), g, turn=(1, 45)), at('crystal_tip', 'arm_r', (x, 55.6, z), (1.6, 2.4, 1.6), g, turn=(1, 45)),
            at('charm', 'arm_r', (x + 1.6, 39.4, z - 1.4), (1.4, 5, 0.8), plain('#f4efe2'))]


def bow(c, glow, trim):
    c = c or WOOD
    w = lambda p, f: cloth(p, c, f, 0.2)
    y = 19.6
    return [at('bow_grip', 'arm_r', (10, y - 1.4, 0), (1.9, 2, 7), folds('#4a2e19')),
            at('bow_top', 'arm_r', (10, y - 0.6, -7), (1.7, 1.8, 8), w, turn=(0, -14)), at('bow_low', 'arm_r', (10, y - 0.6, 7), (1.7, 1.8, 8), w, turn=(0, 14)),
            at('bow_top_end', 'arm_r', (10, y + 2.2, -13.4), (1.4, 1.5, 6.4), w, turn=(0, -32)), at('bow_low_end', 'arm_r', (10, y + 2.2, 13.4), (1.4, 1.5, 6.4), w, turn=(0, 32)),
            at('nock_t', 'arm_r', (10, y + 3.6, -16), (2, 1.8, 1.6), plain(trim or GOLD_D)), at('nock_l', 'arm_r', (10, y + 3.6, 16), (2, 1.8, 1.6), plain(trim or GOLD_D)),
            at('string', 'arm_r', (10, y + 4.4, 0), (0.5, 0.5, 31), {'all': '#f0e8d8'})]


GEAR = dict(sword=sword, sabre=sabre, axe=axe, spear=spear, crook=crook, bow=bow,
            greatsword=lambda c, g, t: sword(c, g, t, wide=4.8, long=27))


# --------------------------------------------------------------------------
# Who they are.

SKYW, SKYW_D = '#dfe7ea', '#b3c0c6'
TEAL, TEAL_D = C['teal'], C['tealDeep']
RED, VIOLET = G['red'], G['violet']


def rags(o):
    """A shade's hem: strips of cloth of every length, on the legs so they stir as it moves."""
    out = []
    c = o['coat']
    for i in range(9):
        x = -7 + i * 1.75
        for z, k in ((-4.6, 0), (4.8, 5)):
            low = 1 + 7 * _hash(i, k, 3)
            leg = 'leg_l' if x < 0 else 'leg_r'
            out.append(at(f'rag{i}{k}', leg, (x, low, z + (i % 2) * 0.5), (1.9, 20 - low, 0.8), drape(shade(c, 0.8 + 0.3 * _hash(i, k, 8)), None, 3), skip=('up',)))
    out += both([at('claw_a', 'arm_l', (11.4, 14.4, -1.6), (0.9, 4.6, 0.9), {'all': '#8d86a0'}), at('claw_b', 'arm_l', (10, 13.6, -1.8), (0.9, 5, 0.9), {'all': '#8d86a0'}), at('claw_c', 'arm_l', (8.6, 14.4, -1.6), (0.9, 4.6, 0.9), {'all': '#8d86a0'})])[1::2]
    out += [at('wisp_core', 'body', (0, 28, -4.8), (3, 5, 1), {'all': VIOLET}, skip=('south',)), at('wisp_low', 'body', (0, 24.6, -4.6), (1.6, 3.4, 1), {'all': VIOLET}, skip=('south',))]
    return out


def spikes(o):
    s = metal('#8d8896')
    return both([at('spike_a', 'arm_r', (12.6, 37.6, 0), (2, 5, 2), s, turn=(2, -34)), at('spike_b', 'arm_r', (10, 39, 3), (1.6, 4, 1.6), s, turn=(2, -10)), at('spike_c', 'arm_r', (10, 39, -3), (1.6, 4, 1.6), s, turn=(2, -10))])


def halo(o):
    c = (0, 47, 7.8)
    return [at(f'halo{i}', 'head', (0, 55.4, 7.8), (5.4, 1.4, 1), {'all': G['gold'], 'south': GOLD}, turn=(2, i * 36), pivot=c) for i in range(10)]


def mantle(c, trim):
    def f(o):
        return both([at('mantle', 'arm_r', (10.6, 33, 0), (8, 6.6, 9), drape(c, trim, 3), turn=(2, -10))]) + [at('stole', 'body', (0, 6, -5.8), (5, 30, 1), stole(c, trim), skip=('up',))]
    return f


def stole(c, trim):
    def f(p, face):
        cloth(p, c, face, 0.08)
        if face == 'north':
            p.col(0, trim).col(-1, trim).row(-1, trim)
            for y in range(3, p.h - 4, 6): p.stamp(['.#.', '###', '.#.'], {'#': trim}, None, y)
    return f


def lit(glow, c):
    """The Future's suit: lines of light down the arms and legs, a pack on the back."""
    def f(o):
        line = {'all': glow}
        return both([at('line_leg', 'leg_r', (7, 3, 0), (0.6, 15, 1.4), line, skip=('west',)), at('line_arm', 'arm_r', (12.8, 20, 0), (0.6, 10, 1.4), line, skip=('west',)), at('vent', 'body', (3.4, 24, 7), (3.4, 10, 2.6), metal(shade(c, 0.8)))]) + [
            at('core', 'body', (0, 31.4, -6.2), (4, 4, 0.8), line, turn=(2, 45), pivot=(0, 33.4, -6.2), skip=('south',)), at('visor_glass', 'head', (0, 42.4, -6.4), (11, 4, 2), {'all': glow, 'up': shade(c, 0.7)}, skip=('south',)), at('chin', 'head', (0, 38.8, -6), (11, 3.6, 2), metal(c), skip=('south',)), at('breather', 'head', (0, 39.4, -7.4), (4, 2.6, 1.2), {'all': shade(c, 0.6)}, skip=('south',)), at('aerial', 'head', (6.8, 47, 2), (0.9, 9, 0.9), plain(shade(c, 0.6))), at('aerial_tip', 'head', (6.8, 56, 2), (1.6, 1.6, 1.6), line)]
    return f


def tools(o):
    """A siege crew's mallet, through the belt."""
    return [at('mallet_haft', 'body', (8.2, 9, 0), (1.3, 12, 1.3), plain(WOOD)), at('mallet', 'body', (8.2, 20.6, 0), (3, 3.4, 6.4), edged('#565b60', '#83888c', '#3f4347')), at('rope', 'body', (-6, 14, 5), (5, 6.4, 2), folds('#cdb684')),
            at('goggles', 'head', (0, 47.4, -6.4), (9, 2.4, 1.2), {'all': '#33211a', 'north': lambda p, f: p.fill('#33211a').rect(1, 0, 3, 2, '#a9d8d2').rect(p.w - 4, 0, 3, 2, '#a9d8d2')}, skip=('south',))]


def scroll_case(o):
    return [at('case', 'body', (0, 25, 6), (4, 14, 4), edged('#a8743f', GOLD, GOLD_D), turn=(2, -30), pivot=(0, 32, 6)), at('scroll', 'body', (9, 20, -2.6), (1.8, 3.6, 1.8), plain(C['paper'])), at('scroll_b', 'body', (9, 20, 0.4), (1.8, 4.4, 1.8), plain(C['paper2']))]


def leaves(o):
    c = o['hatColour']
    leaf = plain(shade(c, 1.24), 0.3)
    return both([at('leaf_a', 'arm_r', (12.4, 35, -2), (3.4, 1, 5), leaf, turn=(2, -26)), at('leaf_b', 'arm_r', (12.6, 33, 2), (3.4, 1, 5), leaf, turn=(2, -40))]) + [at('leaf_c', 'head', (4, 51.6, -3), (3, 1, 6), leaf, turn=(0, 24)), at('leaf_d', 'head', (-3, 51.8, 1), (3, 1, 6), leaf, turn=(0, 18)),
            at('berry', 'body', (3.4, 34.4, -6), (1.6, 1.6, 1.2), {'all': C['red']})]


def toadstools(o):
    """The mossfolk are half woodland: moss on the shoulders, toadstools on the hood, a lantern flower."""
    moss = lambda p, face: tuft(p, '#7fa04a', face)
    def cap(p, face):
        cloth(p, '#c8503a', face, 0.08)
        if face == 'up' or p.h > 1: p.set(1, 0, '#f4efe2').set(p.w - 2, p.h // 2, '#f4efe2')
    out = both([at('moss', 'arm_r', (10.6, 37.2, 0), (7.6, 2, 8.4), moss, turn=(2, -10)), at('moss_fall', 'arm_r', (13.6, 33, 1), (1, 4.4, 4), moss, turn=(2, -10))])
    for i, (x, z, h, w) in enumerate(((3.4, 1, 3.4, 5), (-3, 3.4, 2.2, 3.8), (-4.2, -3, 1.8, 3))):
        out += [at(f'stalk{i}', 'head', (x, 52, z), (1.6, h, 1.6), {'all': '#f4efe2'}, skip=('down',)), at(f'toadstool{i}', 'head', (x, 52 + h, z), (w, 1.8, w), cap), at(f'toadstool_top{i}', 'head', (x, 53.8 + h, z), (w * 0.56, 1, w * 0.56), cap, skip=('down',))]
    return out + [at('moss_hood', 'head', (0, 51.8, 1), (11, 1, 10), moss, skip=('down',)), at('fern', 'body', (0, 25, 5.4), (9, 12, 1.4), moss, skip=('north',)), at('bloom', 'body', (4, 33, -6.4), (2.6, 2.6, 1.4), {'all': G['gold']}, skip=('south',))]


def orb(c, glow, trim, x=10, z=-4):
    """The wizard's staff: a ball of light in a claw of gold."""
    g = plain(GOLD)
    return [at('staff', 'arm_r', (x, 0, z), (2, 46, 2), wound(c or WOOD_D)), at('staff_foot', 'arm_r', (x, -1, z), (2.8, 3, 2.8), g), at('staff_neck', 'arm_r', (x, 45, z), (3.6, 3, 3.6), g), at('orb', 'arm_r', (x, 49, z), (4.4, 4.4, 4.4), {'all': glow}), at('orb_turned', 'arm_r', (x, 49.4, z), (3.8, 3.6, 3.8), {'all': glow}, turn=(1, 45))] + [
            q for k in (0, 90, 180, 270) for q in (about(at(f'claw{k}', 'arm_r', (x, 47.6, z - 3), (1.2, 5, 1.2), g), (x, 47, z), 1, k), about(at(f'claw_tip{k}', 'arm_r', (x, 52.4, z - 2.4), (1, 2.6, 1), g), (x, 47, z), 1, k))]


GEAR['orb'] = orb


def spellbook(o):
    return [at('book', 'body', (-8.6, 13, -1), (2.6, 7, 5.6), {'all': '#7a2f3a', 'down': C['paper'], 'north': C['paper2']}), at('book_clasp', 'body', (-10.1, 15.6, -1), (0.6, 2, 2), {'all': GOLD}), at('flask', 'body', (4.6, 15.6, -6.4), (2.6, 3.4, 2.4), {'all': G['tealMid']}), at('cork', 'body', (4.6, 19, -6.4), (1.4, 1.4, 1.4), plain(WOOD))]


def iron(id, name, **kw):
    return folk(id, name, **{**dict(plate=IRON, void=True, glow=RED, hat='visor', hatColour=IRON, belt='#241c1c', boots='#1f1c22', skin='pale'), **kw})


def hollow_(id, name, **kw):
    """Nobody in the coat: a dark hood and two green lights."""
    return folk(id, name, **{**dict(void=True, glow=G['teal'], hair=None, belt='#3a2c24', buckle='#6fae9a', boots='#232b2d'), **kw})


def page_(p, face):
    """A torn leaf of a book, with lines of writing."""
    p.grain(['#e6d9b8', '#d8c9a2'])
    if face in ('north', 'south'):
        for y in range(1, p.h - 1, 2):
            for x in range(1, p.w - 1):
                if _hash(x, y, p.seed) > 0.25: p.set(x, y, '#7d6f58')
        p.set(p.w - 1, p.h - 1, '#b8a67e')


pages = [
    at('page_a', 'body', (-3.6, 24, -5.2), (4.6, 7, 0.5), page_, turn=(2, 12)), at('page_b', 'body', (4, 15, -5), (4, 6.6, 0.5), page_, turn=(2, -9)),
    at('page_c', 'body', (2.6, 27, 5), (5, 7, 0.5), page_, turn=(2, -14)), at('page_d', 'arm_l', (-10.4, 26, -3.8), (3.6, 5.6, 0.5), page_, turn=(2, 8)),
]


def white(id, name, **kw):
    return folk(id, name, **{**dict(plate=SKYW, trim=GOLD, hatColour=SKYW, hatTrim=GOLD, belt='#6b4a2e', boots='#4a4038', emblem=('sun', GOLD, G['teal'])), **kw})


FOLK = [
    # Your own.
    folk('soldier', 'Soldier', hat='helm', hatColour=STEEL, hatTrim=TEAL, coat=C['tealDark'], tabard=(TEAL, GOLD), emblem=('tower', GOLD, G['teal']), gear='sword', shield=(TEAL, GOLD, G['tealMid'], 'kite', 'tower'), trousers='#3a4a48', plume=None),
    folk('archer', 'Archer', hat='hood', hatColour=C['tealDark'], hatTrim=GOLD, coat=TEAL, trousers='#5a4636', gear='bow', quiver=C['wood'], skin='light', trim=GOLD),
    folk('footman', 'Footman', hat='cap', hatColour='#7a5a3a', coat='#a07a50', shirt='#e6d2a2', gear='sword', trousers='#4a3a30', skin='tan', beard='#3a2414'),
    folk('swordsman', 'Swordsman', hat='helm', hatColour=STEEL, hatTrim=GOLD, plume='#3f6ac0', coat='#2f4f92', tabard=('#3f6ac0', GOLD), emblem=('cross', GOLD), gear='sword', shield=('#3f6ac0', GOLD, None, 'kite', 'cross'), trousers='#3a3a48'),
    folk('bowman', 'Bowman', hat='hood', hatColour='#3a4f2c', hatTrim='#a8743f', coat='#6a8a52', trousers='#4a3d2c', gear='bow', quiver=C['woodDark'], belt='#6d4726'),
    folk('shield_guard', 'Spear guard', hat='helm', hatColour=STEEL, hatTrim=GOLD, coat=C['tealDark'], tabard=(TEAL, GOLD), emblem=('sun', GOLD, G['teal']), gear='spear', shield=(TEAL, GOLD, G['tealMid'], 'tower'), skin='light', trim=None),
    folk('crew', 'Siege crew', hat='cap', hatColour='#5a4030', coat='#8a7a5c', apron='#6b4a34', trousers='#4a3a30', skin='dark', hair='#2a1e16', extra=tools),
    # Out in the world.
    folk('hermit', 'Hermit', hat='hood', hatColour='#6b6355', hatTrim='#857b69', beard='#e4dfd2', long_beard=True, hair='#d9d4c8', coat='#857a68', robe=True, belt='#b59a66', buckle=None, gear='crook', gearGlow=G['tealMid'], skin='light', trim='#5a5244'),
    folk('messenger', 'Messenger', hat='wide', hatColour='#2f4f7a', hatTrim=GOLD, plume='#3f9ad0', coat='#3f64a0', shirt=C['paper'], trousers='#4a4238', satchel='#a8743f', skin='light', hair='#c98a3a', extra=scroll_case, boots='#6d4726'),
    folk('bandit', 'Bandit', hat='hood', hatColour='#3d3530', hatTrim='#57483c', coat='#5e4838', trousers='#3a322c', scarf='#a83a2a', gear='sabre', gearColour='#a4a4ae', skin='tan', belt='#33241a',
         extra=[at('mask', 'head', (0, 39.4, -5.9), (11.2, 4.6, 1.4), folds('#a83a2a'), skip=('south',))]),
    folk('straw_fighter', 'Straw fighter', hat='straw', hatColour='#e8cc7a', hatTrim='#b8402f', coat='#d2b07c', trousers='#8a6a44', belt='#a83a2a', buckle=None, scarf='#c8463a', gear='sword', gearColour='#b88850', skin='mid', hair='#d9b25a'),
    folk('straw_archer', 'Straw archer', hat='straw', hatColour='#dcb96e', hatTrim='#4a7a4a', coat='#c0a26a', trousers='#7a5f3e', belt='#4a7a4a', buckle=None, scarf='#5a8a4a', gear='bow', gearColour='#a9794a', quiver=C['wood'], skin='tan', hair='#8a5a32'),
    folk('merchant', 'Merchant', hat='wide', hatColour='#8a2f34', hatTrim=GOLD, plume=GOLD, coat='#a86a3a', shirt=C['paper'], trim=GOLD, beard='#5a3f2a', hair='#5a3f2a', satchel='#7a4f2c', pack='#7a6a4a', trousers='#5a4636'),
    folk('trader', 'Goblin trader', hat='cap', hatColour='#ecba48', goblin=True, skin='goblin', hair=None, eye='#f0c040', coat='#8a6040', apron='#e6d2a2', trousers='#4a3a30'),
    folk('tribe', 'Tree person', hat='hood', hatColour='#4a8a38', hatTrim='#8fbf5a', coat='#5f9a46', trousers='#6d5a36', gear='bow', gearColour='#7b5330', quiver='#6b4a2e', skin='tan', belt='#6d4726', emblem=None, extra=leaves),
    folk('wizard', 'Wizard', hat='wizard', hatColour='#523a92', hatTrim=GOLD, beard='#e6e2da', long_beard=True, hair='#e6e2da', eye='#3f8fd0', coat='#5f46a4', robe=True, trim=GOLD, belt='#6d4726', cape='#3f2d74', capeTrim=GOLD, gear='orb', gearGlow=VIOLET, skin='light', extra=spellbook),
    folk('caravaner', 'Caravaner', hat='turban', hatColour='#e4cf9e', hatTrim='#b8402f', gem=C['teal'], coat='#d8b878', trim='#b8402f', robe=True, belt='#b8402f', buckle=GOLD, beard='#2a1e16', hair='#2a1e16', skin='tan', satchel='#8a5a32'),
    folk('caravan_guard', 'Caravan guard', hat='turban', hatColour='#a84a34', hatTrim=GOLD, gem=G['gold'], coat='#8a5236', tabard=('#d8b878', GOLD), emblem=('sun', '#b8402f', GOLD), trousers='#cdb27e', boots='#7a4f2c', beard='#1e1612', hair='#1e1612', skin='tan', gear='spear', cape='#c9a46c', capeTrim='#a84a34'),
    folk('mossfolk', 'Mossfolk', hat='hood', hatColour='#6d8a48', hatTrim='#93ad62', coat='#7f9a58', trousers='#6d5a40', skin='tan', hair='#4a5a2a', belt='#6d4726', satchel='#7a5a34', extra=toadstools),
    folk('moss_guard', 'Mossfolk guard', hat='hood', hatColour='#4f6d3a', hatTrim='#93ad62', coat='#5f7d42', trousers='#54452f', skin='tan', hair='#4a5a2a', belt='#6d4726', beard='#5f7a3a', gear='spear', shield=('#7a5a34', '#93ad62', None, 'kite', 'leaf'), extra=toadstools),
    # Living cities and rivals.
    folk('city_guard', 'City guard', hat='helm', hatColour=STEEL, hatTrim=TEAL_D, coat='#22544c', tabard=(C['tealDark'], GOLD), emblem=('tower', GOLD), gear='spear', shield=(C['tealDark'], GOLD, None, 'kite', 'tower')),
    folk('rival_soldier', 'Rival soldier', hat='helm', hatColour='#7d7d88', hatTrim=C['redDark'], coat='#7a2a22', tabard=(C['red'], '#e6d2a2'), emblem=('cross', '#e6d2a2'), gear='sword', trousers='#3a3034'),
    folk('rival_guard', 'Rival guard', hat='helm', hatColour='#7d7d88', hatTrim=C['redDark'], coat='#7a2a22', tabard=(C['red'], '#e6d2a2'), emblem=('tower', '#e6d2a2'), gear='spear', shield=(C['red'], '#e6d2a2', None, 'kite', 'cross'), trousers='#3a3034', trim=None),
    folk('futurian', 'Futurian', hat='helm', hatColour='#eef3f7', hatTrim=G['tealMid'], plate='#e4ebf1', trim=G['tealMid'], belt='#6f7f8c', buckle=G['teal'], boots='#4a5560', void=True, extra=lit(G['teal'], '#c4d0da')),
    # The Stone Kingdom.
    iron('guard', 'Stone guard', trim='#7a7688', gear='spear', shield=('#35313d', '#7a7688', RED, 'kite', 'eye'), emblem=('eye', '#7a7688', RED)),
    iron('warrior', 'Stone warrior', trim='#8f3026', gear='sword', gearColour='#9a9aa6', emblem=('eye', C['red'], RED), horns='#8d8478'),
    folk('stone_archer', 'Stone archer', hat='hood', hatColour='#34313b', hatTrim='#8f3026', coat='#4a4753', trim='#8f3026', trousers='#34313b', gear='bow', gearColour='#4a3a36', quiver='#2c2a31', skin='pale', hair='#2a2228', belt='#2a1f1c', glow=RED, boots='#1f1c22'),
    folk('king', 'Stone King', hat='crown', hatColour='#c89a3e', gem=RED, cape='#7a2028', capeTrim=GOLD, fur='#8a8078', beard='#3a3036', long_beard=True, hair='#3a3036', plate=IRON, trim='#c89a3e', emblem=('eye', C['red'], RED),
         gear='greatsword', gearColour='#8d8d9a', skin='light', belt='#241c1c', boots='#1f1c22', scale=1.06),
    folk('warlord', 'Vorhak the Warlord', plate='#34313b', void=True, glow=RED, hat='visor', hatColour='#34313b', hatTrim='#8f3026', horns='#b8ac98', cape='#1d1a22', trim='#8f3026', emblem=('eye', C['red'], RED), fur='#4a4048',
         gear='axe', gearColour='#55525e', gearGlow=RED, belt='#241c1c', boots='#17151b', scale=1.15, extra=spikes),
    # END-2: a fort's captain, and your watch in one you took.
    folk('fort_captain', 'Fort captain', plate='#4a4653', void=True, glow='#ffb03a', hat='visor', hatColour='#4a4653', hatTrim='#c89a3e', plume='#b8362e', cape='#7a2028', capeTrim='#c89a3e', trim='#c89a3e', emblem=('tower', '#c89a3e', G['gold']),
         gear='sword', gearColour='#c4c4cf', shield=('#35313d', '#c89a3e', G['gold'], 'tower'), belt='#241c1c', boots='#17151b', scale=1.12),
    folk('fort_watch', 'Fort watch', hat='helm', hatColour=STEEL, hatTrim='#3f9ad0', coat='#2f5f92', tabard=('#3f86c0', GOLD), emblem=('tower', GOLD, G['gold']), gear='spear', shield=('#3f86c0', GOLD, G['gold'], 'kite', 'tower'), trousers='#3a3a48', cape='#2f5f92', capeTrim=GOLD),
    # END-3: the hollows under the library, in what is left of its readers' coats and its watch's armour.
    hollow_('hollow', 'Hollow', hat='hood', hatColour='#33484b', hatTrim='#5f8f86', coat='#4b6165', trousers='#2b3638', gear='sabre', gearColour='#93aca6', extra=pages),
    hollow_('hollow_archer', 'Hollow archer', hat='hood', hatColour='#3c3a48', hatTrim='#8a7a9a', coat='#5a566a', trousers='#2b2a36', gear='bow', gearColour='#7a6248', quiver='#4a3a30', extra=pages),
    hollow_('hollow_shield', 'Hollow with a shield', hat='helm', hatColour='#6a8a82', hatTrim='#a8743f', coat='#33484b', tabard=('#33484b', '#6fae9a'), emblem=('eye', '#6fae9a', G['teal']), trousers='#2b3638', gear='spear', gearColour='#93aca6', shield=('#40585a', '#a8743f', G['teal'], 'tower')),
    hollow_('hollow_brute', 'Hollow brute', hat='visor', hatColour='#4d6864', hatTrim='#a8743f', plate='#4d6864', trim='#a8743f', horns='#c9bfa4', gear='axe', gearColour='#86a09a', gearGlow=G['teal'], emblem=None, scale=1.22, extra=spikes),
    hollow_('hollow_captain', 'Hollow Captain', hat='visor', hatColour='#3d5a5a', hatTrim='#c89a3e', plate='#3d5a5a', trim='#c89a3e', plume='#5fe0c4', cape='#1f3a40', capeTrim='#c89a3e', emblem=('eye', '#c89a3e', G['teal']), gear='sword', gearColour='#b9d2cc', gearGlow=G['teal'], shield=('#24464a', '#c89a3e', G['teal'], 'kite', 'eye'), scale=1.16, extra=pages),
    # The Sky Kingdom.
    white('sky_guard', 'Sky guard', hat='helm', helm_wings=True, plume='#fffdf6', gear='spear', gearColour='#c9d2d6', gearGlow=G['teal'], cape='#4f86c0', capeTrim=GOLD),
    white('royal_guard', 'Royal guard', hat='helm', plume='#d0443a', gear='spear', gearColour='#e0b04a', gearGlow=G['gold'], cape='#c0392b', capeTrim=GOLD, emblem=('sun', C['red'], G['gold'])),
    folk('sky_king', 'Sky King', hat='crown', hatColour='#ecba48', gem=G['teal'], cape='#3a5aa8', capeTrim=GOLD, fur='#f4efe2', beard='#f0eadc', long_beard=True, hair='#f0eadc', coat='#e6ecee', trim=GOLD, robe=True, belt='#c89a3e', buckle=G['teal'],
         gear='greatsword', gearColour='#e8c04f', gearGlow=G['gold'], skin='light', scale=1.06, extra=mantle('#3a5aa8', GOLD)),
    # The gods' creatures.
    white('seraph', 'Seraph', hat='mask', mask='#ecba48', glow=G['teal'], void=True, gear='spear', gearColour='#e8c04f', gearGlow=G['teal'], wings=True, extra=halo),
    folk('shade', 'Shade', hat='hood', hatColour='#2a2533', hatTrim='#4a3a5a', void=True, glow=VIOLET, hair=None, coat='#29242f', robe=False, belt=None, trousers='#141118', boots='#141118', gear='sabre', gearColour='#6a4a8a', gearGlow=VIOLET, extra=rags),
]
