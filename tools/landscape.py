"""Measure local paint directions and partition the artwork into small dabs.
Run from the project root with NumPy and opencv-python-headless.
Output contains only geometry, not the source colours.
"""
import struct
from pathlib import Path
import cv2
import numpy as np


def dabs(name, across, along, seed):
    rng = np.random.default_rng(seed)
    image = cv2.imread('public/'+name+'.webp', cv2.IMREAD_UNCHANGED)
    h, w = image.shape[:2]
    valid = image[:, :, 3] > 65 if image.shape[2] == 4 else np.ones((h,w), bool)
    if name == 'sky':
        valid[840:] = False
    gray = cv2.cvtColor(image[:, :, :3], cv2.COLOR_BGR2GRAY).astype('f')
    luminance = cv2.GaussianBlur(gray,(0,0),.8)
    gx = cv2.Sobel(luminance,-1,1,0)
    gy = cv2.Sobel(luminance,-1,0,1)
    def smooth(a):
        return cv2.GaussianBlur(a,(0,0),3.1)
    angle = .5*np.arctan2(smooth(2*gx*gy), smooth(gx*gx-gy*gy))
    # Shorter dabs in the village and tower. Keep the windows separate.
    centres = []
    for row in range(0,h,across):
        step = along if name == 'sky' or row < 565 else 7
        for col in range(0,w,step):
            y = min(h-1,row+rng.integers(across))
            x = min(w-1,col+rng.integers(step))
            if valid[y,x]:
                centres.append((x,y,step,across))
    if name=='bank':
        for y in range(575,665,3):
            for x in range(1358,1418,5):
                centres.append((x,y,6,3))
    centres = np.array(centres, dtype=np.int32)
    yy,xx = np.indices((h,w),dtype='f')
    # Orient the local distance metric with the paint, then pull region
    # boundaries to colour edges. Re-centre once to avoid grid-shaped joins.
    for iteration in range(2):
        labels = np.zeros((h,w),dtype='u2')
        score = np.full((h,w),np.inf,dtype='f')
        for i,(x,y,length,width) in enumerate(centres):
            radius = int(length*1.55)
            region = np.s_[max(0,y-radius):y+radius+1, max(0,x-radius):x+radius+1]
            dx,dy = xx[region]-x,yy[region]-y
            a,b = np.cos(angle[y,x]),np.sin(angle[y,x])
            local = ((dx*a+dy*b)/width)**2 + ((dx*b-dy*a)/length)**2
            delta = (luminance[region]-luminance[y,x])/(13+.22*luminance[y,x])
            local += np.minimum(delta*delta,.92)*.58
            best = local<score[region]
            labels[region][best] = i+1
            score[region][best] = local[best]
        if iteration == 0:
            idx = labels.ravel()
            n = len(centres)+1
            count = np.bincount(idx,minlength=n)[1:]
            for j,coord in enumerate((xx,yy)):
                sums = np.bincount(idx,weights=coord.ravel(),minlength=n)[1:]
                centres[:,j] = np.where(count,np.rint(sums/np.maximum(1,count)),centres[:,j])
    labels[~valid] = 0
    # Preserve a distinct orientation per mark for the direction of the wipe.
    y,x = centres[:,1],centres[:,0]
    angles = np.rint((angle[y,x]/np.pi+.5)*255).astype('u1')
    info = np.empty((len(centres),6),dtype='u1')
    info[:,:4] = centres[:,:2].copy().astype('<u2').view('u1')
    info[:,4] = angles
    info[:,5] = centres[:,2]
    flat = labels.ravel()
    transitions = np.flatnonzero(flat[1:]!=flat[:-1])+1
    # Split long transparent runs at 255 pixels.
    starts = np.unique(np.r_[0,transitions,np.arange(255,len(flat),255)])
    spans = np.empty((len(starts),3),dtype='u1')
    spans[:,0] = np.diff(np.r_[starts,len(flat)])
    spans[:,1:] = flat[starts].astype('<u2').view('u1').reshape(-1,2)
    print(name, len(centres),'marks', np.sum((labels==0)&valid),'unlabelled pixels')
    return struct.pack('<HHHI',w,h,len(centres),len(starts))+info.tobytes()+spans.tobytes()


data = dabs('sky',7,22,2027)+dabs('bank',5,15,2026)
print(len(data),'bytes')
Path('public/landscape.bin').write_bytes(data)
