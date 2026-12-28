"""Makes the pictures that lead into the Hollow Purple clip (static/js/hollow-purple-fx.js), out of the clip itself.

  python3 scripts/art/sky.py      needs ffmpeg and OpenCV

hp-sky.webp is the sky from 3.2 seconds in, when the clip first shows it, with both marbles painted out. Later frames are
turned back to that moment and fill what was behind the marbles and part of what lies past the edges. The rest past the edges
is the same sky flipped, because the page turns the sky before the clip takes over.
hp-marbles.webp is Blue on the left and Red on the right, cut out of that same frame with the light around them."""
import cv2, numpy as np, os, subprocess
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
FIRST = 96                                                                  # the frame at 3.2 seconds
W, H, PX, PY, SIZE = 1920, 1080, 128, 200, 512                              # the clip, how far the picture goes past it on each side, and the size of a marble
# where the marbles are, so they can be left out: frames after the first one, x, y and radius
BLUE = {0: (969, 170, 122), 6: (1000, 184, 120), 10: (1020, 208, 118), 14: (1036, 228, 112), 18: (1072, 288, 96), 22: (1080, 320, 92), 28: (1080, 368, 86), 34: (1080, 448, 78), 40: (1076, 488, 66)}
RED = {0: (958, 935, 46), 6: (944, 924, 48), 10: (928, 908, 50), 14: (920, 892, 50), 18: (896, 852, 50), 22: (876, 824, 50), 28: (856, 780, 50), 34: (860, 696, 52), 40: (888, 624, 54)}

def frames():
    """The first frame that shows the sky and the 40 after it, in the colours a browser shows (BT.709, which OpenCV gets wrong)"""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(ROOT, 'static/video/hollow-purple.mp4'), '-vf', 'select=between(n\\,%d\\,%d),scale=in_color_matrix=bt709:out_range=full' % (FIRST, FIRST + 40),
                          '-vsync', '0', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], capture_output=True, check=True).stdout
    return [im.copy() for im in np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)]

def only_sky(i, grow):
    m = np.full((H, W), 255, np.uint8)
    for table in (BLUE, RED):
        x, y, r = (np.interp(i, sorted(table), [table[k][j] for k in sorted(table)]) for j in range(3)); cv2.circle(m, (int(x), int(y)), int(r + grow), 0, -1)
    return m

def ease(v): v = np.clip(v, 0, 1); return v * v * (3 - 2 * v)

def sky(clip):
    w, h, move = W + 2 * PX, H + 2 * PY, np.array([[1, 0, PX], [0, 1, PY], [0, 0, 1]], float)
    find, match, grey = cv2.SIFT_create(6000), cv2.BFMatcher(), lambda im: cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    back, k0, d0 = {0: np.eye(3)}, *find.detectAndCompute(grey(clip[0]), only_sky(0, 26)); last = 0
    for i in range(1, len(clip)):                                           # how each frame turns back into the first one
        k, d = find.detectAndCompute(grey(clip[i]), only_sky(i, 26)); m = [a for a, b in match.knnMatch(d, d0, k=2) if a.distance < 0.78 * b.distance]
        if len(m) < 12: continue
        a, fit = cv2.estimateAffinePartial2D(np.float32([k[q.queryIdx].pt for q in m]), np.float32([k0[q.trainIdx].pt for q in m]), ransacReprojThreshold=3)
        if a is None or fit.sum() < 10: continue
        back[i] = back[last] @ np.vstack([a, [0, 0, 1]]); last, k0, d0 = i, k, d
    total, weight = np.zeros((h, w, 3), np.float32), np.zeros((h, w), np.float32)
    for i in [0] + [i for i in (3, 8, 14, 18, 21, 23, 25, 29, 33, 35, 38) if i in back]:
        m = only_sky(i, 34 if i else 30); m[:2] = m[-2:] = 0; m[:, :2] = m[:, -2:] = 0
        im = cv2.warpPerspective(clip[i], move @ back[i], (w, h), flags=cv2.INTER_CUBIC).astype(np.float32); m = (cv2.warpPerspective(m, move @ back[i], (w, h)) > 250).astype(np.uint8)
        a = np.minimum(cv2.distanceTransform(m, cv2.DIST_L2, 5) / (60 if i else 26), 1) * (1 - weight); total += im * a[..., None]; weight += a
    known = total / np.maximum(weight, 1e-3)[..., None]
    inner = np.clip(known[PY:PY + H, PX:PX + W], 0, 255).astype(np.uint8); inner = cv2.inpaint(inner, (weight[PY:PY + H, PX:PX + W] < 0.6).astype(np.uint8) * 255, 5, cv2.INPAINT_TELEA)
    # right past the edge the sky is mirrored, so the edge can't be seen, and that turns into the flipped sky further out
    mirror = cv2.copyMakeBorder(inner, PY, PY, PX, PX, cv2.BORDER_REFLECT_101).astype(np.float32); y, x = np.mgrid[0:h, 0:w]
    past = np.maximum(np.maximum(PY - y, y - PY - H + 1), np.maximum(PX - x, x - PX - W + 1)).astype(np.float32)
    turn = cv2.getRotationMatrix2D((w / 2, h / 2), -5, 1.06); other = cv2.warpAffine(cv2.flip(known, 1), turn, (w, h), flags=cv2.INTER_CUBIC); has = cv2.warpAffine(cv2.flip(weight, 1), turn, (w, h))
    has = np.minimum(cv2.distanceTransform((has > 0.9).astype(np.uint8), cv2.DIST_L2, 5) / 90, 1); a = (ease(past / 150) * ease(has))[..., None]; fill = mirror * (1 - a) + other * a
    a = weight.copy(); a[PY:PY + H, PX:PX + W] = 1; a = ease(a)[..., None]; out = known * a + fill * (1 - a); out[PY:PY + H, PX:PX + W] = inner
    return np.clip(out, 0, 255).astype(np.uint8)

def outline(im, s, rx, ry):
    """The smoothest closed line along the marble's edge, looked for close to an ellipse"""
    n, steps = 180, np.linspace(0.88, 1.12, 41); turn = np.arange(n) * 2 * np.pi / n; soft = cv2.GaussianBlur(im, (0, 0), 1); cost = np.zeros((n, 41))
    for i, t in enumerate(turn):
        k = np.linspace(0.85, 1.15, 51); line = cv2.remap(soft, np.float32(s + rx * k * np.cos(t))[None], np.float32(s + ry * k * np.sin(t))[None], cv2.INTER_LINEAR)[0]; g = np.abs(line[10:] - line[:-10]).sum(1); cost[i] = -g / (g.max() + 1e-3) + 2.2 * np.abs(steps - 1)
    best = None
    for start in range(0, 41, 4):
        c, came = np.full((n + 1, 41), 1e9), np.zeros((n + 1, 41), int); c[0, start] = 0
        for i in range(n):
            for j in range(41):
                lo, hi = max(0, j - 1), min(41, j + 2); q = c[i, lo:hi] + np.abs(np.arange(lo, hi) - j) * 0.12; b = int(q.argmin()); c[i + 1, j] = q[b] + cost[i, j]; came[i + 1, j] = lo + b
        if best is None or c[n, start] < best[0]:
            path, j = [], start
            for i in range(n, 0, -1): path.append(j); j = came[i, j]
            best = (c[n, start], path[::-1])
    k = steps[best[1]]; k = np.mean([np.roll(k, q) for q in range(-3, 4)], axis=0)
    return np.stack([s + rx * k * np.cos(turn), s + ry * k * np.sin(turn)], 1)

def marble(frame, x, y, rx, ry, half, size):
    """One marble in a square picture, `half` clip pixels from the middle to the side"""
    up = size / (2 * half); im = cv2.copyMakeBorder(frame, 200, 200, 200, 200, cv2.BORDER_REPLICATE)[y - half + 200:y + half + 200, x - half + 200:x + half + 200]
    big = cv2.bilateralFilter(cv2.resize(im, (size, size), interpolation=cv2.INTER_LANCZOS4), 9, 28, 5); soft = cv2.GaussianBlur(big, (0, 0), 2.2); big = np.clip(big.astype(np.float32) * 1.55 - soft.astype(np.float32) * 0.55, 0, 255)
    shape = np.zeros((size * 2, size * 2), np.uint8); cv2.fillPoly(shape, [np.round(outline(im.astype(np.float32), half, rx, ry) * up * 2).astype(np.int32)], 255)
    shape = cv2.GaussianBlur(cv2.resize(shape, (size, size), interpolation=cv2.INTER_AREA), (0, 0), 1.1).astype(np.float32) / 255
    away = cv2.distanceTransform((shape < 0.5).astype(np.uint8), cv2.DIST_L2, 5) / up; room = half - max(rx, ry)
    light = 0.44 * np.exp(-away / 7) * ease((room - away) / 10); a = shape + (1 - shape) * light; white = np.array([255, 250, 232], np.float32)
    colour = (big * shape[..., None] + white * (light * (1 - shape))[..., None]) / np.maximum(a, 1e-3)[..., None]
    return np.dstack([np.clip(colour, 0, 255), a * 255]).astype(np.uint8)

if __name__ == '__main__':
    clip = frames(); plate = sky(clip); balls = np.hstack([marble(clip[0], 969, 170, 110, 118, 152, SIZE), marble(clip[0], 958, 935, 40.5, 42.5, 66, SIZE)])
    small = cv2.resize(plate, None, fx=0.8, fy=0.8, interpolation=cv2.INTER_AREA)
    for name, im, q in (('hp-sky', cv2.cvtColor(small, cv2.COLOR_BGR2RGB), 86), ('hp-marbles', cv2.cvtColor(balls, cv2.COLOR_BGRA2RGBA), 88)):
        path = os.path.join(ROOT, 'static/images', name + '.webp'); Image.fromarray(im).save(path, quality=q, method=6); print(name, im.shape[1], 'by', im.shape[0], os.path.getsize(path) // 1024, 'KB')
    # how far the two pictures together are from the real frame
    t = plate[PY:PY + H, PX:PX + W].astype(np.float32)
    for k, (x, y, half) in enumerate(((969, 170, 152), (958, 935, 66))):
        b = cv2.resize(balls[:, k * SIZE:(k + 1) * SIZE], (2 * half, 2 * half), interpolation=cv2.INTER_AREA).astype(np.float32); top = max(0, half - y); a = b[top:, :, 3:] / 255; q = t[y - half + top:y + half, x - half:x + half]; q[:] = q * (1 - a) + b[top:, :, :3] * a
    print('%.2f of 255 away from the real frame on average' % np.abs(t - clip[0]).mean())
