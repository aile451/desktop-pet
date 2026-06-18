# -*- coding: utf-8 -*-
"""
Normalize a set of walk-cycle frames so the character is the same size and
stands on a common baseline across every frame. Without this, each frame's
bear is scaled/positioned differently and the walk animation jitters in size.

Per frame: flood-fill white bg to transparent, keep the largest blob (drops
specks), crop to the bear, scale to a uniform height, and paste centered with
the feet aligned to a fixed baseline on a 348x384 canvas.
"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import label, binary_dilation

WHITE = 238
CANVAS = (348, 384)
TARGET_H = 330   # uniform bear height
BASELINE = 372   # y of the feet (bottom of the bear)
STRUCT = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], dtype=bool)


def remove_white(path):
    im = Image.open(path).convert("RGB")
    arr = np.asarray(im, dtype=np.uint8)
    h, w, _ = arr.shape
    near = np.all(arr >= WHITE, axis=2)
    bg = np.zeros((h, w), bool)
    bg[0, :] |= near[0, :]; bg[-1, :] |= near[-1, :]
    bg[:, 0] |= near[:, 0]; bg[:, -1] |= near[:, -1]
    while True:
        g = binary_dilation(bg, structure=STRUCT) & near
        if np.array_equal(g, bg):
            break
        bg = g
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    rgba = np.dstack([arr, alpha])
    # keep only the largest connected component (drops stray specks)
    lbl, n = label(alpha > 10)
    if n > 1:
        sizes = {i: (lbl == i).sum() for i in range(1, n + 1)}
        keep = max(sizes, key=sizes.get)
        rgba[lbl != keep, 3] = 0
    return rgba


def normalize(src, dst):
    rgba = remove_white(src)
    ys, xs = np.where(rgba[:, :, 3] > 10)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    crop = Image.fromarray(rgba[y0:y1, x0:x1], "RGBA")
    bw, bh = crop.size
    scale = TARGET_H / bh
    nw, nh = max(1, round(bw * scale)), max(1, round(bh * scale))
    crop = crop.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGBA", CANVAS, (0, 0, 0, 0))
    canvas.alpha_composite(crop, ((CANVAS[0] - nw) // 2, BASELINE - nh))
    canvas.save(dst)
    print("wrote", dst, "bear", nw, "x", nh)


if __name__ == "__main__":
    normalize(sys.argv[1], sys.argv[2])
