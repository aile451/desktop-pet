import imageio, numpy as np
SRC = r"C:\Users\Lenovo\Documents\WeChat Files\wxid_hydcw0g7imgz22\FileStorage\Video\2026-06\8e1a738e90442b2e11ae2266cec32d3d.mp4"
r = imageio.get_reader(SRC); frames=[fr for fr in r]; r.close()
f = np.asarray(frames[180]).astype(int)
# sample a region with grid lines near the bear edge (left side, mid height)
print('region near bear-left edge (x 60-110, y 300):')
for x in range(60, 115, 5):
    print(' x', x, tuple(f[300, x]))
# the checker grays we know: white 255, gray 222. grid lines may be ~235-245
