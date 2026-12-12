exec(open(S+'/lib.py').read())
for W,HH in [(815,947),(1000,900),(735,700)]:
    GLib.idle_add(w.resize,W,HH); time.sleep(.5)
    reload(); doc('ch'); ev(open(S+'/trace.js').read()); print('size',W,HH, ev('JSON.stringify([__V().viewState.heightMap.height,__V().scrollDOM.scrollHeight,devicePixelRatio,JSON.stringify(__V().viewState.heightOracle)])'))
    mv(500,500)
    for d in (1,-1,1):
        n=0; prev=-1; big=0
        while n<60:
            wheel(10,d); t=state()['top']; n+=1
            if t==prev: break
            if prev>=0 and (t-prev)*d<-100: print('BACK',d,prev,t)
            prev=t
        print('dir',d,'end',prev,'steps',n, ev('JSON.stringify({n:__w.length,sum:__w.reduce((a,b)=>a+b,0),max:Math.max(...__w.map(Math.abs))})')); ev('__w=[]')
