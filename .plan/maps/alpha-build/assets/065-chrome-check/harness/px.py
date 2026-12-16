import sys, zlib, struct
def load(p):
    d=open(p,'rb').read(); i=8; idat=b''; 
    while i<len(d):
        l,t=struct.unpack('>I4s',d[i:i+8]); c=d[i+8:i+8+l]
        if t==b'IHDR': w,h,bd,ct,_,_,il=struct.unpack('>IIBBBBB',c)
        if t==b'IDAT': idat+=c
        i+=12+l
    bpp={2:3,6:4}[ct]; raw=zlib.decompress(idat); st=w*bpp; rows=[]; prev=bytearray(st); o=0
    for y in range(h):
        f=raw[o]; line=bytearray(raw[o+1:o+1+st]); o+=1+st
        for x in range(st):
            a=line[x-bpp] if x>=bpp else 0; b=prev[x]; c=prev[x-bpp] if x>=bpp else 0
            if f==1: line[x]=(line[x]+a)&255
            elif f==2: line[x]=(line[x]+b)&255
            elif f==3: line[x]=(line[x]+(a+b)//2)&255
            elif f==4:
                pa=abs(b-c);pb=abs(a-c);pc=abs(a+b-2*c);pr=a if pa<=pb and pa<=pc else (b if pb<=pc else c); line[x]=(line[x]+pr)&255
        rows.append(line); prev=line
    return w,h,bpp,rows
def px(img,x,y):
    w,h,bpp,rows=img; r=rows[y]; return tuple(r[x*bpp:x*bpp+3])
if __name__=='__main__':
    p=sys.argv[1]; img=load(p); print(p.split('/')[-1],img[0],img[1])
    cmd=sys.argv[2]
    if cmd=='row':   # row Y X0 X1
        y,x0,x1=map(int,sys.argv[3:6]); print('y',y,[ (x,px(img,x,y)) for x in range(x0,x1)])
    if cmd=='col':
        x,y0,y1=map(int,sys.argv[3:6]); print('x',x,[ (y,px(img,x,y)) for y in range(y0,y1)])
