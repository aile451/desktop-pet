from PIL import Image, ImageDraw
from pathlib import Path
import math

OUT_DIR = Path(r"F:\newrobot\image")
W = H = 1024
SCALE = 4

LINE = (29, 29, 29)
FUR = (163, 104, 55)
FUR_DARK = (139, 82, 44)
MUZZLE = (255, 230, 196)
BLUSH = (236, 139, 82)
WHITE = (255, 255, 255)


def s(v):
    return int(round(v * SCALE))


def box(b):
    return tuple(s(x) for x in b)


def ellipse(draw, b, fill, w=22):
    draw.ellipse(box(b), fill=fill, outline=LINE, width=s(w))


def line(draw, pts, fill=LINE, w=18):
    draw.line([(s(x), s(y)) for x, y in pts], fill=fill, width=s(w), joint="curve")


def capsule(draw, x1, y1, x2, y2, r, fill, w=20):
    dx, dy = x2 - x1, y2 - y1
    length = max(1, math.hypot(dx, dy))
    ux, uy = dx / length, dy / length
    px, py = -uy, ux
    poly = [
        (x1 + px * r, y1 + py * r),
        (x2 + px * r, y2 + py * r),
        (x2 - px * r, y2 - py * r),
        (x1 - px * r, y1 - py * r),
    ]
    draw.polygon([(s(x), s(y)) for x, y in poly], fill=fill)
    draw.ellipse(box((x1 - r, y1 - r, x1 + r, y1 + r)), fill=fill)
    draw.ellipse(box((x2 - r, y2 - r, x2 + r, y2 + r)), fill=fill)
    line(draw, [(x1, y1), (x2, y2)], LINE, r * 2 + w)
    line(draw, [(x1, y1), (x2, y2)], fill, r * 2)


def ear(draw, cx, cy, r=62):
    ellipse(draw, (cx - r, cy - r, cx + r, cy + r), FUR, 20)
    draw.ellipse(box((cx - r * 0.55, cy - r * 0.45, cx + r * 0.55, cy + r * 0.65)), fill=MUZZLE, outline=LINE, width=s(10))


def foot(draw, cx, cy, front=True):
    fill = FUR if front else FUR_DARK
    ellipse(draw, (cx - 70, cy - 34, cx + 70, cy + 34), fill, 18)


def face(draw, hx, hy, mood="smile"):
    # side-facing left: snout protrudes left, one main eye visible
    ellipse(draw, (hx - 198, hy - 170, hx + 176, hy + 176), FUR, 24)
    draw.ellipse(box((hx - 255, hy - 45, hx - 70, hy + 88)), fill=MUZZLE, outline=LINE, width=s(18))
    draw.ellipse(box((hx - 247, hy - 4, hx - 200, hy + 39)), fill=LINE)
    draw.ellipse(box((hx - 38, hy - 54, hx + 9, hy - 7)), fill=LINE)
    draw.ellipse(box((hx - 80, hy + 48, hx - 22, hy + 90)), fill=BLUSH)
    if mood == "smile":
        draw.arc(box((hx - 196, hy + 34, hx - 126, hy + 96)), 20, 145, fill=LINE, width=s(9))
    else:
        line(draw, [(hx - 184, hy + 70), (hx - 126, hy + 70)], LINE, 9)


def body(draw, cx, cy):
    # compact pear-like body similar to existing sitting pet proportions
    ellipse(draw, (cx - 155, cy - 170, cx + 145, cy + 185), FUR, 24)
    draw.ellipse(box((cx - 122, cy - 60, cx + 90, cy + 136)), fill=MUZZLE, outline=LINE, width=s(14))


def draw_bear(name, pose):
    img = Image.new("RGB", (W * SCALE, H * SCALE), WHITE)
    d = ImageDraw.Draw(img)

    # fixed compact composition, full body centered
    bx, by = 525, 610
    hx, hy = 498, 315

    if pose == "stand":
        limbs = {
            "back_arm": (590, 548, 590, 705, 28, FUR_DARK),
            "front_arm": (432, 548, 410, 700, 29, FUR),
            "back_leg": (565, 728, 575, 848, 34, FUR_DARK),
            "front_leg": (465, 728, 445, 848, 35, FUR),
            "back_foot": (590, 880, False),
            "front_foot": (430, 880, True),
        }
    elif pose == "walk-a":
        limbs = {
            "back_arm": (594, 548, 640, 675, 28, FUR_DARK),
            "front_arm": (435, 550, 382, 673, 29, FUR),
            "back_leg": (570, 725, 655, 838, 34, FUR_DARK),
            "front_leg": (465, 724, 360, 838, 35, FUR),
            "back_foot": (675, 868, False),
            "front_foot": (338, 868, True),
        }
        hx -= 12
        bx -= 8
    else:  # walk-b, opposite swing
        limbs = {
            "back_arm": (590, 550, 545, 680, 28, FUR_DARK),
            "front_arm": (430, 548, 480, 674, 29, FUR),
            "back_leg": (570, 724, 465, 838, 34, FUR_DARK),
            "front_leg": (465, 725, 640, 838, 35, FUR),
            "back_foot": (442, 868, False),
            "front_foot": (664, 868, True),
        }
        hx += 5
        bx += 4

    # rear elements
    capsule(d, *limbs["back_arm"])
    capsule(d, *limbs["back_leg"])
    foot(d, *limbs["back_foot"])

    body(d, bx, by)

    # small round tail on rear/right side, like simple sticker detail
    ellipse(d, (650, 612, 724, 686), FUR, 16)

    capsule(d, *limbs["front_leg"])
    foot(d, *limbs["front_foot"])
    capsule(d, *limbs["front_arm"])

    # ears behind/above head
    ear(d, hx + 78, hy - 145, 58)
    ear(d, hx - 118, hy - 137, 58)
    face(d, hx, hy)

    resample = getattr(Image, "Resampling", Image).LANCZOS
    img = img.resize((W, H), resample)
    img.save(OUT_DIR / name)


draw_bear("pet-walk-a.png", "walk-a")
draw_bear("pet-walk-b.png", "walk-b")
draw_bear("pet-stand.png", "stand")
print("regenerated pet-walk-a.png pet-walk-b.png pet-stand.png")
