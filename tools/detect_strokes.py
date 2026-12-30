"""Extract stroke footprints as scanline runs for the WebGL light animation.
Run from the project root with NumPy, SciPy and opencv-python-headless.
The sky source is only read. No colours or rendered frames are stored.
"""
import struct
from pathlib import Path

import cv2
import numpy as np
from scipy.ndimage import find_objects, maximum_filter

source = cv2.imread("public/sky.webp")
height, width = source.shape[:2]
rgb = source[:600].astype(np.float32)
light = cv2.cvtColor(rgb, cv2.COLOR_BGR2GRAY)
y, x = np.indices(light.shape, dtype=np.float32)


def blur(a, r):
    return cv2.GaussianBlur(a, (0, 0), r)


def sample(a, dx, dy):
    return cv2.remap(a, x+dx, y+dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


# The dominant eigenvector is normal to the long side of each paint mark.
smooth = blur(light, 1.05)
gx = cv2.Sobel(smooth, -1, 1, 0)
gy = cv2.Sobel(smooth, -1, 0, 1)
angle = .5*np.arctan2(blur(2*gx*gy, 4), blur(gx*gx-gy*gy, 4))
nx, ny = np.cos(angle), np.sin(angle)
aligned = (smooth*2+sample(smooth, -ny*3, nx*3)+sample(smooth, ny*3, -nx*3))*.25
# Find both small knife ridges and broader brush dabs.
response = np.maximum.reduce([
    aligned - .5*(sample(aligned, nx*r, ny*r)+sample(aligned, -nx*r, -ny*r))
    for r in (3.5, 6, 9)
])
ridge = response + .35*(aligned-blur(light, 5))
peak = (ridge >= maximum_filter(ridge, size=5)) & (ridge > 6)
centres = np.column_stack(np.where(peak))
order = np.argsort(-ridge[peak])
labels = np.zeros_like(light, dtype=np.int32)
labels[(aligned < blur(light, 4)-1.8) & (response < 2)] = 1
counter = 1
# Seed short strokes along the local tangent. Separate knife marks that touch.
for row, col in centres[order]:
    a, b = -ny[row, col], nx[row, col]
    if labels[row, col] or not 10 < row < 560 or abs(col-813) > 790:
        continue
    if not 60 < row < 552 and abs(col-813) < 450:
        continue
    if any(labels[round(row+b*i), round(col+a*i)] > 1 for i in (-6, -3, 3, 6)):
        continue
    counter += 1
    labels[row, col] = counter
    for sign in (-1, 1):
        for i in range(1, 9):
            v, u = round(row+b*i*sign), round(col+a*i*sign)
            if labels[v, u] or response[v, u] < 2 or abs(smooth[v, u]-smooth[row, col]) > 40:
                break
            labels[v, u] = counter

# Watershed boundaries stop light bleeding across actual paint edges.
markers = cv2.watershed(blur(rgb, .85).astype(np.uint8), labels)
boxes = find_objects(markers)
records, sizes = [], []
for label, box in enumerate(boxes[1:], 2):
    if box is None:
        continue
    yy, xx = np.where(markers[box] == label)
    if not 15 <= len(xx) <= 1100:
        continue
    yy += box[0].start
    xx += box[1].start
    cx, cy = xx.mean(), yy.mean()
    axes, basis = np.linalg.eigh(np.cov(xx, yy))
    if axes[1] < 3*axes[0] or axes[1] < 5:
        continue
    vx, vy = basis[:, 1]
    distance = (xx-cx)*vx+(yy-cy)*vy
    length = np.ptp(distance)
    if length > 84 or np.percentile(response[yy, xx], 85) < 4:
        continue
    runs = np.where((np.diff(xx) != 1) | (np.diff(yy) != 0))[0]+1
    start = np.r_[0, runs]
    count = np.diff(np.r_[start, len(xx)])
    mid = (distance.min()+distance.max())*.5
    record = struct.pack('<HHbbBBH', round(cx+vx*mid), round(cy+vy*mid),
                         round(vx*127), round(vy*127), round(length),
                         round(light[yy, xx].mean()), len(start))
    # 11 bits for x, 10 for y and 7 for the span length.
    packed = xx[start] | (yy[start] << 11) | (count << 21)
    records.append(record + packed.astype('<u4').tobytes())
    sizes.append((length, len(xx)))
data = struct.pack('<HHI', width, height, len(records))+b''.join(records)
Path("public/strokes.bin").write_bytes(data)
print(len(records), "segments,", len(data), "bytes, median length/area", np.median(sizes, axis=0))
