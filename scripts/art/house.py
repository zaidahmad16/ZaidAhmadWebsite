"""Draws Willow House for the ghost game and writes static/js/models/house.js.

The rooms and doors are the ones in house.c of the C project. Everything is placed by hand on a 152 by 148 grid, the
size that fits the small card on the home page at two screen pixels each. Every object remembers its lowest row, so
people can walk behind it, and whether it stops light.

    python3 scripts/art/house.py            writes the file
    python3 scripts/art/house.py out.png 6  also saves a picture of the art with the lights on, six times larger
"""
import json, os, sys

W, H = 152, 148
art = [['#1b2a22'] * W for _ in range(H)]
own = [[0] * W for _ in range(H)]                       # which object each pixel belongs to
OBJ = [['floor', 0, 0]]                                 # kind, lowest row, light (0 passes, 1 dims, 2 stops)
cur = 0


def obj(kind, base=0, light=0):
    """Everything drawn after this belongs to a new object."""
    global cur
    OBJ.append([kind, base, light]); cur = len(OBJ) - 1


def floor():
    global cur
    cur = 0


def P(x, y, c):
    if c and 0 <= x < W and 0 <= y < H:
        art[y][x] = c; own[y][x] = cur


def R(x, y, w, h, c):
    for j in range(y, y + h):
        for i in range(x, x + w):
            P(i, j, c)


def S(x, y, rows, /, **c):
    """A stamp, one letter a pixel. A dot leaves what is there."""
    for j, row in enumerate(rows.strip('\n').split('\n')):
        for i, k in enumerate(row.strip() if row.strip() else ''):
            if k != '.':
                P(x + i, y + j, c[k])


def mix(a, b, t):
    t = round(t / .05) * .05                            # few shades, so the file stays small
    A = [int(a[i:i + 2], 16) for i in (1, 3, 5)]; B = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return '#%02x%02x%02x' % tuple(round(p + (q - p) * t) for p, q in zip(A, B))


def noise(x, y, s=0):
    n = (x * 374761393 + y * 668265263 + s * 1442695040888963407) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535


def shine(kind, *colours):
    """The pixels of the last object in these colours give their own light, so they get a name of their own."""
    old = cur; base, light = OBJ[old][1:]; OBJ.append([kind, base, light]); new = len(OBJ) - 1
    for j in range(H):
        for i in range(W):
            if own[j][i] == old and art[j][i] in colours: own[j][i] = new


INK = '#1a1c26'
TOP, EDGE = '#3a3f52', '#565d76'                        # the tops of the walls


# ── floors ──
def planks(x, y, w, h, a='#a87c51', seam='#8a6340', hi='#b98b5d', long=11):
    for j in range(h):
        for i in range(w):
            row = j // 4
            c = a if (row + (i + row * 5) // long) % 2 else mix(a, hi, .55)
            if j % 4 == 3: c = seam
            elif (i + row * 5) % long == 0: c = mix(seam, a, .35)
            elif noise(x + i, y + j, 3) > .93: c = mix(a, seam, .4)
            P(x + i, y + j, c)


def tiles(x, y, w, h, a, b, line, n=5):
    for j in range(h):
        for i in range(w):
            P(x + i, y + j, line if i % n == n - 1 or j % n == n - 1 else (a if (i // n + j // n) % 2 else b))


def carpet(x, y, w, h, a):
    for j in range(h):
        for i in range(w):
            P(x + i, y + j, mix(a, '#ffffff', .07) if (i + j) % 2 and noise(x + i, y + j, 5) > .5 else mix(a, '#000000', .08) if noise(x + i, y + j, 7) > .88 else a)


def concrete(x, y, w, h, a='#8d9099'):
    for j in range(h):
        for i in range(w):
            n = noise(x + i, y + j, 9); m = noise((x + i) // 3, (y + j) // 3, 2)
            P(x + i, y + j, mix(a, '#ffffff' if m > .5 else '#000000', abs(m - .5) * .16 + (.06 if n > .9 else 0)))


def stone(x, y, w, h, a='#7f7a74'):
    for j in range(h):
        row = j // 6
        for i in range(w):
            k = (i + row * 5) // 9
            c = mix(a, '#ffffff' if noise(k, row, x) > .5 else '#000000', noise(k, row, y) * .13)
            if j % 6 == 5 or (i + row * 5) % 9 == 8: c = mix(a, '#000000', .34)
            elif j % 6 == 0: c = mix(c, '#ffffff', .1)
            P(x + i, y + j, c)


# ── walls ──
def face(x, y, w, h, a, foot, kind='plain', b=None):
    """The side of a wall that you see, with a skirting board."""
    obj('face', y + h - 1, 2)
    for j in range(h):
        for i in range(w):
            c = a
            if kind == 'stripe' and i % 4 == 1: c = b or mix(a, '#ffffff', .16)
            if kind == 'dots' and (i % 4 == 1 and j % 4 == 2 or i % 4 == 3 and j % 4 == 0): c = b or mix(a, '#ffffff', .25)
            if kind == 'tile': c = mix(a, '#000000', .16) if i % 4 == 3 or j % 3 == 2 else a
            if kind == 'brick': c = mix(a, '#000000', .28) if j % 3 == 2 or (i + (j // 3 % 2) * 3) % 6 == 5 else mix(a, '#ffffff', noise((x + i + (j // 3 % 2) * 3) // 6, j // 3, 4) * .14)
            if j == 0: c = mix(c, '#000000', .34)
            if j == 1: c = mix(c, '#000000', .12)
            if j == h - 1: c = foot
            P(x + i, y + j, c)


def top(x, y, w, h):
    obj('top', 0, 2)
    for j in range(h):
        for i in range(w): P(x + i, y + j, TOP)


def door_down(x, y, w, h, c, wood='#7b5636'):
    """An open doorway in a wall you look at. The floor runs through it between two posts."""
    floor(); R(x, y, w, h, c)
    for j in range(h):
        if j % 4 == 3: R(x, y + j, w, 1, mix(c, '#000000', .16))
    R(x, y + h - 1, w, 1, mix(c, '#000000', .3))
    obj('top', 0, 2); R(x - 1, y, 1, h, wood); R(x + w, y, 1, h, wood)
    P(x - 1, y, mix(wood, '#ffffff', .3)); P(x + w, y, mix(wood, '#ffffff', .3))


def door_side(x, y, h, c, wood='#7b5636'):
    floor(); R(x, y, 2, h, c); R(x, y, 2, 1, mix(c, '#000000', .4))
    obj('top', 0, 2); R(x, y - 1, 2, 1, wood); R(x, y + h, 2, 1, wood)


def window(x, y, w=8, h=6, frame='#d9d4c5'):
    obj('window', y + h, 2); R(x, y, w, h, frame); R(x + 1, y + 1, w - 2, h - 2, '#8fb4ee')
    R(x + w // 2 - (w % 2 == 0), y + 1, 1 + (w % 2 == 0), h - 2, frame)
    P(x + 1, y + 1, '#d3e3ff'); P(x + 2, y + 1, '#d3e3ff'); P(x + 1, y + 2, '#d3e3ff')
    shine('glass', '#8fb4ee', '#d3e3ff')


# ─────────────────────────────── the yard ───────────────────────────────
def grass(x, y, w, h):
    for j in range(h):
        for i in range(w):
            n = noise(x + i, y + j, 11); m = noise((x + i) // 5, (y + j) // 4, 8)
            P(x + i, y + j, '#4f7a44' if n > .9 else '#3c6238' if n < .12 else '#456d3d' if m > .5 else '#41673a')


floor(); grass(0, 77, 50, 30)
for j in range(90, 107):                                # the driveway
    for i in range(0, 50):
        edge = 90 + (1 if noise(i, 0, 21) > .6 else 0)
        if j >= edge: P(i, j, mix('#63666f', '#ffffff' if noise(i, j, 22) > .5 else '#000000', noise(i, j, 23) * .09))
for i in range(0, 50): P(i, 90 + (1 if noise(i, 0, 21) > .6 else 0), '#84868c')
for x, y in ((37, 78), (38, 81), (37, 84), (39, 87)):   # stepping stones to the front door
    R(x, y, 6, 2, '#a3a5a8'); R(x + 1, y + 2, 5, 1, '#6e7076'); P(x, y, '#b9bbbd')

# ─────────────────────────────── the floors ──────────────────────────────
carpet(2, 11, 34, 26, '#5e7596')                        # boy's bedroom
planks(38, 11, 40, 26)                                  # master bedroom
tiles(80, 11, 24, 26, '#d5dfdf', '#9fbfc2', '#87a3a7', 4)
planks(106, 11, 44, 26, '#96693f', '#7a5230', '#a87a4c', 13)
planks(2, 48, 102, 18, '#b18a5c', '#93703f', '#c29b6b', 15)
tiles(106, 48, 44, 24, '#d8cfb8', '#b9a98a', '#a39475', 6)
concrete(106, 83, 44, 24)
tiles(106, 118, 44, 28, '#a9b2b8', '#98a2a9', '#828c93', 7)
stone(52, 77, 52, 30)
stone(36, 118, 34, 28, '#74706d')
stone(2, 118, 32, 28, '#7a736b')
stone(72, 118, 32, 28, '#7a736b')

# ─────────────────────────────── the walls ───────────────────────────────
top(0, 0, 152, 2); top(0, 0, 2, 68); top(36, 0, 2, 39); top(78, 0, 2, 39); top(104, 0, 2, 148); top(150, 0, 2, 148)
top(0, 37, 152, 2); top(0, 66, 104, 2); top(104, 72, 48, 2); top(50, 66, 2, 43); top(0, 107, 152, 2); top(0, 107, 2, 41)
top(34, 107, 2, 41); top(70, 107, 2, 41); top(0, 146, 152, 2)
face(2, 2, 34, 9, '#6f8fbd', '#e2ddd0', 'stripe'); face(38, 2, 40, 9, '#b98088', '#e6d9c8', 'dots'); face(80, 2, 24, 9, '#a9cfd0', '#e8efee', 'tile')
face(106, 2, 44, 9, '#8d9c6c', '#e2d8bd', 'stripe', '#a2b080')
face(2, 39, 102, 9, '#cdb68a', '#7b5636', 'stripe', '#d8c49c'); face(106, 39, 44, 9, '#d9bd6a', '#efe6cf', 'plain')
face(106, 74, 44, 9, '#a6a29c', '#6d6a66', 'brick'); face(106, 109, 44, 9, '#9fb0ae', '#6f7b7a', 'plain')
face(52, 68, 52, 9, '#8b827a', '#55504c', 'brick'); face(36, 109, 34, 9, '#807870', '#4e4a46', 'brick')
face(2, 109, 32, 9, '#857a6e', '#4e4a46', 'brick'); face(72, 109, 32, 9, '#857a6e', '#4e4a46', 'brick')
face(0, 68, 50, 9, '#c9cbd1', '#8b8f99', 'plain')       # the front of the house
for j in (70, 73): obj('face', 76, 2); R(0, j, 50, 1, '#aeb1b9')

# a lighter line along the wall tops, so they read as solid
for y in range(H):
    for x in range(W):
        if OBJ[own[y][x]][0] == 'top':
            up = own[y - 1][x] if y else -1; lf = own[y][x - 1] if x else -1
            if y == 0 or OBJ[up][0] != 'top': art[y][x] = EDGE
            elif x == 0 or OBJ[lf][0] != 'top': art[y][x] = mix(TOP, EDGE, .55)

# ─────────────────────────────── the doors ───────────────────────────────
door_down(14, 37, 9, 11, '#5a6f8c'); door_down(54, 37, 9, 11, '#a27549'); door_down(86, 37, 9, 11, '#9db4b6')
door_down(132, 37, 9, 11, '#a5794c'); door_down(110, 72, 9, 11, '#a09478', '#8c8a86'); door_down(136, 107, 9, 11, '#8c9197', '#8c8a86')
door_down(56, 107, 9, 11, '#6d6864', '#5b4a3a'); door_down(36, 66, 9, 11, '#93703f', '#e8e4da')
door_side(104, 53, 11, '#b9a27c'); door_side(34, 126, 11, '#6d6864', '#5b4a3a'); door_side(70, 126, 11, '#6d6864', '#5b4a3a')
floor()                                                 # the stairs down, darker with every step
for k in range(9):
    R(73, 66 + k * 2, 11, 1, mix('#b98f5e', '#2c211a', k / 10)); R(73, 67 + k * 2, 11, 1, mix('#7d5b38', '#1a1512', k / 10))
obj('top', 0, 2); R(72, 66, 1, 11, '#5f4129'); R(84, 66, 1, 11, '#5f4129')
obj('rail', 84, 1); R(72, 77, 1, 8, '#8a6340'); R(84, 77, 1, 8, '#8a6340'); P(72, 77, '#d3a671'); P(84, 77, '#d3a671')

# ─────────────────────────────── boy's bedroom ───────────────────────────
window(16, 3, 9, 6)
floor()
S(15, 21, """
...#######...
.##+++++++##.
#+++++*+++++#
#++++***++++#
#+*********+#
#++*******++#
#+++*****+++#
#+++**+**+++#
.##*+++++*##.
...#######...
""", **{'#': '#3d5072', '+': '#4b628a', '*': '#e7c65b'})   # a rug with a star
obj('bed', 25, 1)
S(3, 7, """
oooooooooooo
oHHHHHHHHHHo
oooooooooooo
owwwwwwwwwwo
owWWWWWWWWwo
owWWWWWWWWwo
owwwwwwwwwwo
oBBBBBBBBBBo
obbbbbbbbbbo
obbybbbbybbo
obbbbbbbbbbo
obbbbybbbbbo
obbbbbbbbbbo
obybbbbbybbo
obbbbbbbbbbo
occcccccccco
occcccccccco
oddddddddddo
oooooooooooo
""", o=INK, H='#9b6b41', w='#dfe6ef', W='#ffffff', B='#a9c4ef', b='#3f6fc4', y='#f0cf57', c='#2f559c', d='#6b4a2e')
obj('desk', 17, 1)
S(23, 4, """
..oooooooo..
..oKKKKKKo..
..oKggggKo..
..oKgGggKo..
..oKKKKKKo..
..oooKKooo..
oooooKKooooo
oTTTTTTTTTTo
oTppTTTTkkTo
oTTTTTTTTTTo
oooooooooooo
oDDDDooDDDDo
oDhDDooDDhDo
oooooooooooo
""", o=INK, K='#3a3e4a', g='#7fc7ff', G='#e4f5ff', T='#c08d56', p='#f3f0e4', k='#e6e6ea', D='#8f6338', h='#e8cf9a')
shine('screen', '#7fc7ff', '#e4f5ff')
obj('toys', 35, 1)
S(3, 27, """
..r..yy.b..
.rrr.yybbb.
ooooooooooo
oTTTTTTTTTo
ooooooooooo
oRRRwwwRRRo
oRRRwRwRRRo
oRRRwwwRRRo
ooooooooooo
""", o=INK, r='#d8574a', y='#edc654', b='#58a35d', T='#e58a63', R='#c5533f', w='#f5e7d2')
floor(); S(28, 32, """
.rrr.
rwrwr
rrrrr
.rrr.
""", r='#d96f3c', w='#f7ead4')                              # a ball

# ─────────────────────────────── master bedroom ──────────────────────────
window(70, 3, 7, 6)
floor()
for j in range(18, 32):
    for i in range(41, 70):
        e = min(i - 41, 69 - i, j - 18, 31 - j)
        P(i, j, '#d9bf8d' if e == 1 else '#7c3340' if e == 0 else '#94414f' if (i + j) % 4 else '#a8545f')
obj('bed', 25, 1)
S(46, 5, """
.oooooooooooooooo.
oHHHHHHHHHHHHHHHHo
oHhhhhhhhhhhhhhhHo
oooooooooooooooooo
owwwwwwwwwwwwwwwwo
owWWWWWWwwWWWWWWwo
owWWWWWWwwWWWWWWwo
owwwwwwwwwwwwwwwwo
oBBBBBBBBBBBBBBBBo
obbbbbbbbbbbbbbbbo
obbqbbbqbbbqbbbqbo
obbbbbbbbbbbbbbbbo
obbbbbqbbbqbbbqbbo
obbbbbbbbbbbbbbbbo
obbqbbbqbbbqbbbqbo
obbbbbbbbbbbbbbbbo
occcccccccccccccco
occcccccccccccccco
oddddddddddddddddo
oddddddddddddddddo
oooooooooooooooooo
""", o=INK, H='#8a5a35', h='#a87345', w='#e9e2da', W='#ffffff', B='#f0d6cf', b='#b8485a', q='#d06f7c', c='#8f3444', d='#6b4429')
for x in (40, 64):
    obj('nightstand', 17, 1)
    S(x, 5, """
.llll.
.lLLl.
llLLll
...k..
.ookoo
ooTTTo
oTTTTo
oooooo
oDDDDo
oDhhDo
oDDDDo
oooooo
""", o=INK, l='#efcf86', L='#fff0c2', k='#8d8f98', T='#b07a48', D='#7f5531', h='#e5c88d')
obj('chair', 34, 1)
S(71, 22, """
.ooooo.
oGGGGGo
oGgggGo
oGgggGo
oGgggGo
oGgggGo
oGGGGGo
ooooooo
oSSSSSo
oSSSSSo
ooooooo
ok...ko
""", o=INK, G='#5d8078', g='#7ba198', S='#4a6860', k='#5b3d25')

# ─────────────────────────────── bathroom ────────────────────────────────
obj('mirror', 9, 2); S(87, 3, """
oooooo
oaAAao
oAaaao
oaaaAo
oooooo
""", o='#e8efee', a='#7fa9cc', A='#c9e1f4')
obj('sink', 15, 1)
S(86, 9, """
...kk...
.oookoo.
owwwwwwo
owaaaawo
owwwwwwo
.oooooo.
...oo...
""", o='#5d6b70', k='#a3abb0', w='#ffffff', a='#8fb9cf')
obj('toilet', 18, 1)
S(80, 8, """
oooooo.
oWWWWo.
oWwWWo.
oooooo.
.oWWWo.
oWaaaWo
oWaaaWo
oWWWWWo
.oWWWo.
.owwwo.
..ooo..
""", o='#5d6b70', W='#ffffff', w='#c7d4d6', a='#9dc3d6')
obj('tub', 28, 1)
S(95, 8, """
.oooooooo
oWWWWkkWW
oWooookoo
oWoaaaaaa
oWoaAAaaa
oWoaaaaaa
oWoaaaaaa
oWoaaaAaa
oWoaaaaaa
oWoaaaaaa
oWoAAaaaa
oWoaaaaaa
oWoaaaaaa
oWoaaaaaa
oWooooooo
oWWWWWWWW
owwwwwwww
owwwwwwww
owwwwwwww
owwwwwwww
.oooooooo
""", o='#5d6b70', W='#ffffff', w='#d4dfe0', a='#7fb4d6', A='#b9dcf0', k='#9aa3a8')
floor(); S(84, 23, """
.ppppppp.
pPPPPPPPp
pPpPPPpPp
pPPPPPPPp
.ppppppp.
""", p='#c5768a', P='#e3a0b0')

# ─────────────────────────────── living room ─────────────────────────────
window(127, 3, 9, 6)
floor()
for j in range(16, 34):
    for i in range(108, 131):
        e = min(i - 108, 130 - i, j - 16, 33 - j)
        P(i, j, '#e2cf9f' if e == 1 else '#33545c' if e == 0 else '#4a747d' if ((i - 108) // 3 + (j - 16) // 3) % 2 else '#426a73')
obj('tv', 15, 1)
S(111, 3, """
.oooooooooooooo.
.oKKKKKKKKKKKKo.
.oKsSsSsSssSsKo.
.oKSsSssSsSsSKo.
.oKsSsSsSssSsKo.
.oKSssSsSsSssKo.
.oKKKKKKKKKKKKo.
.oooooKKKKooooo.
oooooooooooooooo
oTTTTTTTTTTTTTTo
oooooooooooooooo
oDDDDDkDDkDDDDDo
oooooooooooooooo
""", o=INK, K='#2b2e38', s='#aebdd6', S='#6d7f9e', T='#a3703f', D='#74492a', k='#d9b983')
shine('static', '#aebdd6', '#6d7f9e')
obj('table', 23, 1)
S(113, 18, """
oooooooooooo
oTTTTTmmTTTo
oTTTTTmmTTTo
oooooooooooo
.o........o.
.o........o.
""", o=INK, T='#c79158', m='#f1f0ea')
obj('sofa', 34, 1)
S(110, 25, """
.oooooooooooooooo.
oGGGGGGGGGGGGGGGGo
oGooooooooooooooGo
oGogggggoogggggoGo
oGooooooooooooooGo
oGggggggggggggggGo
oGggggggggggggggGo
oGGGGGGGGGGGGGGGGo
oSSSSSSSSSSSSSSSSo
oooooooooooooooooo
""", o=INK, G='#c98b3f', g='#dba254', S='#9c6627')
obj('shelf', 15, 2)
S(138, 1, """
oooooooooooo
oTTTTTTTTTTo
oorbgbyrbgoo
oorbgbyrbgoo
oorbgbyrbgoo
ooTTTTTTTToo
oogyrrbg.voo
oogyrrbg.voo
oogyrrbg.voo
ooTTTTTTTToo
oobbygrryroo
oobbygrryroo
oobbygrryroo
oDDDDDDDDDDo
oooooooooooo
""", o='#3c2817', T='#9a6a3c', D='#6f4826', r='#b84f43', b='#4d74ad', g='#5c8f5a', y='#dcb451', v='#d8d5cb', **{'.': '#2b1d12'})
obj('plant', 35, 1)
S(142, 22, """
...g.g..
.g.gGg.g
.gGgGgGg
..gGGGg.
.gGgGgGg
g..gGg.g
...gG...
..oooo..
.oPPPPo.
.oPPPPo.
..oppo..
..oooo..
""", o=INK, g='#3f7d48', G='#64ab61', P='#c96f45', p='#96492b')

# ─────────────────────────────── hallway ─────────────────────────────────
floor()
for j in range(53, 62):
    for i in range(6, 100):
        e = min(i - 6, 99 - i, j - 53, 61 - j)
        P(i, j, '#8d2f36' if e == 0 else '#e1bd6a' if e == 1 else '#b1454a' if not ((i % 8 == 3 and j == 57) or (i % 8 in (2, 4) and j in (56, 58)) or (i % 8 == 3 and j in (55, 59))) else '#d87f6f')
for x in (6, 99):
    for j in range(53, 62, 2): P(x - (1 if x == 6 else -1), j, '#e1bd6a')
S(36, 62, """
mmmmmmmmm
mMmMmMmMm
mmmmmmmmm
""", m='#6b5638', M='#8a7350')
obj('table', 52, 1)
S(25, 38, """
....r..y...
...rrgyyy..
....ggg....
.....g.....
....bbb....
....bBb....
....bbb....
ooooooooooo
oTTTTTTTTTo
ooooooooooo
oDDDoDoDDDo
ooooooooooo
.o.......o.
.o.......o.
""", o=INK, r='#dd6a66', y='#f0cf57', g='#4f8e50', b='#5b86c4', B='#a6c5ee', T='#b98250', D='#8a5a34')
obj('clock', 52, 2)
S(67, 35, """
..oooo..
.oTTTTo.
oTTTTTTo
oTyyyyTo
oTyoyyTo
oTyoOyTo
oTyyyyTo
oTTTTTTo
.oTddTo.
.oTdyTo.
.oTddTo.
.oTdyTo.
.oTyyTo.
.oTddTo.
.oTTTTo.
oTTTTTTo
oDDDDDDo
oooooooo
""", o=INK, T='#8b5a34', y='#f1e2b0', O=INK, d='#2a1c12', D='#643f22')
obj('picture', 47, 2); S(40, 40, """
ooooooo
opppppo
opsssPo
opshsPo
opssspo
ooooooo
""", o='#8a6a34', p='#5a7185', P='#7793a8', s='#d9ae8a', h='#6a3f2b')
obj('picture', 47, 2); S(77, 41, """
oooooo
oGGgyo
oGggGo
oooooo
""", o='#6b4a2e', G='#57845a', g='#a7c27f', y='#f0d9a0')
obj('coats', 47, 2); S(3, 39, """
kkkkkkkkk
.r.b...g.
rrrbb.ggg
rrrbb.ggg
rrrbb.ggg
rrrbb.ggg
r.rb..g.g
""", k='#6b4a2e', r='#a8483f', b='#40618f', g='#5b7f55')

# ─────────────────────────────── kitchen ─────────────────────────────────
obj('cupboard', 45, 2)
S(107, 38, """
oooooooooooooooooooooooo
oCCCCCoCCCCCoCCCCCoCCCCo
oCCCCCoCCCCCoCCCCCoCCCCo
oCCCkCokCCCCoCCCkCokCCCo
oooooooooooooooooooooooo
""", o='#8d7548', C='#efe3c4', k='#a08347')
obj('counter', 54, 1)
S(107, 45, """
oooooooooooooooooooooooo
oKKKKKKoWWWWWkkWWWWWWWWo
oKeKKeKoWWoooooooWWgWWWo
oKKKKKKoWWoaaAaaoWgggWWo
oKeKKeKoWWoaaaaaoWWgWWWo
oooooooooooooooooooooooo
oSSSSSSoCCCCCoCCCCCoCCCo
oSkkkkSoCCCCkokCCCCokCCo
oSSSSSSoCCCCCoCCCCCoCCCo
oooooooooooooooooooooooo
""", o=INK, K='#4a4d58', e='#e2693f', W='#efeadb', k='#9aa0a8', a='#8fb9cf', A='#d5ebf5', g='#6aa35c', S='#c9ccd2', C='#e0cf9f')
obj('fridge', 54, 2)
S(142, 38, """
oooooooo
oWWWWWWo
oWWWWWWo
oWWWWkWo
oWWWWkWo
oWWWWWWo
oooooooo
oWrWWWWo
oWWWWkWo
oWyWWkWo
oWWWWkWo
oWWWWWWo
oWWWWWWo
oWWWWWWo
owwwwwwo
owwwwwwo
oooooooo
""", o=INK, W='#eef1f4', w='#b9c0c8', k='#8c939c', r='#d8574a', y='#edc654')
obj('table', 69, 1)
S(124, 58, """
...cccc.....
.oooooooooo.
oTTTTTTTTTTo
oTTwwTTTrTTo
oTTwwTTrrrTo
oTTTTTTTTTTo
oooooooooooo
oDDDDDDDDDDo
oooooooooooo
.o.oCCCCo.o.
.o.oCCCCo.o.
...oooooo...
""", o=INK, T='#d19b60', D='#9b6a3a', w='#ffffff', r='#cf4f46', c='#8a5a34', C='#8a5a34')

# ─────────────────────────────── garage ──────────────────────────────────
obj('tools', 82, 2)
S(123, 75, """
bbbbbbbbbbbbbbbbbbbbbb
b.k..r..kkk..y...k...b
b.k..r...k...y..kkk..b
bkkk.rr..k..yyy..k...b
b.k...r..k..y.y..k...b
bbbbbbbbbbbbbbbbbbbbbb
""", b='#7b5a38', k='#d5d8de', r='#d8574a', y='#edc654', **{'.': '#a37d4f'})
floor()
for x, y in ((121, 101), (122, 100), (123, 101), (122, 102), (124, 102), (121, 102)): P(x, y, '#5a5d66')
obj('car', 100, 1)
S(119, 86, """
......oooooooooo.........
.....orrrrrrrrrro........
....orggggogggggro.......
...orggGgogggGgggro......
..oorgggggogggggggroooo..
.orrrrrrrrrrrrrrrrrrrrro.
orRRRRRRRRRRRRRRRRRRRRrro
oyRRRRRRRoRRRRRRRoRRRRRwo
orRRRRRRRoRkkRRRRoRRRRRwo
orddddddddddddddddddddddo
oddooooddddddddddoooodddo
ooookkkoooooooooookkkoooo
...okWko.........okWko...
...okkko.........okkko...
....ooo...........ooo....
""", o=INK, r='#e06a55', R='#c4473a', d='#8f2f29', g='#6f93b5', G='#c7def0', y='#f3d06b', w='#f7f1d8', k='#3a3d47', W='#a5abb5')
obj('shelf', 105, 1)
S(106, 93, """
ooooooo
oTTTTTo
obbryyo
obbryyo
oTTTTTo
oggkkko
oggkkko
oTTTTTo
orr.bbo
orr.bbo
oTTTTTo
ooooooo
""", o=INK, T='#9aa0a8', b='#4d74ad', r='#c4473a', y='#edc654', g='#5c8f5a', k='#6b6f7a', **{'.': '#4a4d58'})

# ─────────────────────────────── utility ─────────────────────────────────
for x, dark in ((107, '#4b6f94'), (118, '#5a5148')):
    obj('machine', 124, 1)
    S(x, 111, """
oooooooooo
oWWWWWWWWo
oWkkWWWrWo
oooooooooo
oWWooooWWo
oWoddddoWo
oWodDddoWo
oWoddDdoWo
oWoddddoWo
oWWooooWWo
oWWWWWWWWo
owwwwwwwwo
owwwwwwwwo
oooooooooo
""", o=INK, W='#f0f2f4', w='#b6bdc5', k='#7f8791', r='#58a35d', d=dark, D=mix(dark, '#ffffff', .45))
obj('heater', 124, 2)
S(129, 108, """
..oo..
.owwo.
owwwwo
oWwwwo
oWwwwo
oWwwwo
oWwwwo
oWwrwo
oWwrwo
oWwwwo
oWwwwo
oWwwwo
oWkkwo
oWkkwo
owwwwo
.oooo.
""", o=INK, w='#c9b48a', W='#e8d7b0', r='#d8574a', k='#4a4d58')
obj('basket', 142, 1)
S(108, 132, """
...w.bb..
.wwwbbbr.
owwbbbrro
oTtTtTtTo
otTtTtTto
oTtTtTtTo
otTtTtTto
oTtTtTtTo
.ooooooo.
""", o=INK, w='#f4f4f4', b='#6f8fbd', r='#c5768a', T='#c99a62', t='#a87a45')
obj('panel', 117, 2)
S(146, 109, """
oooo
okko
orgo
ogro
oooo
""", o='#565a64', k='#9aa0a8', r='#d8574a', g='#58a35d')
floor(); R(127, 138, 7, 4, '#6f7880'); 
for i in range(127, 134, 2): R(i, 138, 1, 4, '#4f565d')

# ─────────────────────────────── basement ────────────────────────────────
obj('pipes', 76, 2); R(52, 69, 20, 1, '#a8744a'); R(52, 70, 20, 1, '#6f4a2d'); R(85, 69, 9, 1, '#a8744a'); R(85, 70, 9, 1, '#6f4a2d'); R(58, 71, 1, 6, '#8a5d3a'); R(66, 71, 1, 6, '#8a5d3a')
obj('boiler', 87, 2)
S(92, 66, """
....oooo..
....okko..
....okko..
.oooooooo.
okkkkkkkko
okKkkkkkko
okKkkyykko
okKkkyykko
okKkkkkkko
oooooooooo
okkooookko
okofffFoko
okoFffFoko
okofFffoko
okkooookko
okkkkkkkko
okkkkkkkko
odddddddd.
odddddddd.
oooooooooo
.oo....oo.
""", o=INK, k='#6b7079', K='#9298a3', d='#4b4f58', y='#f0e2a8', f='#ff9a3c', F='#ffd36b')
shine('fire', '#ff9a3c', '#ffd36b')
obj('pool', 103, 1)
S(83, 91, """
ooooooooooooooooo
oTTTTTTTTTTTTTTTo
oTggggggggggggwTo
oTggrgggggyggggTo
oTgggggbgggggggTo
oTggggggggggwggTo
oTTTTTTTTTTTTTTTo
ooooooooooooooooo
oDDDDDDDDDDDDDDDo
ooooooooooooooooo
.oDo.........oDo.
.ooo.........ooo.
""", o=INK, T='#8f5b33', D='#6b4123', g='#2f8a5b', w='#ffffff', r='#d8574a', y='#edc654', b='#1a1c26')
obj('boxes', 90, 1)
S(53, 74, """
.ooooooo..
.oTTtTTo..
.oTTtTTo..
.oBBtBBo..
.oBBBBBo..
oooooooooo
oTTTtTTTTo
oTTTtTTTTo
oooooooooo
oBBBtBBBBo
oBBBBBBBBo
oBBBBkkkBo
oBBBBkkkBo
oBBBBBBBBo
oooooooooo
""", o=INK, T='#d0a269', t='#efd9a8', B='#ab7d47', k='#7f5a30')

# ─────────────────────────────── basement hallway ────────────────────────
obj('pipes', 117, 2); R(36, 111, 19, 1, '#8d939d'); R(36, 112, 19, 1, '#575c66'); R(66, 111, 4, 1, '#8d939d'); R(66, 112, 4, 1, '#575c66'); R(47, 110, 2, 4, '#a9afb8')
floor(); R(49, 129, 8, 6, '#4b4845')
for i in range(50, 57, 2): R(i, 130, 1, 4, '#2c2a29')
obj('crate', 144, 1)
S(37, 133, """
oooooooooo
oTTTTTTTTo
oTTTTTTTTo
oooooooooo
oBoBBBBoBo
oBBoBBoBBo
oBBBooBBBo
oBBoBBoBBo
oBoBBBBoBo
oBBBBBBBBo
oooooooooo
""", o='#33261a', T='#c39a62', B='#9a7140')

# ─────────────────────────────── left storage ────────────────────────────
obj('shelf', 124, 2)
S(3, 109, """
ooooooooooooooooo
oTTTTTTTTTTTTTTTo
ob.rrr..yyb.gg..o
obbrrr.wyyb.ggc.o
obbrrr.wyyb.ggc.o
oTTTTTTTTTTTTTTTo
occ..bbbb.r.yyy.o
occ..bbbbrr.yyy.o
occw.bbbbrr.yyy.o
oTTTTTTTTTTTTTTTo
okkkk.ggg..bbbbbo
okkkk.ggg..bbbbbo
okkkk.ggg.rbbbbbo
oTTTTTTTTTTTTTTTo
oooooooooooooooooo
""", o='#33261a', T='#a57b4a', b='#5a7ba6', r='#b8574b', y='#d3a950', g='#64895c', w='#e9e4d6', c='#c08a5a', k='#8a6a44', **{'.': '#2a211a'})
obj('sheet', 125, 1)                                    # something under a sheet
S(23, 110, """
...oooo...
..oWWWWo..
.oWWWWwwo.
.oWWWWwwo.
.oWWWwwwo.
oWWWWWwwwo
oWWWwWWwwo
oWWWwWWwwo
oWWwWWWwwo
oWWwWWWwwo
oWWwWWwwwo
oWwWWWwWwo
oWwWWwwWwo
oWwoWwowwo
.oo.oo.oo.
""", o='#6d7079', W='#eceff4', w='#bcc3d0')
obj('crate', 144, 1)
S(3, 133, """
...ooooooo..
...oTTTTTo..
...ooooooo..
...oBoBoBo..
...oBBoBBo..
oooooooooooo
oTTTTTTTTTTo
oooooooooooo
oBoBBBBBBoBo
oBBooBBooBBo
oBBooBBooBBo
oooooooooooo
""", o='#33261a', T='#c39a62', B='#9a7140')

# ─────────────────────────────── right storage ───────────────────────────
for x in (85, 94):
    obj('barrel', 126, 2)
    S(x, 112, """
..ooooo..
.oTTTTTo.
oTttttTTo
oTTTTTTTo
ooooooooo
okkkkkkko
oBBbBBbBo
oBBbBBbBo
okkkkkkko
oBBbBBbBo
oBBbBBbBo
okkkkkkko
oBBbBBbBo
.oBBbBBo.
..ooooo..
""", o='#2e2018', T='#b98b56', t='#7a5530', B='#a36c3c', b='#7f5029', k='#7d838d')
obj('chest', 144, 1)
S(89, 134, """
.oooooooooooo.
oRRRRyyyyRRRRo
oRrrrryyrrrrRo
oRrrrryyrrrrRo
ooooooyyoooooo
oyyyyyookyyyyo
oRRRRyokkyRRRo
oRrrryyyyrrrRo
oRrrrrrrrrrrRo
oRRRRRRRRRRRRo
oooooooooooooo
""", o='#2e2018', R='#8a5a32', r='#a56f42', y='#dcb451', k='#3a2a1c')
floor(); S(73, 119, """
w..w..w
.w.w.w.
..www..
wwwwww.
..www..
.w.w...
w..w...
""", w='#a9a7a3')                                        # a cobweb on the floor by the wall

# ─────────────────────────────── in front of the house ───────────────────
obj('window', 76, 2)
for x in (4, 17):
    S(x, 69, """
fffffffffff
faaaafaaaaf
faAaafaAaaf
faaaafaaaaf
fffffffffff
""", f='#f3f1ea', a='#33415e', A='#5f7aa8')
obj('bush', 80, 1)
S(1, 74, """
..gGg...gGgg...gGg....gg.....
.gGGGg.gGGGGg.gGGGGg.gGGg.gg.
gGGgGGgGGgGGGgGGgGGGgGGGGgGGg
gGgGGgGGrGGgGGGgGGyGGgGGgGGGg
ggGGgGGgGGGgGgGGgGGgGGgGGgGgg
.ggggggggggggggggggggggggggg.
""", g='#2f5a37', G='#4d8a4d', r='#e79aa8', y='#f0dc8a')
obj('lamp', 76, 2); S(46, 69, """
.k.
kyk
kYk
.k.
""", k='#33363f', y='#ffe9a8', Y='#fff7db')
shine('porch', '#ffe9a8', '#fff7db')
VAN = """
....oooooooooooooooooooooooooo...
...oWWWWWWWWWWWWWWWWWWWWWWWWWWo..
..oWWWWWWWWWWWWWWWWWWWWWWWWWWWWo.
.oggoggggoWWWWWWWWWWWWWWWWWWWWWo.
.ogGogGggoWWWWWWWbbbWWWWWWWWWWWo.
oggGogGggoWWWWWWbbbbbWWWWWWWWWWo.
ogggogGggoWWWWWWbkbkbWWWWWWWWWWo.
oggooggggoWWWWWWbbbbbWWWWWWWWWWo.
oWWWooooooWWWWWWbbbbbWWWWWWWWWWo.
oWWWWWWWWoWWWWWWbWbWbWWWWWWWWWWo.
oWWWWWkkWoWWWWWWWWWWWWWWWWWWkWWo.
oBBBBBBBBoBBBBBBBBBBBBBBBBBBBBBo.
oyBBBBBBBoBBBBBBBBBBBBBBBBBBBBro.
oywwwwwwwowwwwwwwwwwwwwwwwwwwwro.
owwoooowwwwwwwwwwwwwwwwoooowwwwo.
oookkkkoooooooooooooookkkkoooooo.
..okkkko..............okkkko.....
..okWWko..............okWWko.....
..okkkko..............okkkko.....
...oooo................oooo......
""".strip('\n').split('\n')      # it drives in and out, so it isn't part of the house
VAN_COLOURS = dict(o=INK, W='#eef0f3', w='#aeb4bf', g='#5e7fa6', G='#b7d3ea', b='#3567d6', k='#2f323c', B='#3567d6', y='#ffe08a', r='#d8574a')
floor()

# ── the file ──
ROOMS = [  # name, floor (x0, y0, x1, y1), places to stand, places for a clue, and the corner to go round, or the row to walk along
    ['Van', [34, 78, 49, 106], [[38, 95], [45, 99], [39, 104], [46, 91]], [[44, 84], [36, 99], [46, 105]]],
    ['Hallway', [2, 48, 103, 65], [[10, 60], [30, 61], [52, 60], [64, 62], [97, 60]], [[22, 59], [46, 57], [88, 59]], [None, 58]],
    ['Master Bedroom', [38, 11, 77, 36], [[48, 33], [66, 32], [42, 31], [67, 24]], [[42, 28], [54, 32], [67, 28]], [66, 31]],
    ['Boy\u2019s Bedroom', [2, 11, 35, 36], [[26, 26], [18, 24], [31, 31], [17, 31]], [[22, 28], [30, 22], [26, 34]]],
    ['Bathroom', [80, 11, 103, 36], [[84, 29], [91, 24], [99, 34]], [[88, 28], [83, 34], [97, 33]]],
    ['Basement', [52, 77, 103, 106], [[66, 90], [75, 95], [70, 103], [87, 89]], [[78, 90], [66, 97], [78, 103]]],
    ['Basement Hallway', [36, 118, 69, 145], [[52, 126], [61, 130], [54, 141], [64, 142]], [[44, 126], [58, 137], [48, 138]]],
    ['Right Storage Room', [72, 118, 103, 145], [[80, 131], [83, 139], [76, 142]], [[86, 131], [77, 136], [82, 144]]],
    ['Left Storage Room', [2, 118, 33, 145], [[28, 135], [20, 139], [15, 130], [26, 143]], [[22, 131], [18, 143], [12, 128]]],
    ['Kitchen', [106, 48, 149, 71], [[119, 60], [111, 65], [143, 62], [141, 69]], [[114, 61], [146, 66], [119, 67]], [138, 56]],
    ['Living Room', [106, 11, 149, 36], [[134, 23], [133, 32], [139, 28], [130, 19]], [[134, 17], [137, 33], [108, 28]], [131, 27]],
    ['Garage', [106, 83, 149, 106], [[116, 90], [116, 104], [130, 105], [147, 104]], [[110, 89], [124, 104], [138, 103]], [116, 103]],
    ['Utility Room', [106, 118, 149, 145], [[139, 129], [126, 131], [122, 142], [142, 141]], [[132, 129], [120, 134], [136, 143]]],
]
DOORS = [  # room, room, the step before the door on each side, the middle of the door
    [0, 1, [40, 81], [40, 63], [40, 72]], [1, 2, [58, 51], [58, 35], [58, 43]], [1, 3, [18, 51], [18, 35], [18, 43]],
    [1, 4, [90, 51], [90, 35], [90, 43]], [1, 9, [101, 60], [109, 60], [105, 60]], [1, 5, [78, 63], [78, 86], [78, 74]],
    [5, 6, [60, 105], [60, 121], [60, 113]], [6, 7, [67, 133], [75, 133], [71, 133]], [6, 8, [38, 131], [31, 131], [35, 131]],
    [9, 10, [136, 51], [136, 35], [136, 43]], [9, 11, [114, 70], [114, 86], [114, 78]], [11, 12, [140, 105], [140, 121], [140, 113]],
]


def solid(x, y):
    k = OBJ[own[y][x]]
    return k[0] in ('top', 'face', 'window', 'picture', 'mirror', 'pipes', 'coats', 'cupboard', 'tools', 'panel', 'lamp', 'rail') or (k[2] and y > k[1] - 5)


def clear(a, b):
    n = max(abs(a[0] - b[0]), abs(a[1] - b[1]), 1) * 2
    return [(round(a[0] + (b[0] - a[0]) * i / n), round(a[1] + (b[1] - a[1]) * i / n)) for i in range(n + 1) if solid(round(a[0] + (b[0] - a[0]) * i / n), round(a[1] + (b[1] - a[1]) * i / n))]


bad = 0
for r, room in enumerate(ROOMS):
    hub = room[4] if len(room) > 4 else None
    ends = room[2] + room[3] + [d[2] if d[0] == r else d[3] for d in DOORS if r in d[:2]]
    for p in ends:
        if solid(*p): bad += 1; print('inside something', room[0], p, OBJ[own[p[1]][p[0]]][0])
        for q in ends:
            via = [] if not hub else [hub] if hub[0] is not None else [[p[0], hub[1]], [q[0], hub[1]]]
            if q > p and clear(p, q) and (not via or any(clear(*leg) for leg in zip([p] + via, via + [q]))): bad += 1; print('no way', room[0], p, q, OBJ[own[clear(p, q)[0][1]][clear(p, q)[0][0]]][0])

if __name__ == '__main__':
    here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, '..', '..', 'static', 'js', 'models', 'house.js')
    print(len(OBJ), 'objects,', bad, 'problems')
    from PIL import Image
    im = Image.new('RGB', (W, H)); im.putdata([tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for row in art for c in row])
    tally = {}
    for row in art:
        for c in row: tally[c] = tally.get(c, 0) + 1
    pal = sorted(tally, key=lambda c: -tally[c]); CH = [chr(k) for k in range(35, 127) if chr(k) not in "\\'"] + [chr(k) for k in range(0x100, 0x400)]
    ch = dict(zip(pal, CH)); px = ''.join(ch[c] for row in art for c in row); print(len(pal), 'colours')
    runs, last, n = [], None, 0
    for v in [o for row in own for o in row] + [None]:
        if v == last: n += 1
        else:
            if last is not None: runs.append('%d%s' % (last, '*%d' % n if n > 1 else ''))
            last, n = v, 1
    kinds = [[k, b, l] for k, b, l in OBJ]
    with open(out, 'w', encoding='utf-8') as f:
        f.write('/* models/house.js \u2014 Willow House for the ghost game. Drawn by scripts/art/house.py, which is the file to change. */\n')
        f.write('window.WillowHouse = {\n  w: %d, h: %d,\n' % (W, H))
        f.write('  rooms: %s,\n' % json.dumps(ROOMS, ensure_ascii=False)); f.write('  doors: %s,\n' % json.dumps(DOORS)); f.write('  things: %s,\n' % json.dumps(kinds))
        f.write('  shades: %r,\n' % ''.join(c[1:] for c in pal)); f.write('  owner: %r,\n' % ' '.join(runs))
        f.write('  van: %s,\n  vanColours: %s,\n' % (json.dumps(VAN), json.dumps(VAN_COLOURS))); f.write("  art: '%s'\n};\n" % px)
    print(os.path.getsize(out) // 1024, 'KB')
    if len(sys.argv) > 1:
        s = int(sys.argv[2]) if len(sys.argv) > 2 else 6
        im.resize((W * s, H * s), 0).save(sys.argv[1])
