"""Bake seamless weathered slate paving and tangent normals (original material)."""
from pathlib import Path
import numpy as np
from PIL import Image

out = Path(__file__).resolve().parents[1] / 'apps/client/public/models/necropolis'
rng = np.random.default_rng(2462)
n = 512
y,x = np.mgrid[:n,:n]

def field(cells):
    tile = rng.random((cells,cells),dtype=np.float32)
    return np.asarray(Image.fromarray(np.pad(tile,1,mode='wrap')).resize(((cells+2)*n//cells,)*2,Image.Resampling.BICUBIC))[n//cells:n//cells+n,n//cells:n//cells+n]

strata = field(16); lichen = field(8)*.7+field(32)*.3
xx=x+field(32)*3+field(8)*4; yy=y+field(32)*3+field(8)*4
row=np.floor(yy/32).astype(int); xx=xx+(row%2)*32
col=np.floor(xx/64).astype(int); edge=np.minimum.reduce([xx%64,64-xx%64,yy%32,32-yy%32]);
chips=np.maximum(field(32)-.63,0)*9
relief=np.clip((edge-chips)/3,0,1)*.85+strata*.12
light=rng.uniform(-12,12,(16,8))[row%16,col%8]+strata*15+rng.normal(0,2.8,(n,n))
face=np.array([91,105,116])+light[:,:,None]; moss=np.clip((lichen-.58)*4,0,1)*(1-relief*.7)
rock=np.array([42,49,52])+(face-np.array([42,49,52]))*relief[:,:,None]
rock=rock*(1-moss[:,:,None])+np.array([71,85,65])*moss[:,:,None]
Image.fromarray(np.uint8(np.clip(rock,0,255))).save(out/'courtyard.png')
normal=np.stack([(np.roll(relief,1,1)-np.roll(relief,-1,1))*1.8,(np.roll(relief,-1,0)-np.roll(relief,1,0))*1.8,np.ones_like(relief)],axis=2)
normal/=np.linalg.norm(normal,axis=2,keepdims=True); Image.fromarray(np.uint8(127.5+normal*127.5)).save(out/'courtyard-normal.png')
