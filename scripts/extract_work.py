# -*- coding: utf-8 -*-
"""Build the working-state animation frames from two checkerboard-bg clips.

Sequence assembled at runtime by App.tsx:
  type loop (w_type_*)  ->  stand up (w_up_*)  ->  stand idle (w_idle_*)
  ->  sit back (w_down_*)  ->  type loop ...

All frames share ONE fixed crop box (content union across every used frame) and
are scaled to a common width, so the desk and bear stay put between frames.
"""
import imageio, numpy as np, os
from PIL import Image
from scipy.ndimage import binary_dilation, label

STRUCT = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], dtype=bool)
VID_A = r"C:\Users\Lenovo\Documents\WeChat Files\wxid_hydcw0g7imgz22\FileStorage\Video\2026-06\8e1a738e90442b2e11ae2266cec32d3d.mp4"
VID_B = r"C:\Users\Lenovo\Documents\WeChat Files\wxid_hydcw0g7imgz22\FileStorage\Video\2026-06\1eb63e9ca404d2fbc8bc7b1d5002c956.mp4"
OUT = 'src/renderer/pet/work'
OUT_W = 300  # output width in px

# watermark sits bottom-right; clear it
WM = (slice(1185, 1280), slice(470, 720))


def checker_alpha(rgb):
    arr = rgb.astype(int)
    r_, g_, b_ = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    mx = np.maximum(np.maximum(r_, g_), b_)
    mn = np.minimum(np.minimum(r_, g_), b_)
    # The checkerboard (white/gray squares + anti-aliased grid lines) is neutral
    # and bright. The bear (brown), desk (yellow) and laptop (cyan) are all
    # saturated colors. So: background = low saturation AND fairly bright.
    checker = ((mx - mn) < 20) & (mn > 202)
    bg = np.zeros(checker.shape, bool)
    bg[0, :] |= checker[0, :]; bg[-1, :] |= checker[-1, :]
    bg[:, 0] |= checker[:, 0]; bg[:, -1] |= checker[:, -1]
    while True:
        g2 = binary_dilation(bg, structure=STRUCT) & checker
        if np.array_equal(g2, bg):
            break
        bg = g2
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    alpha[WM] = 0  # wipe watermark
    rgba = np.dstack([arr.astype(np.uint8), alpha])
    lbl, n = label(alpha > 10)
    if n > 1:
        sizes = {i: (lbl == i).sum() for i in range(1, n + 1)}
        keep = max(sizes, key=sizes.get)
        rgba[lbl != keep, 3] = 0
    return rgba


def load(path, idxs):
    r = imageio.get_reader(path)
    frames = [fr for fr in r]
    r.close()
    return [checker_alpha(np.asarray(frames[min(i, len(frames) - 1)])) for i in idxs]


def union_bbox(rgbas):
    x0 = y0 = 10 ** 9
    x1 = y1 = 0
    for a in rgbas:
        ys, xs = np.where(a[:, :, 3] > 10)
        x0 = min(x0, xs.min()); x1 = max(x1, xs.max())
        y0 = min(y0, ys.min()); y1 = max(y1, ys.max())
    return x0, y0, x1 + 1, y1 + 1


def save_seq(rgbas, box, prefix):
    x0, y0, x1, y1 = box
    cw, ch = x1 - x0, y1 - y0
    scale = OUT_W / cw
    ow, oh = OUT_W, max(1, round(ch * scale))
    for i, a in enumerate(rgbas):
        crop = a[y0:y1, x0:x1]
        im = Image.fromarray(crop, 'RGBA').resize((ow, oh), Image.LANCZOS)
        im.save('%s/%s%02d.png' % (OUT, prefix, i))
    return ow, oh


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    # frame picks (24fps)
    type_idx = list(range(20, 95, 12))          # sitting, typing loop
    up_idx = list(range(108, 150, 6))            # stand up / leave desk
    idle_idx = list(range(150, 241, 14))         # standing, small motion
    down_idx = list(range(188, 241, 7))          # video B: walk back + sit down

    A_type = load(VID_A, type_idx)
    A_up = load(VID_A, up_idx)
    A_idle = load(VID_A, idle_idx)
    B_down = load(VID_B, down_idx)

    # one shared crop box across everything so the desk/bear don't jump
    box = union_bbox(A_type + A_up + A_idle + B_down)
    print('union box', box, 'size', box[2] - box[0], 'x', box[3] - box[1])

    print('type', save_seq(A_type, box, 'type'), len(A_type))
    print('up', save_seq(A_up, box, 'up'), len(A_up))
    print('idle', save_seq(A_idle, box, 'idle'), len(A_idle))
    print('down', save_seq(B_down, box, 'down'), len(B_down))
