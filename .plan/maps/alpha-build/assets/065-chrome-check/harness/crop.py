import sys, zlib, struct
sys.path.insert(0,"/tmp/claude-1000/-home-aten--t3-worktrees-lazuli-studio-t3-ca07fcdc-38a01d49f739a5c3/dbd93c47-0a87-4c92-bd7c-ab606c9f3409/scratchpad")
from px import load
# crop.py out.png scale x y w h in1.png in2.png ... -> vertical stack of crops, scaled by integer factor
def png(path, rows, w):
    raw=b''.join(b'\x00'+bytes(r) for r in rows)
    def ch(t,d): c=struct.pack('>I',len(d))+t+d; return c+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
    open(path,'wb').write(b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',w,len(rows),8,2,0,0,0))+ch(b'IDAT',zlib.compress(raw))+ch(b'IEND',b''))
out=sys.argv[1]; k=int(sys.argv[2]); x,y,w,h=map(int,sys.argv[3:7]); rows=[]
for f in sys.argv[7:]:
    W,H,bpp,R=load(f)
    for yy in range(y,min(y+h,H)):
        line=bytearray()
        for xx in range(x,min(x+w,W)):
            p=R[yy][xx*bpp:xx*bpp+3]; line+=bytes(p)*k
        for _ in range(k): rows.append(line)
    rows.append(bytearray(b'\xff\x00\x00'*(w*k)))
png(out,rows,w*k)
