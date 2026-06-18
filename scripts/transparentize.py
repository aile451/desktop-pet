# -*- coding: utf-8 -*-
"""
Make the white background of a pet sticker transparent.

Strategy: flood-fill from the four corners over near-white pixels only.
This removes the OUTER white background (and any detached white blobs the
flood reaches, like the stray mouse in the corner) while preserving white
that's enclosed by the bear's outline (eye highlights, teeth, etc.).

Edge pixels are feathered to anti-alias the cutout.
"""
import sys
import os
import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, binary_erosion

WHITE_THRESHOLD = 238  # pixels with all channels >= this are "background white"


def transparentize(src_path, dst_path, out_size=(348, 384)):
    im = Image.open(src_path).convert("RGB")
    arr = np.asarray(im, dtype=np.uint8)
    h, w, _ = arr.shape

    # "near white" mask: all three channels bright enough
    near_white = np.all(arr >= WHITE_THRESHOLD, axis=2)

    # Flood-fill background from the border: a near-white pixel is background
    # only if it's reachable from the image edge through other near-white
    # pixels. We approximate the flood with a label-propagation over the
    # near_white mask seeded at the border.
    bg = np.zeros((h, w), dtype=bool)
    # seed: border pixels that are near-white
    bg[0, :] |= near_white[0, :]
    bg[-1, :] |= near_white[-1, :]
    bg[:, 0] |= near_white[:, 0]
    bg[:, -1] |= near_white[:, -1]

    # iteratively grow the background through connected near-white regions
    structure = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], dtype=bool)
    while True:
        grown = binary_dilation(bg, structure=structure) & near_white
        if np.array_equal(grown, bg):
            break
        bg = grown

    # alpha = 0 on background, 255 elsewhere
    alpha = np.where(bg, 0, 255).astype(np.uint8)

    # Feather the boundary: erode the foreground by 1px and blend that ring
    # to ~half alpha for a soft edge (cheap anti-alias).
    fg = ~bg
    inner = binary_erosion(fg, structure=structure, iterations=1)
    edge_ring = fg & ~inner
    alpha[edge_ring] = 160

    rgba = np.dstack([arr, alpha])
    out = Image.fromarray(rgba, mode="RGBA")

    if out.size != out_size:
        out = _fit_canvas(out, out_size)

    out.save(dst_path)
    print("wrote", dst_path, out.size)


def _fit_canvas(img, size):
    """Center img on a transparent canvas of the given size, scaling down if needed."""
    tw, th = size
    iw, ih = img.size
    scale = min(tw / iw, th / ih, 1.0)
    if scale < 1.0:
        img = img.resize((max(1, int(iw * scale)), max(1, int(ih * scale))), Image.LANCZOS)
        iw, ih = img.size
    canvas = Image.new("RGBA", size, (0, 0, 0, 0))
    canvas.paste(img, ((tw - iw) // 2, (th - ih) // 2), img)
    return canvas


if __name__ == "__main__":
    src, dst = sys.argv[1], sys.argv[2]
    transparentize(src, dst)
